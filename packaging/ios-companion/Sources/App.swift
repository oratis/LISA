import SwiftUI
import AuthenticationServices

@main
struct LisaPocketApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var app = AppState()

    var body: some Scene {
        WindowGroup {
            RootView().environmentObject(app)
        }
    }
}

struct RootView: View {
    @EnvironmentObject var app: AppState
    @Environment(\.scenePhase) private var scenePhase
    var body: some View {
        TabView(selection: $app.selectedTab) {
            RoomView()
                .tabItem { Label("Room", systemImage: "chair.lounge") }.tag(0)
            ChatView()
                .tabItem { Label("Chat", systemImage: "bubble.left.and.bubble.right") }.tag(1)
            Group {
                if app.connectionMode == .mac { RosterView() }
                else { MacFeaturesView() }
            }
            .tabItem { Label("My Mac", systemImage: "desktopcomputer") }.tag(2)
        }
        // Recreate view state when the mode, endpoint or credential changes. A cached
        // transcript, account sheet or session must never cross that boundary.
        .id(app.config).id(app.connectionMode)
        .tint(Theme.accent)
        // New installs follow the system; an explicit Settings choice persists.
        // Theme.* colors are trait-aware.
        .preferredColorScheme(app.preferredScheme)
        .toolbarBackground(Theme.panel, for: .tabBar)
        .toolbarBackground(.visible, for: .tabBar)
        .onOpenURL { app.handleDeepLink($0) }
        .alert("Your Lisa account is deleted", isPresented: $app.showAppleRevocationHelp) {
            Button("Apple instructions") {
                UIApplication.shared.open(URL(string: "https://support.apple.com/en-us/102571")!)
            }
            Button("Done", role: .cancel) {}
        } message: {
            Text("For this earlier Apple sign-in, also open iPhone Settings → your name → Sign in with Apple → Lisa Pocket → Delete. Your Lisa cloud account and data have already been deleted.")
        }
        .overlay { if app.locked { LockView() } }
        // Redact the app-switcher / multitasking snapshot: iOS captures the frame
        // at `.inactive` (before `.background`), so a cover keyed on "not active"
        // keeps the token field / chat out of the thumbnail (review A6). Transient
        // interruptions (banner, Control Center) just flash the cover — no Face ID,
        // unlike the biometric lock which arms only on a real `.background`.
        .overlay { if scenePhase != .active { PrivacyCover() } }
        .overlay(alignment: .bottom) {
            if let t = app.toast {
                ToastView(message: t)
                    .padding(.bottom, 72)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .accessibilityAddTraits(.updatesFrequently)
            }
        }
        .sheet(item: $app.pendingSwitch) { change in
            ConnectionSwitchSheet(change: change)
        }
        .fullScreenCover(isPresented: $app.showOnboarding) {
            OnboardingFlow().environmentObject(app)
        }
        .safeAreaInset(edge: .top) {
            // Persistent nudge after a skip, while still unpaired — taps re-enter the flow.
            if app.needsSetup && !app.showOnboarding {
                SetupBanner { app.presentOnboarding() }
            }
        }
        .safeAreaInset(edge: .top) {
            VStack(spacing: 0) {
                // The account session was rejected: one clear way back in (#484).
                if app.sessionExpired && !app.showOnboarding {
                    SessionExpiredBanner { app.beginSignInAgain() }
                }
                // Left the Mac's Wi-Fi (LAN pairing + on cellular) → the Mac is
                // unreachable. Offer a reconnect before leaving the current draft.
                if app.lanUnreachableOnCellular && !app.showOnboarding {
                    ReachabilityBanner()
                }
            }
        }
        .task(id: app.config) { await app.refreshWidgetSnapshot() }          // keep the widget fresh off-tab (A5)
        // Unfinished-purchase listener (B5): StoreKit re-delivers transactions
        // the server never credited; the server-side dedup makes replays safe.
        .task(id: app.config) {
            CreditsStore.shared.start(app: app)
            await app.refreshCloudSessionIfNeeded()
            await app.refreshAccount()
            await app.checkAppleCredential()
            await CreditsStore.shared.reconcile(app: app)
        }
        .onReceive(NotificationCenter.default.publisher(for: ASAuthorizationAppleIDProvider.credentialRevokedNotification)) { _ in
            Task { await app.checkAppleCredential() }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .background { app.lockIfEnabled() }  // re-arm when leaving foreground
            if phase == .active { Task {
                await app.refreshCloudSessionIfNeeded()
                await app.refreshWidgetSnapshot()
                await app.refreshAccount()
                await app.checkAppleCredential()
            } }
        }
    }
}

/// A transient action-feedback toast (AppState.notify).
struct ToastMessage: Equatable, Identifiable {
    let id = UUID()
    var text: String
    var ok: Bool
}

