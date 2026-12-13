import XCTest
@testable import LisaPocket

/// Intercept requests at the existing client boundary. An artifact's display
/// metadata must never choose the origin or URL that receives credentials.
private final class TaskArtifactStub: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        guard let url = request.url else { return }
        XCTAssertEqual(request.httpMethod, "GET")
        XCTAssertEqual(url.host, "tasks.example")
        XCTAssertEqual(url.path, "/api/tasks/brief/runs/latest/artifacts/result")
        XCTAssertNil(url.query)
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil,
                                       headerFields: ["Content-Type": "text/markdown; charset=utf-8"])!
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data("# Daily brief".utf8))
        client?.urlProtocolDidFinishLoading(self)
    }
    override func stopLoading() {}
}

final class TasksTests: XCTestCase {
    func testPreviewUsesOnlyTheBoundTaskRunAndArtifact() async throws {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [TaskArtifactStub.self]
        let session = URLSession(configuration: configuration)
        defer { session.invalidateAndCancel() }
        let client = LisaClient(config: ServerConfig(host: "tasks.example", port: 443, scheme: "https"), session: session)
        let file = LisaTaskArtifact(id: "result", kind: "file", title: nil, value: nil, filename: "brief.md",
                                    previewUrl: "https://other.example/preview", downloadUrl: "https://other.example/download")
        let preview = try await client.taskArtifactPreview(taskId: "brief", runId: "latest", artifact: file)
        XCTAssertEqual(preview.title, "brief.md")
        XCTAssertEqual(preview.text, "# Daily brief")
        XCTAssertNil(preview.linkURL)
    }

    func testClientCapabilitiesDecodeTruthfullyIncludingUnknownStatuses() throws {
        let json = """
        {
          "edition": "cloud",
          "surface": "cloud",
          "profile": "cloud-chat",
          "location": "cloud",
          "canApprove": true,
          "tasks": { "status": "disabled", "reason": "Cloud tasks disabled.", "supportedKinds": [] },
          "approvals": { "status": "available" },
          "connectors": { "status": "unsupported", "reason": "Mac only." },
          "localTools": { "status": "unsupported" },
          "cloudWorkspace": { "status": "available" },
          "artifacts": { "status": "future_state" }
        }
        """
        let caps = try JSONDecoder().decode(ClientCapabilities.self, from: Data(json.utf8))
        XCTAssertEqual(caps.edition, "cloud")
        XCTAssertFalse(caps.tasks.isAvailable)
        XCTAssertEqual(caps.tasks.reason, "Cloud tasks disabled.")
        XCTAssertTrue(caps.approvals.isAvailable)
        XCTAssertFalse(caps.artifacts.isAvailable)
    }

    func testConservativeFallbackNeverFakesCloudTasks() {
        let cloud = ClientCapabilities.conservativeFallback(isCloud: true)
        XCTAssertFalse(cloud.tasks.isAvailable)
        XCTAssertTrue(cloud.tasks.supportedKinds.isEmpty)
        XCTAssertFalse(cloud.canApprove)

        let mac = ClientCapabilities.conservativeFallback(isCloud: false)
        XCTAssertTrue(mac.tasks.isAvailable)
        XCTAssertEqual(mac.location, "mac")
    }

    func testErrorsAndCapabilityLimitsNeverBecomeFirstUse() {
        guard case .failed = TaskListContent.failed("offline").filtered(by: "goal"),
              case .loading = TaskListContent.loading.filtered(by: "all"),
              case .unavailable = TaskListContent.unavailable("disabled").filtered(by: "goal"),
              case .empty = TaskListContent.results([]).filtered(by: "goal") else {
            return XCTFail("Filtering must preserve the server state")
        }
    }

    func testTaskGoalMilestonesAndSafeArtifactDecoding() throws {
        let taskJson = """
        {
          "id": "tsk_1",
          "kind": "goal",
          "title": "Ship Q4 report",
          "instruction": "Compile metrics and draft summary.",
          "host": "home",
          "state": "scheduled",
          "enabled": true,
          "schedule": { "expr": "weekdays:09:00", "tz": "America/Los_Angeles" },
          "goalMilestones": [
            { "id": "m1", "title": "Gather data", "done": true, "evidence": "metrics.csv verified" },
            { "id": "m2", "title": "Draft brief", "done": false }
          ]
        }
        """
        let task = try JSONDecoder().decode(LisaTask.self, from: Data(taskJson.utf8))
        XCTAssertEqual(task.scheduleDisplay, "weekdays:09:00 (America/Los_Angeles)")
        XCTAssertEqual(task.goalMilestones?.count, 2)
        XCTAssertEqual(task.goalMilestones?.first?.evidence, "metrics.csv verified")
        let content = TaskListContent.results([task])
        guard case .noMatches = content.filtered(by: "watcher"),
              case .results(let items) = content.filtered(by: "all") else {
            return XCTFail("An empty category must not hide other tasks")
        }
        XCTAssertEqual(items.map(\.id), ["tsk_1"])

        let runJson = """
        {
          "id": "run_1",
          "taskId": "tsk_1",
          "startedAt": 1700000000000,
          "state": "succeeded",
          "summary": "Brief ready.",
          "artifacts": [
            {
              "id": "brief",
              "kind": "file",
              "title": "Q4 Brief",
              "filename": "brief.md",
              "previewUrl": "/api/tasks/tsk_1/runs/run_1/artifacts/brief",
              "downloadUrl": "/api/tasks/tsk_1/runs/run_1/artifacts/brief?download=1"
            }
          ]
        }
        """
        let run = try JSONDecoder().decode(LisaTaskRun.self, from: Data(runJson.utf8))
        XCTAssertEqual(run.artifacts?.first?.displayTitle, "Q4 Brief")
        XCTAssertNil(run.artifacts?.first?.value)
    }
}
