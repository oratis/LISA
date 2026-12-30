import JavaScriptCore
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

    func testOnlySuccessfulRoomDocumentsCanBecomeWallpaper() throws {
        let url = RoomDesktopConfig.wallpaperURL(framing: .balanced)
        for code in [200, 204, 404, 500] {
            let response = try XCTUnwrap(HTTPURLResponse(url: url, statusCode: code, httpVersion: nil, headerFields: nil))
            XCTAssertEqual(RoomDesktopConfig.acceptsWallpaperResponse(response), code == 200)
        }
        let other = try XCTUnwrap(URL(string: "http://localhost:5757/"))
        let redirect = try XCTUnwrap(HTTPURLResponse(url: other, statusCode: 200, httpVersion: nil, headerFields: nil))
        XCTAssertFalse(RoomDesktopConfig.acceptsWallpaperResponse(redirect))
    }

    func testWallpaperPreparationRequiresBootAndUsesLatestFit() throws {
        let js = try XCTUnwrap(JSContext())
        js.evaluateScript("""
        var wallpaper = false;
        var document = {body: {
          classList: {contains: name => wallpaper && name === 'wallpaper'},
          dataset: {fit: 'balanced'}
        }};
        """)
        let prepare = RoomDesktopConfig.prepareWallpaperJS(framing: .fill)
        XCTAssertEqual(js.evaluateScript(prepare)?.toBool(), false, "An older /room page lacks wallpaper mode")
        js.evaluateScript("wallpaper = true;")
        XCTAssertEqual(js.evaluateScript(prepare)?.toBool(), false, "A partially initialized page should stay hidden")
        XCTAssertEqual(js.evaluateScript("document.body.dataset.fit")?.toString(), "balanced")
        js.evaluateScript("Object.assign(document.body.dataset, {room: 'room', skin: 'winter-knit'});")
        XCTAssertEqual(js.evaluateScript(prepare)?.toBool(), true)
        XCTAssertEqual(js.evaluateScript("document.body.dataset.fit")?.toString(), "fill")
        XCTAssertNil(js.exception)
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
