import Foundation
import Combine

struct FleetActions: Decodable, Equatable {
    let observe: Bool
    let append: Bool
    let cancel: Bool
    let approve: Bool
    let resume: Bool
    let handoff: Bool
}

enum FleetAccess: Equatable {
    case readOnly, review, expired, sent, unknown, unavailable

    var label: String {
        switch self {
        case .readOnly: return String(localized: "Read only")
        case .review: return String(localized: "Needs approval")
        case .expired: return String(localized: "Request expired")
        case .sent: return String(localized: "Decision sent")
        case .unknown: return String(localized: "Outcome unknown")
        case .unavailable: return String(localized: "Access unavailable")
        }
    }
}

struct FleetTask: Decodable, Identifiable, Equatable {
    struct Approval: Decodable, Equatable {
        let tool: String
        let target: String
        let expiresAt: Double?
        var id: String? = nil
        var digest: String? = nil
        var preview: String? = nil
    }
    let id: String
    let hostId: String
    let workspaceName: String
    let state: String
    let createdAt: Double
    let updatedAt: Double
    let lastSeq: Int
    let result: String
    let truncated: Bool
    let approval: Approval?
    var agent: String? = nil
    var capabilities: FleetActions? = nil
    // Approval requires both an explicit capability and the complete bound request.
    var canObserve: Bool { capabilities?.observe ?? true }
    func access(at date: Date) -> FleetAccess {
        guard canObserve else { return .unavailable }
        guard let approval else { return .readOnly }
        guard let deadline = approval.expiresAt, deadline.isFinite, deadline > 0 else {
            return capabilities?.approve == true ? .unavailable : .readOnly
        }
        guard deadline > date.timeIntervalSince1970 * 1000 else { return .expired }
        guard capabilities?.approve == true else { return .readOnly }
        guard let id = approval.id, !id.trimmed.isEmpty, let digest = approval.digest, !digest.trimmed.isEmpty,
              let preview = approval.preview, !preview.trimmed.isEmpty else { return .unavailable }
        return .review
    }
    var canApprove: Bool { access(at: .now) == .review }
    var accessLabel: String { access(at: .now).label }
}

struct FleetEntry: Decodable, Identifiable, Equatable {
    var id: Int { seq }
    let seq: Int
    let at: Double
    let type: String
    var turn: Int? = nil
    var tool: String? = nil
    var target: String? = nil
    var outcome: String? = nil
    var result: String? = nil
    var truncated: Bool? = nil
    var state: String? = nil
    var reason: String? = nil
    var by: String? = nil
    var agent: String? = nil

    var title: String {
        switch type {
        case "turn_started": return String(localized: "Turn \(turn ?? 0) started")
        case "turn_completed": return String(localized: "Turn \(turn ?? 0) completed")
        case "turn_failed": return String(localized: "Turn \(turn ?? 0) failed")
        case "approval_requested": return String(localized: "Approval requested · \(tool ?? "") \(target ?? "")")
        case "approval_decided": return String(localized: "Decision sent from Pocket")
        case "approval_resolved": return String(localized: "Approval · \(outcome ?? "resolved")")
        case "tool_blocked": return String(localized: "Policy blocked · \(tool ?? "") \(target ?? "")")
        case "cancel_requested": return String(localized: "Stop requested · \(by ?? "")")
        case "run_ended": return String(localized: "Task ended · \(state ?? "")")
        case "outcome_unknown": return String(localized: "Mac restarted · outcome needs checking")
        case "owner_released", "orphan_released": return String(localized: "Previous process released · outcome needs checking")
        case "continuation_started": return String(localized: "A new continuation session was started")
        case "worktree_merged": return String(localized: "A workspace was merged into its source branch")
        case "file_restored": return String(localized: "A checkpoint file was restored")
        case "handoff_started": return String(localized: "Turn \(turn ?? 0) handed off · \(agent ?? "agent")")
        case "history_started": return String(localized: "Earlier task · history starts here")
        default: return String(localized: "Task update")
        }
    }
}

struct FleetPage: Decodable {
    let run: FleetTask
    let events: [FleetEntry]
    let firstSeq: Int
    let lastSeq: Int
    let gap: Bool
    let reset: Bool
    let more: Bool
}

struct FleetTimeline {
    private(set) var run: FleetTask?
    private(set) var entries: [FleetEntry] = []
    private(set) var cursor = 0
    private(set) var historyLimited = false

    mutating func merge(_ page: FleetPage) {
        if page.reset || run?.id != page.run.id || run?.hostId != page.run.hostId {
            self = FleetTimeline()
        }
        // Even an idle page may report that the host has pruned cached entries.
        entries.removeAll { $0.seq < page.firstSeq }
        var merged = Dictionary(uniqueKeysWithValues: entries.map { ($0.seq, $0) })
        for e in page.events { merged[e.seq] = e }
        entries = merged.values.sorted { $0.seq < $1.seq }
        cursor = entries.last?.seq ?? 0 // never skip unread pages by using run.lastSeq
        historyLimited = page.firstSeq > 1 || page.gap
        run = page.run
    }
}

protocol FleetReading {
    func fleetTasks() async throws -> [FleetTask]
    func fleetEvents(_ id: String, after: Int) async throws -> FleetPage
}

struct FleetDecision: Encodable, Equatable {
    let operationId: String
    let approvalId: String
    let digest: String
    let expiresAt: Double
    let allow: Bool
}
struct FleetDecisionReceipt: Decodable {
    let operationId: String
    let status: String
}
protocol FleetDecisionSending {
    func fleetDecide(_ id: String, decision: FleetDecision) async throws -> FleetDecisionReceipt
}

