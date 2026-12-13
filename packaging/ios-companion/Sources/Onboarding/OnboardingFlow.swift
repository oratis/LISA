import SwiftUI
import AuthenticationServices

/// First-run guided flow: carries a brand-new user from "app installed, nothing
/// configured" → "paired and in the app" (docs/PLAN_IOS_ONBOARDING_v1.0.md, M1).
/// Presented as a `.fullScreenCover` over RootView when `app.showOnboarding`.
///
/// Verification is provisional. Only the explicit final action saves a profile.
struct OnboardingFlow: View {
    @EnvironmentObject var app: AppState

    @State private var step: OnboardingStep = .welcome
    @State private var method: InstallMethod = .app
    @State private var installing = false
    private var steps: [OnboardingStep] { installing ? OnboardingStep.dotted : OnboardingStep.direct }
    // The presented item owns its mode; a separate Boolean sheet can capture
    // the old default mode when selection and presentation change together.
    // A cancelled sign-in can finish after a second sheet opens in the same mode.
    private struct ManualEntry: Identifiable {
        let id = UUID()
        let mode: ConnectionMode
    }
    @State private var manualEntry: ManualEntry?
    @State private var scanNote: String?
    @State private var rescanToken = 0
    @State private var candidate: ServerConfig?
    @State private var destination: ConnectionMode = .mac
    @State private var attempt = 0
    @State private var verified: ConnectionSwitch?
    @State private var saveFailed = false
    @State private var verifying = false
    @State private var outcome: VerifyOutcome?

    var body: some View {
        ZStack {
            Theme.bgDeep.ignoresSafeArea()
            content.frame(maxWidth: step == .scan ? .infinity : Theme.readingWidth)
        }
        .preferredColorScheme(app.preferredScheme)
        .tint(Theme.accent)
        .sheet(item: $manualEntry) { entry in
            OnboardingManualEntry(mode: entry.mode) { candidate in
                guard manualEntry?.id == entry.id else { return }
                manualEntry = nil
                connect(candidate, to: entry.mode)
            }
            .environmentObject(app)
        }
    }

    @ViewBuilder private var content: some View {
        switch step {
        case .welcome: welcomeScreen
        case .install: installScreen
        case .start:   startScreen
        case .pair:    pairScreen
        case .scan:    scanScreen
        case .connect: connectScreen
        }
    }

    // ── navigation ──────────────────────────────────────────────
    private func go(_ s: OnboardingStep) { withAnimation(.easeInOut(duration: 0.2)) { step = s } }
    private func skip() { app.finishOnboarding(paired: false) }
    private func openManual(_ m: ConnectionMode) { manualEntry = ManualEntry(mode: m) }

