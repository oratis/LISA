import SwiftUI
import AuthenticationServices

struct SettingsView: View {
    @EnvironmentObject var app: AppState
    @State private var host = ""
    @State private var portText = "5757"
    @State private var token = ""
    @State private var pairText = ""
    @State private var policy: ControlPolicy?
    @State private var ntfyTopic = ""
    @State private var ntfyServer = ""
    @State private var transport: PushTransport = .ntfy
    @State private var prefs = PushPrefs()
    /// What the Mac says it will actually publish to (GET /api/push/list).
    @State private var pushSubs: [PushSubscriptionDTO] = []
    @State private var pushLoaded = false
    @State private var testBusy = false
    @State private var testStatus = ""
    @State private var status = ""
    @State private var showScanner = false
    @State private var showUnpairConfirm = false
    @State private var scannedLink: String?
    @State private var candidate: ServerConfig?
    @State private var signInID = UUID()
    private var connectBusy: Bool { candidate != nil }

    /// Which sends the current permission covers, in the sheet's own words.
    private var aiConsentScope: String {
        switch (app.aiConsent.isGranted(for: .chat), app.aiConsent.isGranted(for: .delegation)) {
        case (true, true): return "chat and agent tasks"
        case (false, true): return "agent tasks"
        default: return "chat"
        }
    }

