//
//  RoomDesktopController.swift
//  Lisa — Room Phase 5 (docs/PLAN_ROOM_SKINS_AND_DESKTOP_2026-12-30.md)
//
//  Hosts Lisa's `/room?mode=wallpaper` inside a borderless, click-through
//  NSWindow anchored strictly above the static macOS wallpaper and below
//  Finder desktop icons (`kCGDesktopWindowLevel + 1`).
//
//  Design guarantees:
//    - Zero residue: disabling or quitting destroys the wallpaper window(s)
//      and immediately reveals the user's original macOS wallpaper untouched.
//    - 100% click-through (`ignoresMouseEvents = true`, never key/main, never
//      in ⌘Tab, stationary across Mission Control Spaces).
//    - Power-aware: pauses `/room` animation loops whenever the window is
//      occluded by a full-screen/maximized app, the display sleeps, the user
//      session locks, or macOS Low Power Mode is active.
//    - Live sync: connects to the local Lisa backend SSE `/events`, so outfit
//      changes in the Wardrobe, room theme changes, mood/activity, and day/night
//      transitions update the desktop in real time.
//

import AppKit
import CoreGraphics
import WebKit

enum RoomDesktopDisplayScope: String, CaseIterable {
    case primary
    case all
}

enum RoomDesktopFraming: String, CaseIterable {
    case balanced
    case fill
}

/// Pure, unit-testable configuration and policy helpers for the Room desktop wallpaper.
enum RoomDesktopConfig {
    static let enabledKey = "ai.meetlisa.room.desktopWallpaper.enabled"
    static let displaysKey = "ai.meetlisa.room.desktopWallpaper.displays"
    static let framingKey = "ai.meetlisa.room.desktopWallpaper.framing"

    /// Strictly above the static desktop wallpaper and strictly below desktop icons.
    static var wallpaperWindowLevel: NSWindow.Level {
        NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) + 1)
    }

    static func isWallpaperLevelBelowDesktopIcons(_ rawLevel: Int32 = Int32(wallpaperWindowLevel.rawValue)) -> Bool {
        let desktop = CGWindowLevelForKey(.desktopWindow)
        let icons = CGWindowLevelForKey(.desktopIconWindow)
        return rawLevel > desktop && rawLevel < icons
    }

    static func wallpaperURL(framing: RoomDesktopFraming) -> URL {
        var comps = URLComponents(url: RoomWindowConfig.roomURL, resolvingAgainstBaseURL: false)!
        comps.queryItems = [
            URLQueryItem(name: "mode", value: "wallpaper"),
            URLQueryItem(name: "fit", value: framing.rawValue),
        ]
        return comps.url ?? RoomWindowConfig.roomURL
    }

    static func shouldAnimate(
        windowVisible: Bool,
        screenSleeping: Bool,
        sessionActive: Bool,
        lowPowerMode: Bool
    ) -> Bool {
        windowVisible && !screenSleeping && sessionActive && !lowPowerMode
    }

    static func desktopStateMessageJS(
        active: Bool,
        framing: RoomDesktopFraming,
        displays: RoomDesktopDisplayScope
    ) -> String {
        let flag = active ? "true" : "false"
        return "window.postMessage({ type: 'lisa-room-desktop-state', supported: true, active: \(flag), fit: '\(framing.rawValue)', displays: '\(displays.rawValue)' }, window.location.origin);"
    }

    static func mainWindowDesktopStateJS(
        active: Bool,
        framing: RoomDesktopFraming,
        displays: RoomDesktopDisplayScope
    ) -> String {
        let flag = active ? "true" : "false"
        return "window.lisaSetRoomDesktopState && window.lisaSetRoomDesktopState({ supported: true, active: \(flag), fit: '\(framing.rawValue)', displays: '\(displays.rawValue)' });"
    }

    static func fitUpdateMessageJS(framing: RoomDesktopFraming) -> String {
        "window.postMessage({ type: 'lisa-room-wallpaper-fit', fit: '\(framing.rawValue)' }, window.location.origin);"
    }

    static func acceptsWallpaperResponse(_ response: URLResponse) -> Bool {
        guard let http = response as? HTTPURLResponse else { return false }
        return http.statusCode == 200 && RoomWindowConfig.isAllowedNavigation(http.url)
    }

    // An older detached backend can return a normal, interactive Room with HTTP 200.
    // Require a booted wallpaper and apply the current preference before displaying it.
    static func prepareWallpaperJS(framing: RoomDesktopFraming) -> String {
        """
        (() => {
          const body = document.body;
          if (!body || !body.classList.contains('wallpaper') || !body.dataset.room || !body.dataset.skin) return false;
          body.dataset.fit = '\(framing.rawValue)';
          return true;
        })()
        """
    }

    static func restoreEnabled(from defaults: UserDefaults = .standard) -> Bool {
        defaults.bool(forKey: enabledKey)
    }

    static func restoreDisplayScope(from defaults: UserDefaults = .standard) -> RoomDesktopDisplayScope {
        guard let raw = defaults.string(forKey: displaysKey),
              let scope = RoomDesktopDisplayScope(rawValue: raw) else {
            return .primary
        }
        return scope
    }

    static func restoreFraming(from defaults: UserDefaults = .standard) -> RoomDesktopFraming {
        guard let raw = defaults.string(forKey: framingKey),
              let framing = RoomDesktopFraming(rawValue: raw) else {
            return .balanced
        }
        return framing
    }
}

