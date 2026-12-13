import Foundation

struct CloudDevice: Identifiable, Equatable {
    let id: String
    let name: String
    let code: String
    let secure: Bool
    let known: Bool
    let expiresAt: Date?
    let createdAt: Date?
    var expired: Bool { expiresAt.map { $0 <= Date() } ?? false }
    init(_ value: [String: Any]) {
        id = value["id"] as? String ?? ""
        name = value["name"] as? String ?? "iPhone"
        code = value["code"] as? String ?? ""
        secure = value["secure"] as? Bool == true
        known = value["known"] as? Bool == true
        expiresAt = (value["expiresAt"] as? Double).map { Date(timeIntervalSince1970: $0 / 1_000) }
        createdAt = (value["createdAt"] as? Double).map { Date(timeIntervalSince1970: $0 / 1_000) }
    }
}

struct CloudConnectionState {
    var enabled = false
    var online = false
    var name = "This Mac"
    var error = ""
    /// The Mac's saved account session is past its expiry (`/api/remote/status`).
    var sessionExpired = false
    var supportsSecurePairing = false
    var requireSecurePairing = false
    var legacyRefusedName: String?
    var devices: [CloudDevice] = []
    var pending: [CloudDevice] = []
    init(_ value: [String: Any] = [:]) {
        enabled = value["enabled"] as? Bool == true
        online = value["online"] as? Bool == true
        name = value["name"] as? String ?? "This Mac"
        error = value["error"] as? String ?? ""
        sessionExpired = value["sessionExpired"] as? Bool == true
        supportsSecurePairing = value["requireSecurePairing"] is Bool
        requireSecurePairing = value["requireSecurePairing"] as? Bool == true
        legacyRefusedName = (value["legacyRefused"] as? [String: Any])?["name"] as? String
        devices = (value["devices"] as? [[String: Any]] ?? []).map(CloudDevice.init).filter { !$0.id.isEmpty }
        // A Fleet host grant is reviewed in Fleet, never in Pocket’s device dialog.
        pending = (value["pending"] as? [[String: Any]] ?? [])
            .filter { $0["fleet"] as? Bool != true }
            .map(CloudDevice.init).filter { !$0.id.isEmpty && !$0.expired }
    }
    /// Lisa Cloud refused this Mac's session. Phone connections stay on and the Mac keeps
    /// retrying, but only signing in again brings the cloud route back.
    var needsSignIn: Bool { !online && (error == "sign_in_required" || sessionExpired) }
}

@MainActor
final class CloudConnectionModel: ObservableObject {
    static let shared = CloudConnectionModel()
    @Published var state = CloudConnectionState()
    @Published var loaded = false
    @Published var available = true
    @Published var busy = false
    @Published var notice: CloudNotice?
    @Published private(set) var refreshing = false
    @Published private(set) var checkingApproval = false
    @Published private(set) var approval: CloudDevice?
    private var checkRevision = 0
    var preview = false
    private var polling: Task<Void, Never>?
    private var revision = 0
    private var subscribers = Set<UUID>()
    typealias Request = (String, [String: Any]?) async throws -> [String: Any]
    private let request: Request
    init(request: Request? = nil) {
        self.request = request ?? { try await RemoteDevicesWindow.request($0, body: $1) }
    }

