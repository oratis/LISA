import XCTest
import SwiftUI
@testable import LisaPocket

final class FleetApprovalTests: XCTestCase {
    private func makeRun(id: String = "task", host: String = "mac", approvalID: String = "request", granted: Bool = true,
                     expires: Double? = Date().addingTimeInterval(60).timeIntervalSince1970 * 1000,
                     workspace: String = "Project", file: String = "notes.txt") -> FleetTask {
        FleetTask(id: id, hostId: host, workspaceName: workspace, state: "approval", createdAt: 1,
                  updatedAt: 2, lastSeq: 1, result: "", truncated: false,
                  approval: FleetTask.Approval(tool: "Edit", target: file, expiresAt: expires,
                                               id: approvalID, digest: "digest-\(approvalID)", preview: "{\"new_string\":\"new\"}"),
                  capabilities: FleetActions(observe: true, append: false, cancel: false, approve: granted, resume: false, handoff: false))
    }
    @MainActor private final class Client: FleetReading, FleetDecisionSending {
        var task: FleetTask
        var sent: [FleetDecision] = []
        var error: Error?
        var status = "accepted"
        var beforeReply: (() -> Void)?
        init(_ task: FleetTask) { self.task = task }
        func fleetTasks() async throws -> [FleetTask] { [task] }
        func fleetEvents(_ id: String, after: Int) async throws -> FleetPage {
            FleetPage(run: task, events: [], firstSeq: 1, lastSeq: 1, gap: false, reset: false, more: false)
        }
        func fleetDecide(_ id: String, decision: FleetDecision) async throws -> FleetDecisionReceipt {
            sent.append(decision); beforeReply?()
            if let error { throw error }
            return FleetDecisionReceipt(operationId: decision.operationId, status: status)
        }
    }
    @MainActor func testFleetCardsFitAtCompactWidth() throws {
        let now = Date()
        let fixtures = [
            makeRun(id: "5c4d291a", workspace: "LISA", file: "src/nav.ts"),
            makeRun(id: "b04f375e", granted: false, workspace: "Website", file: "src/header.ts"),
            makeRun(id: "a918561f", expires: now.addingTimeInterval(-360).timeIntervalSince1970 * 1000,
                    workspace: "Notes", file: "src/sidebar.ts")
        ]
        for scheme in [ColorScheme.light, .dark] {
            let cards = VStack(spacing: 12) {
                ForEach(fixtures) { run in
                    FleetTaskCard(run: run, access: run.access(at: now))
                }
            }.padding(16).frame(width: 360).background(Theme.bgDeep)
                .environment(\.colorScheme, scheme)
            let renderer = ImageRenderer(content: cards)
            renderer.scale = 2
            let image = try XCTUnwrap(renderer.uiImage)
            XCTAssertEqual(image.size.width, 360)
            let artifact = XCTAttachment(image: image)
            artifact.name = "ios-after-fleet-\(scheme)"
            artifact.lifetime = .keepAlways
            add(artifact)
        }
    }

    func testExpiryIsIndependentOfReadOnlyStatus() {
        let before = Date(timeIntervalSince1970: 10)
        XCTAssertEqual(makeRun(granted: false, expires: 20_000).access(at: before), .readOnly)
        XCTAssertEqual(makeRun(expires: 10_000).access(at: before), .expired)
        XCTAssertEqual(makeRun(granted: false, expires: 10_000).access(at: before), .expired)
        XCTAssertEqual(makeRun(expires: 0).access(at: before), .unavailable)
        XCTAssertEqual(makeRun(expires: nil).access(at: before), .unavailable)
        XCTAssertEqual(makeRun(granted: false, expires: nil).access(at: before), .readOnly)
        XCTAssertEqual(makeRun(approvalID: "", expires: 20_000).access(at: before), .unavailable)
        XCTAssertEqual(makeRun(expires: 20_000).access(at: before), .review)
    }

