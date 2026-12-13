import Foundation
import SwiftUI
import UIKit
import UserNotifications
import LocalAuthentication
import WidgetKit
import Network
import AuthenticationServices

/// A roster session a deep-link wants to open (agent + sessionId).
struct PendingNav: Equatable { var agent: String; var id: String }

/// Where a `lisapocket://` deep-link points.
enum DeepLinkRoute: Equatable {
    case ignore                              // not our scheme
    case roster                              // lisapocket://roster (or unknown host)
    case session(agent: String, id: String)  // lisapocket://session?agent=&id=
}

/// Which data plane the app talks to — your own Mac, or hosted LISA Cloud.
/// One identity, two data planes (see docs/PLAN_IDENTITY_v1.0.md).
enum ConnectionMode: String, CaseIterable, Identifiable {
    case mac, cloud
    var id: String { rawValue }
    var label: String { self == .mac ? "My Mac" : "LISA Cloud" }
}

/// Only explicit switches leave the current connection. A stale sheet cannot
/// discard a newer draft or change the destination after a profile change.
struct ConnectionSwitch: Identifiable {
    let id = UUID()
    let source: ServerConfig
    let sourceMode: ConnectionMode
    let profileMode: ConnectionMode
    // Renewing a Cloud credential can end on the relay Mac. Draft confirmation
    // and the switch sheet must describe the connection that will actually open.
    fileprivate var relayReturn: RemoteMacTarget?
    var destination: ConnectionMode { relayReturn == nil ? profileMode : .mac }
    let savedMacID: String?
    let draft: String
    fileprivate var pairing: ServerConfig?
    var hasDraft: Bool { !draft.trimmed.isEmpty }

    var requiresDraftConfirmation: Bool {
        guard hasDraft, let pairing else { return hasDraft }
        if sourceMode != destination { return true }
        if source == pairing { return false }
        // Refreshing the same account can restore its own draft.
        return destination != .cloud || SignInDraft(draft, for: source)?.matches(pairing) != true
    }
}

enum PairingResult {
    case verified(ConnectionSwitch)
    case failed(VerifyOutcome)
    case cancelled
}

/// A sign-in recovery is narrower than a device switch. Resume only for the
/// original account on the same server and (when applicable) the same Mac.
struct SignInDraft {
    let text: String
    let uid: String
    let origin: String
    let remoteMac: RemoteMacTarget?

    init?(_ text: String, for config: ServerConfig) {
        guard !text.trimmed.isEmpty,
              let uid = config.remoteMac?.accountUID ?? SessionToken.claims(config.token)?.uid,
              let origin = config.remoteMac?.cloudOrigin ?? config.baseURL?.absoluteString else { return nil }
        self.text = text
        self.uid = uid
        self.origin = origin
        self.remoteMac = config.remoteMac
    }

    func matches(_ config: ServerConfig) -> Bool {
        let target = SignInDraft(text, for: config)
        return uid == target?.uid && origin == target?.origin && remoteMac == target?.remoteMac
    }
}

@MainActor
final class AppState: ObservableObject {
    private let profiles: ConnectionProfiles
    @Published private(set) var savedMacProfiles: [SavedMacProfile] = []
    @Published var expressionPreferences = ExpressionPreferences()
    @Published var chatDraft = ""
    @Published var pendingSwitch: ConnectionSwitch?
    @Published var aiConsent = AISharingConsent()
    @Published var showAppleRevocationHelp = false
    /// Retained at app scope so withdrawal also stops a chat on an inactive tab.
    var cancelActiveChat: (() -> Void)?

    func withdrawAIConsent() {
        aiConsent.revoke()
        cancelActiveChat?()
        cancelActiveChat = nil
    }

    /// Where the recipient list comes from. Tests substitute a fixed list.
    var loadAIDisclosure: (LisaClient) async throws -> LisaClient.AuthConfig.DataProcessing? = {
        try await $0.aiDisclosure()
    }

    /// The check in front of every send of user text to AI — Chat and the Agents
    /// tab alike (App Review 5.1.2(i)). Reads the connected server's recipients
    /// and compares them with the session consent for `purpose`. Nothing is sent
    /// here; `AISharingGate` runs the send only on `.allowed`, or after the user
    /// allows an `.ask`.
    func checkAISharing(_ text: String, purpose: AISharingPurpose) async -> AISharingCheck {
        let expected = config
        let generation = aiConsent.generation
        let disclosure = try? await loadAIDisclosure(client)
        guard config == expected, aiConsent.generation == generation, !Task.isCancelled else { return .stale }
        guard let disclosure, disclosure.version == 1, !disclosure.recipients.isEmpty else {
            notify("Couldn't load AI provider information. Retry, or update your LISA server before sending.", ok: false)
            return .unavailable
        }
        let request = AISharingRequest(server: expected, recipients: disclosure.recipients,
                                       purpose: purpose, generation: generation, text: text)
        return allowsAISharing(request) ? .allowed(request) : .ask(request)
    }

    /// True while the session consent still covers exactly this request.
    func allowsAISharing(_ request: AISharingRequest) -> Bool {
        request.server == config
            && aiConsent.allows(server: request.server, recipients: request.recipients, purpose: request.purpose)
    }

