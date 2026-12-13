import XCTest

final class AssistantFlowUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        super.setUp()
        continueAfterFailure = false
        app.launchArguments = ["-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN",
                               "-lisa.profiles.migrated", "YES", "-lisa.appearance", "calm"]
    }

    private func capture(_ name: String) {
        let image = XCTAttachment(screenshot: app.screenshot())
        image.name = "ios-after-" + name
        image.lifetime = .keepAlways
        add(image)
    }

    func testDirectPairingAndInstallHelpReturnToChoice() {
        app.launchArguments += ["-lisa.mode", "cloud", "-lisa.profile.cloud.host", "", "-lisa.onboarded", "NO"]
        app.launch()
        XCTAssertTrue(app.buttons["setup.mac"].waitForExistence(timeout: 12))
        capture("welcome")
        app.buttons["setup.mac"].tap()
        XCTAssertTrue(app.buttons["setup.scan"].waitForExistence(timeout: 5))
        capture("pair")
        app.buttons["粘贴链接或手动输入"].tap()
        XCTAssertTrue(app.navigationBars["输入配对信息"].waitForExistence(timeout: 5))
        app.buttons["取消"].tap()
        XCTAssertTrue(app.buttons["setup.scan"].waitForExistence(timeout: 5))
        app.buttons["setup.install"].tap()
        XCTAssertTrue(app.segmentedControls.buttons["Homebrew"].waitForExistence(timeout: 5))
        app.buttons["setup.back"].tap()
        XCTAssertTrue(app.buttons["setup.scan"].waitForExistence(timeout: 5))
        app.buttons["setup.back"].tap()
        XCTAssertTrue(app.buttons["setup.cloud"].waitForExistence(timeout: 5))
    }

    func testKeepDraftWhenSwitchingFromAnotherTab() {
        app.launchArguments += ["-lisa.mode", "mac"]
        app.launchEnvironment["LISA_DEV_PAIR"] = "127.0.0.1|9|offline-test|http"
        app.launchEnvironment["LISA_DEV_TAB"] = "1"
        app.launch()
        let composer = app.descendants(matching: .any).matching(identifier: "chat.composer").firstMatch
        XCTAssertTrue(composer.waitForExistence(timeout: 12))
        composer.tap()
        composer.typeText("Please review my draft.")
        app.buttons["chat.hideKeyboard"].tap()
        app.tabBars.buttons["Room"].tap()
        let settings = app.buttons["room.tile.settings"]
        XCTAssertTrue(settings.waitForExistence(timeout: 5))
        if !settings.isHittable { app.swipeUp() }
        settings.tap()
        let cloud = app.segmentedControls.buttons["LISA Cloud"]
        XCTAssertTrue(cloud.waitForExistence(timeout: 5))
        cloud.tap()
        let stay = app.buttons["connection.stay"]
        XCTAssertTrue(stay.waitForExistence(timeout: 5))
        capture("switch")
        stay.tap()
        app.tabBars.buttons["对话"].tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        XCTAssertEqual(composer.value as? String, "Please review my draft.")
    }

    func testLargeTypeKeepsTheRoomActionsInReadingOrder() {
        app.launchArguments += ["-lisa.mode", "mac", "-UIPreferredContentSizeCategoryName",
                                "UICTContentSizeCategoryAccessibilityXXL"]
        app.launchEnvironment["LISA_DEV_PAIR"] = "127.0.0.1|9|offline-test|http"
        app.launch()
        let todo = app.buttons["room.todos"]
        let tasks = app.buttons["room.tasks"]
        XCTAssertTrue(tasks.waitForExistence(timeout: 10))
        XCTAssertLessThan(todo.frame.midY, tasks.frame.midY)
        for _ in 0..<3 where !tasks.isHittable { app.swipeUp() }
        XCTAssertTrue(tasks.isHittable)
        tasks.tap()
        XCTAssertTrue(app.buttons["tasks.retry"].waitForExistence(timeout: 8))
    }

    func testRoomTasksOfferRetryWithoutFirstUseCopy() {
        app.launchArguments += ["-lisa.mode", "mac"]
        app.launchEnvironment["LISA_DEV_PAIR"] = "127.0.0.1|9|offline-test|http"
        app.launch()
        let tasks = app.buttons["room.tasks"]
        XCTAssertTrue(tasks.waitForExistence(timeout: 12))
        capture("room")
        tasks.tap()
        let retry = app.buttons["tasks.retry"]
        XCTAssertTrue(retry.waitForExistence(timeout: 8))
        XCTAssertFalse(app.staticTexts["还没有任务"].exists)
        capture("tasks")
        retry.tap()
        XCTAssertTrue(retry.waitForExistence(timeout: 8))
        XCTAssertFalse(app.staticTexts["还没有任务"].exists)
    }
}
