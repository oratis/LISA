import SwiftUI
import WakieKit

struct MenuPing: Decodable {
    var online: Bool?
    var mood: String?
    var current_desire: String?
    var last_idle_message_text: String?
}

struct MenuSessions: Decodable {
    let sessions: [MenuSession]
}

struct MenuSession: Decodable {
    let state: String
    var agent: String?
    var project: String?
    var activity: Activity?

    struct Activity: Decodable {
        var gitBranch: String?
        var turnCount: Int?
        var tokens: Tokens?
        var lastTools: [String]?
        var filesTouched: [String]?
        var lastCommandName: String?
        var lastError: String?
        var pendingPermission: String?
    }

    struct Tokens: Decodable {
        var input: Int?
        var output: Int?
    }

    var priority: Int {
        switch state {
        case "error": return 0
        case "waiting": return 1
        case "working": return 2
        default: return 3
        }
    }

    var status: String {
        switch state {
        case "error": return workspaceText("Error")
        case "waiting": return workspaceText("Waiting")
        case "working": return workspaceText("Working")
        case "done": return workspaceText("Done")
        case "idle": return workspaceText("Idle")
        default: return workspaceText("Unknown")
        }
    }

    var name: String {
        let kind = agent == "claude-code" ? "Claude Code" : agent == "codex" ? "Codex"
            : agent == "lisa" ? "Lisa" : (agent ?? workspaceText("Agent"))
        var label = project ?? ""
        if let branch = activity?.gitBranch, !branch.isEmpty {
            label = branch.hasPrefix("claude/") ? String(branch.dropFirst(7)) : branch
        }
        return label.isEmpty ? kind : "\(kind) · \(label)"
    }

    // Match the Web roster's structural activity. Do not fetch transcripts.
    var detail: String {
        guard let a = activity else { return "" }
        if let p = a.pendingPermission, !p.isEmpty { return workspaceFormat("Wants to run %@", p) }
        var parts: [String] = []
        if let e = a.lastError, !e.isEmpty { parts.append("✗ " + e) }
        if let n = a.turnCount, n > 0 { parts.append(workspaceFormat("Turn %ld", n)) }
        if let tokens = a.tokens {
            let sum = (tokens.input ?? 0) + (tokens.output ?? 0)
            if sum > 0 { parts.append(sum >= 1000 ? "\(Int((Double(sum) / 1000).rounded()))k tok" : "\(sum) tok") }
        }
        if let c = a.lastCommandName, !c.isEmpty { parts.append("$ " + c) }
        let tool = a.lastTools?.last ?? ""
        let file = a.filesTouched?.last?.split(separator: "/").last.map(String.init) ?? ""
        let last = [tool, file].filter { !$0.isEmpty }.joined(separator: " ")
        if !last.isEmpty { parts.append(last) }
        return parts.joined(separator: " · ")
    }
}

/// A failed roster request must never be translated to a successful empty list.
/// Each request is scoped to one installation of the My Mac status item.
struct MenuSnapshot {
    enum Summary: Equatable {
        case checking, offline, stale, idle, working(Int), waiting(Int), error(Int)
    }
    private var request: UUID?
    private(set) var ping: MenuPing?
    private(set) var sessions: [MenuSession] = []
    private(set) var updatedAt: Date?
    private(set) var checked = false
    private(set) var stale = false
    var refreshing: Bool { request != nil }

    mutating func begin() -> UUID {
        let id = UUID()
        request = id
        return id
    }

    @discardableResult
    mutating func receive(_ id: UUID, ping: MenuPing?, sessions: [MenuSession]?, at date: Date = Date()) -> Bool {
        guard id == request else { return false }
        request = nil
        checked = true
        self.ping = ping?.online == true ? ping : nil
        stale = sessions == nil
        if let sessions {
            self.sessions = sessions.sorted { $0.priority < $1.priority }
            updatedAt = date
        }
        return true
    }

    var summary: Summary {
        guard checked else { return .checking }
        guard ping != nil else { return .offline }
        guard !stale else { return .stale }
        switch sessions.first?.state {
        case "error": return .error(sessions.filter { $0.state == "error" }.count)
        case "waiting": return .waiting(sessions.filter { $0.state == "waiting" }.count)
        case "working": return .working(sessions.filter { $0.state == "working" }.count)
        default: return .idle
        }
    }

