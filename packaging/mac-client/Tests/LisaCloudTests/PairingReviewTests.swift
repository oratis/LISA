import XCTest
@testable import Lisa

@MainActor
final class PairingReviewTests: XCTestCase {
    private let request: [String: Any] = [
        "id": "phone", "code": "A1B2 C3D4 E5F6", "secure": true, "name": "Test iPhone",
    ]

    func testStatusFailureCancelsReviewAndRequiresExplicitComparisonAfterRecovery() async throws {
        var offline = false
        var approvals = 0
        let model = CloudConnectionModel { path, body in
            if path == "approve" {
                approvals += 1
                XCTAssertEqual(body?["code"] as? String, "A1B2 C3D4 E5F6")
                XCTAssertEqual(body?["id"] as? String, "phone")
                return ["pending": [], "devices": [self.request]]
            }
            XCTAssertEqual(path, "status")
            if offline { throw URLError(.timedOut) }
            // A local status response is authoritative even when the relay is offline.
            return ["online": false, "pending": [self.request]]
        }
        await model.refresh()
        let device = try XCTUnwrap(model.state.pending.first)
        model.compare(device)
        XCTAssertEqual(model.approval, device)
        offline = true
        await model.refresh()
        XCTAssertFalse(model.available)
        XCTAssertFalse(model.canCompare(device))
        XCTAssertNil(model.approval)
        XCTAssertEqual(model.state.pending.first?.name, "Test iPhone")
        await model.approve(device)
        offline = false
        await model.refresh()
        await model.approve(device)
        XCTAssertEqual(approvals, 0)
        model.compare(device)
        await model.approve(device)
        XCTAssertEqual(approvals, 1)
        XCTAssertEqual(model.state.devices.count, 1)
        XCTAssertNil(model.approval)
        XCTAssertEqual(model.notice?.kind, .success)
    }

    func testChangedCodeNamePolicyExpiryOrWithdrawalStopsFinalApproval() async throws {
        let updates: [[String: Any]] = [
            ["code": "FFFF 1111 2222"], ["name": "Other phone"], ["secure": false],
            ["expiresAt": 1_700_000_000_000.0], ["fleet": true], ["code": ""], ["id": "other"], [:],
        ]
        for change in updates {
            var count = 0
            let model = CloudConnectionModel { path, _ in
                XCTAssertEqual(path, "status", "An invalid review must never POST approval")
                count += 1
                if count == 1 { return ["pending": [self.request]] }
                let replacement = self.request.merging(change) { _, new in new }
                return ["pending": change.isEmpty ? [] : [replacement], "requireSecurePairing": true]
            }
            await model.refresh()
            let device = try XCTUnwrap(model.state.pending.first)
            model.compare(device)
            await model.approve(device)
            XCTAssertNil(model.approval)
            XCTAssertEqual(count, 2)
            XCTAssertFalse(model.canCompare(device))
        }
    }

    func testLateStatusCannotReinstateWithdrawnRequest() async {
        var firstReply: CheckedContinuation<[String: Any], Error>?
        let model = CloudConnectionModel { _, _ in
            if firstReply != nil { return ["pending": []] }
            return try await withCheckedThrowingContinuation { firstReply = $0 }
        }
        let first = Task { await model.refresh() }
        for _ in 0..<200 where firstReply == nil { try? await Task.sleep(nanoseconds: 5_000_000) }
        guard firstReply != nil else { return XCTFail("Expected a pending request") }
        await model.refresh()
        firstReply?.resume(returning: ["pending": [request]])
        await first.value
        XCTAssertTrue(model.state.pending.isEmpty)
    }

    func testCancelDuringFinalCheckDoesNotSendApproval() async throws {
        var reply: CheckedContinuation<[String: Any], Error>?
        let model = CloudConnectionModel { path, _ in
            XCTAssertEqual(path, "status")
            return try await withCheckedThrowingContinuation { reply = $0 }
        }
        model.loaded = true
        model.state = CloudConnectionState(["pending": [request]])
        let device = try XCTUnwrap(model.state.pending.first)
        model.compare(device)
        let operation = Task { await model.approve(device) }
        for _ in 0..<200 where reply == nil { try? await Task.sleep(nanoseconds: 5_000_000) }
        guard reply != nil else { return XCTFail("Expected a pending request") }
        model.cancelApproval()
        reply?.resume(returning: ["pending": [request]])
        await operation.value
        XCTAssertNil(model.approval)
        XCTAssertNil(model.notice)
    }

    func testServerRejectingApprovalInvalidatesVisibleCode() async throws {
        let model = CloudConnectionModel { path, _ in
            if path == "approve" { throw NSError(domain: "LISARemote", code: 409) }
            return ["pending": [self.request]]
        }
        await model.refresh()
        let device = try XCTUnwrap(model.state.pending.first)
        model.compare(device)
        await model.approve(device)
        XCTAssertFalse(model.canCompare(device))
        XCTAssertNil(model.approval)
        XCTAssertEqual(model.notice?.kind, .error)
    }
}