struct ToastView: View {
    let message: ToastMessage
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: message.ok ? "checkmark.circle.fill" : "exclamationmark.triangle.fill")
                .foregroundStyle(message.ok ? Theme.green : Theme.danger)
            Text(message.text).font(.subheadline).foregroundStyle(Theme.text).lineLimit(2)
        }
        .padding(.horizontal, 16).padding(.vertical, 11)
        .background(Theme.card, in: Capsule())
        .overlay(Capsule().strokeBorder(Theme.border))
        .shadow(color: .black.opacity(0.13), radius: 10, y: 4)
        .padding(.horizontal, 24)
    }
}

struct ReachabilityBanner: View {
    @EnvironmentObject private var app: AppState
    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) { message; Spacer(minLength: 0); actions.fixedSize() }
            VStack(alignment: .leading, spacing: 4) { message; actions }
        }
        .padding(.horizontal, 12).padding(.vertical, 6)
        .background(Theme.clay, in: RoundedRectangle(cornerRadius: 16))
        .padding(.horizontal, 14)
    }
    private var message: some View {
        HStack(spacing: 8) {
            Image(systemName: "wifi.exclamationmark").foregroundStyle(Theme.gold)
            VStack(alignment: .leading, spacing: 1) {
                Text("You've left your Mac's Wi-Fi")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.gold)
                if !app.chatDraft.trimmed.isEmpty {
                    Text("Draft not sent").font(.caption).foregroundStyle(Theme.secondary)
                }
            }
        }
    }
    private var actions: some View {
        HStack(spacing: 8) {
            Button("Switch") { app.switchToCloud() }
                .frame(minWidth: 44, minHeight: 44).accessibilityIdentifier("connection.switch")
            Button {
                Task { await app.reconnectLAN() }
            } label: {
                if app.checkingLAN { ProgressView() } else { Text("Reconnect") }
            }
            .frame(minWidth: 44, minHeight: 44).disabled(app.checkingLAN)
            .accessibilityIdentifier("connection.retry")
        }.font(.subheadline.weight(.semibold))
    }
}

struct ConnectionSwitchSheet: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    let change: ConnectionSwitch

    var body: some View {
        ScrollableCenter {
            VStack(spacing: 16) {
                Image(systemName: change.destination == .cloud ? "icloud" : "laptopcomputer")
                    .font(.title).frame(width: 64, height: 64)
                    .foregroundStyle(Theme.accent).background(Theme.sage, in: Circle())
                Text(change.destination == .cloud ? "Switch to LISA Cloud?" : "Switch to this Mac?")
                    .font(Theme.title(.title2)).foregroundStyle(Theme.text)
                Text(change.hasDraft
                     ? "Chats and memory stay separate. Switching will discard your unsent draft."
                     : "Your conversations and memory won’t be copied to the other connection.")
                    .foregroundStyle(Theme.secondary)
                Button { dismiss() } label: {
                    Text(change.hasDraft ? "Stay and keep draft" : "Stay here")
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.borderedProminent).accessibilityIdentifier("connection.stay")
                Button { app.confirmSwitch(change) } label: {
                    Text(change.hasDraft ? "Discard draft and switch" : "Switch")
                        .foregroundStyle(change.hasDraft ? Theme.danger : Theme.accent)
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered).accessibilityIdentifier("connection.confirm")
            }
            .multilineTextAlignment(.center).padding(22)
        }
        .tint(Theme.accent)
        .presentationBackground(Theme.bgDeep)
        .presentationDetents(typeSize.isAccessibilitySize ? [.large] : [.medium, .large])
        .presentationDragIndicator(.visible)
    }
}

/// Top banner shown when the LISA account session was rejected (expired, signed
/// out elsewhere, or revoked). One tap opens sign-in; the chat draft is kept.
struct SessionExpiredBanner: View {
    let onSignIn: () -> Void
    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: "person.crop.circle.badge.exclamationmark").foregroundStyle(.orange)
            VStack(alignment: .leading, spacing: 1) {
                Text("Sign in again")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.text)
                Text("Your LISA session expired. What you typed is kept.")
                    .font(.caption).foregroundStyle(Theme.secondary)
            }
            Spacer(minLength: 8)
            Button("Sign in", action: onSignIn)
                .font(.caption.weight(.semibold))
                .buttonStyle(.borderedProminent).tint(Theme.accent)
                .accessibilityIdentifier("session.signIn")
        }
        .padding(.horizontal, 16).padding(.vertical, 9)
        .background(Theme.card)
        .overlay(alignment: .bottom) { Rectangle().fill(Theme.border).frame(height: 1) }
        .accessibilityElement(children: .combine)
    }
}

/// Opaque branded cover shown whenever the scene isn't active, so the iOS
/// app-switcher snapshot can't expose the token field / chat (review A6).
struct PrivacyCover: View {
    var body: some View {
        ZStack {
            Theme.bgDeep.ignoresSafeArea()
            Image(systemName: "macbook.and.iphone")
                .font(.system(size: 56, weight: .light))
                .foregroundStyle(Theme.accent)
        }
        .accessibilityHidden(true)
    }
}
