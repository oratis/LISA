import XCTest
@testable import Lisa

final class AgentMenuTests: XCTestCase {
    private let online = MenuPing(online: true)

    func testRosterFailureAndEmptyAreDistinctFromServiceFailure() {
        var data = MenuSnapshot()
        XCTAssertEqual(data.summary, .checking)
        let missing = data.begin()
        data.receive(missing, ping: online, sessions: nil)
        XCTAssertEqual(data.summary, .stale)
        XCTAssertNil(data.updatedAt)

        let empty = data.begin()
        data.receive(empty, ping: online, sessions: [])
        XCTAssertEqual(data.summary, .idle)
        XCTAssertNotNil(data.updatedAt)

        let disconnected = data.begin()
        data.receive(disconnected, ping: nil, sessions: [])
        XCTAssertEqual(data.summary, .offline)
    }

    func testStaleSnapshotRetainsLastSuccessfulTimeAndActivityUntilRecovery() throws {
        var data = MenuSnapshot()
        let payload = Data(#"""
            {"sessions":[
                {"state":"working","agent":"codex","project":"tools","sessionId":"s1"},
                {"state":"waiting","agent":"claude-code","project":"app","sessionId":"s2",
                 "activity":{"gitBranch":"claude/layout","pendingPermission":"Edit"}}
            ]}
            """#.utf8)
        let rows = try JSONDecoder().decode(MenuSessions.self, from: payload).sessions
        let time = Date(timeIntervalSince1970: 100)
        let first = data.begin()
        data.receive(first, ping: online, sessions: rows, at: time)
        XCTAssertEqual(data.summary, .waiting(1))
        XCTAssertEqual(data.sessions.first?.name, "Claude Code · layout")
        XCTAssertTrue(try XCTUnwrap(data.sessions.first).detail.contains("Edit"))

        let timeout = data.begin()
        data.receive(timeout, ping: online, sessions: nil)
        XCTAssertEqual(data.summary, .stale)
        XCTAssertEqual(data.updatedAt, time)
        XCTAssertEqual(data.sessions.map(\.state), ["waiting", "working"])

        let success = data.begin()
        data.receive(success, ping: online, sessions: [MenuSession(state: "working")])
        XCTAssertEqual(data.summary, .working(1))
        XCTAssertEqual(data.sessions.count, 1)
        XCTAssertNotEqual(data.updatedAt, time)
    }

    func testLatePollCannotReplaceCurrentDataOrRestorePreviousWorkspace() {
        var data = MenuSnapshot()
        let poll = data.begin()
        let refresh = data.begin()
        data.receive(refresh, ping: online, sessions: [MenuSession(state: "error"), MenuSession(state: "waiting")])
        XCTAssertFalse(data.receive(poll, ping: nil, sessions: nil))
        XCTAssertEqual(data.summary, .error(1))
        let old = data.begin()
        data = MenuSnapshot()
        XCTAssertFalse(data.receive(old, ping: online, sessions: [MenuSession(state: "working")]))
        XCTAssertNil(data.updatedAt)
        XCTAssertEqual(data.summary, .checking)
    }
}

@MainActor
final class DelegationTests: XCTestCase {
    private let availability: [String: Any] = [
        "available": true,
        "agents": [["id": "claude", "available": false], ["id": "codex", "available": true]],
    ]

    func testStatusMustAllowBothTerminalAndCommand() async {
        let model = DelegationModel { path, body in
            XCTAssertEqual(path, "pty/status")
            XCTAssertNil(body)
            var result = self.availability
            result["available"] = false
            result["reason"] = "disabled"
            return (200, result)
        }
        XCTAssertFalse(model.canStart)
        model.draft = "  \n "
        XCTAssertFalse(model.canStart)
        model.choose(.codex)
        XCTAssertEqual(model.chosen, .managed)
        await model.check()
        model.choose(.codex)
        XCTAssertEqual(model.chosen, .managed)
        XCTAssertNotNil(model.reason(.codex))
        model.draft = "Outline a handoff"
        XCTAssertTrue(model.canStart)
    }

    func testExplicitFailureKeepsDraftAndRequiresManualStart() async {
        var calls = [String]()
        let model = DelegationModel { path, body in
            calls.append(path)
            switch path {
            case "pty/status": return (200, self.availability)
            case "pty/start":
                XCTAssertEqual(body, ["agent": "codex", "task": "Project summary"])
                return (503, ["error": "cli_missing"])
            case "managed/start":
                XCTAssertEqual(body, ["task": "Project summary"])
                return (200, ["ok": true, "agent": ["id": "fixture"]])
            default:
                XCTFail(path)
                return (500, [:])
            }
        }
        let draft = "  Project summary\n"
        model.draft = draft
        await model.check()
        model.choose(.claude)
        XCTAssertEqual(model.chosen, .managed)
        model.choose(.codex)
        XCTAssertEqual(model.chosen, .codex)
        await model.start()
        XCTAssertFalse(model.canStart)
        XCTAssertNotNil(model.failure)
        model.choose(.managed)
        XCTAssertTrue(model.canStart)
        XCTAssertEqual(model.draft, draft)
        XCTAssertEqual(calls, ["pty/status", "pty/start"])
        await model.start()
        XCTAssertTrue(model.accepted)
        XCTAssertFalse(model.canStart)
        XCTAssertEqual(calls, ["pty/status", "pty/start", "managed/start"])
    }

    func testNoDuplicateStartDuringSubmissionOrAfterUnknownOutcome() async {
        var reply: CheckedContinuation<(Int, [String: Any]), Error>?
        var calls = 0
        let model = DelegationModel { _, _ in
            calls += 1
            return try await withCheckedThrowingContinuation { reply = $0 }
        }
        model.draft = "Review my notes"
        let first = Task { await model.start() }
        for _ in 0..<200 where reply == nil { try? await Task.sleep(nanoseconds: 5_000_000) }
        guard reply != nil else { return XCTFail("Expected a pending request") }
        XCTAssertTrue(model.submitting)
        await model.start()
        reply?.resume(throwing: URLError(.timedOut))
        await first.value
        XCTAssertTrue(model.outcomeUnknown)
        XCTAssertFalse(model.accepted)
        XCTAssertFalse(model.canStart)
        XCTAssertEqual(model.draft, "Review my notes")
        await model.start()
        XCTAssertEqual(calls, 1)
    }

    func testFailedAvailabilityCheckDisablesPreviouslySelectedCommand() async {
        var checks = 0
        let model = DelegationModel { _, _ in
            checks += 1
            if checks == 1 { return (200, self.availability) }
            throw URLError(.notConnectedToInternet)
        }
        model.draft = "Outline a handoff"
        await model.check()
        model.choose(.codex)
        XCTAssertTrue(model.canStart)
        await model.check()
        XCTAssertFalse(model.canStart)
        XCTAssertNotNil(model.reason(.codex))
        model.choose(.managed)
        XCTAssertTrue(model.canStart)
    }
}