@MainActor
final class FleetPocketModel: ObservableObject {
    @Published private(set) var runs: [FleetTask] = []
    @Published private(set) var timeline = FleetTimeline()
    @Published private(set) var message: String?
    @Published var selection: String? { didSet { if oldValue != selection { generation += 1; timeline = FleetTimeline(); decisionMessage = nil } } }
    private var generation = 0
    private var refreshing = false
    @Published private(set) var deciding = false
    @Published private(set) var decisionMessage: String?
    private struct RequestKey: Hashable {
        let host: String
        let task: String
        let approval: String?
        let digest: String?
    }
    private var attempts: [RequestKey: FleetDecision] = [:]
    @Published private var settled: [RequestKey: FleetAccess] = [:]
    @Published private(set) var hasLoaded = false

    func access(_ run: FleetTask, at date: Date) -> FleetAccess {
        let status = run.access(at: date)
        guard run.canObserve else { return .unavailable }
        if let outcome = settled[requestKey(run)] { return outcome }
        return status == .review && message != nil ? .unavailable : status
    }

    private func requestKey(_ run: FleetTask) -> RequestKey {
        RequestKey(host: run.hostId, task: run.id, approval: run.approval?.id, digest: run.approval?.digest)
    }

    func canDecide(_ run: FleetTask, allow: Bool? = nil) -> Bool {
        guard !deciding, access(run, at: .now) == .review, selection == run.id,
              let shared = runs.first(where: { $0.id == run.id }), shared.hostId == run.hostId,
              shared.canApprove, shared.approval == run.approval,
              timeline.run?.hostId == run.hostId, timeline.run?.approval == run.approval,
              timeline.run?.canApprove == true else { return false }
        if let allow, let attempt = attempts[requestKey(run)], attempt.allow != allow { return false }
        return true
    }
    @discardableResult
    func decide(_ client: FleetDecisionSending, run: FleetTask, allow: Bool) async -> Bool {
        guard canDecide(run, allow: allow), let approval = run.approval,
              let id = approval.id, let digest = approval.digest, let deadline = approval.expiresAt else { return false }
        let expected = generation, key = requestKey(run)
        let decision = attempts[key] ?? FleetDecision(operationId: UUID().uuidString.lowercased(), approvalId: id,
                                                      digest: digest, expiresAt: deadline, allow: allow)
        attempts[key] = decision
        deciding = true; decisionMessage = nil
        defer { deciding = false }
        do {
            let receipt = try await client.fleetDecide(run.id, decision: decision)
            guard receipt.operationId == decision.operationId, ["accepted", "unknown"].contains(receipt.status) else { throw LisaError.decode }
            // A late receipt still settles the original request. It must not
            // change an unrelated task's message after navigation.
            settled[key] = receipt.status == "accepted" ? .sent : .unknown
            guard !Task.isCancelled, expected == generation, timeline.run?.approval == run.approval else { return false }
            decisionMessage = receipt.status == "accepted" ? String(localized: "Decision sent. Waiting for the Mac to update.")
                : String(localized: "The outcome is unknown. Check the task on the Mac; this decision will not be sent again.")
            return true
        } catch {
            guard !Task.isCancelled, expected == generation else { return false }
            if Self.accessLost(error) || (error as? LisaError)?.httpStatus == 409 {
                settled[key] = .unavailable
                decisionMessage = String(localized: "This approval is no longer available. Refresh the task on the Mac.")
            } else {
                decisionMessage = String(localized: "The reply was lost. Retry the same decision to retrieve its receipt.")
            }
            return false
        }
    }

    func refresh(_ client: FleetReading) async {
        guard !refreshing else { return }
        refreshing = true
        defer { refreshing = false }
        let expected = generation
        do {
            let next = try await client.fleetTasks()
            guard !Task.isCancelled, expected == generation else { return }
            hasLoaded = true
            runs = next.filter(\.canObserve)
            message = nil
            guard let id = selection else { return }
            guard runs.contains(where: { $0.id == id }) else {
                selection = nil
                message = String(localized: "This task is no longer shared with this Pocket.")
                return
            }
            // At most 500 retained entries; each page checks the share again.
            for _ in 0..<5 {
                let page = try await client.fleetEvents(id, after: timeline.cursor)
                guard !Task.isCancelled, expected == generation else { return }
                guard page.run.id == id else { throw LisaError.decode }
                guard page.run.canObserve else { throw LisaError.http(403) }
                if let previous = timeline.run, previous.approval != page.run.approval {
                    decisionMessage = nil
                }
                timeline.merge(page)
                if !page.more { break }
            }
        } catch {
            guard !Task.isCancelled, expected == generation else { return }
            if Self.accessLost(error) {
                runs = []
                selection = nil
                timeline = FleetTimeline()
                message = String(localized: "Access unavailable. Check the task share and secure pairing on this Mac, and update LISA if needed.")
            } else {
                message = String(localized: "Connection interrupted. Showing the last received update; retrying automatically.")
            }
        }
    }

    private static func accessLost(_ error: Error) -> Bool {
        if let code = (error as? LisaError)?.httpStatus { return [401, 403, 404].contains(code) }
        if let link = error as? RemoteLinkError {
            switch link {
            case .notAllowed, .signIn, .invalidPeer: return true
            default: break
            }
        }
        return false
    }
}