/// Borderless desktop-layer window that never constrains below the menu bar and never steals focus.
private final class DesktopWallpaperWindow: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect {
        frameRect
    }
}

@MainActor
final class RoomDesktopController: NSObject, WKNavigationDelegate {
    static let shared = RoomDesktopController()
    static let stateChanged = Notification.Name("ai.meetlisa.room.desktopWallpaper.stateChanged")

    private struct Surface {
        let window: DesktopWallpaperWindow
        let webView: WKWebView
        var loaded = false
        // Keep the navigation through the asynchronous document check to exclude
        // duplicate loads and ignore late callbacks from a superseded attempt.
        var navigation: WKNavigation?
        var needsLoad: Bool { !loaded && navigation == nil }
    }

    private var surfaces: [Surface] = []
    private var workspaceActive = false
    private var screenSleeping = false
    private var sessionActive = true
    private var observersInstalled = false
    private var retryTimer: Timer?

    private(set) var isEnabled: Bool
    private(set) var displayScope: RoomDesktopDisplayScope
    private(set) var framing: RoomDesktopFraming

    private override init() {
        self.isEnabled = RoomDesktopConfig.restoreEnabled()
        self.displayScope = RoomDesktopConfig.restoreDisplayScope()
        self.framing = RoomDesktopConfig.restoreFraming()
        super.init()
    }

    var isActiveOnDesktop: Bool {
        workspaceActive && isEnabled && surfaces.contains(where: { $0.loaded })
    }

    func setWorkspaceActive(_ active: Bool) {
        workspaceActive = active
        if active {
            installObserversIfNeeded()
            if isEnabled {
                mountSurfaces()
            }
        } else {
            teardownSurfaces()
        }
        notifyStateChanged()
    }

    func setEnabled(_ enabled: Bool) {
        guard isEnabled != enabled else { return }
        isEnabled = enabled
        UserDefaults.standard.set(enabled, forKey: RoomDesktopConfig.enabledKey)
        if enabled && workspaceActive {
            installObserversIfNeeded()
            mountSurfaces()
        } else {
            teardownSurfaces()
        }
        notifyStateChanged()
    }

    func toggle() {
        setEnabled(!isEnabled)
    }

    func setDisplayScope(_ scope: RoomDesktopDisplayScope) {
        guard displayScope != scope else { return }
        displayScope = scope
        UserDefaults.standard.set(scope.rawValue, forKey: RoomDesktopConfig.displaysKey)
        if workspaceActive && isEnabled {
            mountSurfaces()
        }
        notifyStateChanged()
    }