    /// The consent sheet's Allow. The sheet enables it only after both the
    /// sharing and the 18-or-older toggles are on. Fails if the connection
    /// changed or consent was withdrawn since the sheet opened.
    func grantAISharing(_ request: AISharingRequest) -> Bool {
        guard request.server == config else { return false }
        return aiConsent.grant(server: request.server, recipients: request.recipients,
                               purpose: request.purpose, isAdult: true, generation: request.generation)
    }
    @Published var config: ServerConfig
    @Published private(set) var client: LisaClient
    /// User's chosen data plane (My Mac vs LISA Cloud). Persisted; UX-only for now —
    /// the transport is the same scheme-aware ServerConfig either way.
    @Published var connectionMode: ConnectionMode
    /// Tab selection: Room (0), Chat (1), My Mac (2).
    @Published var selectedTab = 0
    @Published var roomPath: [RoomDestination] = []

    func openRoomSettings() {
        roomPath = [.settings]
        selectedTab = 0
    }
    /// Set by a `lisapocket://session?…` deep-link; RosterView consumes + clears it.
    @Published var pendingSession: PendingNav?
    /// Optional Face ID / passcode gate over the app (token grants full control).
    @Published var biometricLockEnabled: Bool
    @Published var locked: Bool
    /// Appearance: "nebula" (dark, default) · "calm" (light) · "auto" (system).
    /// Mirrors the web shell's theme pair (PLAN_UI_SESSION_SHELL_v1.1 F7).
    @Published var appearance: String
    /// Last APNs registration outcome, shown in Settings.
    @Published var pushStatus = ""
    /// The device token iOS handed us, once it has. nil means Apple never issued
    /// one here (the Simulator, or notifications denied) — Settings says so
    /// instead of implying push is live.
    @Published var apnsToken: String?
    /// The event toggles the user last chose, so an APNs registration carries the
    /// same preferences the ntfy path would (they used to be hardcoded defaults).
    var pushPrefs = PushPrefs()
    /// Drives the first-run onboarding cover (docs/PLAN_IOS_ONBOARDING_v1.0.md).
    @Published var showOnboarding = false
    /// Transient toast for action feedback (so a failed control/mutation — now
    /// that A1 surfaces non-2xx — lands visibly instead of in a buried status row).
    @Published var toast: ToastMessage?
    private var toastClear: Task<Void, Never>?
    /// True when the active network path is cellular with no Wi-Fi — so a paired
    /// LAN IP is definitely unreachable. Drives the "you've left your Mac's Wi-Fi"
    /// banner (docs/PLAN_IOS_REACHABILITY_v1.0.md R3).
    @Published var onCellular = false
    @Published var remoteRoute = "Connecting…"
    /// Why the account-paired Mac can't be reached right now, if it can't (#494).
    @Published var remoteRouteProblem: ConnectionProblem?
    /// The LISA account session was rejected: show "Sign in again" (#484).
    @Published var sessionExpired = false
    /// `/api/auth/me` couldn't be reached, so the account state is unknown —
    /// distinct from "signed out" (#492).
    @Published var accountUnavailable = false
    /// Set when a re-sign-in started from a relay-connected Mac, so a successful
    /// sign-in returns there; the chat draft waits across the switch.
    private var signInReturnsToMac = false
    private var draftAwaitingSignIn: SignInDraft?
    private let pathMonitor = NWPathMonitor()

