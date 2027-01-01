// The status item monitors the local service and the agent roster independently.
// Command-click or right-click opens chat directly. The popover keeps a stable
// SwiftUI tree so polling does not replace the focused control.

import AppKit
import SwiftUI
import WakieKit

@MainActor
final class MenuBarController: NSObject, ObservableObject {
    static let shared = MenuBarController()

    let wakie = WakieController(host: "Lisa")
    private var statusItem: NSStatusItem?
    private var timer: Timer?
    private var popover: NSPopover?
    private var bringToFront: (() -> Void)?

    /// Last applied state, used to skip redundant button updates.
    /// `lastOffline` starts as nil to force the first applyState call
    /// to actually re-apply the icon (the install() code shows a
    /// neutral colored icon synchronously and we want refreshOnce to
    /// switch to desaturated-if-offline once it completes).
    private var lastLabel = ""
    private var lastOffline: Bool? = nil

    @Published private(set) var snapshot = MenuSnapshot()
    @Published private(set) var desktopWallpaperActive = RoomDesktopController.shared.isEnabled
    private var delegation: NSWindowController?

    func install(broughtToFront: @escaping () -> Void) {
        guard statusItem == nil else { return }
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let button = item.button {
            // Order matters: set title + imagePosition FIRST so the
            // status item sizes itself for both, then assign the image.
            // (Setting image first sometimes leaves AppKit with a stale
            // layout that doesn't allocate space for the title slot.)
            button.imagePosition = .imageLeading
            button.title = ""  // empty until first poll — avoids ghost "○" with no icon
            button.toolTip = workspaceText("Checking this Mac…")
            button.target = self
            button.action = #selector(handleClick)
            button.sendAction(on: [.leftMouseUp, .rightMouseUp])
            self.bringToFront = broughtToFront
            // Start with the COLORED icon (assume online optimistically).
            // refreshOnce will switch to desaturated within ~4s if the
            // backend really isn't running.
            applyIcon(button: button, offline: false)
        }
        statusItem = item
        wakie.onStatusChange = { [weak self] in self?.applyState() }
        wakie.onShowControls = { [weak self] in self?.popover?.close() }
        wakie.activate()
        NotificationCenter.default.addObserver(
            self, selector: #selector(backendStatusChanged),
            name: BackendController.statusChanged, object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(desktopStateChanged),
            name: RoomDesktopController.stateChanged, object: nil)
        desktopWallpaperActive = RoomDesktopController.shared.isEnabled
        start()
    }

    func uninstall() {
        wakie.onStatusChange = nil
        wakie.onShowControls = nil
        wakie.deactivate()
        NotificationCenter.default.removeObserver(self, name: BackendController.statusChanged, object: nil)
        NotificationCenter.default.removeObserver(self, name: RoomDesktopController.stateChanged, object: nil)
        lastLabel = ""
        lastOffline = nil
        timer?.invalidate()
        timer = nil
        popover?.close()
        popover = nil
        if let item = statusItem {
            NSStatusBar.system.removeStatusItem(item)
        }
        statusItem = nil
        snapshot = MenuSnapshot()
        delegation?.close()
        delegation = nil
        bringToFront = nil
    }

    // MARK: - Polling

