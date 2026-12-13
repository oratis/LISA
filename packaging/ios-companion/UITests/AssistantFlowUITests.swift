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
        let qrDirections = app.staticTexts.containing(
            NSPredicate(format: "label CONTAINS %@ AND label CONTAINS %@", "连接 Pocket", "使用局域网二维码配对"))
        XCTAssertTrue(qrDirections.firstMatch.waitForExistence(timeout: 5))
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

    private func openSettingsWithDraft() -> (XCUIElement, String) {
        app.launchArguments += ["-lisa.mode", "mac"]
        app.launchEnvironment["LISA_DEV_PAIR"] = "127.0.0.1|9|offline-test|http"
        app.launchEnvironment["LISA_DEV_TAB"] = "1"
        app.launch()
        let composer = app.descendants(matching: .any).matching(identifier: "chat.composer").firstMatch
        XCTAssertTrue(composer.waitForExistence(timeout: 12))
        let emptyValue = composer.value as? String
        composer.tap()
        let hide = app.buttons["chat.hideKeyboard"]
        XCTAssertTrue(hide.waitForExistence(timeout: 5))
        composer.typeText("Please review my draft.")
        hide.tap()
        // Compare exactly what was in the field before navigating. Simulator
        // input methods can alter the synthesized keystrokes during entry.
        let draft = composer.value as? String ?? ""
        XCTAssertFalse(draft.isEmpty)
        XCTAssertNotEqual(draft, emptyValue)
        app.tabBars.buttons["Room"].tap()
        let settings = app.buttons["room.tile.settings"]
        XCTAssertTrue(settings.waitForExistence(timeout: 5))
        if !settings.isHittable { app.swipeUp() }
        settings.tap()
        return (composer, draft)
    }

    func testKeepDraftWhenSwitchingFromAnotherTab() {
        let (composer, draft) = openSettingsWithDraft()
        let cloud = app.segmentedControls.buttons["LISA Cloud"]
        XCTAssertTrue(cloud.waitForExistence(timeout: 5))
        cloud.tap()
        let stay = app.buttons["connection.stay"]
        XCTAssertTrue(stay.waitForExistence(timeout: 5))
        capture("switch")
        stay.tap()
        app.tabBars.buttons["对话"].tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        XCTAssertEqual(composer.value as? String, draft)
    }

    func testFailedManualSetupKeepsTheDraftAndOriginalConnection() {
        let (composer, draft) = openSettingsWithDraft()
        let setup = app.buttons["设置或重新配对…"]
        XCTAssertTrue(setup.waitForExistence(timeout: 5))
        setup.tap()
        app.buttons["setup.mac"].tap()
        app.buttons["粘贴链接或手动输入"].tap()
        let link = app.textFields.firstMatch
        XCTAssertTrue(link.waitForExistence(timeout: 5))
        link.tap()
        link.typeText("http://127.0.0.1:1/?token=invalid")
        app.buttons["应用"].tap()
        XCTAssertTrue(app.staticTexts["无法连接 Mac"].waitForExistence(timeout: 12))
        XCTAssertFalse(app.buttons["connection.confirm"].exists)
        app.buttons["稍后再说"].tap()
        app.tabBars.buttons["对话"].tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        XCTAssertEqual(composer.value as? String, draft)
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