    /// Fire a haptic + show a brief toast. Use `ok: false` for failures.
    func notify(_ text: String, ok: Bool = true) {
        ok ? Haptics.success() : Haptics.warning()
        withAnimation { toast = ToastMessage(text: text, ok: ok) }
        toastClear?.cancel()
        toastClear = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 2_600_000_000)
            if !Task.isCancelled { withAnimation { toast = nil } }
        }
    }

    init(profiles: ConnectionProfiles = ConnectionProfiles()) {
        let d = UserDefaults.standard
        self.profiles = profiles
        let mode = profiles.activeMode
        var cfg = profiles.load(mode)
        #if DEBUG
        // Dev/screenshot hook: launch pre-paired via `LISA_DEV_PAIR=host|port|token|scheme`
        // (e.g. simctl --setenv) so populated screens can be captured without driving
        // the onboarding UI. DEBUG-only — never in a release build.
        if let dev = ProcessInfo.processInfo.environment["LISA_DEV_PAIR"] {
            let p = dev.split(separator: "|").map(String.init)
            if p.count >= 3 {
                cfg = ServerConfig(host: p[0], port: Int(p[1]) ?? 5757, token: p[2], scheme: p.count > 3 ? p[3] : "http")
            }
        }
        if let t = ProcessInfo.processInfo.environment["LISA_DEV_TAB"], let n = Int(t) {
            if n == 3 { roomPath = [.settings] } else { selectedTab = n }
        }
        #endif
        self.config = cfg
        self.client = LisaClient(config: cfg)
        self.connectionMode = mode
        self.savedMacProfiles = profiles.savedMacs
        // Older builds let URLSession.shared keep a `lisa_token` cookie (#493).
        LisaClient.forgetCookies(for: cfg)
        self.appearance = d.string(forKey: "lisa.appearance") ?? "auto"
        let lockOn = d.bool(forKey: "lisa.biometricLock")
        self.biometricLockEnabled = lockOn
        self.locked = lockOn && cfg.isConfigured  // require unlock at launch when armed
        // Guided setup auto-opens for a brand-new (unpaired, never-onboarded) install.
        self.showOnboarding = !cfg.isConfigured && !d.bool(forKey: "lisa.onboarded")
        // The AppDelegate posts the APNs device token here once it arrives.
        NotificationCenter.default.addObserver(forName: .apnsToken, object: nil, queue: .main) { [weak self] note in
            let hex = note.object as? String
            Task { @MainActor in await self?.onApnsToken(hex) }
        }
        // A tapped push routes its lisapocket:// link through the deep-link handler.
        NotificationCenter.default.addObserver(forName: .apnsTapLink, object: nil, queue: .main) { [weak self] note in
            guard let link = note.object as? String, let url = URL(string: link) else { return }
            Task { @MainActor in self?.handleDeepLink(url) }
        }
        // Watch the network path so we can warn when a LAN pairing goes unreachable
        // (left the Mac's Wi-Fi → on cellular). Off the main actor; hops back to set.
        pathMonitor.pathUpdateHandler = { [weak self] path in
            let cell = path.status == .satisfied
                && path.usesInterfaceType(.cellular) && !path.usesInterfaceType(.wifi)
            NetworkPathState.cellularOnly = cell
            Task { @MainActor in
                guard let self else { return }
                if self.onCellular != cell { self.lanVerified = false; self.client.networkChanged() }
                self.onCellular = cell
            }
        }
        pathMonitor.start(queue: DispatchQueue(label: "ai.meetlisa.pathmonitor"))
        NotificationCenter.default.addObserver(forName: .lisaRemoteRoute, object: nil, queue: .main) { [weak self] note in
            let host = note.object as? String
            let route = note.userInfo?["route"] as? String
            let failure = note.userInfo?["error"] as? Error
            Task { @MainActor in
                guard let self, self.config.remoteMac?.id == host, let route else { return }
                self.remoteRoute = route
                self.remoteRouteProblem = failure.map { ConnectionProblem.classify($0, config: self.config) }
                if let failure { self.noteFailure(failure) }
            }
        }
        wireClient()
    }

    /// Hook the current client's session renewal into the saved profile.
    private func wireClient() {
        let mode = connectionMode
        let origin = config
        client.onSessionRenewed = { [weak self] token, previous in
            var expected = origin
            expected.token = previous
            Task { @MainActor in self?.adoptRenewedSession(token, replacing: expected, mode: mode) }
        }
    }

    // ── account session lifetime (#484) ──

    /// Keep a renewed session for the same account. Saves it without replacing
    /// `config`, which would rebuild every screen (RootView is keyed on it); the
    /// live client already uses it and the next launch loads it.
    func adoptRenewedSession(_ token: String, replacing expected: ServerConfig, mode: ConnectionMode) {
        guard profiles.renewSession(token, replacing: expected, for: mode) else { return }
        if connectionMode == mode && config.baseURL == expected.baseURL && config.remoteMac == nil {
            client.config.token = token
        }
    }

    /// Renew the saved LISA Cloud session once it's past half its life. The
    /// relay route never talks to the account origin directly, so it would
    /// otherwise expire 30 days after sign-in. Older servers answer 404: try later.
    func refreshCloudSessionIfNeeded() async {
        let saved = profiles.load(.cloud)
        guard saved.isConfigured, let claims = SessionToken.claims(saved.token),
              SessionToken.needsRenewal(claims) else { return }
        guard claims.expiresAt > Date() else {
            if connectionMode == .cloud || config.remoteMac != nil { noteSessionExpired() }
            return
        }
        do {
            let fresh = try await LisaClient(config: saved).refreshSession()
            guard SessionToken.claims(fresh.token)?.uid == claims.uid else { return }
            adoptRenewedSession(fresh.token, replacing: saved, mode: .cloud)
        } catch let error where error.httpStatus == 401 {
            guard profiles.load(.cloud) == saved else { return }
            if connectionMode == .cloud || config.remoteMac != nil { noteSessionExpired() }
        } catch {
            // Offline, or a server without /api/auth/refresh: try again next time.
        }
    }

    /// Every screen reports its failures here; a rejected account session turns
    /// into one "Sign in again" banner instead of a dozen dead-end errors.
    func noteFailure(_ error: Error) {
        if ConnectionProblem.classify(error, config: config) == .signInRequired { noteSessionExpired() }
    }

    func noteSessionExpired() {
        guard !sessionExpired else { return }
        sessionExpired = true
        if connectionMode == .cloud { account = LisaClient.AccountMe(signedIn: false) }
    }

    /// The banner's Sign in: open the LISA Cloud sign-in form, keeping the chat
    /// draft and (for a relay-connected Mac) the way back to that Mac.
    func beginSignInAgain() {
        if !signInReturnsToMac { stashDraftForSignIn(chatDraft) }
        if connectionMode == .mac && config.remoteMac != nil {
            signInReturnsToMac = true
            setConnectionMode(.cloud)
        }
        account = LisaClient.AccountMe(signedIn: false)
        openRoomSettings()
    }

    /// Chat hands over what was typed when the session expired; it comes back
    /// after the user signs in again.
    private func stashDraftForSignIn(_ text: String) {
        draftAwaitingSignIn = SignInDraft(text, for: config)
    }

    /// After any successful cloud sign-in.
    private func didSignIn() {
        sessionExpired = false
        if signInReturnsToMac {
            signInReturnsToMac = false
            if profiles.load(.mac).remoteMac != nil { setConnectionMode(.mac) }
        }
        if let draft = draftAwaitingSignIn {
            draftAwaitingSignIn = nil
            if draft.matches(config) { chatDraft = draft.text }
        }
    }

    // ── APNs registration (client half; delivery needs the Mac's APNs key) ──
    /// Ask iOS for permission + a device token, then hand it to the Mac. Carries
    /// the user's current toggles rather than silently registering the defaults.
    func enablePush(prefs: PushPrefs? = nil) async {
        if let prefs { pushPrefs = prefs }
        do {
            let granted = try await UNUserNotificationCenter.current()
                .requestAuthorization(options: [.alert, .sound, .badge])
            guard granted else { pushStatus = "Notifications are off for Lisa Pocket in iOS Settings."; return }
            UIApplication.shared.registerForRemoteNotifications()
            pushStatus = "Asking Apple for a device token…"
        } catch {
            pushStatus = error.localizedDescription
        }
    }

    private func onApnsToken(_ hex: String?) async {
        guard let hex, !hex.isEmpty else {
            apnsToken = nil
            pushStatus = "Apple didn't issue a token here — the Simulator never does. Use an ntfy topic instead."
            return
        }
        apnsToken = hex
        do {
            try await client.pushRegister(kind: "apns", target: hex, prefs: pushPrefs)
            // Deliberately NOT "push registered": the Mac stored the token, but
            // whether Apple ever delivers depends on LISA_APNS_* over there, which
            // /api/push/* doesn't report. Settings' state line says the rest.
            pushStatus = "Token sent to your Mac."
        } catch {
            pushStatus = (error as? LocalizedError)?.errorDescription ?? "\(error)"
        }
    }

    func requestSwitch(to destination: ConnectionMode, savedMacID: String? = nil) {
        guard destination != connectionMode || (savedMacID != nil && savedMacID != selectedMacProfileID) else { return }
        pendingSwitch = ConnectionSwitch(source: config, sourceMode: connectionMode, profileMode: destination,
                                         savedMacID: savedMacID, draft: chatDraft)
    }

    func confirmSwitch(_ change: ConnectionSwitch) {
        guard pendingSwitch?.id == change.id else { return }
        pendingSwitch = nil
        guard isCurrent(change) else { return }
        if change.pairing != nil {
            commitPairing(change, discardDraft: true)
            return
        }
        if let id = change.savedMacID {
            selectSavedMac(id)
        } else {
            setConnectionMode(change.destination)
            openRoomSettings()
        }
        draftAwaitingSignIn = nil
        signInReturnsToMac = false
    }

    private func setConnectionMode(_ m: ConnectionMode) {
        guard m != connectionMode else { return }
        profiles.activeMode = m
        connectionMode = m
        activate(profiles.load(m), modeChanged: true)
    }

    func switchToCloud() { requestSwitch(to: .cloud) }

    @Published private(set) var checkingLAN = false
    private var lanVerified = false
    func reconnectLAN() async {
        guard !checkingLAN, lanUnreachableOnCellular else { return }
        checkingLAN = true
        defer { checkingLAN = false }
        let original = client
        let result = await verifyConnection()
        guard !Task.isCancelled, original === client else { return }
        if result == .ok {
            lanVerified = true
            notify(String(localized: "Reconnected to your Mac. Nothing was sent."))
        } else {
            notify(result == .unauthorized
                   ? String(localized: "Pairing was rejected. Pair again in Settings.")
                   : String(localized: "Still offline. Rejoin your Mac’s Wi-Fi or use Tailscale."), ok: false)
        }
    }

    /// Paired to a home-Wi-Fi address but currently on cellular → that Mac is
    /// unreachable; surface the R3 banner.
    var lanUnreachableOnCellular: Bool {
        connectionMode == .mac && config.isConfigured && config.isPrivateLAN && onCellular && !lanVerified
    }

    /// Persist the appearance choice ("nebula" | "calm" | "auto").
    func setAppearance(_ value: String) {
        appearance = value
        UserDefaults.standard.set(value, forKey: "lisa.appearance")
    }

    /// The SwiftUI color scheme for the chosen appearance (nil = follow system).
    var preferredScheme: ColorScheme? {
        appearance == "calm" ? .light : appearance == "auto" ? nil : .dark
    }

    /// Replace the active transport and discard all state belonging to its predecessor.
    private func activate(_ cfg: ServerConfig, modeChanged: Bool = false) {
        guard modeChanged || cfg != config else { return }
        pendingSwitch = nil
        lanVerified = false
        client.invalidate()
        LisaClient.forgetCookies(for: config)
        remoteRoute = "Connecting…"
        remoteRouteProblem = nil
        accountUnavailable = false
        withdrawAIConsent()
        config = cfg
        client = LisaClient(config: cfg)
        wireClient()
        account = nil
        if roomPath != [.settings] { roomPath = [] }
        pendingSession = nil
        chatDraft = ""
        pushStatus = ""
        proactiveAvailable = false
        SharedStore.writeSnapshot(.empty)
        WidgetCenter.shared.reloadAllTimelines()
        LiveActivityController.endAll()
    }

    var savedCloudConfig: ServerConfig { profiles.load(.cloud) }

    var availableMacProfiles: [SavedMacProfile] {
        let cloud = savedCloudConfig
        return savedMacProfiles.filter { profile in
            guard let remote = profile.remoteMac else { return true }
            return SessionToken.claims(cloud.token)?.uid == remote.accountUID
                && cloud.baseURL?.absoluteString == remote.cloudOrigin
        }
    }

    var selectedMacProfileID: String? { profiles.activeMacID }

    func requestSavedMac(_ id: String) {
        if chatDraft.trimmed.isEmpty { selectSavedMac(id) }
        else { requestSwitch(to: .mac, savedMacID: id) }
    }

    private func selectSavedMac(_ id: String) {
        guard availableMacProfiles.contains(where: { $0.id == id }), profiles.selectMac(id) else {
            notify(String(localized: "Couldn't open this saved Mac. Check your account and unlock your device."), ok: false)
            return
        }
        let modeChanged = connectionMode != .mac
        profiles.activeMode = .mac
        connectionMode = .mac
        savedMacProfiles = profiles.savedMacs
        activate(profiles.load(.mac), modeChanged: modeChanged)
    }

    func forgetSavedMac(_ id: String) {
        let active = profiles.activeMacID == id
        guard profiles.forgetMac(id) else {
            notify(String(localized: "Couldn't remove this connection securely. Unlock your device and try again."), ok: false)
            return
        }
        savedMacProfiles = profiles.savedMacs
        if active && connectionMode == .mac { activate(profiles.load(.mac)) }
    }

    private func isCurrent(_ change: ConnectionSwitch) -> Bool {
        change.sourceMode == connectionMode && change.source == config && change.draft == chatDraft
    }

    /// A QR, pasted URL, manually entered endpoint or new Cloud credential is
    /// only a candidate. Probe it without replacing the live client or Keychain.
    func verifyPairing(_ candidate: ServerConfig, for mode: ConnectionMode,
                       session: URLSession = LisaClient.defaultSession) async -> PairingResult {
        guard !Task.isCancelled else { return .cancelled }
        guard candidate.remoteMac == nil, candidate.isConfigured, candidate.token?.isEmpty == false,
              mode != .cloud || candidate.scheme == "https" else { return .failed(.unauthorized) }
        var change = ConnectionSwitch(source: config, sourceMode: connectionMode, profileMode: mode,
                                      savedMacID: nil, draft: chatDraft)
        if mode == .cloud, signInReturnsToMac, let mac = profiles.load(.mac).remoteMac,
           SessionToken.claims(candidate.token)?.uid == mac.accountUID,
           candidate.baseURL?.absoluteString == mac.cloudOrigin {
            change.relayReturn = mac
        }
        let probe = LisaClient(config: candidate, session: session)
        let result = await verifyConnection(using: probe)
        guard !Task.isCancelled, isCurrent(change) else { return .cancelled }
        guard result == .ok else { return .failed(result) }
        change.pairing = probe.config
        return .verified(change)
    }

    private func owns(_ target: RemoteMacTarget) -> Bool {
        let cloud = savedCloudConfig
        return SessionToken.claims(cloud.token)?.uid == target.accountUID
            && cloud.baseURL?.absoluteString == target.cloudOrigin
    }

    /// The pairing handshake already verified the Mac. Keep its pin
    /// provisional until the user decides what to do with an unsent draft.
    @discardableResult
    func connectRemoteMac(_ target: RemoteMacTarget) -> Bool {
        guard owns(target) else { return false }
        let candidate = ServerConfig(host: "\(target.id).lisa.invalid", port: 443, token: nil,
                                     scheme: "https", remoteMac: target)
        return requestPairing(ConnectionSwitch(source: config, sourceMode: connectionMode, profileMode: .mac,
                                                savedMacID: nil, draft: chatDraft, pairing: candidate))
    }

    @discardableResult
    func requestPairing(_ change: ConnectionSwitch) -> Bool {
        guard change.pairing != nil, isCurrent(change) else { return false }
        if change.requiresDraftConfirmation {
            pendingSwitch = change
            return true
        }
        return commitPairing(change, discardDraft: false)
    }

    /// Onboarding has its own full-screen confirmation. Recheck the source,
    /// draft and account even if verification succeeded a moment ago.
    @discardableResult
    func commitPairing(_ change: ConnectionSwitch, discardDraft: Bool) -> Bool {
        guard let candidate = change.pairing, isCurrent(change),
              discardDraft || !change.requiresDraftConfirmation else { return false }
        if let target = candidate.remoteMac, !owns(target) { return false }
        if let mac = change.relayReturn {
            guard signInReturnsToMac, profiles.load(.mac).remoteMac == mac else { return false }
        }
        guard save(candidate, for: change.profileMode) else { return false }
        if change.profileMode == .cloud {
            if change.relayReturn == nil {
                signInReturnsToMac = false
                stashDraftForSignIn(change.requiresDraftConfirmation ? "" : change.draft)
            }
            didSignIn()
        } else {
            draftAwaitingSignIn = nil
            signInReturnsToMac = false
        }
        if !showOnboarding {
            let name = change.relayReturn?.name ?? candidate.remoteMac?.name
                ?? (change.destination == .cloud ? "LISA Cloud" : candidate.host)
            notify(String(localized: "Connected to \(name)."))
        }
        return true
    }

    func unpairMac() -> Bool {
        guard connectionMode == .mac else { return false }
        return save(ServerConfig(host: "", port: 5757, token: nil), for: .mac)
    }

    private func save(_ cfg: ServerConfig, for target: ConnectionMode) -> Bool {
        guard profiles.save(cfg, for: target) else {
            notify(target == .mac
                   ? String(localized: "Couldn't save this Mac. Unlock your device, or remove a saved Mac if you have 32 connections.")
                   : String(localized: "Couldn't save the connection securely. Unlock your device and try again."), ok: false)
            return false
        }
        savedMacProfiles = profiles.savedMacs
        let modeChanged = target != connectionMode
        profiles.activeMode = target
        connectionMode = target
        activate(cfg, modeChanged: modeChanged)
        return true
    }

    func compose(_ draft: String) {
        chatDraft = draft
        selectedTab = 1
    }

    /// Refresh the home-Widget snapshot independent of the Dispatch tab — it used
    /// to be written only while that tab was on screen, so the widget went stale
    /// whenever the user lived elsewhere (review A5). Called on launch + foreground.
    func refreshWidgetSnapshot() async {
        let expected = config
        guard connectionMode == .mac, config.isConfigured,
              let s = try? await client.sessions(), config == expected else { return }
        SharedStore.writeSnapshot(rosterCounts(s))
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Pure parse of a pairing string into a ServerConfig (no side effects) — so it's
    /// testable off the main actor. Accepts `lisa-pair://v1?host=&port=&token=&scheme=`,
    /// `http://host:port/?token=` (LAN Mac), or `https://host/?token=` (cloud). A
    /// literal http(s):// URL carries its own scheme; the lisa-pair:// form may pass
    /// `?scheme=`. Port defaults to 443 for https, else 5757. Requires host + token.
    nonisolated static func parsePairing(_ raw: String) -> ServerConfig? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let comps = URLComponents(string: trimmed) else { return nil }
        let items = comps.queryItems ?? []
        func q(_ key: String) -> String? { items.first { $0.name == key }?.value }
        guard let host = q("host") ?? comps.host, !host.isEmpty,
              let token = q("token"), !token.isEmpty else { return nil }
        let urlScheme = (comps.scheme == "http" || comps.scheme == "https") ? comps.scheme : nil
        let scheme = q("scheme") ?? urlScheme ?? "http"
        let port = Int(q("port") ?? "") ?? comps.port ?? (scheme == "https" ? 443 : 5757)
        return ServerConfig(host: host, port: port, token: token, scheme: scheme)
    }

    /// Parse a LISA Cloud base URL (no token) into a ServerConfig for the Sign in
    /// with Apple flow — the token is minted by the server after sign-in, so this
    /// only needs host/scheme/port. A bare host is assumed https. `nonisolated` +
    /// pure so it's unit-testable. Returns nil if there's no host.
    nonisolated static func parseCloudBase(_ raw: String) -> ServerConfig? {
        var s = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty else { return nil }
        if !s.contains("://") { s = "https://" + s }
        guard let comps = URLComponents(string: s), let host = comps.host, !host.isEmpty,
              comps.scheme == "https", comps.user == nil, comps.password == nil else { return nil }
        let scheme = "https"
        let port = comps.port ?? 443
        return ServerConfig(host: host, port: port, token: nil, scheme: scheme)
    }

    /// Sign-in methods return an uncommitted credential for the shared pairing probe.
    func cloudCredentialWithApple(baseURL raw: String, identityToken: String, rawNonce: String? = nil,
                                  authorizationCode: String? = nil) async throws -> ServerConfig {
        guard var base = AppState.parseCloudBase(raw) else { throw LisaError.notConfigured }
        base.token = try await LisaClient.exchangeAppleToken(base: base, identityToken: identityToken,
                                                             rawNonce: rawNonce, authorizationCode: authorizationCode)
        return base
    }

    // ── LISA accounts (PLAN_ACCOUNTS_BILLING B1) ──
    /// The official hosted instance — prefilled (editable) wherever a cloud URL is
    /// asked for, so the primary flow is "open app → sign in → go". Self-hosters
    /// just type their own URL over it.
    nonisolated static let defaultCloudBase = "https://cloud.meetlisa.ai"

    /// The signed-in account behind the current connection (`/api/auth/me`), or
    /// nil when unknown/unreachable. `signedIn == false` ⇒ legacy token auth.
    @Published var account: LisaClient.AccountMe?

    /// Email sign-in / registration against a LISA Cloud instance.
    func cloudCredentialWithEmail(baseURL raw: String, email: String, password: String,
                                  register: Bool) async throws -> ServerConfig {
        guard var base = AppState.parseCloudBase(raw) else { throw LisaError.notConfigured }
        base.token = try await LisaClient.emailAuth(base: base, email: email,
                                                    password: password, register: register)
        return base
    }

    /// Which sign-in surfaces this instance offers (drives which buttons to
    /// draw). Returns nil when the URL doesn't parse or the instance is mute.
    func authConfig(baseURL raw: String) async -> LisaClient.AuthConfig? {
        guard let base = AppState.parseCloudBase(raw) else { return nil }
        return try? await LisaClient.authConfig(base: base)
    }

    /// Exchange Google’s ID token for a provisional session.
    func cloudCredentialWithGoogle(baseURL raw: String, idToken: String, nonce: String?) async throws -> ServerConfig {
        guard var base = AppState.parseCloudBase(raw) else { throw LisaError.notConfigured }
        base.token = try await LisaClient.exchangeGoogleToken(base: base, idToken: idToken, nonce: nonce)
        return base
    }

    /// Ask the instance to mail a one-time sign-in code. Returns false when the
    /// instance accepted the request but couldn't send the mail.
    func requestSignInCode(baseURL raw: String, email: String) async throws -> Bool {
        guard let base = AppState.parseCloudBase(raw) else { throw LisaError.notConfigured }
        return try await LisaClient.requestSignInCode(base: base, email: email)
    }

    /// Spend a mailed code: signs in, registering the account if the address is
    /// new (PLAN_AUTH_OTP_GOOGLE A2).
    func cloudCredentialWithCode(baseURL raw: String, email: String, code: String) async throws -> ServerConfig {
        guard var base = AppState.parseCloudBase(raw) else { throw LisaError.notConfigured }
        base.token = try await LisaClient.verifySignInCode(base: base, email: email, code: code)
        return base
    }

    /// Refresh `account` (best-effort — leaves the last value on transport errors,
    /// clears to signed-out shape on a definitive 401).
    func refreshAccount() async {
        guard config.isConfigured else { account = nil; return }
        let expected = config
        do {
            let value = try await client.authMe()
            guard config == expected else { return }
            account = value
            accountUnavailable = false
        } catch let error where error.httpStatus == 401 || error.httpStatus == 403 {
            guard config == expected else { return }
            account = LisaClient.AccountMe(signedIn: false)
            accountUnavailable = false
            noteFailure(error)
        } catch {
            // Unreachable: keep whatever we knew, and say the state is unknown
            // rather than looking signed out (#492).
            guard config == expected else { return }
            accountUnavailable = true
        }
    }

    /// Drop the account session locally. Callers that can wait use
    /// `signOut(everywhere:)`, which also revokes it on the server.
    func signOutCloud() {
        draftAwaitingSignIn = nil
        signInReturnsToMac = false
        profiles.reconcileRemoteMacs(with: ServerConfig(host: "", port: 443, token: nil, scheme: "https"))
        savedMacProfiles = profiles.savedMacs
        LisaClient.forgetCookies(for: profiles.load(.cloud))
        sessionExpired = false
        if save(ServerConfig(host: "", port: 443, token: nil, scheme: "https"), for: .cloud) { account = nil }
    }

    /// Sign out of LISA Cloud and revoke the session on the server (#493).
    /// `everywhere` signs out every device on the account, including the Mac's
    /// cloud connection, so it must reach the server; a single sign-out is best
    /// effort and always completes locally.
    func signOut(everywhere: Bool) async throws {
        let saved = profiles.load(.cloud)
        if saved.isConfigured, SessionToken.claims(saved.token) != nil {
            do {
                try await LisaClient(config: saved).logout(everywhere: everywhere)
            } catch {
                if everywhere { throw error }
            }
        }
        signOutCloud()
    }

    /// In-app account deletion (App Store 5.1.1(v)): server-side delete, then
    /// local sign-out. Throws so the UI can surface a failure.
    func deleteCloudAccount() async throws {
        let expected = config
        let result = try await client.deleteAccount()
        guard config == expected else { return }
        signOutCloud()
        showAppleRevocationHelp = result.requiresManualAppleRevocation == true
    }

    /// Apple can revoke authorization outside Lisa. Clear the matching local
    /// session without affecting a Mac connection or a different cloud account.
    func checkAppleCredential() async {
        guard connectionMode == .cloud, account?.kind == "apple",
              let user = account?.appleUserId else { return }
        let expected = config
        let state = try? await ASAuthorizationAppleIDProvider().credentialState(forUserID: user)
        guard config == expected else { return }
        if state == .revoked || state == .notFound {
            signOutCloud()
            notify("Apple sign-in was revoked. Sign in again to continue.", ok: false)
        }
    }

    // ── first-run onboarding (docs/PLAN_IOS_ONBOARDING_v1.0.md) ──
    /// Sticky once the user finishes or skips, so the cover doesn't reappear every
    /// launch (UserDefaults "lisa.onboarded").
    private var onboarded: Bool {
        get { UserDefaults.standard.bool(forKey: "lisa.onboarded") }
        set { UserDefaults.standard.set(newValue, forKey: "lisa.onboarded") }
    }

    /// Still unpaired — drives the persistent "Finish setup" banner.
    var needsSetup: Bool { !config.isConfigured }

    /// Re-enter the flow (from the banner or Settings).
    func presentOnboarding() { showOnboarding = true }

    /// A verified connection opens Room. Either way, do not auto-open again.
    func finishOnboarding(paired: Bool) {
        onboarded = true
        showOnboarding = false
        if paired { roomPath = []; selectedTab = 0 }   // land on Home (the overview)
    }

    /// Probe the saved config before declaring success, so a bad token / unreachable
    /// Mac surfaces during onboarding rather than on the first dead tab. Uses the
    /// cheap authed island ping: 401/403 ⇒ token rejected, a connection error ⇒
    /// unreachable, 404 ⇒ reachable + token accepted (just an older Mac).
    func verifyConnection() async -> VerifyOutcome {
        await verifyConnection(using: client)
    }

    private func verifyConnection(using client: LisaClient) async -> VerifyOutcome {
        guard client.config.isConfigured else { return .unreachable }
        do {
            _ = try await client.islandPing()
            return .ok
        } catch let error where error.httpStatus != nil {
            let code = error.httpStatus ?? -1
            if code == 401 || code == 403 { return .unauthorized }
            if code == 404 { return .ok }
            return .serverError(code)
        } catch {
            return .unreachable
        }
    }

    /// Route a `lisapocket://` deep-link (from a push Click or the home Widget).
    /// `lisapocket://roster` → Dispatch tab; `lisapocket://session?agent=&id=` →
    /// Dispatch tab + ask RosterView to open that session.
    func handleDeepLink(_ url: URL) {
        switch AppState.parseDeepLink(url) {
        case .ignore: return
        case .roster: selectedTab = 2          // Agents tab (redesign IA)
        case .session(let agent, let id):
            selectedTab = 2
            pendingSession = PendingNav(agent: agent, id: id)
        }
    }

    /// Pure parse of a deep-link into a route. `nonisolated` so it's testable off
    /// the main actor. Unknown lisapocket hosts fall back to the roster.
    nonisolated static func parseDeepLink(_ url: URL) -> DeepLinkRoute {
        guard url.scheme == "lisapocket" else { return .ignore }
        guard url.host == "session" else { return .roster }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let agent = items.first { $0.name == "agent" }?.value
        let id = items.first { $0.name == "id" }?.value
        if let agent, let id, !agent.isEmpty, !id.isEmpty {
            return .session(agent: agent, id: id)
        }
        return .roster
    }

    // ── biometric lock ──
    func setBiometricLock(_ on: Bool) {
        biometricLockEnabled = on
        UserDefaults.standard.set(on, forKey: "lisa.biometricLock")
        if !on { locked = false }
    }

    /// Re-arm the lock when the app leaves the foreground (called on background).
    func lockIfEnabled() {
        if biometricLockEnabled && config.isConfigured { locked = true }
    }

    /// Prompt Face ID / Touch ID (falling back to the device passcode). If no auth
    /// is available at all, don't trap the user — just unlock.
    func unlock() async {
        let ctx = LAContext()
        var err: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &err) else { locked = false; return }
        if let ok = try? await ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Unlock Lisa Pocket"), ok {
            locked = false
        }
    }

    // ── proactive mode (autonomy on/off), mirrored from /api/autonomy/state ──
    /// Whether Lisa self-drives (idle + heartbeat) when you're away.
    @Published var proactiveEnabled = true
    /// Disables the toggle mid-flight so a double-tap can't race.
    @Published var proactiveBusy = false
    /// False when the Mac is too old to expose /api/autonomy/state (404) — the
    /// toggle then renders disabled rather than lying about a state it can't set.
    @Published var proactiveAvailable = true

    func loadProactive() async {
        do {
            proactiveEnabled = try await client.autonomyState()
            proactiveAvailable = true
        } catch let error where error.httpStatus == 404 {
            proactiveAvailable = false
        } catch {
            // transient (offline / timeout) — keep the last-known state, don't flip the UI
        }
    }

    /// Optimistic flip with rollback on failure (mirrors how fire() actions behave).
    func setProactive(_ on: Bool) {
        guard !proactiveBusy else { return }
        let previous = proactiveEnabled
        proactiveEnabled = on
        proactiveBusy = true
        Task { @MainActor in
            defer { proactiveBusy = false }
            do { try await client.setAutonomyState(on) }
            catch { proactiveEnabled = previous }
        }
    }
}