    private func start() {
        Task { await refreshOnce() }
        timer = Timer.scheduledTimer(withTimeInterval: 10.0, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.refreshOnce() }
        }
    }

    private func refreshOnce() async {
        guard statusItem != nil else { return }
        let id = snapshot.begin()
        let pingURL = URL(string: "http://localhost:5757/api/island/ping")!
        let sessURL = URL(string: "http://localhost:5757/api/agents/sessions")!
        let cfg = URLRequest.CachePolicy.reloadIgnoringLocalCacheData

        async let pingResult: MenuPing? = await Self.fetch(MenuPing.self, url: pingURL, cachePolicy: cfg)
        async let sessResult: MenuSessions? = await Self.fetch(MenuSessions.self, url: sessURL, cachePolicy: cfg)

        let (ping, roster) = await (pingResult, sessResult)
        guard snapshot.receive(id, ping: ping, sessions: roster?.sessions) else { return }
        wakie.setHostWorking(snapshot.localWork, at: snapshot.updatedAt ?? .distantPast)
        applyState()
    }

    private static func fetch<T: Decodable>(_: T.Type, url: URL, cachePolicy: URLRequest.CachePolicy) async -> T? {
        let req = URLRequest(url: url, cachePolicy: cachePolicy, timeoutInterval: 4)
        do {
            let (data, resp) = try await URLSession.shared.data(for: req)
            guard let http = resp as? HTTPURLResponse, http.statusCode == 200 else { return nil }
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            return nil
        }
    }

    // MARK: - State → label

    private func applyState() {
        guard let button = statusItem?.button else { return }
        let state = snapshot.summary
        let offline = state == .offline
        let (label, tooltip): (String, String)
        switch state {
        case .checking:
            label = ""
            tooltip = workspaceText("Checking this Mac…")
        case .offline:
            label = " ○"
            tooltip = workspaceText("Local service offline")
        case .stale:
            label = " ⚠︎"
            tooltip = workspaceText("Couldn’t update the agent list. Current activity is unknown.")
        case .idle:
            label = ""
            tooltip = workspaceText("No active agents")
        case .working(let n):
            label = " ▷ \(n)"
            tooltip = workspaceFormat("Working: %ld", n)
        case .waiting(let n):
            label = " ▶︎ \(n)"
            tooltip = workspaceFormat("Waiting for you: %ld", n)
        case .error(let n):
            label = " ✕ \(n)"
            tooltip = workspaceFormat("Errors: %ld", n)
        }
        let statusLabel = wakie.isActive ? label + " ☀︎" : label
        if statusLabel != lastLabel {
            button.title = statusLabel
            lastLabel = statusLabel
        }
        if lastOffline != offline {
            applyIcon(button: button, offline: offline)
            lastOffline = offline
        }
        let summary = "Lisa · " + tooltip + (wakie.isActive ? " · Wakie · " + wakie.awakeLabel : "")
        button.toolTip = summary
        button.setAccessibilityLabel(summary)
    }

    /// Look up the bundled Lisa face PNG and stamp it on the status button.
    /// Desaturate when offline so users get an at-a-glance "she's asleep"
    /// signal without needing to read the label.
    private func applyIcon(button: NSStatusBarButton, offline: Bool) {
        guard let path = Bundle.main.path(forResource: "MenuBarIcon", ofType: "png") else {
            FileHandle.standardError.write(
                Data("[lisa-menubar] MenuBarIcon.png NOT FOUND in bundle (Bundle.main.resourcePath=\(Bundle.main.resourcePath ?? "<nil>"))\n".utf8)
            )
            return
        }
        guard let img = NSImage(contentsOfFile: path) else {
            FileHandle.standardError.write(
                Data("[lisa-menubar] NSImage(contentsOfFile:) returned nil for \(path)\n".utf8)
            )
            return
        }
        FileHandle.standardError.write(
            Data("[lisa-menubar] loaded icon \(path) (offline=\(offline))\n".utf8)
        )
        // 18pt is the conventional menu bar icon height; AppKit picks the
        // underlying 36px pixels for retina.
        img.size = NSSize(width: 18, height: 18)
        let source = offline ? (Self.desaturate(img) ?? img) : img
        // Clip the image itself, not the status button: the session count
        // beside the avatar must remain visible. AppKit renders this drawing
        // at the display's scale so the circular edge stays smooth on Retina.
        let icon = NSImage(size: img.size, flipped: false) { bounds in
            NSGraphicsContext.saveGraphicsState()
            defer { NSGraphicsContext.restoreGraphicsState() }
            NSBezierPath(ovalIn: bounds).addClip()
            source.draw(in: bounds, from: .zero, operation: .sourceOver, fraction: 1)
            return true
        }
        // Keep the mascot's colors instead of AppKit's template tint.
        icon.isTemplate = false
        button.image = icon
    }

    /// Convert a colored NSImage to grayscale using CoreImage. Falls back
    /// to nil on any error, letting the caller use the original image.
    private static func desaturate(_ image: NSImage) -> NSImage? {
        guard let tiff = image.tiffRepresentation,
              let bitmap = NSBitmapImageRep(data: tiff),
              let cg = bitmap.cgImage else { return nil }
        let ci = CIImage(cgImage: cg)
        guard let filter = CIFilter(name: "CIColorControls") else { return nil }
        filter.setValue(ci, forKey: kCIInputImageKey)
        filter.setValue(0, forKey: kCIInputSaturationKey)
        filter.setValue(-0.15, forKey: kCIInputBrightnessKey)
        guard let out = filter.outputImage,
              let cgOut = CIContext().createCGImage(out, from: out.extent) else { return nil }
        let result = NSImage(cgImage: cgOut, size: image.size)
        return result
    }

    // MARK: - Click handling

    @objc private func handleClick() {
        let event = NSApp.currentEvent
        let isRightClick = event?.type == .rightMouseUp
        let isCmdClick = event?.modifierFlags.contains(.command) == true
        if isRightClick || isCmdClick {
            // Power-user path: jump straight to the window.
            bringToFront?()
            return
        }
        togglePopover()
    }

    private func togglePopover() {
        if let p = popover, p.isShown {
            p.close()
            return
        }
        guard let button = statusItem?.button else { return }
        let p = popover ?? makePopover()
        p.show(relativeTo: button.bounds, of: button, preferredEdge: .minY)
        popover = p
    }

    private func makePopover() -> NSPopover {
        let popover = NSPopover()
        popover.behavior = .transient
        let content = NSHostingController(rootView: AgentMenu(controller: self))
        content.sizingOptions = [.preferredContentSize, .intrinsicContentSize]
        popover.contentViewController = content
        popover.contentSize = content.view.fittingSize
        return popover
    }

    func resizePopover(_ size: CGSize) {
        // Resize in place when a poll adds or removes rows. Replacing the
        // hosting controller here would reset keyboard focus on every tick.
        if let popover, popover.contentSize != size { popover.contentSize = size }
    }

    @objc private func backendStatusChanged() {
        Task { await refreshOnce() }
    }

    @objc private func desktopStateChanged() {
        desktopWallpaperActive = RoomDesktopController.shared.isEnabled
    }

    func handle(_ action: AgentMenuContent.Action) {
        switch action {
        case .refresh:
            if !snapshot.refreshing { Task { await refreshOnce() } }
        case .setup:
            popover?.performClose(nil)
            BackendSetupController.shared.presentFromMenu()
        case .start:
            BackendController.shared.start()
            objectWillChange.send()
        case .chat:
            popover?.close()
            bringToFront?()
        case .pair:
            popover?.close()
            RemoteDevicesWindow.shared.show()
        case .delegate:
            popover?.close()
            showDelegate()
        case .room:
            popover?.close()
            let bring = bringToFront
            RoomWindowController.shared.show { bring?() }
        case .desktopWallpaper:
            RoomDesktopController.shared.toggle()
            desktopWallpaperActive = RoomDesktopController.shared.isEnabled
        }
    }

    private func showDelegate() {
        if let window = delegation?.window, window.isVisible || window.isMiniaturized {
            if window.isMiniaturized { window.deminiaturize(nil) }
            window.makeKeyAndOrderFront(nil)
            return
        }
        let model = DelegationModel()
        let window = cloudWindow(title: workspaceText("Delegate a task"), height: 635)
        window.delegate = model
        window.contentView = NSHostingView(rootView: DelegateTaskView(model: model, finish: { [weak self, weak window] in
            guard let self, let window, self.delegation?.window === window else { return }
            window.close()
            self.delegation = nil
            if self.popover?.isShown != true { self.togglePopover() }
            Task { await self.refreshOnce() }
        }))
        delegation = NSWindowController(window: window)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
}
