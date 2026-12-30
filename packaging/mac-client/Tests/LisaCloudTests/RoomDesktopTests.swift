import XCTest
@testable import Lisa

final class RoomDesktopTests: XCTestCase {
    func testWallpaperLevelSitsAboveDesktopAndBelowDesktopIcons() {
        XCTAssertTrue(RoomDesktopConfig.isWallpaperLevelBelowDesktopIcons())
    }

    func testWallpaperURLIsAllowedByLoopbackNavigationGuard() {
        let balanced = RoomDesktopConfig.wallpaperURL(framing: .balanced)
        let fill = RoomDesktopConfig.wallpaperURL(framing: .fill)

        XCTAssertTrue(RoomWindowConfig.isAllowedNavigation(balanced))
        XCTAssertTrue(RoomWindowConfig.isAllowedNavigation(fill))
        XCTAssertTrue(balanced.absoluteString.contains("mode=wallpaper"))
        XCTAssertTrue(balanced.absoluteString.contains("fit=balanced"))
        XCTAssertTrue(fill.absoluteString.contains("fit=fill"))
    }

    func testAnimationPausesWhenOccludedSleepingLockedOrLowPower() {
        XCTAssertTrue(RoomDesktopConfig.shouldAnimate(
            windowVisible: true, screenSleeping: false, sessionActive: true, lowPowerMode: false
        ))
        XCTAssertFalse(RoomDesktopConfig.shouldAnimate(
            windowVisible: false, screenSleeping: false, sessionActive: true, lowPowerMode: false
        ))
        XCTAssertFalse(RoomDesktopConfig.shouldAnimate(
            windowVisible: true, screenSleeping: true, sessionActive: true, lowPowerMode: false
        ))
        XCTAssertFalse(RoomDesktopConfig.shouldAnimate(
            windowVisible: true, screenSleeping: false, sessionActive: false, lowPowerMode: false
        ))
        XCTAssertFalse(RoomDesktopConfig.shouldAnimate(
            windowVisible: true, screenSleeping: false, sessionActive: true, lowPowerMode: true
        ))
    }

    func testDesktopBridgeJavaScriptTargetsSameOriginAndCarriesState() {
        let roomJS = RoomDesktopConfig.desktopStateMessageJS(active: true, framing: .fill, displays: .all)
        XCTAssertTrue(roomJS.contains("lisa-room-desktop-state"))
        XCTAssertTrue(roomJS.contains("supported: true"))
        XCTAssertTrue(roomJS.contains("active: true"))
        XCTAssertTrue(roomJS.contains("fit: 'fill'"))
        XCTAssertTrue(roomJS.contains("displays: 'all'"))
        XCTAssertTrue(roomJS.contains("window.location.origin"))

        let mainJS = RoomDesktopConfig.mainWindowDesktopStateJS(active: false, framing: .balanced, displays: .primary)
        XCTAssertTrue(mainJS.contains("lisaSetRoomDesktopState"))
        XCTAssertTrue(mainJS.contains("active: false"))

        let fitJS = RoomDesktopConfig.fitUpdateMessageJS(framing: .fill)
        XCTAssertTrue(fitJS.contains("lisa-room-wallpaper-fit"))
        XCTAssertTrue(fitJS.contains("fit: 'fill'"))
    }

    func testRestoreDefaultsFallsBackSafelyAndRespectsStoredValues() {
        let suiteName = "ai.meetlisa.tests.roomdesktop.\(UUID().uuidString)"
        guard let defaults = UserDefaults(suiteName: suiteName) else {
            return XCTFail("Failed to create isolated UserDefaults suite")
        }
        defer { defaults.removePersistentDomain(forName: suiteName) }

        XCTAssertFalse(RoomDesktopConfig.restoreEnabled(from: defaults))
        XCTAssertEqual(RoomDesktopConfig.restoreDisplayScope(from: defaults), .primary)
        XCTAssertEqual(RoomDesktopConfig.restoreFraming(from: defaults), .balanced)

        defaults.set(true, forKey: RoomDesktopConfig.enabledKey)
        defaults.set("all", forKey: RoomDesktopConfig.displaysKey)
        defaults.set("fill", forKey: RoomDesktopConfig.framingKey)

        XCTAssertTrue(RoomDesktopConfig.restoreEnabled(from: defaults))
        XCTAssertEqual(RoomDesktopConfig.restoreDisplayScope(from: defaults), .all)
        XCTAssertEqual(RoomDesktopConfig.restoreFraming(from: defaults), .fill)

        defaults.set("invalid", forKey: RoomDesktopConfig.displaysKey)
        defaults.set("invalid", forKey: RoomDesktopConfig.framingKey)
        XCTAssertEqual(RoomDesktopConfig.restoreDisplayScope(from: defaults), .primary)
        XCTAssertEqual(RoomDesktopConfig.restoreFraming(from: defaults), .balanced)
    }
}
