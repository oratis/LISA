//
//  RoomWindow.swift
//  Lisa — Room Phase 3 & 5 (docs/PLAN_ROOM_v1.0.md §5, docs/PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md)
//
//  Dedicated macOS ambient companion window hosting Lisa's `/room` view inside
//  a loopback-locked WKWebView. Reports window visibility back to `/room` via
//  the existing `lisa-room-visibility` message channel so particle loops pause
//  when minimized or closed, and bridges in-Room actions (`open_full_gui`,
//  `room_desktop_toggle`, `room_desktop_query`) back to native macOS controls.
//

import AppKit
import SwiftUI
import WebKit

/// Pure, testable configuration and navigation guard for the Room window.
enum RoomWindowConfig {
    static let defaultSize = CGSize(width: 560, height: 560)
    static let minSize = CGSize(width: 360, height: 360)
    static let frameAutosaveName = "ai.meetlisa.room.windowFrame.v1"
    static let roomURL = URL(string: "http://localhost:5757/room")!

    /// Allow only the local Lisa backend's `/room` page (and `about:blank`).
    static func isAllowedNavigation(_ url: URL?) -> Bool {
        guard let url else { return false }
        if url.absoluteString == "about:blank" { return true }
        guard url.scheme == "http",
              let host = url.host?.lowercased(),
              host == "localhost" || host == "127.0.0.1",
              url.port == 5757 else {
            return false
        }
        return url.path == "/room" || url.path.hasPrefix("/room/")
    }

    /// JavaScript snippet notifying `/room` when the native window hides or shows.
    static func visibilityMessageJS(visible: Bool) -> String {
        let flag = visible ? "true" : "false"
        return "window.postMessage({ type: 'lisa-room-visibility', visible: \(flag) }, window.location.origin);"
    }
}

/// Cancellations (including WebKit navigation-policy decisions) are not errors.
/// A retry keeps the recovery card visible until a real document finishes.
enum RoomLoad: Equatable {
    case idle, loading, loaded, failed, retrying

    var recovering: Bool { self == .failed || self == .retrying }
    var inFlight: Bool { self == .loading || self == .retrying }

    mutating func begin() -> Bool {
        guard self == .idle || self == .failed else { return false }
        self = self == .failed ? .retrying : .loading
        return true
    }

    mutating func complete() {
        if inFlight { self = .loaded }
    }

    mutating func cancel() {
        if inFlight { self = self == .retrying ? .failed : .idle }
    }

    mutating func fail(_ error: NSError) {
        guard inFlight else { return }
        if (error.domain == NSURLErrorDomain && error.code == NSURLErrorCancelled) ||
            (error.domain == "WebKitErrorDomain" && error.code == 102) {
            cancel()
        } else {
            self = .failed
        }
    }
}

struct RoomRecoveryView: View {
    let retrying: Bool
    let retry: () -> Void
    let returnToChat: () -> Void

    var body: some View {
        ZStack {
            Color.black.opacity(0.32).background(
                lisaArtwork("room", fallback: "house").resizable().scaledToFill().blur(radius: 10)
            )
            VStack(spacing: 14) {
                lisaArtwork("confused-static", fallback: "house").resizable().scaledToFit()
                    .frame(width: 68, height: 68)
                    .background(CloudStyle.accent.opacity(0.1), in: Circle())
                    .accessibilityHidden(true)
                Text(workspaceText("Couldn’t open Room")).font(.title2.bold())
                    .accessibilityAddTraits(.isHeader)
                Text(workspaceText("Try loading the local Room page again or return to the main window to check the connection."))
                    .foregroundStyle(.secondary).multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                HStack {
                    Button(workspaceText("Main window"), action: returnToChat)
                    Button(workspaceText(retrying ? "Retrying…" : "Try again"), action: retry)
                        .buttonStyle(CompactPrimaryButton()).disabled(retrying)
                        .keyboardShortcut(.defaultAction)
                }
            }
            .padding(22).frame(maxWidth: 342)
            .background(CloudStyle.card.opacity(0.96), in: RoundedRectangle(cornerRadius: 16))
            .padding(14)
        }.clipped()
    }
}