    // ── 0 · Welcome ─────────────────────────────────────────────
    private var welcomeScreen: some View {
        VStack(spacing: 0) {
            OnboardingTopBar(step: nil, onSkip: skip)
            ScrollableCenter {
                VStack(spacing: 18) {
                    RoomScene(interior: .sunroom, mood: "idle")
                        .aspectRatio(1.44, contentMode: .fit)
                        .clipShape(RoundedRectangle(cornerRadius: Theme.cardRadius))
                    Text("Hi, I’m Lisa").font(Theme.title(.largeTitle)).foregroundStyle(Theme.text)
                    Text("Plan your day, draft a reply or turn an idea into a plan.")
                        .font(.body).foregroundStyle(Theme.secondary).multilineTextAlignment(.center)
                    VStack(spacing: 0) {
                        OnboardingChoice(symbol: "icloud", title: "Use LISA Cloud",
                                         subtitle: "Sign in. Chats stay in the cloud.") {
                            openManual(.cloud)
                        }.accessibilityIdentifier("setup.cloud")
                        Divider()
                        OnboardingChoice(symbol: "laptopcomputer", title: "Connect my Mac",
                                         subtitle: "Scan a code. Chats stay on that Mac.") {
                            method = .app
                            installing = false
                            go(.pair)
                        }.accessibilityIdentifier("setup.mac")
                    }
                    .padding(.horizontal, 16).consoleCard(padding: 0)
                    Label("Chats stay separate. Your AI provider may receive messages. You’ll be asked before the first send.",
                          systemImage: "checkmark.shield")
                        .font(.footnote).foregroundStyle(Theme.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.horizontal, 22).padding(.vertical, 18)
                .frame(maxWidth: 440)
            }
        }
    }

    // ── 2 · Install on your Mac ─────────────────────────────────
    private var installScreen: some View {
        VStack(spacing: 0) {
            OnboardingTopBar(step: .install, back: { installing = false; method = .app; go(.pair) }, onSkip: skip)
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    OnboardingTitle(title: "Install LISA on your Mac",
                                    subtitle: "Pick whichever you prefer — you only do this once.")
                    Picker("Install method", selection: $method) {
                        ForEach(InstallMethod.allCases) { m in Text(LocalizedStringKey(m.label)).tag(m) }
                    }
                    .pickerStyle(.segmented)
                    .padding(.horizontal, 24)

                    if let cmd = method.installCommand {
                        CopyCommandRow(command: cmd)
                        Text("Paste it into Terminal on your Mac and press return.")
                            .font(.caption).foregroundStyle(Theme.tertiary).padding(.horizontal, 24)
                    } else if let url = method.downloadURL {
                        Link(destination: url) {
                            HStack(spacing: 8) {
                                Image(systemName: "arrow.down.circle.fill")
                                Text("Download Lisa-Suite.dmg")
                            }
                            .font(.headline).foregroundStyle(Theme.accent)
                            .frame(maxWidth: .infinity).padding(.vertical, 14)
                            .background(Theme.card, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
                            .overlay(RoundedRectangle(cornerRadius: Theme.cardRadius).strokeBorder(Theme.border, lineWidth: Theme.hairline))
                        }
                        .padding(.horizontal, 24)
                        Text("Open the .dmg and drag Lisa to Applications.")
                            .font(.caption).foregroundStyle(Theme.tertiary).padding(.horizontal, 24)
                    }
                }
                .padding(.vertical, 24)
            }
            VStack { OnboardingPrimaryButton(title: "It's installed →") { go(.start) } }
                .padding(.bottom, 24)
        }
    }

