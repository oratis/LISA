import AppKit
import SwiftUI

@MainActor
final class RemoteDevicesWindow: NSWindowController, NSWindowDelegate {
    static let shared = RemoteDevicesWindow()
    let model: CloudConnectionModel
    private let connectionOwner = UUID()
    init(model: CloudConnectionModel? = nil) {
        let model = model ?? .shared
        self.model = model
        let window = cloudWindow(title: workspaceText("Connect Lisa Pocket"), height: 720)
        super.init(window: window)
        window.delegate = self
        window.contentView = NSHostingView(rootView: CloudDevicesView(model: model, openAccount: { [weak self] in
            guard !model.preview else { return }
            AccountWindowController.shared.show()
            self?.close()
        }, signInAgain: { [weak self] in
            guard !model.preview else { return }
            let account = AccountWindowController.shared
            account.show()
            account.model.signInAgain()
            self?.close()
        }))
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }
    func show() {
        model.start(owner: connectionOwner)
        window?.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    func windowWillClose(_ notification: Notification) {
        model.cancelApproval()
        model.stop(owner: connectionOwner)
    }
    static func request(_ path: String, body: [String: Any]? = nil) async throws -> [String: Any] {
        do {
            let (status, result) = try await CloudHTTP.json(URL(string: "http://127.0.0.1:5757/api/remote/\(path)")!, body: body)
            guard status == 200, result["pending"] is [[String: Any]], result["devices"] is [[String: Any]] else {
                let text = path == "approve" ? workspaceText("This request has expired or changed. Start pairing again in Pocket.")
                    : path == "connect" ? workspaceText("Couldn't connect. Check your internet connection and sign in to Lisa again if needed.")
                    : workspaceText("Couldn't update the connection. Check that Lisa is running and try again.")
                throw NSError(domain: "LISARemote", code: status, userInfo: [NSLocalizedDescriptionKey: text])
            }
            return result
        } catch let error as NSError where error.domain == "LISARemote" { throw error }
        catch {
            throw NSError(domain: "LISARemote", code: 1, userInfo: [NSLocalizedDescriptionKey: workspaceText("Couldn't reach Lisa on this Mac. Open Lisa and try again.")])
        }
    }
}

struct CloudDevicesView: View {
    @ObservedObject var model: CloudConnectionModel
    var openAccount: () -> Void
    var signInAgain: () -> Void
    @State private var advanced = false
    @State private var removing: CloudDevice?
    @State private var confirmDisable = false
    private var signedIn: Bool {
        model.preview || !(BackendController.shared.configEnvValue("LISA_MANAGED_SESSION") ?? "").isEmpty
    }
    private var online: Bool { model.loaded && model.available && model.state.online }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Button(action: openAccount) { Label(workspaceText("Lisa account"), systemImage: "chevron.left") }
                        .buttonStyle(.borderless).font(.system(size: 12)).foregroundColor(.secondary)
                    if model.loaded && !model.state.pending.isEmpty {
                        CloudHeader(symbol: "checkmark.shield", eyebrow: "LISA POCKET",
                                    title: workspaceText("Review pairing requests"),
                                    subtitle: workspaceText("Sign in with the same account, then compare both screens."))
                        if let notice = model.notice { CloudNoticeView(notice: notice) }
                        ForEach(model.state.pending) { pending in pairingCard(pending) }
                    } else {
                        CloudHeader(symbol: "laptopcomputer.and.iphone", eyebrow: "LISA POCKET",
                                    title: workspaceText("Your Mac. Within reach."),
                                    subtitle: workspaceText("Start here. Pick up on your iPhone."))
                    }
                    CloudCard {
                        HStack(alignment: .top, spacing: 14) {
                            CloudStatusRow(symbol: online ? "checkmark.circle.fill" : "desktopcomputer",
                                           title: model.title, detail: model.detail,
                                           color: online ? .green : CloudStyle.accent)
                            if model.busy || !model.loaded { ProgressView().controlSize(.small) }
                        }
                        if !model.available {
                            if model.state.pending.isEmpty { recheckButton }
                        } else if !signedIn {
                            Button(workspaceText("Sign in to connect")) { openAccount() }.buttonStyle(CloudPrimaryButton())
                        } else if model.loaded && model.state.needsSignIn {
                            Button(workspaceText("Sign in again")) { signInAgain() }
                                .buttonStyle(CloudPrimaryButton()).disabled(model.busy)
                                .accessibilityIdentifier("devices.sign-in-again")
                        } else if model.loaded && !online {
                            Button(model.state.enabled ? workspaceText("Reconnect") : workspaceText("Enable phone connections")) {
                                Task { await model.connect() }
                            }.buttonStyle(CloudPrimaryButton()).disabled(model.busy)
                        }
                        if model.state.pending.isEmpty, let notice = model.notice {
                            CloudNoticeView(notice: notice)
                        }
                        if online {
                            Divider()
                            HStack(spacing: 16) {
                                Label(workspaceText("Local when nearby"), systemImage: "wifi")
                                Label(workspaceText("Cloud when away"), systemImage: "cloud")
                            }.font(.system(size: 11)).foregroundColor(.secondary)
                        }
                    }
                    if let refused = model.state.legacyRefusedName {
                        CloudNoticeView(notice: CloudNotice(text: workspaceFormat("A request from %@ used an older pairing method. Update Lisa Pocket and try again.", refused), kind: .warning))
                    }
                    if model.loaded && model.available && model.state.devices.isEmpty && model.state.pending.isEmpty {
                        CloudCard {
                            Text(workspaceText("Connect your iPhone")).font(.system(size: 16, weight: .semibold))
                            CloudStep(number: 1, title: workspaceText("Open Lisa Pocket"), detail: workspaceText("Sign in with the same Lisa account as this Mac."))
                            CloudStep(number: 2, title: workspaceText("Choose this Mac"), detail: workspaceText("In Pocket, open Settings → Connect your Mac."))
                            CloudStep(number: 3, title: workspaceText("Compare and approve"), detail: workspaceText("Match the code on both screens, then approve here."))
                            if online {
                                HStack(spacing: 8) {
                                    Circle().fill(Color.green).frame(width: 6, height: 6)
                                    Text(workspaceText("Ready — your iPhone's request will appear here."))
                                }.font(.system(size: 12)).foregroundColor(.secondary).padding(.top, 2)
                            }
                        }
                    }
                    if model.loaded && !model.state.devices.isEmpty {
                        CloudCard {
                            HStack {
                                Text(workspaceText("Authorized devices")).font(.system(size: 16, weight: .semibold))
                                Spacer()
                                Text(String(model.state.devices.count)).font(.system(size: 12)).foregroundColor(.secondary)
                            }
                            ForEach(model.state.devices) { device in
                                HStack(spacing: 12) {
                                    CloudStatusRow(symbol: "iphone", title: device.name,
                                                   detail: device.secure ? workspaceText("Approved on this Mac") : workspaceText("Older pairing · update Pocket to pair securely"))
                                    Button(workspaceText("Remove…")) { removing = device }.buttonStyle(.borderless).font(.system(size: 12))
                                }.disabled(model.busy || !model.loaded || !model.available)
                            }
                        }
                    }
                    Label(workspaceText("Keep this Mac awake and Lisa running to connect from Pocket."), systemImage: "moon.zzz")
                        .font(.system(size: 12)).foregroundColor(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                    DisclosureGroup(workspaceText("Connection settings"), isExpanded: $advanced) {
                        VStack(alignment: .leading, spacing: 14) {
                            if model.state.supportsSecurePairing && model.state.enabled {
                                Toggle(workspaceText("Require secure pairing"), isOn: Binding(get: { model.state.requireSecurePairing }, set: { value in
                                    Task { await model.setSecurePairing(value) }
                                }))
                                Text(workspaceText("Only updated versions of Pocket can make new pairing requests. Existing device approvals are kept."))
                                    .font(.system(size: 11)).foregroundColor(.secondary)
                            }
                            if model.state.enabled {
                                Button(workspaceText("Turn off phone connections…")) { confirmDisable = true }
                            }
                            Button(workspaceText("Pair with a local QR code…")) {
                                if !model.preview { PairController.shared.showPairing() }
                            }.buttonStyle(.borderless)
                            Text(workspaceText("Local QR pairing is available for older Pocket versions on the same Wi-Fi."))
                                .font(.system(size: 11)).foregroundColor(.secondary)
                        }.padding(.top, 12).disabled(model.busy)
                    }.font(.system(size: 12)).foregroundColor(.secondary)
                }.frame(maxWidth: 500).padding(.horizontal, 28).padding(.top, 44).padding(.bottom, 28)
                    .frame(maxWidth: .infinity).id("cloud-top")
            }.onAppear { DispatchQueue.main.async { proxy.scrollTo("cloud-top", anchor: .top) } }
        }.background(CloudStyle.background).tint(CloudStyle.accent)
        .sheet(item: Binding(get: { model.approval }, set: { if $0 == nil { model.cancelApproval() } })) { device in
            VStack(spacing: 16) {
                Text(workspaceText("Do the codes match?")).font(.title2.bold())
                codeLabel(device.code)
                Text(workspaceFormat("Only allow %@ if the codes match. This grants access to Lisa on this Mac and permitted remote controls.", device.name))
                    .fixedSize(horizontal: false, vertical: true)
                warning(device)
                Button(workspaceText(model.checkingApproval ? "Checking…" : "Codes match — allow")) {
                    Task { await model.approve(device) }
                }
                .buttonStyle(CloudPrimaryButton())
                .disabled(!model.canCompare(device) || model.checkingApproval)
                Button(workspaceText("Cancel")) { model.cancelApproval() }
                    .keyboardShortcut(.cancelAction)
            }
            .frame(width: 350).padding(24).multilineTextAlignment(.center)
        }
        .confirmationDialog(workspaceText("Remove this device?"), isPresented: Binding(get: { removing != nil }, set: { if !$0 { removing = nil } }), titleVisibility: .visible) {
            if let device = removing {
                Button(workspaceFormat("Remove %@", device.name), role: .destructive) { Task { await model.revoke(device) } }
            }
            Button(workspaceText("Cancel"), role: .cancel) {}
        } message: { Text(workspaceText("It will need your approval again to connect to this Mac.")) }
        .confirmationDialog(workspaceText("Turn off phone connections?"), isPresented: $confirmDisable, titleVisibility: .visible) {
            Button(workspaceText("Turn off"), role: .destructive) { Task { await model.disconnect() } }
            Button(workspaceText("Cancel"), role: .cancel) {}
        } message: { Text(workspaceText("Pocket will disconnect. You can turn connections back on here at any time.")) }
    }

    private var recheckButton: some View {
        Button(workspaceText(model.refreshing ? "Checking…" : "Check again")) {
            Task { await model.refresh() }
        }.buttonStyle(CloudPrimaryButton()).disabled(model.refreshing || model.busy)
    }

    private func codeLabel(_ code: String) -> some View {
        Text(code).font(.system(size: 24, weight: .semibold, design: .monospaced)).tracking(2)
            .frame(maxWidth: .infinity).padding(.vertical, 14)
            .background(CloudStyle.accent.opacity(0.08), in: RoundedRectangle(cornerRadius: 12))
            .accessibilityLabel(workspaceFormat("Verification code: %@", code))
            .textSelection(.enabled)
    }

    private func warning(_ device: CloudDevice) -> some View {
        CloudNoticeView(notice: CloudNotice(text: device.secure
            ? workspaceText("If Pocket warns about an older pairing method, cancel. Dismiss any request you did not initiate.")
            : workspaceText("Older pairing method. A compromised relay could fake this code. Update Lisa Pocket before pairing."),
            kind: device.secure ? .information : .warning))
    }

    private func pairingCard(_ device: CloudDevice) -> some View {
        CloudCard {
            HStack {
                endpoint("laptopcomputer", model.state.name)
                Image(systemName: model.available && device.secure ? "lock.fill" : "exclamationmark.triangle")
                    .foregroundStyle(model.available && device.secure ? CloudStyle.accent : .orange)
                    .accessibilityHidden(true)
                endpoint("iphone", device.name)
            }
            .padding(.vertical, 14)
            .background(CloudStyle.accent.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
            if !model.available {
                CloudNoticeView(notice: CloudNotice(text: workspaceText("Couldn’t update the pairing request. The previous code is hidden and approval is paused until you check again."), kind: .warning))
                Text("••••  ••••  ••••").font(.title.monospaced()).foregroundColor(.secondary)
                    .frame(maxWidth: .infinity).accessibilityHidden(true)
                Button(workspaceText("Compare codes & approve…")) { model.compare(device) }
                    .buttonStyle(CloudPrimaryButton()).disabled(true).opacity(0.5)
                recheckButton
            } else {
                Text(workspaceFormat(device.known ? "%@ is reconnecting" : "%@ wants to connect", device.name))
                    .font(.system(size: 15, weight: .semibold))
                if device.code.isEmpty {
                    CloudNoticeView(notice: CloudNotice(text: workspaceText("Waiting for the verification code. If you aren’t pairing Pocket, dismiss this request.")))
                } else {
                    Text(workspaceText("Check that your iPhone shows this same code."))
                        .font(.callout).foregroundColor(.secondary)
                    codeLabel(device.code)
                    warning(device)
                    Button(workspaceText("Compare codes & approve…")) { model.compare(device) }
                        .buttonStyle(CloudPrimaryButton()).disabled(!model.canCompare(device))
                }
                Button(workspaceText(device.code.isEmpty ? "Clear request" : "Dismiss request")) {
                    Task { await model.dismiss(device) }
                }.buttonStyle(.borderless).font(.callout).frame(maxWidth: .infinity)
            }
        }.disabled(model.busy)
    }

    private func endpoint(_ symbol: String, _ name: String) -> some View {
        VStack(spacing: 8) {
            Image(systemName: symbol).font(.system(size: 30)).foregroundStyle(CloudStyle.accent)
                .frame(height: 38).accessibilityHidden(true)
            Text(name).font(.callout.bold()).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }.frame(maxWidth: .infinity)
    }
}