    func setFraming(_ next: RoomDesktopFraming) {
        guard framing != next else { return }
        framing = next
        UserDefaults.standard.set(next.rawValue, forKey: RoomDesktopConfig.framingKey)
        let js = RoomDesktopConfig.fitUpdateMessageJS(framing: next)
        for surface in surfaces where surface.loaded {
            surface.webView.evaluateJavaScript(js, completionHandler: nil)
        }
        notifyStateChanged()
    }

    // MARK: - Surface lifecycle

    private func targetScreens() -> [NSScreen] {
        switch displayScope {
        case .all:
            return NSScreen.screens
        case .primary:
            if let primary = NSScreen.screens.first { return [primary] }
            return NSScreen.main.map { [$0] } ?? []
        }
    }

    private func mountSurfaces() {
        let screens = targetScreens()
        guard !screens.isEmpty else {
            teardownSurfaces()
            return
        }

        // Reuse existing surfaces when screen count matches, simply updating frames.
        if surfaces.count == screens.count {
            for (idx, screen) in screens.enumerated() {
                let win = surfaces[idx].window
                if win.frame != screen.frame {
                    win.setFrame(screen.frame, display: true, animate: false)
                }
                if surfaces[idx].loaded { win.orderBack(nil) }
            }
            syncAllVisibility()
            return
        }

        teardownSurfaces()
        for screen in screens {
            let win = DesktopWallpaperWindow(
                contentRect: screen.frame,
                styleMask: [.borderless],
                backing: .buffered,
                defer: false
            )
            win.level = RoomDesktopConfig.wallpaperWindowLevel
            win.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
            win.ignoresMouseEvents = true
            win.isOpaque = true
            win.backgroundColor = NSColor(calibratedRed: 0.04, green: 0.055, blue: 0.10, alpha: 1.0)
            win.hasShadow = false
            win.isReleasedWhenClosed = false
            win.setFrame(screen.frame, display: true, animate: false)

            let config = WKWebViewConfiguration()
            config.websiteDataStore = .default()
            let prefs = WKWebpagePreferences()
            prefs.allowsContentJavaScript = true
            config.defaultWebpagePreferences = prefs

            let wv = WKWebView(frame: win.contentView?.bounds ?? NSRect(origin: .zero, size: screen.frame.size), configuration: config)
            wv.autoresizingMask = [.width, .height]
            wv.navigationDelegate = self
            wv.setValue(false, forKey: "drawsBackground")
            win.contentView?.addSubview(wv)

            surfaces.append(Surface(window: win, webView: wv))
        }
        reloadUnloadedSurfaces()
    }

    private func teardownSurfaces() {
        retryTimer?.invalidate()
        retryTimer = nil
        for surface in surfaces {
            surface.webView.stopLoading()
            surface.webView.navigationDelegate = nil
            surface.window.orderOut(nil)
            surface.window.close()
        }
        surfaces.removeAll()
    }

    private func reloadUnloadedSurfaces() {
        guard workspaceActive && isEnabled else { return }
        let url = RoomDesktopConfig.wallpaperURL(framing: framing)
        for idx in surfaces.indices where surfaces[idx].needsLoad {
            let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
            surfaces[idx].navigation = surfaces[idx].webView.load(request)
        }
        scheduleRetryIfNeeded() // load() may also decline to start a navigation.
    }

    private func scheduleRetryIfNeeded() {
        guard workspaceActive && isEnabled, surfaces.contains(where: { $0.needsLoad }) else { return }
        guard retryTimer == nil else { return }
        retryTimer = Timer.scheduledTimer(withTimeInterval: 5.0, repeats: false) { [weak self] _ in
            Task { @MainActor in
                self?.retryTimer = nil
                self?.reloadUnloadedSurfaces()
            }
        }
    }

    // MARK: - Power & visibility discipline

    private func syncAllVisibility() {
        let lowPower = ProcessInfo.processInfo.isLowPowerModeEnabled
        for surface in surfaces where surface.loaded {
            let visible = surface.window.occlusionState.contains(.visible)
            let animate = RoomDesktopConfig.shouldAnimate(
                windowVisible: visible,
                screenSleeping: screenSleeping,
                sessionActive: sessionActive,
                lowPowerMode: lowPower
            )
            surface.webView.evaluateJavaScript(
                RoomWindowConfig.visibilityMessageJS(visible: animate),
                completionHandler: nil
            )
        }
    }