    // The badge prioritizes waiting/errors over work. Look at every session,
    // and never extend an assertion on behalf of a retained, stale roster.
    var localWork: Bool? {
        guard ping?.online == true, !stale else { return nil }
        return sessions.contains { $0.state == "working" }
    }

    var lastUpdate: String {
        guard let updatedAt else { return "" }
        return updatedAt.formatted(date: Calendar.current.isDateInToday(updatedAt) ? .omitted : .abbreviated,
                                   time: .shortened)
    }
}

struct AgentMenu: View {
    @ObservedObject var controller: MenuBarController

    var body: some View {
        AgentMenuContent(data: controller.snapshot, starting: BackendController.shared.isStarting,
                         failure: BackendController.shared.lastFailure,
                         desktopActive: controller.desktopWallpaperActive,
                         wakie: controller.wakie,
                         action: controller.handle)
            .background(GeometryReader { geometry in
                Color.clear.onChange(of: geometry.size) { controller.resizePopover($0) }
            })
    }
}

struct AgentMenuContent: View {
    enum Action { case refresh, setup, start, chat, pair, delegate, room, desktopWallpaper }
    let data: MenuSnapshot
    let starting: Bool
    let failure: String?
    var desktopActive: Bool = false
    let wakie: WakieController
    let action: (Action) -> Void

