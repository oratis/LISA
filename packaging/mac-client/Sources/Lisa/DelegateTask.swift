import SwiftUI

enum DelegationAgent: String, CaseIterable {
    case managed, claude, codex

    var name: String {
        switch self {
        case .managed: return "Lisa"
        case .claude: return "Claude Code"
        case .codex: return "Codex"
        }
    }

    var artwork: String { self == .managed ? "lisa" : rawValue }
}

struct TerminalAvailability {
    let blocker: String?
    let availableAgents: Set<String>

    init(_ result: [String: Any]) {
        let agents = result["agents"] as? [[String: Any]] ?? []
        availableAgents = Set(agents.compactMap { agent in
            agent["available"] as? Bool == true ? agent["id"] as? String : nil
        })
        if result["available"] as? Bool == true {
            blocker = nil
        } else {
            switch result["reason"] as? String {
            case "disabled":
                blocker = workspaceText("Terminal agents are disabled on this Mac.")
            case "missing-module":
                blocker = workspaceText("This installation lacks terminal support.")
            case "spawn-helper-not-executable":
                blocker = workspaceText("The terminal helper cannot run.")
            default:
                blocker = workspaceText("Couldn’t check terminal access. Try again.")
            }
        }
    }

    func reason(_ agent: DelegationAgent) -> String? {
        if let blocker { return blocker }
        return availableAgents.contains(agent.rawValue) ? nil
            : workspaceFormat("Couldn’t find the %@ command on this Mac.", agent.name)
    }
}

@MainActor
final class DelegationModel: NSObject, NSWindowDelegate, ObservableObject {
    typealias Request = (String, [String: String]?) async throws -> (Int, [String: Any])
    private let request: Request

    @Published var draft = ""
    @Published private(set) var chosen: DelegationAgent = .managed
    @Published private(set) var terminals: TerminalAvailability?
    @Published private(set) var needsRecheck: DelegationAgent?
    @Published private(set) var checking = false
    @Published private(set) var submitting = false
    @Published private(set) var failure: String?
    @Published private(set) var accepted = false
    @Published private(set) var outcomeUnknown = false
    var busy: Bool { checking || submitting }

    init(request: Request? = nil) {
        self.request = request ?? { path, body in
            let url = URL(string: "http://127.0.0.1:5757/api/agents/" + path)!
            return try await CloudHTTP.json(url, body: body)
        }
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        // Keep the receipt visible for an in-flight write. Only the owning
        // workspace can tear down the window programmatically.
        !submitting
    }

    func reason(_ agent: DelegationAgent) -> String? {
        guard agent != .managed else { return nil }
        if checking { return workspaceText("Checking…") }
        if needsRecheck == agent { return workspaceText("Start failed. Check availability again.") }
        guard let terminals else { return workspaceText("Terminal access not checked yet.") }
        return terminals.reason(agent)
    }

    var canStart: Bool {
        !busy && !accepted && !outcomeUnknown && reason(chosen) == nil &&
            !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    func choose(_ agent: DelegationAgent) {
        guard !busy, !accepted, !outcomeUnknown, reason(agent) == nil else { return }
        chosen = agent
        failure = nil
    }

    func check() async {
        guard !busy, !accepted, !outcomeUnknown else { return }
        checking = true
        failure = nil
        needsRecheck = nil
        defer { checking = false }
        if let (status, response) = try? await request("pty/status", nil), status == 200 {
            terminals = TerminalAvailability(response)
        } else {
            terminals = TerminalAvailability([:])
        }
    }

    func start() async {
        guard canStart else { return }
        submitting = true
        failure = nil
        defer { submitting = false }
        let managed = chosen == .managed
        let path = managed ? "managed/start" : "pty/start"
        var body = ["task": draft.trimmingCharacters(in: .whitespacesAndNewlines)]
        if !managed { body["agent"] = chosen.rawValue }
        do {
            let (status, result) = try await request(path, body)
            if (200..<300).contains(status), result["ok"] as? Bool == true {
                accepted = true
                return
            }
            if let code = result["error"] as? String {
                // A command may have disappeared since the availability check.
                if !managed { needsRecheck = chosen }
                switch code {
                case "cli_missing", "pty_disabled", "spawn_failed":
                    failure = workspaceFormat("%@ couldn’t start. Your draft is here. Check again or choose Lisa.", chosen.name)
                default:
                    failure = result["message"] as? String ?? workspaceText("Couldn’t start the agent. Your draft is here.")
                }
                return
            }
        } catch {
            // A lost reply is not evidence that the start failed.
        }
        outcomeUnknown = true
        failure = workspaceText("No start receipt. Check the agent list before sending again. You can copy your draft here.")
    }
}

struct DelegateTaskView: View {
    @ObservedObject var model: DelegationModel
    let finish: () -> Void
    @FocusState private var editing: Bool

