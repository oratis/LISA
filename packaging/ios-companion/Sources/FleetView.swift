import SwiftUI

/// The currently selected Mac only. A different account/Mac gets fresh state and cursors.
struct FleetPocketView: View {
    @EnvironmentObject var app: AppState
    var body: some View {
        if let mac = app.config.remoteMac {
            FleetPocketContent(client: app.client, macName: mac.name)
                .id(app.config)
        } else {
            ContentUnavailableView("Connect your Mac", systemImage: "desktopcomputer",
                                   description: Text("Choose a paired Mac in Settings to view its shared Fleet tasks."))
        }
    }
}

private struct FleetPocketContent: View {
    let client: LisaClient
    let macName: String
    @EnvironmentObject var app: AppState
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var model = FleetPocketModel()
    @State private var reviewing: FleetTask?
    private var active: Bool { scenePhase == .active && !app.locked }

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { tick in
            let ready = model.runs.filter { model.access($0, at: tick.date) == .review }
            let other = model.runs.filter { model.access($0, at: tick.date) != .review }
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        Label(macName, systemImage: "laptopcomputer").font(.subheadline.bold())
                            .foregroundStyle(Theme.accent)
                        Spacer()
                        SavedMacPicker()
                    }
                    if let message = model.message {
                        Label(message, systemImage: "exclamationmark.circle").foregroundStyle(Theme.gold)
                    } else if !model.hasLoaded {
                        ProgressView()
                    } else if model.runs.isEmpty {
                        Text("No shared tasks. On this Mac, open Remote Macs → Configure this Mac → Pocket, then grant access to a task.")
                            .foregroundStyle(Theme.secondary)
                    }
                    if !ready.isEmpty {
                        Text("Review here").font(Theme.title(.title2))
                        ForEach(ready) { run in
                            Button { model.selection = run.id } label: {
                                FleetTaskCard(run: run, access: .review)
                            }.buttonStyle(.plain)
                        }
                    }
                    if !other.isEmpty {
                        Text("Other tasks").font(Theme.title(.title2))
                        ForEach(other) { run in
                            Button { model.selection = run.id } label: {
                                FleetTaskCard(run: run, access: model.access(run, at: tick.date))
                            }.buttonStyle(.plain)
                        }
                    }
                    Text("Only tasks shared with this iPhone are shown. Approval depends on the task and its current request.")
                        .font(.footnote).foregroundStyle(Theme.secondary)
                }
                .frame(maxWidth: Theme.readingWidth).padding(18).frame(maxWidth: .infinity)
            }
        }
        .foregroundStyle(Theme.text).background(Theme.bgDeep.ignoresSafeArea())
        .navigationTitle("Fleet")
        .navigationDestination(item: $model.selection) { _ in
            List {
                Section {
                    Label(macName, systemImage: "laptopcomputer")
                    if let message = model.decisionMessage { Text(message).font(.footnote) }
                    if let message = model.message { Text(message).font(.footnote) }
                    if let run = model.timeline.run {
                        Text(run.workspaceName + " · " + (run.agent ?? "claude-code") + " · " + run.state)
                        Text("Updated \(Date(timeIntervalSince1970: run.updatedAt / 1000).formatted())")
                            .font(.caption).foregroundStyle(.secondary)
                        if run.approval != nil {
                            TimelineView(.periodic(from: .now, by: 1)) { tick in
                                let status = model.access(run, at: tick.date)
                                VStack(alignment: .leading, spacing: 12) {
                                    FleetTaskCard(run: run, access: status, detail: true)
                                    if status == .review {
                                        Button("Review full request") { reviewing = run }
                                            .buttonStyle(.borderedProminent)
                                            .disabled(!active || !model.canDecide(run))
                                            .accessibilityIdentifier("fleet.review-approval")
                                    }
                                }
                            }
                            .listRowInsets(EdgeInsets())
                        }
                        if !run.result.isEmpty {
                            Text((run.truncated ? "… " : "") + run.result).textSelection(.enabled)
                        }
                    } else { ProgressView("Loading timeline…") }
                }
                Section("Timeline") {
                    if model.timeline.historyLimited {
                        Text("Earlier entries are no longer retained on this Mac.").font(.footnote)
                    }
                    ForEach(model.timeline.entries) { e in
                        VStack(alignment: .leading, spacing: 6) {
                            Text(e.title).font(.subheadline.bold())
                            if let result = e.result { Text((e.truncated == true ? "… " : "") + result).textSelection(.enabled) }
                            Text(Date(timeIntervalSince1970: e.at / 1000), style: .time)
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }
                }
            }
            .consoleBackground().navigationTitle("Task timeline")
            .task(id: active) { await poll() }
            .refreshable { await model.refresh(client) }
        }
        .refreshable { await model.refresh(client) }
        .task(id: active) { await poll() }
        .sheet(item: $reviewing) { run in approvalSheet(run) }
        .onChange(of: active) { _, active in if !active { reviewing = nil } }
        .onChange(of: model.timeline.run) { _, latest in
            guard let reviewing else { return }
            if latest?.hostId != reviewing.hostId || latest?.approval != reviewing.approval ||
                latest?.capabilities?.approve != true { self.reviewing = nil }
        }
        .onChange(of: model.selection) { _, _ in reviewing = nil }
    }

    private func approvalSheet(_ run: FleetTask) -> some View {
        NavigationStack {
            TimelineView(.periodic(from: .now, by: 1)) { _ in
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text(macName + " · " + run.workspaceName + " · " + run.id.prefix(8))
                        if let approval = run.approval, let deadline = approval.expiresAt {
                            Text(approval.tool + " · " + approval.target).font(.headline)
                            Text("Expires \(Date(timeIntervalSince1970: deadline / 1000).formatted())")
                                .font(.caption)
                            Text("Review the complete tool input before allowing or denying this request.")
                            Text(verbatim: approval.preview ?? "").font(.system(.body, design: .monospaced))
                                .textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
                                .padding(14).background(Theme.userBubble, in: RoundedRectangle(cornerRadius: 14))
                            if let message = model.decisionMessage { Text(message).foregroundStyle(.secondary) }
                            if !model.canDecide(run) && !model.deciding {
                                Text("This request changed, expired, or has already been answered. Close this preview and refresh the task.")
                            }
                            HStack {
                                Button("Deny", role: .destructive) { sendDecision(run, allow: false) }
                                    .disabled(!active || !model.canDecide(run, allow: false))
                                    .accessibilityIdentifier("fleet.deny")
                                Spacer()
                                Button("Allow once") { sendDecision(run, allow: true) }
                                    .buttonStyle(.borderedProminent)
                                    .disabled(!active || !model.canDecide(run, allow: true))
                                    .accessibilityIdentifier("fleet.allow")
                            }
                        }
                    }.padding()
                }
            }
            .background(Theme.bgDeep.ignoresSafeArea())
            .navigationTitle("Review request").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Close") { reviewing = nil } } }
        }
    }
    private func sendDecision(_ run: FleetTask, allow: Bool) {
        guard active else { return }
        Task {
            guard active, reviewing == run, app.client === client else { return }
            if await model.decide(client, run: run, allow: allow) { reviewing = nil }
            await model.refresh(client)
        }
    }

    private func poll() async {
        guard active else { return }
        while !Task.isCancelled {
            await model.refresh(client)
            try? await Task.sleep(for: .seconds(4))
        }
    }
}

