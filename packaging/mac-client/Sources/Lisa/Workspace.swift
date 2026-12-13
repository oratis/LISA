import SwiftUI

func workspaceText(_ text: String) -> String {
    NSLocalizedString(text, tableName: "Workspace", value: text, comment: "")
}

func workspaceFormat(_ key: String, _ arguments: CVarArg...) -> String {
    String(format: workspaceText(key), locale: Locale.current, arguments: arguments)
}

/// The same local artwork is available even when the embedded service is down.
func lisaArtwork(_ name: String, fallback: String) -> Image {
    if let url = Bundle.main.url(forResource: name, withExtension: "webp"),
       let image = NSImage(contentsOf: url) { return Image(nsImage: image) }
    return Image(systemName: fallback)
}

enum Workspace: String {
    case welcome, cloud, mac

    static let preference = "ai.meetlisa.workspace"
    static let frameName = "ai.meetlisa.app.MainWindow.v2-redesign"

    static func restore(in defaults: UserDefaults) -> Self {
        if let saved = defaults.string(forKey: preference), let workspace = Self(rawValue: saved) {
            return workspace
        }
        // Older releases always opened My Mac. Read this before constructing
        // the window, which can write its own autosaved frame even on first run.
        let initial: Self = defaults.object(forKey: "NSWindow Frame " + frameName) == nil ? .welcome : .mac
        defaults.set(initial.rawValue, forKey: preference)
        return initial
    }

    var title: String {
        switch self {
        case .cloud: return "LISA Cloud"
        case .mac: return workspaceText("My Mac")
        case .welcome: return "Lisa"
        }
    }
}

extension Workspace {
    var symbol: String { self == .cloud ? "cloud" : "laptopcomputer" }

    var summary: String {
        switch self {
        case .welcome: return ""
        case .cloud: return workspaceText("Sign in with your Pocket account to continue cloud conversations and use cloud memories.")
        case .mac: return workspaceText("Save chats on this Mac and use local files, tools and the separate Room window.")
        }
    }

    func detail(from current: Workspace) -> String {
        if current == self { return workspaceText("Current workspace") }
        if current == .welcome { return summary }
        switch self {
        case .welcome: return ""
        case .cloud: return workspaceText("Cloud history only. Hides Room, Island and the status menu. Disables capture shortcuts.")
        case .mac: return workspaceText("Opens local history and tools. Starts the local service for Pocket pairing.")
        }
    }

    @MainActor func configure(_ item: NSMenuItem, from current: Workspace) {
        let impact = detail(from: current)
        item.state = current == self ? .on : .off
        item.title = title
        item.image = NSImage(systemSymbolName: symbol, accessibilityDescription: nil)
        item.toolTip = impact
        if #available(macOS 14.4, *) {
            item.subtitle = impact
        } else if current != self {
            item.title += "  ·  " + impact
        }
    }
}

struct WorkspaceWelcome: View {
    let select: (Workspace) -> Void

    var body: some View {
        GeometryReader { bounds in
            let compact = bounds.size.height < 530
            ScrollView {
                VStack(spacing: compact ? 14 : 24) {
                    HStack(spacing: 32) {
                        Image(systemName: "cloud").font(.system(size: 46, weight: .ultraLight))
                        lisaArtwork("welcome", fallback: "hand.wave").resizable().scaledToFit()
                            .frame(height: compact ? 92 : 158)
                            .frame(height: compact ? 89 : 153, alignment: .top).clipped()
                        Image(systemName: "sparkles").font(.system(size: 42, weight: .ultraLight))
                    }
                    .foregroundStyle(CloudStyle.accent.opacity(0.48))
                    .accessibilityHidden(true)
                    VStack(spacing: 6) {
                        Text(workspaceText("Welcome to Lisa")).font(.system(size: 29, weight: .semibold))
                            .accessibilityAddTraits(.isHeader)
                        Text(workspaceText("Which workspace would you like to open?"))
                            .font(.system(size: 15)).foregroundStyle(.secondary)
                    }
                    HStack(alignment: .top, spacing: 16) {
                        choice(.cloud, identifier: "workspace.continue-cloud")
                        choice(.mac, identifier: "workspace.use-mac")
                    }.fixedSize(horizontal: false, vertical: true)
                    Label(workspaceText("Histories stay separate. Switch later in the top-right corner."),
                          systemImage: "arrow.left.arrow.right")
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: 655)
                .padding(22)
                .frame(maxWidth: .infinity, minHeight: bounds.size.height)
            }
        }
        .background(
            RadialGradient(colors: [.teal.opacity(0.14), CloudStyle.accent.opacity(0.07), .clear],
                           center: .top, startRadius: 0, endRadius: 560)
        )
        .background(CloudStyle.background)
    }

    private func choice(_ workspace: Workspace, identifier: String) -> some View {
        Button { select(workspace) } label: {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Image(systemName: workspace.symbol).font(.system(size: 25)).frame(height: 30)
                    Spacer()
                    Image(systemName: "chevron.right")
                }.foregroundStyle(CloudStyle.accent)
                Text(workspace.title).font(.system(size: 18, weight: .semibold))
                Text(workspace.summary).font(.body).lineSpacing(3)
                    .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
            }
            .multilineTextAlignment(.leading)
            .padding(20).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(CloudStyle.card, in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(CloudStyle.border))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier(identifier)
    }
}
