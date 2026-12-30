//
//  PreferencesController.swift
//  Lisa
//
//  The Settings window (⌘,). A small native panel for app-level toggles —
//  the Lisa Island switch, Lisa Room Desktop Wallpaper, and the (opt-in)
//  Screen Advisor. The Screen Advisor state lives server-side
//  (~/.lisa/screen-advisor.json via the backend), so this panel GETs it to
//  populate the controls and POSTs on change.
//

import AppKit
import Foundation

@MainActor
final class PreferencesController: NSObject, NSWindowDelegate {
    static let shared = PreferencesController()
    private override init() { super.init() }

    private var window: NSWindow?
    private var islandCheckbox: NSButton?
    private var resetButton: NSButton?
    private var desktopCheckbox: NSButton?
    private var displaysPopup: NSPopUpButton?
    private var framingPopup: NSPopUpButton?
    private var screenCheckbox: NSButton?
    private var intervalField: NSTextField?
    private var intervalStepper: NSStepper?
    private var screenCaption: NSTextField?
    private var observingDesktop = false

    /// The local backend the Mac app talks to (same port used elsewhere).
    private let baseURL = "http://localhost:5757"

    func show() {
        if window == nil { build() }
        if !observingDesktop {
            observingDesktop = true
            NotificationCenter.default.addObserver(
                self,
                selector: #selector(desktopStateChanged),
                name: RoomDesktopController.stateChanged,
                object: nil
            )
        }
        syncControls()
        fetchScreenAdvisorConfig()   // pull server truth into the controls
        window?.center()
        window?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    // MARK: - Build

    private func build() {
        let win = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 460, height: 500),
            styleMask: [.titled, .closable],
            backing: .buffered,
            defer: false
        )
        win.title = "Lisa Settings"
        win.isReleasedWhenClosed = false
        win.delegate = self

        let content = NSView(frame: win.contentLayoutRect)
        content.autoresizingMask = [.width, .height]

        // ── Lisa Island ────────────────────────────────────────────────
        let header = label("Lisa Island", size: 13, bold: true)
        header.frame = NSRect(x: 24, y: 460, width: 412, height: 20)
        content.addSubview(header)