    var body: some View {
        VStack(spacing: 14) {
            if model.accepted {
                Image(systemName: "checkmark.circle").font(.system(size: 52))
                    .foregroundStyle(.green).accessibilityHidden(true)
                Text(workspaceFormat("%@ accepted the task", model.chosen.name))
                    .font(.title.bold()).accessibilityAddTraits(.isHeader)
                ScrollView {
                    Text(model.draft).textSelection(.enabled).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }.frame(maxHeight: 145)
                Button(workspaceText("Return to agents"), action: finish).buttonStyle(CloudPrimaryButton())
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        CloudHeader(symbol: "list.clipboard", eyebrow: workspaceText("Delegate a task"),
                                    title: workspaceText("Who should take this task?"),
                                    subtitle: workspaceText("Runs on this Mac. Switching agents keeps your draft."))
                        HStack {
                            Text(workspaceText("Agent")).fontWeight(.semibold)
                            Spacer()
                            Button { Task { await model.check() } } label: {
                                Label(workspaceText(model.checking ? "Checking…" : "Check availability"),
                                      systemImage: "arrow.clockwise")
                            }.buttonStyle(.borderless).disabled(model.busy || model.outcomeUnknown)
                                .accessibilityIdentifier("delegate.check")
                        }
                        ForEach(DelegationAgent.allCases, id: \.self) { agent in
                            agentRow(agent)
                        }
                        Text(workspaceText("Task description")).fontWeight(.semibold)
                        if model.outcomeUnknown {
                            Text(model.draft).textSelection(.enabled)
                        } else {
                            TextEditor(text: $model.draft).font(.body)
                                .padding(8).frame(minHeight: 86)
                                .background(CloudStyle.card, in: RoundedRectangle(cornerRadius: 9))
                                .overlay(RoundedRectangle(cornerRadius: 9).stroke(CloudStyle.border))
                                .focused($editing).disabled(model.submitting)
                                .accessibilityLabel(workspaceText("Task description"))
                        }
                        if let failure = model.failure {
                            CloudNoticeView(notice: CloudNotice(text: failure, kind: .warning))
                        }
                    }.padding(3)
                }
                HStack {
                    if model.outcomeUnknown {
                        Button(workspaceText("Return to agents"), action: finish).buttonStyle(CloudPrimaryButton())
                    } else {
                        Text("⌘ ↩").foregroundStyle(.secondary)
                        Spacer()
                        Button(workspaceText("Cancel"), action: finish)
                            .keyboardShortcut(.cancelAction).disabled(model.submitting)
                        Button(workspaceText(model.submitting ? "Starting…" : "Start task")) {
                            Task { await model.start() }
                        }
                        .buttonStyle(CompactPrimaryButton())
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(!model.canStart)
                        .accessibilityIdentifier("delegate.start")
                    }
                }
            }
        }
        .padding(.horizontal, 25).padding(.top, 40).padding(.bottom, 24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(CloudStyle.background)
        .onAppear { editing = true }
    }

    private func agentRow(_ agent: DelegationAgent) -> some View {
        let reason = model.reason(agent)
        let selected = model.chosen == agent
        return Button { model.choose(agent) } label: {
            HStack(spacing: 12) {
                lisaArtwork(agent.artwork, fallback: "terminal").resizable().scaledToFit()
                    .frame(width: 32, height: 32).clipShape(RoundedRectangle(cornerRadius: 8))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text(agent.name).fontWeight(.semibold)
                    Text(reason ?? (agent == .managed
                        ? workspaceText("Lisa manages the task and requests approvals.")
                        : workspaceFormat("Runs the local %@ command.", agent.name)))
                        .font(.callout).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }.multilineTextAlignment(.leading)
                Spacer()
                Image(systemName: selected ? "checkmark.circle.fill" : "circle")
                    .font(.title3).foregroundColor(selected ? CloudStyle.accent : .secondary)
                    .accessibilityHidden(true)
            }
            .padding(12)
            .background(selected ? CloudStyle.accent.opacity(0.07) : CloudStyle.card, in: RoundedRectangle(cornerRadius: 11))
            .overlay(RoundedRectangle(cornerRadius: 11).stroke(selected ? CloudStyle.accent : CloudStyle.border))
            .contentShape(Rectangle())
        }
        .buttonStyle(AgentChoiceButton())
        .disabled(reason != nil || model.busy || model.outcomeUnknown)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// Preserve legibility of the reason even when the control is disabled.
private struct AgentChoiceButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.opacity(configuration.isPressed ? 0.78 : 1)
    }
}