    // ── 3 · Start LISA (reachably) ──────────────────────────────
    private var startScreen: some View {
        VStack(spacing: 0) {
            OnboardingTopBar(step: .start, back: { go(.install) }, onSkip: skip)
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    OnboardingTitle(title: "Start Lisa", subtitle: method.startHint)
                    if let serve = method.serveCommand {
                        CopyCommandRow(command: serve)
                        Label("Keep this iPhone on the same Wi-Fi as your Mac.",
                              systemImage: "wifi")
                            .font(.caption).foregroundStyle(Theme.tertiary).padding(.horizontal, 24)
                    } else {
                        Label("Keep this iPhone on the same Wi-Fi as your Mac.",
                              systemImage: "wifi")
                            .font(.subheadline).foregroundStyle(Theme.secondary).padding(.horizontal, 24)
                    }
                }
                .padding(.vertical, 24)
            }
            VStack { OnboardingPrimaryButton(title: "It's running →") { go(.pair) } }
                .padding(.bottom, 24)
        }
    }

    // ── 4 · Show the pairing QR ─────────────────────────────────
    private var pairScreen: some View {
        VStack(spacing: 0) {
            OnboardingTopBar(step: .pair, steps: steps, back: { go(installing ? .start : .welcome) }, onSkip: skip)
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(spacing: 12) {
                        Image(systemName: "qrcode.viewfinder").font(.system(size: 96, weight: .light))
                            .foregroundStyle(Theme.accent)
                        Text("Only scan a code from your own Mac.")
                            .font(.footnote).foregroundStyle(Theme.secondary)
                    }
                    .padding(.vertical, 28).padding(.horizontal, 12).frame(maxWidth: .infinity)
                    .background(Theme.sage, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
                    .padding(.horizontal, 24)
                    if method == .app {
                        OnboardingTitle(title: "Open the pairing code on your Mac",
                            subtitle: "In Lisa’s menu on your Mac, choose Connect Pocket (or Connect Lisa Pocket…). Open Connection settings → Pair with a local QR code… and scan the code on the same Wi-Fi or Tailscale network.")
                        DisclosureGroup {
                            CopyCommandRow(command: pairCommand)
                        } label: { Text("Using the terminal?") }
                        .padding(.horizontal, 24)
                    } else {
                        OnboardingTitle(title: "Pair this iPhone",
                                        subtitle: "Keep Lisa running. Run this command in a new terminal window on your Mac to show the QR code.")
                        CopyCommandRow(command: pairCommand)
                    }
                    Button {
                        installing = true
                        go(.install)
                    } label: {
                        HStack {
                            Text("Need to install Lisa?")
                            Spacer()
                            Image(systemName: "chevron.right").font(.caption.bold())
                        }.frame(minHeight: 44).consoleCard(padding: 10)
                    }.buttonStyle(.plain).foregroundStyle(Theme.accent)
                        .padding(.horizontal, 24).accessibilityIdentifier("setup.install")
                }
                .padding(.vertical, 14)
            }
            VStack(spacing: 8) {
                OnboardingPrimaryButton(title: "Scan the QR") { scanNote = nil; go(.scan) }
                    .accessibilityIdentifier("setup.scan")
                OnboardingSecondaryButton(title: "Paste link / enter manually") { openManual(.mac) }
            }
            .padding(.bottom, 24)
        }
    }

    // ── 5 · Scan ────────────────────────────────────────────────
    private var scanScreen: some View {
        ZStack {
            QRScannerView(
                onScan: { value in
                    guard step == .scan, manualEntry == nil else { return }   // ignore decodes while the manual sheet is up (A11)
                    if let candidate = AppState.parsePairing(value) { connect(candidate, to: .mac) }
                    // Stay on the scanner and let them re-aim instead of yanking
                    // them into a form for a momentary mis-scan (A10/A11).
                    else { scanNote = String(localized: "That isn't a LISA pairing code — line it up and try again."); rescanToken += 1 }
                },
                onError: { reason in scanNote = reason; openManual(.mac) },
                rescanToken: rescanToken
            )
            .ignoresSafeArea()
            // A camera preview is an empty rectangle to VoiceOver; announce that
            // it's live and where to aim, and let the note below update it (D7).
            .accessibilityElement()
            .accessibilityLabel("Camera is live")
            .accessibilityValue(scanNote ?? "Point at the QR code Lisa shows on your Mac.")
            .accessibilityHint("Scanning happens automatically. Use Paste link to type the code instead.")
            .accessibilityAddTraits(.updatesFrequently)
            VStack {
                OnboardingTopBar(step: .scan, steps: steps, back: { go(.pair) }, onSkip: skip)
                    .background(
                        LinearGradient(colors: [.black.opacity(0.55), .clear], startPoint: .top, endPoint: .bottom)
                            .ignoresSafeArea(edges: .top)
                    )   // scrim so "Not now" reads over a bright camera scene (C5)
                Spacer()
                VStack(spacing: 12) {
                    if let scanNote {
                        Text(scanNote).font(.caption).foregroundStyle(.white)
                            .padding(8).background(.ultraThinMaterial, in: Capsule())
                    } else {
                        Text("Point at the QR code Lisa shows on your Mac.")
                            .font(.subheadline).foregroundStyle(.white)
                            .padding(10).background(.ultraThinMaterial, in: Capsule())
                    }
                    Button("Paste link / enter manually") { openManual(.mac) }
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16).padding(.vertical, 10)
                        .frame(minHeight: 44)
                        .background(.ultraThinMaterial, in: Capsule())
                        .accessibilityHint("Opens a form to paste the pairing link")
                }
                .padding(.bottom, 32)
            }
        }
    }

    // ── 6 · Connecting → Connected ──────────────────────────────
    private var connectScreen: some View {
        VStack(spacing: 0) {
            OnboardingTopBar(step: destination == .cloud ? nil : .connect, steps: steps, onSkip: skip)
            ScrollableCenter {
              Group {
                if verifying {
                    VStack(spacing: 16) {
                        ProgressView().tint(Theme.accent).scaleEffect(1.4)
                        Text("Connecting to Lisa…").font(.headline).foregroundStyle(Theme.text)
                    }
                } else if let verified {
                    VStack(spacing: 16) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 64)).foregroundStyle(Theme.green)
                        Text("Connection verified").font(.title2.weight(.bold)).foregroundStyle(Theme.text)
                        if verified.requiresDraftConfirmation {
                            Text("Chats and memory stay separate. Switching will discard your unsent draft.")
                                .multilineTextAlignment(.center).foregroundStyle(Theme.secondary)
                        }
                        if saveFailed {
                            Text("Couldn’t switch connections. Check your settings and try again.")
                                .multilineTextAlignment(.center).foregroundStyle(Theme.danger)
                        }
                    }
                } else if let outcome {
                    failureView(outcome)
                }
              }
            }
            footer
                .padding(.bottom, 24)
        }
        .task(id: attempt) { await verify() }
    }

    @ViewBuilder private var footer: some View {
        if let verified {
            if verified.requiresDraftConfirmation {
                OnboardingPrimaryButton(title: "Stay and keep draft", action: skip)
                    .accessibilityIdentifier("connection.stay")
                OnboardingSecondaryButton(title: "Discard draft and switch") {
                    finish(verified, discardDraft: true)
                }.accessibilityIdentifier("connection.confirm")
            } else {
                OnboardingPrimaryButton(title: "Enter") { finish(verified, discardDraft: false) }
            }
        } else if !verifying, let outcome {
            // Outcome-specific recovery: a rejected token re-scans, an unreachable
            // Mac retries (see VerifyOutcome.recovery).
            let cloud = destination == .cloud
            let actions = cloud ? outcome.cloudRecovery : outcome.recovery
            VStack(spacing: 8) {
                if let primary = actions.first {
                    OnboardingPrimaryButton(title: primary.label) { perform(primary) }
                }
                ForEach(Array(actions.dropFirst()), id: \.self) { action in
                    OnboardingSecondaryButton(title: action.label) { perform(action) }
                }
                // A cloud sign-in never went through the Mac pairing screens.
                OnboardingSecondaryButton(title: "Back") { go(cloud ? .welcome : .pair) }
            }
        }
    }

    private func perform(_ action: RecoveryAction) {
        switch action {
        case .retry:  attempt += 1
        case .rescan: scanNote = nil; go(.scan)
        case .manual: openManual(.mac)
        case .signInAgain: openManual(.cloud)
        }
    }

    @ViewBuilder private func failureView(_ o: VerifyOutcome) -> some View {
        let cloud = destination == .cloud
        let (icon, title, desc): (String, String, String) = {
            if cloud {
                switch o {
                case .unauthorized:
                    return ("lock.trianglebadge.exclamationmark", "Sign-in didn't stick",
                            "LISA Cloud rejected the new session. Sign in again.")
                case .serverError(let code):
                    return ("exclamationmark.triangle", "LISA Cloud returned an error",
                            String(localized: "LISA Cloud answered with HTTP \(code). Try again in a moment."))
                case .unreachable, .ok:
                    return ("wifi.exclamationmark", "Can't reach LISA Cloud",
                            "Check that this iPhone is online, then try again.")
                }
            }
            switch o {
            case .unauthorized:
                return ("lock.trianglebadge.exclamationmark",
                        "Pairing was rejected",
                        "On your Mac, open Connect Pocket (or Connect Lisa Pocket…) → Connection settings → Pair with a local QR code… or run `lisa pair` again. Scan the new code.")
            case .serverError(let code):
                return ("exclamationmark.triangle",
                        "Your Mac returned an error",
                        String(localized: "LISA answered with HTTP \(code). Make sure it's up to date, then try again."))
            case .unreachable, .ok:
                return ("wifi.exclamationmark",
                        "Can't reach your Mac",
                        "Rejoin the same Wi-Fi or Tailscale network as your Mac. Check that Lisa is running and permits incoming connections.")
            }
        }()
        VStack(spacing: 14) {
            Image(systemName: icon).font(.system(size: 52)).foregroundStyle(Theme.waiting)
            Text(LocalizedStringKey(title)).font(.title3.weight(.bold)).foregroundStyle(Theme.text)
            Text(LocalizedStringKey(desc)).font(.subheadline).foregroundStyle(Theme.secondary)
                .multilineTextAlignment(.center).padding(.horizontal, 28)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func connect(_ config: ServerConfig, to mode: ConnectionMode) {
        candidate = config
        destination = mode
        saveFailed = false
        verified = nil
        outcome = nil
        verifying = true
        attempt += 1
        go(.connect)
    }

    @MainActor private func verify() async {
        guard let candidate else { return }
        verifying = true
        outcome = nil
        let result = await app.verifyPairing(candidate, for: destination)
        guard !Task.isCancelled, app.showOnboarding, step == .connect else { return }
        verifying = false
        switch result {
        case .verified(let change):
            verified = change
            Haptics.success()
        case .failed(let failure):
            outcome = failure
            Haptics.warning()
        case .cancelled:
            go(.welcome)
        }
    }

    private func finish(_ change: ConnectionSwitch, discardDraft: Bool) {
        guard app.commitPairing(change, discardDraft: discardDraft) else { saveFailed = true; return }
        app.finishOnboarding(paired: true)
    }
}

/// Paste / manual-entry fallback for both data planes. Mac: a `lisa-pair://` or
/// `http://host:port/?token=` link, or host/port/token fields. Cloud:
/// **Sign in with Apple** against a LISA Cloud instance (M4 — the server verifies
/// the Apple identity token and hands back the session token; see
/// src/web/cloudAuth.ts), or paste an `https://…/?token=` URL directly.
struct OnboardingManualEntry: View {
    @EnvironmentObject var app: AppState
    let mode: ConnectionMode
    let onPaired: (ServerConfig) -> Void
    @Environment(\.dismiss) private var dismiss

    @State private var pasteText = ""
    @State private var host = ""
    @State private var portText = "5757"
    @State private var token = ""
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                if mode == .cloud { cloudSections } else { macSections }

                if let error {
                    Section { Text(error).font(.caption).foregroundStyle(Theme.danger) }
                }
            }
            .consoleBackground()
            .navigationTitle(mode == .cloud ? "Connect to LISA Cloud" : "Enter pairing details")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            }
        }
        .preferredColorScheme(app.preferredScheme)
    }

    // ── Cloud: the shared account sign-in form (SIWA / email / advanced token
    // link) — same component Settings uses, so the flows can't drift (B1).
    @ViewBuilder private var cloudSections: some View {
        CloudSignInForm(onCredential: finish)
            .environmentObject(app)
    }

    // ── Mac: paste a pairing link, or enter host/port/token ──
    @ViewBuilder private var macSections: some View {
        Section {
            TextField("lisa-pair://… or http://host:port/?token=", text: $pasteText)
                .autocorrectionDisabled().textInputAutocapitalization(.never).keyboardType(.URL)
            Button("Apply") { apply(pasteText) }
                .disabled(pasteText.isEmpty)
        } header: {
            Text("Paste pairing link")
        } footer: {
            Text("Run `lisa pair` on your Mac and copy the link it prints.")
        }

        Section("Or enter manually") {
            TextField("Host (IP or tailnet name)", text: $host)
                .autocorrectionDisabled().textInputAutocapitalization(.never)
            TextField("Port", text: $portText).keyboardType(.numberPad)
            SecureField("Device token", text: $token)
            Button("Connect") {
                finish(ServerConfig(host: host.trimmed, port: Int(portText) ?? 5757, token: token))
            }
            .disabled(host.trimmed.isEmpty || token.trimmed.isEmpty)
        }
    }

    private func apply(_ raw: String) {
        if let candidate = AppState.parsePairing(raw) { finish(candidate) }
        else { error = String(localized: "Couldn't read that pairing link.") }
    }
    private func finish(_ candidate: ServerConfig) { onPaired(candidate) }
}
