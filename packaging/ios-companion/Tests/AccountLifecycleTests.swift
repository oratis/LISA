import XCTest
@testable import LisaPocket

private final class AccountHTTPStub: URLProtocol {
    static var handler: ((URLRequest) throws -> (Int, Data))?
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        do {
            let (status, data) = try Self.handler!(request)
            let response = HTTPURLResponse(url: request.url!, statusCode: status,
                httpVersion: nil, headerFields: ["Content-Type": "application/json"])!
            client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: data)
            client?.urlProtocolDidFinishLoading(self)
        } catch { client?.urlProtocol(self, didFailWithError: error) }
    }
    override func stopLoading() {}
}

final class AccountLifecycleTests: XCTestCase {
    private var session: URLSession!
    private let config = ServerConfig(host: "cloud.example.com", port: 443, token: "test-session", scheme: "https")

    override func setUp() {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [AccountHTTPStub.self]
        session = URLSession(configuration: configuration)
    }

    override func tearDown() {
        session.invalidateAndCancel()
        AccountHTTPStub.handler = nil
    }

    @MainActor
    func testPairingProbeDoesNotReplaceTheLiveMacOrItsTokenOnFailureOrCancellation() async throws {
        let name = "pairing-" + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        var tokens: [String: String] = [:]
        var locked = false
        let profiles = ConnectionProfiles(defaults: defaults, readToken: { tokens[$0] },
                                          writeToken: { if !locked { tokens[$0] = $1 } })
        let original = ServerConfig(host: "mac.example", port: 5757, token: "original")
        XCTAssertTrue(profiles.save(original, for: .mac))
        profiles.activeMode = .mac
        let app = AppState(profiles: profiles)
        let live = app.client
        let saved = tokens
        app.chatDraft = "Keep this draft"
        let candidate = try XCTUnwrap(AppState.parsePairing("lisa-pair://v1?host=mac.example&port=5757&token=new"))
        for (status, expected) in [(401, VerifyOutcome.unauthorized), (503, .serverError(503)), (0, .unreachable)] {
            AccountHTTPStub.handler = { request in
                XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer new")
                if status == 0 { throw URLError(.notConnectedToInternet) }
                return (status, Data())
            }
            guard case .failed(let failure) = await app.verifyPairing(candidate, for: .mac, session: session)
            else { return XCTFail("A failed probe must not enable a switch") }
            XCTAssertEqual(failure, expected)
            XCTAssertNil(app.pendingSwitch)
            XCTAssertTrue(app.client === live)
            XCTAssertEqual(profiles.load(.mac), original)
            XCTAssertEqual(tokens, saved)
            XCTAssertEqual(app.chatDraft, "Keep this draft")
        }

        AccountHTTPStub.handler = { _ in
            (200, Data(#"{"online":true,"mood":"idle","has_unread_idle_message":false,"uptime_sec":10}"#.utf8))
        }
        guard case .verified(let change) = await app.verifyPairing(candidate, for: .mac, session: session)
        else { return XCTFail("Valid pairing should be ready for confirmation") }
        XCTAssertTrue(change.requiresDraftConfirmation)
        XCTAssertFalse(app.commitPairing(change, discardDraft: false))
        XCTAssertTrue(app.requestPairing(change))
        app.pendingSwitch = nil
        app.confirmSwitch(change)
        XCTAssertTrue(app.client === live)
        XCTAssertEqual(tokens, saved)
        XCTAssertEqual(app.chatDraft, "Keep this draft")

        locked = true
        XCTAssertFalse(app.commitPairing(change, discardDraft: true))
        XCTAssertEqual(app.config, original)
        XCTAssertEqual(tokens, saved)
        XCTAssertEqual(app.chatDraft, "Keep this draft")
        locked = false
        XCTAssertTrue(app.commitPairing(change, discardDraft: true))
        XCTAssertEqual(profiles.load(.mac), candidate)
        XCTAssertTrue(app.chatDraft.isEmpty)
    }

    @MainActor
    func testCloudCredentialProbeDoesNotSwitchFromMacBeforeConfirmation() async throws {
        let name = "cloud-probe-" + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        var tokens: [String: String] = [:]
        let profiles = ConnectionProfiles(defaults: defaults, readToken: { tokens[$0] }, writeToken: { tokens[$0] = $1 })
        let mac = ServerConfig(host: "mac.example", port: 5757, token: "original")
        XCTAssertTrue(profiles.save(mac, for: .mac))
        profiles.activeMode = .mac
        let app = AppState(profiles: profiles)
        app.chatDraft = "Mac only"
        AccountHTTPStub.handler = { _ in (401, Data()) }
        guard case .failed(.unauthorized) = await app.verifyPairing(config, for: .cloud, session: session)
        else { return XCTFail("An invalid Cloud token must be rejected") }
        XCTAssertEqual(app.config, mac)
        XCTAssertFalse(profiles.load(.cloud).isConfigured)

        AccountHTTPStub.handler = { _ in
            (200, Data(#"{"online":true,"mood":"idle","has_unread_idle_message":false,"uptime_sec":10}"#.utf8))
        }
        guard case .verified(let change) = await app.verifyPairing(config, for: .cloud, session: session)
        else { return XCTFail("Cloud sign-in should be ready for confirmation") }
        XCTAssertTrue(change.requiresDraftConfirmation)
        XCTAssertEqual(app.chatDraft, "Mac only")
        XCTAssertEqual(profiles.activeMode, .mac)
        XCTAssertFalse(profiles.load(.cloud).isConfigured)
        app.chatDraft = "Updated"
        XCTAssertFalse(app.commitPairing(change, discardDraft: true))
        XCTAssertEqual(app.chatDraft, "Updated")
        XCTAssertEqual(app.config, mac)
    }

    @MainActor
    func testVerifiedSignInResumesOnlyTheSameCloudAccountsDraft() async throws {
        let name = "cloud-renewal-" + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        var tokens: [String: String] = [:]
        let profiles = ConnectionProfiles(defaults: defaults, readToken: { tokens[$0] }, writeToken: { tokens[$0] = $1 })
        let payload = Data(#"{"uid":"alice","exp":9000000000000}"#.utf8).base64EncodedString()
        var original = config
        original.token = "s1.\(payload).old"
        XCTAssertTrue(profiles.save(original, for: .cloud))
        let app = AppState(profiles: profiles)
        app.chatDraft = "  Alice only\n"
        app.noteSessionExpired()
        app.beginSignInAgain()
        AccountHTTPStub.handler = { _ in
            (200, Data(#"{"online":true,"mood":"idle","has_unread_idle_message":false,"uptime_sec":10}"#.utf8))
        }
        var renewed = original
        renewed.token = "s1.\(payload).new"
        guard case .verified(let change) = await app.verifyPairing(renewed, for: .cloud, session: session)
        else { return XCTFail("Expected a verified Cloud credential") }
        XCTAssertFalse(change.requiresDraftConfirmation)
        XCTAssertTrue(app.requestPairing(change))
        XCTAssertEqual(app.config, renewed)
        XCTAssertFalse(app.sessionExpired)
        XCTAssertEqual(app.chatDraft, "  Alice only\n")

        var other = renewed
        other.host = "other.example"
        guard case .verified(let differentOrigin) = await app.verifyPairing(other, for: .cloud, session: session)
        else { return XCTFail("Expected a verified credential on another server") }
        XCTAssertTrue(app.requestPairing(differentOrigin))
        XCTAssertNotNil(app.pendingSwitch)
        XCTAssertEqual(app.config, renewed)
        XCTAssertEqual(app.chatDraft, "  Alice only\n")
    }

    @MainActor
    func testRelaySignInAsksBeforeReplacingANewCloudDraftWithTheMacDraft() async throws {
        let name = "relay-renewal-" + UUID().uuidString
        let defaults = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { defaults.removePersistentDomain(forName: name) }
        var tokens: [String: String] = [:]
        let profiles = ConnectionProfiles(defaults: defaults, readToken: { tokens[$0] }, writeToken: { tokens[$0] = $1 })
        let payload = Data(#"{"uid":"alice","exp":9000000000000}"#.utf8).base64EncodedString()
        var cloud = config
        cloud.token = "s1.\(payload).old"
        let relay = RemoteMacTarget(id: "office", name: "Office", publicKey: "pin",
                                    cloudOrigin: "https://cloud.example.com", accountUID: "alice")
        let mac = ServerConfig(host: "office.lisa.invalid", port: 443, token: nil, scheme: "https", remoteMac: relay)
        XCTAssertTrue(profiles.save(cloud, for: .cloud))
        XCTAssertTrue(profiles.save(mac, for: .mac))
        profiles.activeMode = .mac
        let app = AppState(profiles: profiles)
        app.chatDraft = "Mac only"
        app.noteSessionExpired()
        app.beginSignInAgain()
        XCTAssertEqual(app.config, cloud)
        XCTAssertTrue(app.chatDraft.isEmpty)
        app.chatDraft = "  New Cloud draft\n"
        var renewed = cloud
        renewed.token = "s1.\(payload).new"
        AccountHTTPStub.handler = { _ in
            (200, Data(#"{"online":true,"mood":"idle","has_unread_idle_message":false,"uptime_sec":10}"#.utf8))
        }

        guard case .verified(let change) = await app.verifyPairing(renewed, for: .cloud, session: session)
        else { return XCTFail("Expected a verified Cloud credential") }
        XCTAssertEqual(change.destination, .mac)
        XCTAssertTrue(change.requiresDraftConfirmation)
        XCTAssertFalse(app.commitPairing(change, discardDraft: false))
        XCTAssertTrue(app.requestPairing(change))
        let cancelled = try XCTUnwrap(app.pendingSwitch)
        app.pendingSwitch = nil
        app.confirmSwitch(cancelled)
        XCTAssertEqual(app.config, cloud)
        XCTAssertEqual(profiles.load(.cloud), cloud)
        XCTAssertEqual(app.chatDraft, "  New Cloud draft\n")
        XCTAssertTrue(app.sessionExpired)

        XCTAssertTrue(app.requestPairing(change))
        app.confirmSwitch(try XCTUnwrap(app.pendingSwitch))
        XCTAssertEqual(profiles.load(.cloud), renewed)
        XCTAssertEqual(app.config, mac)
        XCTAssertEqual(app.chatDraft, "Mac only")
        XCTAssertFalse(app.sessionExpired)
    }

    func testAppleAuthorizationCodeIsSentOnlyToTheChosenCloudEndpoint() async throws {
        AccountHTTPStub.handler = { request in
            XCTAssertEqual(request.url?.absoluteString, "https://cloud.example.com/api/auth/apple")
            XCTAssertEqual(request.httpMethod, "POST")
            XCTAssertNil(request.value(forHTTPHeaderField: "Authorization"))
            var body = request.httpBody ?? Data()
            if body.isEmpty, let stream = request.httpBodyStream {
                stream.open()
                defer { stream.close() }
                var bytes = [UInt8](repeating: 0, count: 1024)
                while stream.hasBytesAvailable {
                    let count = stream.read(&bytes, maxLength: bytes.count)
                    if count <= 0 { break }
                    body.append(contentsOf: bytes.prefix(count))
                }
            }
            let payload = try JSONSerialization.jsonObject(with: body) as? [String: String]
            XCTAssertEqual(payload?["identityToken"], "test-identity")
            XCTAssertEqual(payload?["nonce"], "test-nonce")
            XCTAssertEqual(payload?["authorizationCode"], "one-time-test-code")
            return (200, Data(#"{"token":"new-session"}"#.utf8))
        }
        let token = try await LisaClient.exchangeAppleToken(base: config,
            identityToken: "test-identity", rawNonce: "test-nonce",
            authorizationCode: "one-time-test-code", session: session)
        XCTAssertEqual(token, "new-session")
    }

    func testDeletionCarriesAccountCredentialAndPreservesLegacyAppleFollowUp() async throws {
        AccountHTTPStub.handler = { request in
            XCTAssertEqual(request.httpMethod, "DELETE")
            XCTAssertEqual(request.url?.path, "/api/account")
            XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer test-session")
            return (200, Data(#"{"ok":true,"requiresManualAppleRevocation":true}"#.utf8))
        }
        let result = try await LisaClient(config: config, session: session).deleteAccount()
        XCTAssertEqual(result.requiresManualAppleRevocation, true)
    }

    func testRefusedDeletionNeverBecomesSuccessfulLocalSignOut() async throws {
        for status in [200, 503] {
            AccountHTTPStub.handler = { _ in (status, Data(#"{"ok":false,"error":"account_deletion_incomplete"}"#.utf8)) }
            do {
                _ = try await LisaClient(config: config, session: session).deleteAccount()
                XCTFail("A refused deletion must throw")
            } catch { /* caller keeps the account signed in for retry */ }
        }
    }
    @MainActor
    func testCreditBalanceRefreshReadsLisaLedgerWithoutAppleRestore() async {
        var requests = 0
        AccountHTTPStub.handler = { request in
            requests += 1
            XCTAssertEqual(request.httpMethod, "GET")
            XCTAssertEqual(request.url?.path, "/api/billing/quota")
            XCTAssertEqual(request.value(forHTTPHeaderField: "Authorization"), "Bearer test-session")
            return (200, Data(#"{"available":true,"paidMicroUSD":12500000}"#.utf8))
        }
        let store = CreditsStore()
        await store.refreshBalance(client: LisaClient(config: config, session: session), isCurrent: { true })
        XCTAssertEqual(requests, 1)
        XCTAssertTrue(store.message?.contains("$12.50") == true)
        XCTAssertFalse(store.busy)
    }

    @MainActor
    func testCreditBalanceRefreshDoesNotInventSuccessOrLeakAcrossConnections() async {
        let store = CreditsStore()
        let client = LisaClient(config: config, session: session)
        for response in [(503, #"{"error":"unavailable"}"#),
                         (200, #"{"available":false}"#),
                         (200, #"{"available":true}"#)] {
            AccountHTTPStub.handler = { _ in (response.0, Data(response.1.utf8)) }
            await store.refreshBalance(client: client, isCurrent: { true })
            XCTAssertNotNil(store.message)
            XCTAssertFalse(store.message?.contains("Account balance:") == true)
            XCTAssertFalse(store.busy)
        }
        AccountHTTPStub.handler = { _ in (200, Data(#"{"available":true,"paidMicroUSD":12500000}"#.utf8)) }
        await store.refreshBalance(client: client, isCurrent: { false })
        XCTAssertNil(store.message)
        XCTAssertFalse(store.busy)
    }

}