    var title: String {
        if !loaded { return workspaceText("Checking this Mac…") }
        if !available { return workspaceText("Lisa is unavailable") }
        if state.online { return workspaceText("This Mac is online") }
        if state.needsSignIn { return workspaceText("Sign in again") }
        if !state.error.isEmpty { return workspaceText("Connection needs attention") }
        return state.enabled ? workspaceText("Reconnecting…") : workspaceText("Phone connections are off")
    }
    var detail: String {
        if !loaded { return workspaceText("Checking your connection to Lisa Cloud.") }
        if !available { return workspaceText("Open Lisa and try again. Your saved devices are kept.") }
        if state.online { return workspaceText("Ready to connect with Lisa Pocket.") }
        if state.needsSignIn {
            return workspaceText("Lisa Cloud no longer accepts this Mac's sign-in, so Lisa Pocket can't reach it away from home. Devices on the same Wi-Fi still connect.")
        }
        if !state.error.isEmpty { return workspaceText("Check your internet connection and account, then reconnect.") }
        return state.enabled ? workspaceText("Lisa will reconnect automatically when the network is available.")
            : workspaceText("Enable connections to use this Mac from your iPhone.")
    }
    func start(owner: UUID) {
        guard !preview else { return }
        subscribers.insert(owner)
        guard polling == nil else { return }
        // Never present a previous window’s cached code as current.
        loaded = false
        polling = Task {
            while !Task.isCancelled {
                if !checkingApproval && !refreshing { await refresh() }
                do { try await Task.sleep(nanoseconds: 3_000_000_000) } catch { return }
            }
        }
    }
    func stop(owner: UUID) {
        subscribers.remove(owner)
        if subscribers.isEmpty {
            polling?.cancel()
            polling = nil
            revision += 1
            refreshing = false
            loaded = false
            cancelApproval()
        }
    }
    func disconnectAccount(save: () throws -> Void) async throws {
        guard !preview, !busy else { throw NSError(domain: "LISAAccount", code: 3) }
        cancelApproval()
        revision += 1; refreshing = false; busy = true
        defer { busy = false }
        let result = try await request("disconnect", [:])
        try save()
        state = CloudConnectionState(result); loaded = true; available = true
    }
    func refresh() async {
        guard !busy, !preview else { return }
        revision += 1
        let current = revision
        refreshing = true
        defer { if current == revision { refreshing = false } }
        do {
            let result = try await request("status", nil)
            guard !Task.isCancelled, current == revision else { return }
            state = CloudConnectionState(result); loaded = true; available = true
            if let approval, !canCompare(approval) { cancelApproval() }
        } catch {
            guard !Task.isCancelled, current == revision else { return }
            loaded = true; available = false
            cancelApproval()
        }
    }

    func canCompare(_ device: CloudDevice) -> Bool {
        // A failed relay does not imply that the local status request failed.
        loaded && available && !busy && !device.code.isEmpty && !device.expired &&
            (device.secure || !state.requireSecurePairing) && state.pending.contains(device)
    }

    func compare(_ device: CloudDevice) {
        guard approval == nil, canCompare(device) else { return }
        approval = device
    }

    func cancelApproval() {
        checkRevision += 1
        approval = nil
    }

    /// Re-read the exact request before granting. A retry, dismissal, changed
    /// code or closed window invalidates even a preflight already in progress.
    func approve(_ device: CloudDevice) async {
        guard !preview, !checkingApproval, approval == device, canCompare(device) else { return }
        checkingApproval = true
        defer { checkingApproval = false }
        let check = checkRevision
        let beforeRefresh = revision
        await refresh()
        guard revision == beforeRefresh + 1, check == checkRevision, approval == device, canCompare(device),
              !refreshing, !Task.isCancelled else { return }
        await perform("approve", body: ["id": device.id, "code": device.code], notice: CloudNotice(
            text: workspaceFormat("%@ approved. Select this Mac in Lisa Pocket.", device.name), kind: .success))
    }

    func dismiss(_ device: CloudDevice) async {
        guard loaded && available && state.pending.contains(device) else { return }
        await perform("dismiss", body: ["id": device.id], notice: CloudNotice(
            text: workspaceFormat("Dismissed the request from %@. You can request a new pairing in Pocket.", device.name),
            kind: .information))
    }

    func revoke(_ device: CloudDevice) async {
        guard loaded, available, state.devices.contains(device) else { return }
        await perform("revoke", body: ["id": device.id])
    }

    func setSecurePairing(_ enabled: Bool) async {
        await perform("policy", body: ["requireSecurePairing": enabled])
    }

    func disconnect() async {
        await perform("disconnect", body: [:])
    }

    func connect(base: String? = nil, token: String? = nil) async {
        await perform("connect", body: [
            "base": base ?? BackendController.shared.configEnvValue("LISA_MANAGED_BASE") ?? "https://cloud.meetlisa.ai",
            "session": token ?? BackendController.shared.configEnvValue("LISA_MANAGED_SESSION") ?? "",
        ])
    }

    private func perform(_ path: String, body: [String: Any], notice receipt: CloudNotice? = nil) async {
        guard !busy, !preview else { return }
        cancelApproval()
        revision += 1; refreshing = false; busy = true; notice = nil
        defer { busy = false }
        do {
            state = CloudConnectionState(try await request(path, body))
            loaded = true; available = true
            notice = receipt
        } catch {
            if path == "approve" || path == "dismiss" { available = false }
            notice = CloudNotice(text: error.localizedDescription, kind: .error)
        }
    }
}