    private var service: String {
        if !data.checked { return workspaceText("Checking this Mac…") }
        return workspaceText(data.ping != nil ? "Local service online" : "Local service offline")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 13) {
            HStack(spacing: 10) {
                lisaArtwork("lisa", fallback: "person.crop.circle").resizable().scaledToFit()
                    .frame(width: 40, height: 40).clipShape(Circle()).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 5) {
                        Text("Lisa").font(.system(size: 16, weight: .semibold))
                        if let mood = data.ping?.mood { Text(mood).font(.callout).foregroundStyle(.secondary).lineLimit(1) }
                    }
                    HStack(spacing: 5) {
                        Circle().fill(data.ping != nil ? Color.green : .gray).frame(width: 7, height: 7)
                        Text(service).font(.callout).foregroundStyle(.secondary)
                    }
                }
                Spacer()
                Button { action(.refresh) } label: {
                    Label(workspaceText(data.refreshing ? "Refreshing…" : "Refresh"), systemImage: "arrow.clockwise")
                }.accessibilityIdentifier("menu.refresh")
            }
            Divider()
            WakieMenuRow(model: wakie)
            if data.summary == .offline {
                offline
            } else if let ping = data.ping {
                activityDetails(ping)
                Button { action(.delegate) } label: {
                    Label(workspaceText("Delegate a task"), systemImage: "plus").frame(maxWidth: .infinity)
                }.buttonStyle(CompactPrimaryButton())
                    .accessibilityIdentifier("menu.delegate")
            }
            if data.ping != nil {
                HStack {
                    Button { action(.room) } label: {
                        Label(workspaceText("Open Room Window"), systemImage: "house")
                            .minimumScaleFactor(0.85).frame(maxWidth: .infinity)
                    }
                    Button { action(.desktopWallpaper) } label: {
                        Label(
                            workspaceText(desktopActive ? "Room on Desktop" : "Set as Desktop"),
                            systemImage: desktopActive ? "desktopcomputer.and.arrow.down" : "desktopcomputer"
                        ).frame(maxWidth: .infinity)
                    }
                }
            }
            HStack {
                if data.ping != nil {
                    Button { action(.pair) } label: {
                        Label(workspaceText("Connect Pocket"), systemImage: "iphone").frame(maxWidth: .infinity)
                    }
                }
                Button { action(.chat) } label: {
                    Label(workspaceText("Open chat"), systemImage: "bubble.left").frame(maxWidth: .infinity)
                }
            }
        }
        .padding(16).frame(width: 354).fixedSize(horizontal: false, vertical: true)
    }

    // Bound only the activity details. The service, Wakie controls and
    // actions must stay reachable even with six rows and a stale warning.
    private func activityDetails(_ ping: MenuPing) -> some View {
        let limit = max(155, min(370, (NSScreen.main?.visibleFrame.height ?? 720) - 330))
        let details = VStack(alignment: .leading, spacing: 13) {
            if data.stale {
                CloudNoticeView(notice: CloudNotice(text: data.updatedAt == nil
                    ? workspaceText("Couldn’t update the agent list. Current activity is unknown.")
                    : workspaceFormat("Couldn’t update the agent list. Showing the last snapshot from %@.", data.lastUpdate),
                    kind: .warning))
            }
            if !data.stale || !data.sessions.isEmpty { roster }
            if let desire = ping.current_desire, !desire.isEmpty {
                excerpt(workspaceText("Currently wanting"), desire)
            }
            if let reflection = ping.last_idle_message_text, !reflection.isEmpty {
                excerpt(workspaceText("Last reflection"), reflection)
            }
        }
        return ViewThatFits(in: .vertical) {
            details.fixedSize(horizontal: false, vertical: true)
            ScrollView { details.frame(maxWidth: .infinity, alignment: .leading).padding(.trailing, 5) }
                .frame(height: limit)
        }.frame(maxHeight: limit, alignment: .top)
    }

    private var offline: some View {
        VStack(alignment: .leading, spacing: 9) {
            Text(workspaceText(starting ? "Starting Lisa…" : "The Lisa service isn’t responding."))
            if !starting, let failure {
                Text(failure).foregroundStyle(.secondary).font(.callout)
                    .lineLimit(5).help(failure).fixedSize(horizontal: false, vertical: true)
            }
            HStack {
                Button(workspaceText("Start Lisa")) { action(.start) }.keyboardShortcut(.defaultAction)
                Button(workspaceText("Set Up Lisa…")) { action(.setup) }
            }.disabled(starting)
        }
    }

    private var roster: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack {
                Text(workspaceText(data.stale ? "Last snapshot" : "Agent sessions")).fontWeight(.medium)
                Spacer()
                Text(data.lastUpdate)
            }.font(.callout).foregroundStyle(.secondary)
            if data.sessions.isEmpty {
                Text(workspaceText("No agent sessions")).foregroundStyle(.secondary)
            }
            ForEach(Array(data.sessions.prefix(6).enumerated()), id: \.offset) { index, session in
                if index != 0 { Divider() }
                agentRow(session)
            }
            if data.sessions.count > 6 {
                Text(workspaceFormat("+%ld more", data.sessions.count - 6)).font(.callout).foregroundStyle(.secondary)
            }
        }
    }

    private func agentRow(_ session: MenuSession) -> some View {
        let color: Color = session.state == "error" ? .red : session.state == "waiting" ? .orange
            : session.state == "working" ? .green : .secondary
        let icon = ["claude-code": "claude", "codex": "codex", "lisa": "lisa"][session.agent ?? ""]
        return HStack(spacing: 10) {
            if let icon {
                lisaArtwork(icon, fallback: "terminal").resizable().scaledToFit()
                    .frame(width: 31, height: 31).clipShape(RoundedRectangle(cornerRadius: 8))
                    .accessibilityHidden(true)
            } else {
                Image(systemName: "terminal").font(.title2).frame(width: 31, height: 31).accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(session.name).fontWeight(.medium).foregroundStyle(data.stale ? Color.secondary : .primary)
                if !session.detail.isEmpty {
                    Text(session.detail).font(.callout).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
            HStack(spacing: 5) {
                Circle().fill(data.stale ? Color.secondary : color).frame(width: 6, height: 6)
                Text(session.status).font(.callout).foregroundStyle(data.stale ? Color.secondary : .primary)
            }.fixedSize()
        }
        .lineLimit(1).help([session.name, session.detail].joined(separator: "\n"))
        .accessibilityElement(children: .combine)
    }

    private func excerpt(_ title: String, _ body: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).fontWeight(.medium)
            Text(String(body.prefix(160))).foregroundStyle(.secondary).lineLimit(2)
        }.font(.callout)
    }
}