    @MainActor func testSettledRequestLeavesActionableGroupEvenBeforeHostRefresh() async {
        let task = makeRun(), client = Client(task), model = FleetPocketModel()
        model.selection = task.id
        await model.refresh(client)
        _ = await model.decide(client, run: task, allow: true)
        model.selection = nil
        await model.refresh(client)
        XCTAssertEqual(model.access(task, at: .now), .sent)
        XCTAssertEqual(model.access(makeRun(approvalID: "new"), at: .now), .review)
    }

    func testOnlyAnExplicitGrantAndCompleteUnexpiredRequestEnableApproval() throws {
        XCTAssertFalse(makeRun(granted: false).canApprove)
        XCTAssertFalse(makeRun(expires: 1).canApprove)
        XCTAssertTrue(makeRun().canApprove)
        let legacy = #"{"id":"task","hostId":"mac","workspaceName":"Project","state":"approval","createdAt":1,"updatedAt":2,"lastSeq":1,"result":"","truncated":false,"approval":{"tool":"Edit","target":"notes.txt","expiresAt":9000000000000},"capabilities":{"observe":true,"append":false,"cancel":false,"approve":true,"resume":false,"handoff":false}}"#
        XCTAssertFalse(try JSONDecoder().decode(FleetTask.self, from: Data(legacy.utf8)).canApprove)
    }
    @MainActor func testLostReplyRetriesIdenticalDecisionAndDoesNotAllowChangingTheAnswer() async {
        let task = makeRun(), client = Client(makeRun()), model = FleetPocketModel()
        client.task = task
        model.selection = task.id; await model.refresh(client)
        client.error = URLError(.networkConnectionLost)
        let first = await model.decide(client, run: task, allow: true)
        XCTAssertFalse(first); XCTAssertEqual(client.sent.count, 1)
        XCTAssertFalse(model.canDecide(task, allow: false))
        let opposite = await model.decide(client, run: task, allow: false)
        XCTAssertFalse(opposite); XCTAssertEqual(client.sent.count, 1)
        client.error = nil
        let retry = await model.decide(client, run: task, allow: true)
        XCTAssertTrue(retry); XCTAssertEqual(client.sent.count, 2)
        XCTAssertEqual(client.sent[0], client.sent[1])
        XCTAssertFalse(model.canDecide(task))
    }
    @MainActor func testUnknownOutcomeOrServerRejectionCannotBeResent() async {
        for error in [nil, LisaError.http(403), LisaError.http(409)] as [Error?] {
            let task = makeRun(), model = FleetPocketModel(), client = Client(makeRun())
            client.task = task; client.status = "unknown"; client.error = error
            model.selection = task.id; await model.refresh(client)
            _ = await model.decide(client, run: task, allow: false)
            XCTAssertFalse(model.canDecide(task))
            _ = await model.decide(client, run: task, allow: false)
            XCTAssertEqual(client.sent.count, 1)
            XCTAssertNotNil(model.decisionMessage)
        }
    }
    @MainActor func testChangedRequestOrDifferentMacCannotUseAnOpenPreview() async {
        let task = makeRun(), client = Client(makeRun()), model = FleetPocketModel()
        client.task = task; model.selection = task.id; await model.refresh(client)
        client.task = makeRun(approvalID: "replacement"); await model.refresh(client)
        XCTAssertFalse(model.canDecide(task))
        _ = await model.decide(client, run: task, allow: true)
        let current = client.task
        client.task = makeRun(host: "another-mac", approvalID: "replacement"); await model.refresh(client)
        XCTAssertFalse(model.canDecide(current)); XCTAssertTrue(client.sent.isEmpty)
    }
    @MainActor func testReplyAfterLeavingTaskDoesNotChangeTheNewTaskMessage() async {
        let task = makeRun(), client = Client(makeRun()), model = FleetPocketModel()
        client.task = task; model.selection = task.id; await model.refresh(client)
        client.beforeReply = { model.selection = "another-task" }
        let result = await model.decide(client, run: task, allow: true)
        XCTAssertFalse(result); XCTAssertNil(model.decisionMessage)
        XCTAssertEqual(model.selection, "another-task"); XCTAssertNil(model.timeline.run)
    }
}