    private func installObserversIfNeeded() {
        guard !observersInstalled else { return }
        observersInstalled = true
        let nc = NotificationCenter.default
        let wnc = NSWorkspace.shared.notificationCenter

        nc.addObserver(self, selector: #selector(handleScreenChange),
                       name: NSApplication.didChangeScreenParametersNotification, object: nil)
        nc.addObserver(self, selector: #selector(handleOcclusionChange),
                       name: NSWindow.didChangeOcclusionStateNotification, object: nil)
        nc.addObserver(self, selector: #selector(handlePowerStateChange),
                       name: .NSProcessInfoPowerStateDidChange, object: nil)
        nc.addObserver(self, selector: #selector(handleBackendStatus(_:)),
                       name: BackendController.statusChanged, object: nil)

        wnc.addObserver(self, selector: #selector(handleScreenSleep),
                        name: NSWorkspace.screensDidSleepNotification, object: nil)
        wnc.addObserver(self, selector: #selector(handleScreenWake),
                        name: NSWorkspace.screensDidWakeNotification, object: nil)
        wnc.addObserver(self, selector: #selector(handleSessionResign),
                        name: NSWorkspace.sessionDidResignActiveNotification, object: nil)
        wnc.addObserver(self, selector: #selector(handleSessionActive),
                        name: NSWorkspace.sessionDidBecomeActiveNotification, object: nil)
    }

    @objc private func handleScreenChange() {
        guard workspaceActive && isEnabled else { return }
        mountSurfaces()
    }

    @objc private func handleOcclusionChange() {
        syncAllVisibility()
    }

    @objc private func handlePowerStateChange() {
        syncAllVisibility()
    }

    @objc private func handleBackendStatus(_ note: Notification) {
        if (note.userInfo?["up"] as? Bool) == true {
            reloadUnloadedSurfaces()
        }
    }

    @objc private func handleScreenSleep() {
        screenSleeping = true
        syncAllVisibility()
    }

    @objc private func handleScreenWake() {
        screenSleeping = false
        syncAllVisibility()
    }

    @objc private func handleSessionResign() {
        sessionActive = false
        syncAllVisibility()
    }

    @objc private func handleSessionActive() {
        sessionActive = true
        syncAllVisibility()
    }

    private func notifyStateChanged() {
        NotificationCenter.default.post(name: Self.stateChanged, object: self)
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
        if response.isForMainFrame && !RoomDesktopConfig.acceptsWallpaperResponse(response.response) {
            unavailable(webView)
            decisionHandler(.cancel)
        } else {
            decisionHandler(.allow)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let navigation, surfaces.contains(where: { $0.navigation === navigation }) else { return }
        prepareWallpaper(webView, navigation: navigation)
    }

    private func prepareWallpaper(_ webView: WKWebView, navigation: WKNavigation) {
        let fit = framing
        webView.evaluateJavaScript(RoomDesktopConfig.prepareWallpaperJS(framing: fit)) { [weak self] ready, error in
            guard let self, let idx = self.surfaces.firstIndex(where: { $0.navigation === navigation }) else { return }
            guard error == nil, ready as? Bool == true else {
                self.unavailable(webView)
                return
            }
            guard fit == self.framing else {
                self.prepareWallpaper(webView, navigation: navigation)
                return
            }
            self.surfaces[idx].navigation = nil
            self.surfaces[idx].loaded = true
            self.surfaces[idx].window.orderBack(nil)
            self.syncAllVisibility()
        }
    }

    private func unavailable(_ webView: WKWebView, navigation: WKNavigation? = nil) {
        guard let idx = surfaces.firstIndex(where: { $0.webView === webView }),
              navigation == nil || surfaces[idx].navigation === navigation else { return }
        surfaces[idx].navigation = nil
        surfaces[idx].loaded = false
        surfaces[idx].window.orderOut(nil)
        scheduleRetryIfNeeded()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        unavailable(webView, navigation: navigation)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        unavailable(webView, navigation: navigation)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        unavailable(webView)
    }
}
