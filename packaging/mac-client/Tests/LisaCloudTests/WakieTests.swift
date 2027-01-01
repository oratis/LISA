import AppKit
import SwiftUI
import WakieKit
import XCTest
@testable import Lisa

final class WakieTests: XCTestCase {
    func testWorkCountsEvenWhenOtherAgentsNeedAttention() {
        var menu = MenuSnapshot()
        let request = menu.begin()
        XCTAssertNil(menu.localWork)
        menu.receive(request, ping: MenuPing(online: true), sessions: [
            MenuSession(state: "waiting"), MenuSession(state: "working"), MenuSession(state: "error"),
        ])
        XCTAssertEqual(menu.summary, .error(1))
        XCTAssertEqual(menu.localWork, true)
    }

    func testOfflineAndStaleRostersMustRelease() {
        var menu = MenuSnapshot()
        let online = MenuPing(online: true)
        let working = [MenuSession(state: "working")]
        let id = menu.begin()
        menu.receive(id, ping: online, sessions: working)
        XCTAssertEqual(menu.localWork, true)
        let timeout = menu.begin()
        menu.receive(timeout, ping: online, sessions: nil)
        XCTAssertEqual(menu.sessions.first?.state, "working")
        XCTAssertNil(menu.localWork, "Retained display data cannot justify wakefulness")
        let offline = menu.begin()
        menu.receive(offline, ping: nil, sessions: working)
        XCTAssertNil(menu.localWork)
        let waiting = menu.begin()
        menu.receive(waiting, ping: online, sessions: [MenuSession(state: "waiting"), MenuSession(state: "idle")])
        XCTAssertEqual(menu.localWork, false)
        XCTAssertFalse(menu.receive(timeout, ping: online, sessions: working))
        XCTAssertEqual(menu.localWork, false)
    }

    @MainActor func testAgentOptInAndWorkspaceCleanup() async throws {
        let key = "lisa.wakie.test." + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: key))
        let model = WakieController(host: "Lisa", defaults: defaults)
        defer { model.deactivate(); defaults.removePersistentDomain(forName: key) }
        model.activate()
        XCTAssertFalse(model.followsHost)
        model.setHostWorking(true)
        XCTAssertFalse(model.isActive)
        model.setHostWorking(true, at: Date().addingTimeInterval(-45))
        model.followHost(true)
        XCTAssertFalse(model.isActive, "Old responses should already have expired")
        model.setHostWorking(true)
        XCTAssertTrue(model.isActive)
        model.setHostWorking(false)
        XCTAssertFalse(model.isActive)
        XCTAssertTrue(model.start(minutes: 1))
        model.setHostWorking(nil)
        XCTAssertTrue(model.isActive, "An offline backend must not stop a manual timer")
        model.deactivate()
        XCTAssertFalse(model.isActive)
        XCTAssertFalse(model.isRunning)
        model.setHostWorking(true)
        XCTAssertFalse(model.start(minutes: 1))
        XCTAssertFalse(model.isActive)
        model.activate()
        XCTAssertTrue(model.followsHost)
        XCTAssertFalse(model.isActive, "Returning to My Mac needs a new poll")
        XCTAssertFalse(model.open(try XCTUnwrap(URL(string: "wakie://start?minutes=10"))))
    }

    func testWorkspaceReplacementRejectsLateRoster() {
        var menu = MenuSnapshot()
        let late = menu.begin()
        menu = MenuSnapshot()
        let active = menu.begin()
        XCTAssertFalse(menu.receive(late, ping: MenuPing(online: true), sessions: [MenuSession(state: "working")]))
        XCTAssertNil(menu.localWork)
        XCTAssertTrue(menu.receive(active, ping: MenuPing(online: true), sessions: []))
        XCTAssertEqual(menu.localWork, false)
    }

    @MainActor func testIntegratedMenuFitsWithoutAnAgentService() async throws {
        _ = NSApplication.shared
        let key = "lisa.wakie.render." + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: key))
        defer { defaults.removePersistentDomain(forName: key) }
        let wakie = WakieController(host: "Lisa", defaults: defaults)
        var menu = MenuSnapshot()
        let request = menu.begin()
        menu.receive(request, ping: nil, sessions: nil)
        let content = AgentMenuContent(data: menu, starting: false, failure: nil, wakie: wakie, action: { _ in })
        let view = NSHostingView(rootView: content)
        XCTAssertEqual(view.fittingSize.width, 354, accuracy: 1)
        XCTAssertLessThan(view.fittingSize.height, 600)
        try await capture(content, name: "offline")
    }

    @MainActor func testWorkingAndStaleMenusWithLongRosters() async throws {
        _ = NSApplication.shared
        let key = "lisa.wakie.fixture." + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: key))
        let wakie = WakieController(host: "Lisa", defaults: defaults)
        defer { wakie.deactivate(); defaults.removePersistentDomain(forName: key) }
        wakie.activate()
        wakie.followHost(true)
        var menu = MenuSnapshot()
        let message = String(repeating: "Checking the local build. ", count: 6)
        for mode in ["working", "busy", "stale"] {
            let request = menu.begin()
            let ping = MenuPing(online: true, current_desire: mode == "working" ? nil : message,
                                last_idle_message_text: mode == "working" ? nil : message)
            let agents = (1...(mode == "working" ? 1 : 8)).map {
                MenuSession(state: $0 == 1 ? "working" : "idle", agent: "codex", project: $0 == 1 ? "Wakie" : "Project \($0)")
            }
            menu.receive(request, ping: ping, sessions: mode == "stale" ? nil : agents)
            wakie.setHostWorking(menu.localWork, at: menu.updatedAt ?? .distantPast)
            XCTAssertEqual(wakie.isActive, mode != "stale")
            let content = AgentMenuContent(data: menu, starting: false, failure: nil, wakie: wakie, action: { _ in })
            let view = NSHostingView(rootView: content)
            XCTAssertEqual(view.fittingSize.width, 354, accuracy: 1)
            XCTAssertLessThanOrEqual(view.fittingSize.height, 680, mode)
            try await capture(content, name: mode)
        }
    }

    @MainActor private func capture(_ content: AgentMenuContent, name: String) async throws {
        guard let path = ProcessInfo.processInfo.environment["LISA_WAKIE_RENDER_PATH"] else { return }
        let url = URL(fileURLWithPath: path)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        let view = NSHostingView(rootView: content.background(Color(nsColor: .windowBackgroundColor)))
        let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 354, height: 500),
                              styleMask: .borderless, backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = view
        let size = view.fittingSize
        window.setContentSize(size)
        view.frame = NSRect(origin: .zero, size: size)
        view.layoutSubtreeIfNeeded()
        try await Task.sleep(nanoseconds: 100_000_000)
        let bitmap = try XCTUnwrap(view.bitmapImageRepForCachingDisplay(in: view.bounds))
        view.cacheDisplay(in: view.bounds, to: bitmap)
        let data = try XCTUnwrap(bitmap.representation(using: .png, properties: [:]))
        try data.write(to: url.appendingPathComponent("wakie-\(name).png"))
        window.contentView = nil
        window.close()
    }
}