@MainActor
final class RoomWindowController: NSObject, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    static let shared = RoomWindowController()

    private var panel: NSPanel?
    private var webView: WKWebView?
    private var workspaceActive = false
    private var returnToChat: (() -> Void)?
    private var loadState = RoomLoad.idle
    private var navigation: WKNavigation?
    private var recovery: NSHostingView<RoomRecoveryView>?
    private var observingDesktop = false

    func setWorkspaceActive(_ active: Bool) {
        workspaceActive = active
        if !active {
            closeIfOpen()
        }
    }

    func show(returnToChat: @escaping () -> Void) {
        guard workspaceActive else { return }
        self.returnToChat = returnToChat
        if !observingDesktop {
            observingDesktop = true
            NotificationCenter.default.addObserver(
                self,
                selector: #selector(pushDesktopState),
                name: RoomDesktopController.stateChanged,
                object: nil
            )
        }
        if let existing = panel {
            if existing.isMiniaturized { existing.deminiaturize(nil) }
            existing.makeKeyAndOrderFront(nil)
            if loadState == .idle { loadRoom() }
            else { updateRecovery() }
            NSApp.activate(ignoringOtherApps: true)
            notifyVisibility(true)
            pushDesktopState()
            return
        }

        let rect = NSRect(origin: .zero, size: RoomWindowConfig.defaultSize)
        let win = NSPanel(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        win.title = "Lisa · Room"
        win.minSize = RoomWindowConfig.minSize
        win.titlebarAppearsTransparent = true
        win.titleVisibility = .hidden
        win.isMovableByWindowBackground = true
        win.isReleasedWhenClosed = false
        win.hidesOnDeactivate = false
        win.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        win.delegate = self

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.add(self, name: "lisa")
        let wv = WKWebView(frame: win.contentView?.bounds ?? rect, configuration: config)
        wv.autoresizingMask = [.width, .height]
        wv.navigationDelegate = self
        wv.setValue(false, forKey: "drawsBackground")
        win.contentView?.addSubview(wv)

        win.setFrameAutosaveName(RoomWindowConfig.frameAutosaveName)
        if !win.setFrameUsingName(RoomWindowConfig.frameAutosaveName) {
            win.setContentSize(RoomWindowConfig.defaultSize)
            win.center()
        }

        self.panel = win
        self.webView = wv

        loadRoom()
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func loadRoom() {
        guard workspaceActive, let webView, loadState.begin() else { return }
        navigation = webView.load(URLRequest(url: RoomWindowConfig.roomURL,
                                             cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15))
        if navigation == nil { loadState = .failed }
        updateRecovery()
    }

    private func updateRecovery() {
        webView?.isHidden = loadState.recovering
        guard workspaceActive, loadState.recovering, let content = panel?.contentView else {
            recovery?.removeFromSuperview()
            recovery = nil
            return
        }
        let view = RoomRecoveryView(retrying: loadState == .retrying, retry: { [weak self] in
            self?.loadRoom()
        }, returnToChat: { [weak self] in
            self?.closeIfOpen()
            self?.returnToChat?()
        })
        if let recovery {
            recovery.rootView = view
        } else {
            let overlay = NSHostingView(rootView: view)
            overlay.sizingOptions = []
            overlay.frame = content.bounds
            overlay.autoresizingMask = [.width, .height]
            content.addSubview(overlay)
            recovery = overlay
        }
    }

    func closeIfOpen() {
        panel?.close()
    }

    private func notifyVisibility(_ visible: Bool) {
        webView?.evaluateJavaScript(RoomWindowConfig.visibilityMessageJS(visible: visible), completionHandler: nil)
    }

    @objc private func pushDesktopState() {
        let ctrl = RoomDesktopController.shared
        let js = RoomDesktopConfig.desktopStateMessageJS(
            active: ctrl.isEnabled,
            framing: ctrl.framing,
            displays: ctrl.displayScope
        )
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard RoomWindowConfig.isAllowedNavigation(message.frameInfo.request.url),
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }
        switch type {
        case "open_full_gui":
            let prefill = (body["prefill"] as? String) ?? ""
            if prefill.isEmpty {
                returnToChat?()
            } else {
                NotificationCenter.default.post(
                    name: IslandContent.showMainWindowNotification,
                    object: nil,
                    userInfo: ["prefill": prefill]
                )
            }
        case "room_desktop_toggle":
            RoomDesktopController.shared.toggle()
        case "room_desktop_query":
            pushDesktopState()
        default:
            break
        }
    }

    // MARK: - NSWindowDelegate

    func windowWillClose(_ notification: Notification) {
        navigation = nil
        if loadState.inFlight {
            loadState.cancel()
            webView?.stopLoading()
        }
        notifyVisibility(false)
    }

    func windowDidMiniaturize(_ notification: Notification) {
        notifyVisibility(false)
    }

    func windowDidDeminiaturize(_ notification: Notification) {
        notifyVisibility(true)
    }

    // MARK: - WKNavigationDelegate

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if RoomWindowConfig.isAllowedNavigation(navigationAction.request.url) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse,
           !(200..<300).contains(http.statusCode) || http.statusCode == 204 {
            if loadState.inFlight {
                navigation = nil
                loadState = .failed
                updateRecovery()
            }
            decisionHandler(.cancel)
        } else {
            decisionHandler(.allow)
        }
    }

    private func failed(_ request: WKNavigation?, with error: Error) {
        guard let request, request === navigation else { return }
        navigation = nil
        loadState.fail(error as NSError)
        updateRecovery()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        failed(navigation, with: error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(navigation, with: error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        navigation = nil
        loadState = .failed
        updateRecovery()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let navigation, navigation === self.navigation else { return }
        self.navigation = nil
        loadState.complete()
        updateRecovery()
        let visible = panel?.isVisible == true && panel?.isMiniaturized == false
        notifyVisibility(visible)
        pushDesktopState()
    }
}
