import XCTest
@testable import Lisa

final class RoomWindowTests: XCTestCase {
    func testAllowedNavigationOnlyPermitsLoopbackRoom() {
        XCTAssertTrue(RoomWindowConfig.isAllowedNavigation(RoomWindowConfig.roomURL))
        XCTAssertTrue(RoomWindowConfig.isAllowedNavigation(URL(string: "http://127.0.0.1:5757/room?theme=stargazer")))
        XCTAssertTrue(RoomWindowConfig.isAllowedNavigation(URL(string: "about:blank")))

        XCTAssertFalse(RoomWindowConfig.isAllowedNavigation(nil))
        XCTAssertFalse(RoomWindowConfig.isAllowedNavigation(URL(string: "https://example.com/room")))
        XCTAssertFalse(RoomWindowConfig.isAllowedNavigation(URL(string: "http://localhost:5757/api/config")))
        XCTAssertFalse(RoomWindowConfig.isAllowedNavigation(URL(string: "http://localhost:8080/room")))
        XCTAssertFalse(RoomWindowConfig.isAllowedNavigation(URL(string: "file:///etc/passwd")))
    }

    func testVisibilityMessageTargetsWindowOrigin() {
        let showJS = RoomWindowConfig.visibilityMessageJS(visible: true)
        XCTAssertTrue(showJS.contains("lisa-room-visibility"))
        XCTAssertTrue(showJS.contains("visible: true"))
        XCTAssertTrue(showJS.contains("window.location.origin"))

        let hideJS = RoomWindowConfig.visibilityMessageJS(visible: false)
        XCTAssertTrue(hideJS.contains("visible: false"))
    }

    func testDefaultSizeMeetsMinimumBounds() {
        XCTAssertGreaterThanOrEqual(RoomWindowConfig.defaultSize.width, RoomWindowConfig.minSize.width)
        XCTAssertGreaterThanOrEqual(RoomWindowConfig.defaultSize.height, RoomWindowConfig.minSize.height)
    }
}

extension RoomWindowTests {
    func testOneLoadAtATimeAndFailureRecovery() {
        var state = RoomLoad.idle
        XCTAssertTrue(state.begin())
        XCTAssertFalse(state.begin())
        state.fail(URLError(.cannotConnectToHost) as NSError)
        XCTAssertTrue(state.recovering)
        XCTAssertTrue(state.begin())
        XCTAssertTrue(state.recovering)
        XCTAssertTrue(state.inFlight)
        XCTAssertFalse(state.begin())
        state.fail(URLError(.networkConnectionLost) as NSError)
        XCTAssertEqual(state, .failed)
        XCTAssertTrue(state.begin())
        state.complete()
        XCTAssertFalse(state.recovering)
        XCTAssertFalse(state.begin(), "Showing an existing loaded room should not reload")
    }

    func testClosingOrChangingWorkspaceIsNotANavigationFailure() {
        var state = RoomLoad.loading
        state.cancel()
        state.complete()
        state.fail(URLError(.cannotConnectToHost) as NSError)
        XCTAssertEqual(state, .idle)
        XCTAssertTrue(state.begin())
        state.fail(URLError(.cancelled) as NSError)
        XCTAssertEqual(state, .idle)
        XCTAssertTrue(state.begin())
        state.fail(NSError(domain: "WebKitErrorDomain", code: 102))
        XCTAssertEqual(state, .idle)
        state = .retrying
        state.cancel()
        XCTAssertEqual(state, .failed, "Preserve the pre-existing recovery prompt when a retry is canceled")
    }
}