        let checkbox = NSButton(checkboxWithTitle: "Show Lisa Island (notch pill)",
                                target: self, action: #selector(toggleIsland(_:)))
        checkbox.frame = NSRect(x: 22, y: 432, width: 412, height: 22)
        content.addSubview(checkbox)
        islandCheckbox = checkbox

        let caption = label("A small floating pill by the menu bar / notch that shows Lisa's mood and your agents' activity.",
                            size: 11, bold: false)
        caption.textColor = .secondaryLabelColor
        caption.frame = NSRect(x: 42, y: 396, width: 394, height: 32)
        wrap(caption)
        content.addSubview(caption)

        let reset = NSButton(title: "Reset Island Position",
                             target: self, action: #selector(resetPosition(_:)))
        reset.bezelStyle = .rounded
        reset.frame = NSRect(x: 22, y: 364, width: 200, height: 28)
        content.addSubview(reset)
        resetButton = reset

        // divider 1
        let line1 = NSBox(frame: NSRect(x: 22, y: 348, width: 416, height: 1))
        line1.boxType = .separator
        content.addSubview(line1)

        // ── Lisa Room Desktop Wallpaper ────────────────────────────────
        let roomHeader = label(workspaceText("Lisa Room Desktop"), size: 13, bold: true)
        roomHeader.frame = NSRect(x: 24, y: 318, width: 412, height: 20)
        content.addSubview(roomHeader)

        let dCheck = NSButton(checkboxWithTitle: workspaceText("Set Room as Desktop Wallpaper"),
                              target: self, action: #selector(toggleDesktopWallpaper(_:)))
        dCheck.frame = NSRect(x: 22, y: 290, width: 412, height: 22)
        content.addSubview(dCheck)
        desktopCheckbox = dCheck

        let dispLbl = label(workspaceText("Displays"), size: 12, bold: false)
        dispLbl.frame = NSRect(x: 42, y: 260, width: 70, height: 20)
        content.addSubview(dispLbl)

        let dispPop = NSPopUpButton(frame: NSRect(x: 116, y: 256, width: 150, height: 26), pullsDown: false)
        dispPop.addItems(withTitles: [workspaceText("Primary Display"), workspaceText("All Displays")])
        dispPop.target = self
        dispPop.action = #selector(displaysChanged(_:))
        content.addSubview(dispPop)
        displaysPopup = dispPop

        let fitLbl = label(workspaceText("Framing"), size: 12, bold: false)
        fitLbl.frame = NSRect(x: 276, y: 260, width: 58, height: 20)
        content.addSubview(fitLbl)

        let fitPop = NSPopUpButton(frame: NSRect(x: 336, y: 256, width: 102, height: 26), pullsDown: false)
        fitPop.addItems(withTitles: [workspaceText("Balanced"), workspaceText("Fill Screen")])
        fitPop.target = self
        fitPop.action = #selector(framingChanged(_:))
        content.addSubview(fitPop)
        framingPopup = fitPop

        let roomCaption = label(
            workspaceText("Places Lisa's live Room behind desktop icons with click-through. Outfit, mood, and lighting sync automatically and pause when covered or on Low Power Mode."),
            size: 11, bold: false
        )
        roomCaption.textColor = .secondaryLabelColor
        roomCaption.frame = NSRect(x: 42, y: 204, width: 394, height: 46)
        wrap(roomCaption)
        content.addSubview(roomCaption)

        // divider 2
        let line2 = NSBox(frame: NSRect(x: 22, y: 190, width: 416, height: 1))
        line2.boxType = .separator
        content.addSubview(line2)

        // ── Screen Advisor ─────────────────────────────────────────────
        let saHeader = label("Screen Advisor", size: 13, bold: true)
        saHeader.frame = NSRect(x: 24, y: 160, width: 412, height: 20)
        content.addSubview(saHeader)

        let saCheck = NSButton(checkboxWithTitle: "Suggest next steps from my screen",
                               target: self, action: #selector(screenAdvisorChanged(_:)))
        saCheck.frame = NSRect(x: 22, y: 132, width: 412, height: 22)
        content.addSubview(saCheck)
        screenCheckbox = saCheck

        let everyLbl = label("Every", size: 12, bold: false)
        everyLbl.frame = NSRect(x: 42, y: 104, width: 44, height: 20)
        content.addSubview(everyLbl)

        let field = NSTextField(frame: NSRect(x: 88, y: 102, width: 48, height: 22))
        field.alignment = .right
        field.integerValue = 10
        field.target = self
        field.action = #selector(screenAdvisorChanged(_:))
        content.addSubview(field)
        intervalField = field

        let stepper = NSStepper(frame: NSRect(x: 138, y: 101, width: 19, height: 25))
        stepper.minValue = 2
        stepper.maxValue = 240
        stepper.increment = 1
        stepper.integerValue = 10
        stepper.valueWraps = false
        stepper.target = self
        stepper.action = #selector(stepperChanged(_:))
        content.addSubview(stepper)
        intervalStepper = stepper

        let minsLbl = label("minutes", size: 12, bold: false)
        minsLbl.frame = NSRect(x: 162, y: 104, width: 80, height: 20)
        content.addSubview(minsLbl)

        let saCaption = label("Lisa periodically screenshots your screen and suggests one next coding step in the island. Privacy: off by default; the image is used only for that suggestion and never stored. Requires the Lisa backend running (macOS only).",
                              size: 11, bold: false)
        saCaption.textColor = .secondaryLabelColor
        saCaption.frame = NSRect(x: 42, y: 20, width: 394, height: 72)
        wrap(saCaption)
        content.addSubview(saCaption)
        screenCaption = saCaption

        win.contentView = content
        window = win
    }

    private func label(_ text: String, size: CGFloat, bold: Bool) -> NSTextField {
        let l = NSTextField(labelWithString: text)
        l.font = bold ? .boldSystemFont(ofSize: size) : .systemFont(ofSize: size)
        return l
    }

    private func wrap(_ field: NSTextField) {
        (field.cell as? NSTextFieldCell)?.wraps = true
        field.lineBreakMode = .byWordWrapping
    }

    // MARK: - State

    private func syncControls() {
        let on = IslandController.shared.isEnabled
        islandCheckbox?.state = on ? .on : .off
        resetButton?.isEnabled = on

        let desktop = RoomDesktopController.shared
        desktopCheckbox?.state = desktop.isEnabled ? .on : .off
        displaysPopup?.selectItem(at: desktop.displayScope == .all ? 1 : 0)
        framingPopup?.selectItem(at: desktop.framing == .fill ? 1 : 0)
        displaysPopup?.isEnabled = desktop.isEnabled
        framingPopup?.isEnabled = desktop.isEnabled
    }

    @objc private func desktopStateChanged() {
        syncControls()
    }

    /// Reflect server config into the Screen Advisor controls.
    private func applyScreenConfig(enabled: Bool, interval: Int, supported: Bool) {
        screenCheckbox?.state = enabled ? .on : .off
        screenCheckbox?.isEnabled = supported
        intervalField?.integerValue = interval
        intervalStepper?.integerValue = interval
        let editable = supported && enabled
        intervalField?.isEnabled = editable
        intervalStepper?.isEnabled = editable
        if !supported {
            screenCaption?.stringValue = "Screen Advisor is macOS-only and needs the Lisa backend running."
        }
    }

    // MARK: - Actions

    @objc private func toggleIsland(_ sender: NSButton) {
        IslandController.shared.setEnabled(sender.state == .on)
        syncControls()
    }

    @objc private func resetPosition(_ sender: Any?) {
        IslandController.shared.resetPosition()
    }

    @objc private func toggleDesktopWallpaper(_ sender: NSButton) {
        RoomDesktopController.shared.setEnabled(sender.state == .on)
        syncControls()
    }

    @objc private func displaysChanged(_ sender: NSPopUpButton) {
        RoomDesktopController.shared.setDisplayScope(sender.indexOfSelectedItem == 1 ? .all : .primary)
    }

    @objc private func framingChanged(_ sender: NSPopUpButton) {
        RoomDesktopController.shared.setFraming(sender.indexOfSelectedItem == 1 ? .fill : .balanced)
    }

    @objc private func stepperChanged(_ sender: NSStepper) {
        intervalField?.integerValue = sender.integerValue
        postScreenAdvisorConfig()
    }

    @objc private func screenAdvisorChanged(_ sender: Any?) {
        var minutes = intervalField?.integerValue ?? 10
        if minutes < 2 { minutes = 2 }
        if minutes > 240 { minutes = 240 }
        intervalField?.integerValue = minutes
        intervalStepper?.integerValue = minutes
        let enabled = screenCheckbox?.state == .on
        intervalField?.isEnabled = enabled
        intervalStepper?.isEnabled = enabled
        postScreenAdvisorConfig()
    }

    // MARK: - Server sync

    private func fetchScreenAdvisorConfig() {
        guard let url = URL(string: "\(baseURL)/api/screen-advisor/config") else { return }
        URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
            guard let data,
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            else { return }
            let enabled = obj["enabled"] as? Bool ?? false
            let interval = obj["intervalMinutes"] as? Int ?? 10
            let supported = obj["supported"] as? Bool ?? true
            Task { @MainActor [weak self] in
                self?.applyScreenConfig(enabled: enabled, interval: interval, supported: supported)
            }
        }.resume()
    }

    private func postScreenAdvisorConfig() {
        guard let url = URL(string: "\(baseURL)/api/screen-advisor/config") else { return }
        let enabled = screenCheckbox?.state == .on
        let interval = intervalField?.integerValue ?? 10
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let body: [String: Any] = ["enabled": enabled, "intervalMinutes": interval]
        req.httpBody = try? JSONSerialization.data(withJSONObject: body)
        URLSession.shared.dataTask(with: req) { [weak self] data, _, _ in
            guard let data,
                  let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            else { return }
            let en = obj["enabled"] as? Bool ?? enabled
            let iv = obj["intervalMinutes"] as? Int ?? interval
            let supported = obj["supported"] as? Bool ?? true
            Task { @MainActor [weak self] in
                self?.applyScreenConfig(enabled: en, interval: iv, supported: supported)
            }
        }.resume()
    }
}