/// Display metadata only. The tool input and decision controls live in the
/// bound, independently refreshed request sheet.
struct FleetTaskCard: View {
    let run: FleetTask
    let access: FleetAccess
    var detail = false

    private var tint: Color {
        switch access {
        case .review, .expired, .unknown, .unavailable: return Theme.gold
        case .readOnly, .sent: return Theme.accent
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ViewThatFits(in: .horizontal) {
                HStack { identity.fixedSize(); Spacer(); badge.fixedSize() }
                VStack(alignment: .leading, spacing: 6) { identity; badge }
            }
            if let approval = run.approval {
                Text(verbatim: approval.tool + " · " + approval.target).font(.headline)
                if let deadline = approval.expiresAt, access == .review || access == .expired {
                    let time = Date(timeIntervalSince1970: deadline / 1000)
                    Text("Expires \(time.formatted())").font(.footnote).foregroundStyle(Theme.secondary)
                }
                switch access {
                case .readOnly: Text("Read only on this iPhone. Respond in Fleet on the Mac.")
                case .expired: Text("This request has expired. Check progress on the Mac.")
                case .sent: Text("Waiting for the Mac to update.")
                case .unknown, .unavailable: Text("Check the current request on the Mac.")
                case .review: EmptyView()
                }
            } else {
                Text(verbatim: (run.agent ?? "claude-code") + " · " + run.state)
                Text(Date(timeIntervalSince1970: run.updatedAt / 1000), style: .relative)
                    .font(.caption).foregroundStyle(Theme.secondary)
            }
            if !detail {
                if access == .review {
                    Label("View task timeline", systemImage: "checkmark.shield")
                        .font(.headline).foregroundStyle(Theme.bgDeep)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .background(Theme.accent, in: RoundedRectangle(cornerRadius: 15))
                } else {
                    Label("Task timeline", systemImage: "chevron.right").foregroundStyle(Theme.accent)
                }
            }
        }
        .font(.subheadline).foregroundStyle(Theme.text)
        .frame(maxWidth: .infinity, alignment: .leading).consoleCard().contentShape(Rectangle())
    }

    private var identity: some View {
        Text(verbatim: run.workspaceName + " · " + run.id.prefix(8)).font(.headline)
    }

    private var badge: some View {
        ThemePill(text: access.label, color: tint)
    }
}