    var body: some View {
        Group {
            Form {
                Section {
                    Picker("Connect to", selection: Binding(
                        get: { app.connectionMode },
                        set: { app.requestSwitch(to: $0) })) {
                        ForEach(ConnectionMode.allCases) { m in Text(LocalizedStringKey(m.label)).tag(m) }
                    }
                    .pickerStyle(.segmented)
                } footer: {
                    Text(app.connectionMode == .mac
                         ? "Run Lisa on your Mac. Your configured AI provider may process messages."
                         : "Use hosted LISA Cloud — no Mac needed.")
                }

                Section {
                    Button { app.presentOnboarding() } label: {
                        Label("Set up / re-pair…", systemImage: "wand.and.stars")
                    }
                } footer: {
                    Text("Sign in to LISA Cloud or connect your own Mac. Each connection is saved separately.")
                }

                Section {
                    NavigationLink { MacConnectionsView() } label: {
                        Label("Connect your Mac", systemImage: "desktopcomputer")
                    }
                    if let target = app.config.remoteMac {
                        LabeledContent(target.name, value: app.remoteRoute)
                        if let problem = app.remoteRouteProblem, let shown = problem.display {
                            // Why it isn't connecting, instead of "Connecting…" forever (#494).
                            Label(shown.message, systemImage: problem.icon)
                                .font(.footnote).foregroundStyle(Theme.waiting)
                        }
                    }
                } footer: {
                    Text("Use the same LISA account on both devices. After approval on your Mac, local and cloud connections switch automatically.")
                }

                if connectBusy {
                    Section { ProgressView("Connecting to Lisa…") }
                }

                if app.connectionMode == .mac && app.config.remoteMac == nil {
                    Section("Pair from QR / URL") {
                        Button {
                            showScanner = true
                        } label: {
                            Label("Scan QR code", systemImage: "qrcode.viewfinder")
                        }
                        TextField("lisa-pair://… or http://host:port/?token=", text: $pairText)
                            .autocorrectionDisabled()
                            .textInputAutocapitalization(.never)
                            .keyboardType(.URL)
                        Button("Apply pairing") { apply(pairText) }
                            .disabled(pairText.isEmpty)
                        Text("In Lisa’s menu on your Mac, choose Connect Pocket (or Connect Lisa Pocket…). Open Connection settings → Pair with a local QR code… and scan the code on the same Wi-Fi or Tailscale network.")
                            .font(.caption).foregroundStyle(.secondary)
                    }.disabled(connectBusy)
                    Section {
                        DisclosureGroup("Manual connection") {
                            LabeledContent("Host") {
                                TextField("IP or tailnet name", text: $host)
                                    .autocorrectionDisabled().textInputAutocapitalization(.never)
                                    .multilineTextAlignment(.trailing)
                            }
                            LabeledContent("Port") {
                                TextField("Port", text: $portText)
                                    .keyboardType(.numberPad).multilineTextAlignment(.trailing)
                            }
                            LabeledContent("Device token") {
                                SecureField("Device token", text: $token).multilineTextAlignment(.trailing)
                            }
                            Button("Save") {
                                candidate = ServerConfig(host: host.trimmed, port: Int(portText) ?? 5757,
                                                         token: token, scheme: app.config.scheme)
                            }
                            .disabled(host.trimmed.isEmpty || token.trimmed.isEmpty)
                        }
                    }.disabled(connectBusy)
                } else if app.connectionMode == .cloud {
                    // Cloud data plane: LISA accounts are the primary flow (B1) —
                    // signed-in card when we have an account session, the shared
                    // sign-in form (SIWA / email / advanced token link) otherwise.
                    if app.account?.signedIn == true {
                        AccountCard()
                    } else if app.accountUnavailable && app.config.isConfigured {
                        // Unknown is not signed out: keep Sign out / Delete reachable
                        // once LISA Cloud answers again (#492).
                        Section("LISA account") {
                            Label("Couldn't reach LISA Cloud to load your account.", systemImage: "wifi.exclamationmark")
                                .font(.footnote).foregroundStyle(Theme.waiting)
                            Button("Try again") { Task { await app.refreshAccount() } }
                        }
                    } else {
                        CloudSignInForm { [signInID] credential in
                            guard signInID == self.signInID else { return }
                            candidate = credential
                        }.disabled(connectBusy)
                    }
                }

                Section {
                    Text(app.aiConsent.isGranted
                         ? "Allowed for \(aiConsentScope) on this connection: " + app.aiConsent.recipients.joined(separator: ", ")
                         : "Permission is required before sending your next message or agent task to AI services.")
                        .font(.footnote)
                    Button("Withdraw AI consent") {
                        app.withdrawAIConsent()
                        app.notify("AI permission withdrawn. Your next message or task will ask again.")
                    }
                    Link("Privacy policy", destination: URL(string: "https://meetlisa.ai/privacy")!)
                } header: {
                    Text("AI data sharing")
                } footer: {
                    Text("Stops an active chat or agent request and asks again before future messages and agent tasks from this app. Data already sent cannot be recalled. Agents already running on your Mac keep running; cancel them from Agents. This does not delete your history or change automations you configured on your Mac.")
                }

                if app.connectionMode == .mac {
                Section("Notifications") {
                    Picker("Deliver via", selection: $transport) {
                        ForEach(PushTransport.allCases) { t in Text(t.label).tag(t) }
                    }
                    .pickerStyle(.segmented)
                    .accessibilityLabel("Notification transport")

                    if transport == .ntfy {
                        TextField("ntfy topic", text: $ntfyTopic)
                            .autocorrectionDisabled()
                            .textInputAutocapitalization(.never)
                            .accessibilityHint("Anyone who knows this topic can read your alerts — make it hard to guess")
                        TextField("ntfy server (optional)", text: $ntfyServer)
                            .autocorrectionDisabled()
                            .textInputAutocapitalization(.never)
                            .keyboardType(.URL)
                    }

                    // The honest line: built from GET /api/push/list, never from
                    // "we sent a register request" (the UX-12 dead end).
                    Text(PushSettings.stateLine(transport: transport, subs: pushSubs, loaded: pushLoaded,
                                                apnsToken: app.apnsToken, ntfyTopic: ntfyTopic))
                        .font(.caption).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)

                    if transport == .apns {
                        Button("Enable push notifications") {
                            Task { await app.enablePush(prefs: prefs); await loadPush() }
                        }
                        if !app.pushStatus.isEmpty {
                            Text(app.pushStatus).font(.caption).foregroundStyle(.secondary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    } else {
                        Button("Register") {
                            Task { @MainActor in
                                do {
                                    _ = try await app.client.pushRegister(
                                        kind: "ntfy", target: ntfyTopic.trimmed,
                                        server: ntfyServer.trimmed.isEmpty ? nil : ntfyServer.trimmed,
                                        prefs: prefs)
                                    saveNtfyDefaults()
                                    app.notify("Your Mac will publish to “\(ntfyTopic.trimmed)”.")
                                    await loadPush()
                                } catch {
                                    app.notify((error as? LocalizedError)?.errorDescription ?? "Couldn't register push.", ok: false)
                                }
                            }
                        }
                        .disabled(ntfyTopic.trimmed.isEmpty)

                        // A real end-to-end check: publishing to an ntfy topic is
                        // an unauthenticated POST, so the phone can prove the topic
                        // + the ntfy app work without involving the Mac at all.
                        // There is no equivalent for APNs — the server exposes no
                        // test endpoint and Apple delivery can't be triggered from
                        // the device — so the button is honestly ntfy-only.
                        Button("Send a test notification") { Task { await sendTestNotification() } }
                            .disabled(ntfyTopic.trimmed.isEmpty || testBusy)
                        if !testStatus.isEmpty {
                            Text(testStatus).font(.caption).foregroundStyle(.secondary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }

                Section("Notify me about") {
                    Toggle("Agent done", isOn: $prefs.done)
                    Toggle("Agent error", isOn: $prefs.error)
                    Toggle("Needs permission", isOn: $prefs.permission)
                    Toggle("While-away notes", isOn: $prefs.idle)   // was mislabeled "Reve notes" (B11)
                    Toggle("Advisor tips", isOn: $prefs.advisor)    // was hardcoded, never exposed (B11)
                    Toggle("Mail digest + alerts", isOn: $prefs.mail)
                    Toggle("Daily feeds brief", isOn: $prefs.brief)  // server had it; the app never showed it
                    if let sub = registeredSub {
                        // Flipping a switch used to do nothing until you happened
                        // to re-register. Say so, and give it a button.
                        if PushSettings.hasUnsavedPrefs(local: prefs, registered: sub.prefs) {
                            Button("Save preferences") {
                                Task { @MainActor in
                                    do {
                                        try await app.client.pushSetPrefs(id: sub.id, prefs: prefs)
                                        app.notify("Preferences saved.")
                                        await loadPush()
                                    } catch {
                                        app.notify((error as? LocalizedError)?.errorDescription ?? "Couldn't save preferences.", ok: false)
                                    }
                                }
                            }
                            Text("Unsaved — these apply once you tap Save preferences.")
                                .font(.caption).foregroundStyle(Theme.waiting)
                        } else {
                            Text("In sync with your Mac.").font(.caption).foregroundStyle(.secondary)
                        }
                    } else {
                        Text("These apply when you register a destination above.")
                            .font(.caption).foregroundStyle(.secondary)
                    }
                }

                Section("Remote-control policy (set on the Mac)") {
                    if let p = policy {
                        LabeledContent("Control own agents", value: p.remoteControl ? "allowed" : "blocked")
                        LabeledContent("Adopt external sessions", value: p.remoteAdoptExternal ? "allowed" : "blocked")
                    } else {
                        Text("—").foregroundStyle(.secondary)
                    }
                    Text("Change these on the Mac (localhost only).").font(.caption).foregroundStyle(.secondary)
                }

                }

                ExpressionSettingsSection()

                Section("Appearance") {
                    Picker("Theme", selection: Binding(
                        get: { app.appearance },
                        set: { app.setAppearance($0) })) {
                        Text("System").tag("auto")
                        Text("Light · Calm").tag("calm")
                        Text("Dark · Nebula").tag("nebula")
                    }
                    Text("Follow your device automatically, or choose a look.")
                        .font(.caption).foregroundStyle(.secondary)
                }

                if app.connectionMode == .mac {
                Section("Autonomy") {
                    Toggle("Proactive mode", isOn: Binding(
                        get: { app.proactiveEnabled },
                        set: { app.setProactive($0) }))
                        .tint(Theme.green)
                        .disabled(app.proactiveBusy || !app.proactiveAvailable)
                    Text(app.proactiveAvailable
                         ? "When on, Lisa reflects and pursues her desires while you're away (idle + heartbeat). Off means she only acts when you talk to her."
                         : "This Mac doesn't expose autonomy control yet — update Lisa to toggle it from here.")
                        .font(.caption).foregroundStyle(.secondary)
                }

                Section("Privacy") {
                    NavigationLink { DevicesView() } label: { Label("Paired devices", systemImage: "iphone.gen3") }
                    // Sense (ambient-signal consent) — a privacy control, so it
                    // lives in Settings now rather than its own tab (review P4/H1).
                    NavigationLink { SenseView() } label: { Label("Sense (consent)", systemImage: "sensor.tag.radiowaves.forward") }
                }

                }

                Section("About and data") {
                    NavigationLink { ConnectionDiagnosticsView() } label: {
                        Label("Connection diagnostics", systemImage: "stethoscope")
                    }
                    NavigationLink { AssistantPrivacyView() } label: {
                        Label("AI and your data", systemImage: "hand.raised")
                    }
                    Link("Privacy policy", destination: URL(string: "https://meetlisa.ai/privacy")!)
                    Link("Support", destination: URL(string: "https://meetlisa.ai/support")!)
                }

                Section("Security") {
                    Toggle("Require Face ID / passcode", isOn: Binding(
                        get: { app.biometricLockEnabled },
                        set: { app.setBiometricLock($0) }))
                    Text("Locks the app behind biometrics — the device token grants full control of your Mac's agents.")
                        .font(.caption).foregroundStyle(.secondary)
                }

                if app.connectionMode == .mac {
                Section("Disconnect") {
                    Button("Unpair this Mac", role: .destructive) { showUnpairConfirm = true }
                        .disabled(!app.config.isConfigured)
                    Text("Removes the saved connection + device token from this iPhone. Your Mac and its data are untouched — pair again any time.")
                        .font(.caption).foregroundStyle(.secondary)
                }

                }

                // "Inspect Lisa" (Soul/Memory/Skills/Tools) moved to the Lisa home
                // tab — it's content about who Lisa is, not a setting (review H3).

                if !status.isEmpty {
                    Section { Text(status).font(.caption).foregroundStyle(.secondary) }
                }
            }
            .scrollDismissesKeyboard(.interactively)
            .consoleBackground()
            .navigationTitle("Settings")
            .onAppear(perform: syncFromConfig)
            .task(id: app.config) {
                await app.refreshAccount()
                if app.connectionMode == .mac {
                    policy = try? await app.client.controlPolicy()
                    await app.loadProactive()
                    await loadPush()
                }
            }
            .onChange(of: transport) { _, _ in adoptRegisteredPrefs() }
            .task(id: candidate) {
                guard let candidate else { return }
                await verifyAndReport(candidate)
            }
            .onDisappear { candidate = nil; signInID = UUID() }
            .sheet(isPresented: $showScanner, onDismiss: {
                // Wait for the scanner to close before presenting any draft decision.
                if let scannedLink { apply(scannedLink); self.scannedLink = nil }
            }) {
                QRScanSheet(onScanned: { scannedLink = $0 }, onError: { status = $0 })
            }
            .confirmationDialog("Unpair this Mac?", isPresented: $showUnpairConfirm, titleVisibility: .visible) {
                Button(app.chatDraft.trimmed.isEmpty ? "Unpair" : "Discard draft and unpair", role: .destructive) {
                    if app.unpairMac() {
                        syncFromConfig()
                        status = "Unpaired — the device token was removed from this iPhone."
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Removes the connection + device token from this iPhone. Your Mac is untouched.")
            }
        }
    }

    func syncFromConfig() {
        host = app.config.host
        portText = String(app.config.port)
        token = app.config.token ?? ""
        let d = UserDefaults.standard
        // The topic used to live only in @State — leave Settings and it was gone,
        // so the section couldn't tell you what your Mac was publishing to.
        if ntfyTopic.isEmpty { ntfyTopic = d.string(forKey: "lisa.ntfy.topic") ?? "" }
        if ntfyServer.isEmpty { ntfyServer = d.string(forKey: "lisa.ntfy.server") ?? "" }
        if let saved = d.string(forKey: "lisa.push.transport"), let t = PushTransport(rawValue: saved) {
            transport = t
        }
    }

    private func saveNtfyDefaults() {
        let d = UserDefaults.standard
        d.set(ntfyTopic.trimmed, forKey: "lisa.ntfy.topic")
        d.set(ntfyServer.trimmed, forKey: "lisa.ntfy.server")
        d.set(transport.rawValue, forKey: "lisa.push.transport")
    }

    /// The destination this screen is currently talking about, as the Mac has it.
    private var registeredSub: PushSubscriptionDTO? {
        PushSettings.current(pushSubs, transport: transport,
                             target: transport == .apns ? (app.apnsToken ?? "") : ntfyTopic.trimmed)
    }

    private func loadPush() async {
        guard app.config.isConfigured else { pushLoaded = true; return }
        pushSubs = (try? await app.client.pushList()) ?? []
        pushLoaded = true
        // Adopt a topic we've never seen locally, so a phone that was set up on
        // another device (or reinstalled) shows the truth instead of a blank field.
        if ntfyTopic.trimmed.isEmpty, let n = pushSubs.first(where: { $0.transport == .ntfy }) {
            ntfyTopic = n.target
            ntfyServer = n.server ?? ""
        }
        adoptRegisteredPrefs()
    }

    /// Start the toggles from what the Mac stored, so "unsaved" means a real edit.
    private func adoptRegisteredPrefs() {
        if let p = registeredSub?.prefs { prefs = p }
        app.pushPrefs = prefs
        saveNtfyDefaults()
    }

    private func sendTestNotification() async {
        testBusy = true
        defer { testBusy = false }
        testStatus = "Sending…"
        saveNtfyDefaults()
        switch await NtfyTester.send(server: ntfyServer.trimmed.isEmpty ? nil : ntfyServer.trimmed,
                                     topic: ntfyTopic.trimmed) {
        case .sent:
            testStatus = "Sent. It should appear in the ntfy app within a few seconds — if it doesn't, you're not subscribed to that topic there."
        case .badTopic:
            testStatus = "That topic isn't usable as a URL — try letters, digits, - and _."
        case .rejected(let code):
            testStatus = "The ntfy server refused it (HTTP \(code)). A self-hosted server may need auth, which Lisa Pocket doesn't send."
        case .unreachable(let why):
            testStatus = "Couldn't reach the ntfy server: \(why)"
        }
    }

    private func apply(_ raw: String) {
        guard let parsed = AppState.parsePairing(raw) else {
            pairText = raw
            status = String(localized: "Couldn't read that pairing link.")
            app.notify(status, ok: false)
            return
        }
        candidate = parsed
    }

    private func verifyAndReport(_ candidate: ServerConfig) async {
        let mode = app.connectionMode
        status = ""
        let result = await app.verifyPairing(candidate, for: mode)
        guard !Task.isCancelled else { return }
        self.candidate = nil
        switch result {
        case .cancelled:
            return
        case .verified(let change):
            app.requestPairing(change)
        case .failed(let failure):
            switch failure {
            case .unauthorized:
                status = mode == .cloud
                    ? String(localized: "LISA Cloud rejected the new session. Sign in again.")
                    : String(localized: "On your Mac, open Connect Pocket (or Connect Lisa Pocket…) → Connection settings → Pair with a local QR code… or run `lisa pair` again. Scan the new code.")
            case .serverError(let code):
                status = mode == .cloud
                    ? String(localized: "LISA Cloud answered with HTTP \(code). Try again in a moment.")
                    : String(localized: "LISA answered with HTTP \(code). Make sure it's up to date, then try again.")
            case .unreachable:
                status = mode == .cloud
                    ? String(localized: "Can't reach LISA Cloud")
                    : String(localized: "Rejoin the same Wi-Fi or Tailscale network as your Mac. Check that Lisa is running and permits incoming connections.")
            case .ok:
                return
            }
            app.notify(status, ok: false)
        }
    }
}

/// The scanner presented as a sheet: a viewfinder plus a Cancel button. Fires at
/// most one outcome, then dismisses itself (which flips the parent's binding back).
private struct QRScanSheet: View {
    let onScanned: (String) -> Void
    let onError: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var finished = false

    var body: some View {
        NavigationStack {
            QRScannerView(
                onScan: { value in finish { onScanned(value) } },
                onError: { reason in finish { onError(reason) } }
            )
            .ignoresSafeArea()
            .overlay(alignment: .bottom) {
                Text("Point at the QR code Lisa shows on your Mac.")
                    .font(.caption)
                    .padding(8)
                    .background(.ultraThinMaterial, in: Capsule())
                    .padding(.bottom, 24)
            }
            .navigationTitle("Scan to pair")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
            }
        }
    }

    /// Run the outcome once (the camera can fire repeatedly), then dismiss.
    private func finish(_ action: () -> Void) {
        guard !finished else { return }
        finished = true
        action()
        dismiss()
    }
}
