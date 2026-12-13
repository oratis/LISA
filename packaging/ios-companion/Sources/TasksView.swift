import SwiftUI

/// Distinguish failure, disabled capability, first use and a filter with no
/// matches. A network error is never represented as an empty task array.
enum TaskListContent {
    case loading, unavailable(String), failed(String), empty, noMatches, results([LisaTask])

    func filtered(by kind: String) -> Self {
        guard case .results(let all) = self else { return self }
        if all.isEmpty { return .empty }
        if kind == "all" { return self }
        let matches = all.filter { $0.kind == kind }
        return matches.isEmpty ? .noMatches : .results(matches)
    }
}

private func taskKindLabel(_ kind: String) -> String {
    switch kind {
    case "all": return String(localized: "All")
    case "oneoff": return String(localized: "One-off")
    case "watcher": return String(localized: "Watch")
    case "routine": return String(localized: "Routine")
    case "goal": return String(localized: "Goal")
    default: return kind
    }
}

private func stateLabel(_ state: String) -> String {
    switch state {
    case "draft": return String(localized: "Draft")
    case "scheduled": return String(localized: "Scheduled")
    case "queued": return String(localized: "Queued")
    case "running": return String(localized: "Running")
    case "awaiting_approval": return String(localized: "Waiting for approval")
    case "awaiting_input": return String(localized: "Waiting for input")
    case "succeeded": return String(localized: "Completed")
    case "failed": return String(localized: "Failed")
    case "cancelled": return String(localized: "Cancelled")
    case "expired": return String(localized: "Expired")
    case "paused": return String(localized: "Paused")
    case "interrupted": return String(localized: "Interrupted")
    default: return state
    }
}

struct TasksView: View {
    @EnvironmentObject var app: AppState
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var content: TaskListContent = .loading
    @State private var filter = "all"
    @State private var request = UUID()
    @State private var location: String?
    @State private var artifactAccess: ClientCapabilityEntry?

    private static let loadErrorArtwork = Bundle.main.url(forResource: "lisa-thinking", withExtension: "png")
        .flatMap { UIImage(contentsOfFile: $0.path) }
    private let filters = ["all", "routine", "watcher", "goal", "oneoff"]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Label(location ?? app.config.remoteMac?.name ?? app.config.host,
                      systemImage: app.connectionMode == .cloud ? "icloud" : "laptopcomputer")
                    .foregroundStyle(Theme.accent).font(.subheadline.bold())
                if typeSize.isAccessibilitySize {
                    picker.pickerStyle(.menu)
                } else {
                    picker.pickerStyle(.segmented)
                }
                results
            }
            .frame(maxWidth: Theme.readingWidth).padding(18).frame(maxWidth: .infinity)
        }
        .background(Theme.bgDeep.ignoresSafeArea())
        .navigationTitle("Tasks & deliverables").navigationBarTitleDisplayMode(.inline)
        .refreshable { await load() }
        .task(id: app.config) { await load() }
    }

    private var picker: some View {
        Picker("Kind", selection: $filter) {
            ForEach(filters, id: \.self) { kind in Text(taskKindLabel(kind)).tag(kind) }
        }
    }

    @ViewBuilder private var results: some View {
        switch content.filtered(by: filter) {
        case .loading:
            ProgressView("Loading tasks…").frame(maxWidth: .infinity).padding(.top, 48)
        case .unavailable(let reason):
            ContentUnavailableView {
                Label("Tasks unavailable here", systemImage: "checklist")
            } description: { Text(reason) } actions: { retry }
        case .failed(let reason):
            VStack(spacing: 14) {
                if let illustration = Self.loadErrorArtwork {
                    Image(uiImage: illustration).resizable().scaledToFit().frame(height: 140)
                        .accessibilityHidden(true)
                }
                Text("Couldn’t load tasks").font(Theme.title(.title2)).foregroundStyle(Theme.text)
                Text(reason).foregroundStyle(Theme.secondary)
                retry
            }
            .multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 18)
        case .empty:
            ContentUnavailableView {
                Label("No tasks yet", systemImage: "checklist")
            } description: {
                Text("Ask Lisa for a daily reading brief. You’ll find each run and its files here.")
            } actions: {
                Button("Talk to Lisa") { app.selectedTab = 1 }.buttonStyle(.bordered)
            }
        case .noMatches:
            ContentUnavailableView {
                Label("No matching tasks", systemImage: "line.3.horizontal.decrease.circle")
            } description: {
                Text("There are tasks in other categories.")
            } actions: {
                Button("Show all") { filter = "all" }.buttonStyle(.bordered)
                    .accessibilityIdentifier("tasks.reset-filter")
            }
        case .results(let items):
            LazyVStack(spacing: 12) {
                ForEach(items) { task in
                    NavigationLink {
                        TaskDetailView(task: task, artifactAccess: artifactAccess, onChanged: { Task { await load() } })
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "clock").foregroundStyle(Theme.accent)
                            VStack(alignment: .leading, spacing: 5) {
                                Text(task.title).font(.headline).foregroundStyle(Theme.text)
                                Text(taskKindLabel(task.kind) + " · " + stateLabel(task.state))
                                    .font(.subheadline).foregroundStyle(Theme.accent)
                                if task.schedule != nil || task.trigger != nil {
                                    Text(task.scheduleDisplay).font(.footnote).foregroundStyle(Theme.secondary)
                                }
                                if let milestones = task.goalMilestones, !milestones.isEmpty {
                                    Text("Milestones: \(milestones.filter(\.done).count)/\(milestones.count)")
                                        .font(.footnote).foregroundStyle(Theme.tertiary)
                                }
                            }
                            Spacer()
                            Image(systemName: "chevron.right").font(.caption.bold()).foregroundStyle(Theme.tertiary)
                        }.consoleCard()
                    }.buttonStyle(.plain)
                }
            }
        }
    }

    private var retry: some View {
        Button {
            Task { await load() }
        } label: { Label("Reload", systemImage: "arrow.clockwise") }
        .buttonStyle(.bordered).accessibilityIdentifier("tasks.retry")
    }

    private func load() async {
        let key = UUID(), client = app.client
        request = key
        if case .results = content { /* keep the navigation link alive during refresh */ }
        else { content = .loading }
        let isCloud = app.connectionMode == .cloud
        do {
            let cap: ClientCapabilities
            do {
                cap = try await client.clientCapabilities()
            } catch where error.httpStatus == 404 {
                cap = .conservativeFallback(isCloud: isCloud)
            }
            guard !Task.isCancelled, app.client === client, request == key else { return }
            location = cap.location == "cloud" ? "LISA Cloud" : app.config.remoteMac?.name ?? app.config.host
            guard cap.tasks.isAvailable else {
                content = .unavailable(cap.tasks.reason ?? String(localized: "Tasks are not enabled on this server."))
                return
            }
            let tasks = try await client.tasks()
            guard !Task.isCancelled, app.client === client, request == key else { return }
            artifactAccess = cap.artifacts
            content = .results(tasks)
        } catch {
            guard !Task.isCancelled, app.client === client, request == key else { return }
            app.noteFailure(error)
            switch ConnectionProblem.classify(error, config: app.config) {
            case .cannotReach, .interrupted, .cloudUnreachable, .macOffline:
                content = .failed(String(localized: "Connection interrupted. Check your network and reload."))
            case .signInRequired: content = .failed(String(localized: "Sign in again"))
            case .deviceRemoved, .unauthorized, .pairAgain:
                content = .failed(String(localized: "Pairing was rejected. Pair again in Settings."))
            case .refused(let message): content = .failed(message)
            default: content = .failed(String(localized: "Check your connection and try again."))
            }
        }
    }
}

struct TaskDetailView: View {
    @EnvironmentObject var app: AppState
    @State var task: LisaTask
    let artifactAccess: ClientCapabilityEntry?
    let onChanged: () -> Void

    @State private var runs: [LisaTaskRun] = []
    @State private var loadingRuns = true
    @State private var runsError: String?
    @State private var runRequest = UUID()
    @State private var busy = false
    @State private var error: String?
    @State private var preview: IdentifiablePreview?

    var body: some View {
        List {
            Section("Latest run") {
                if loadingRuns {
                    ProgressView()
                } else if let runsError {
                    Text(runsError).foregroundStyle(Theme.danger)
                    Button("Retry") { Task { await loadRuns() } }
                } else if let latest = runs.first {
                    runRow(latest)
                } else {
                    Text("No runs yet.").foregroundStyle(Theme.secondary)
                }
            }
            if let error { Section { Text(error).font(.callout).foregroundStyle(Theme.danger) } }
            Section("Overview") {
                LabeledContent("Kind", value: taskKindLabel(task.kind))
                LabeledContent("State", value: stateLabel(task.state))
                LabeledContent("Schedule", value: task.scheduleDisplay)
                if let host = task.host {
                    LabeledContent("Host", value: host == "any" ? String(localized: "Any host") : host)
                }
                if let next = task.nextRunAt {
                    LabeledContent("Next run", value: Date(timeIntervalSince1970: next / 1000).formatted())
                }
                Text(task.instruction).font(.callout).foregroundStyle(Theme.text)
                if let summary = task.lastSummary, !summary.isEmpty {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Last summary").font(.caption.weight(.semibold)).foregroundStyle(Theme.secondary)
                        Text(summary).font(.callout).foregroundStyle(Theme.text)
                    }
                }
            }

            Section("Actions") {
                Button { Task { await runNow() } } label: {
                    Label("Run now", systemImage: "play.fill")
                }.disabled(busy)
                Button { Task { await toggleEnabled() } } label: {
                    Label(task.enabled ? "Pause schedule" : "Enable schedule",
                          systemImage: task.enabled ? "pause.circle" : "checkmark.circle")
                }.disabled(busy)
                if task.activeRunId != nil {
                    Button(role: .destructive) { Task { await cancelActive() } } label: {
                        Label("Stop current run", systemImage: "stop.circle")
                    }.disabled(busy)
                }
            }

            if let milestones = task.goalMilestones, !milestones.isEmpty {
                Section("Goal milestones") {
                    ForEach(milestones) { m in
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: m.done ? "checkmark.circle.fill" : "circle")
                                .foregroundStyle(m.done ? Theme.green : Theme.secondary)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(m.title).font(.subheadline.weight(.medium))
                                if let ev = m.evidence, !ev.isEmpty {
                                    Text(ev).font(.caption).foregroundStyle(Theme.secondary)
                                }
                            }
                        }
                    }
                }
            }

            if !loadingRuns, runsError == nil, runs.count > 1 {
                Section("Earlier runs") {
                    ForEach(runs.dropFirst()) { runRow($0) }
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.bgDeep.ignoresSafeArea())
        .navigationTitle(task.title)
        .task { await loadRuns() }
        .sheet(item: $preview) { wrapped in
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        if let url = wrapped.preview.linkURL {
                            Link(url.absoluteString, destination: url)
                                .font(.callout)
                        } else if let text = wrapped.preview.text {
                            Text(text)
                                .font(.system(.caption, design: .monospaced))
                                .textSelection(.enabled)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            Text("Binary deliverable (\(wrapped.preview.contentType), \(wrapped.preview.byteCount) bytes).")
                                .font(.callout).foregroundStyle(Theme.secondary)
                        }
                    }
                    .padding()
                }
                .navigationTitle(wrapped.preview.title)
                .toolbar {
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { preview = nil }
                    }
                }
            }
        }
    }

    private func runRow(_ run: LisaTaskRun) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(stateLabel(run.state)).font(.headline).foregroundStyle(Theme.accent)
            Text(Date(timeIntervalSince1970: run.startedAt / 1000), format: .dateTime)
                .font(.footnote).foregroundStyle(Theme.secondary)
            if let summary = run.summary, !summary.isEmpty { Text(summary).foregroundStyle(Theme.text) }
            if let err = run.error, !err.isEmpty { Text(err).foregroundStyle(Theme.danger) }
            if run.artifacts?.isEmpty == false && artifactAccess?.isAvailable != true {
                Text(artifactAccess?.reason ?? String(localized: "File previews aren’t available on this connection."))
                    .font(.footnote).foregroundStyle(Theme.secondary)
            }
            ForEach(run.artifacts ?? []) { artifact in
                Button {
                    Task { await openArtifact(runId: run.id, artifact: artifact) }
                } label: {
                    Label(artifact.displayTitle, systemImage: artifact.kind == "link" ? "link" : "doc.text")
                        .frame(minHeight: 44)
                }
                .buttonStyle(.borderless).disabled(busy || artifactAccess?.isAvailable != true)
                .accessibilityIdentifier("tasks.artifact." + artifact.id)
            }
        }.padding(.vertical, 4)
    }

    private func loadRuns() async {
        let key = UUID(), client = app.client
        runRequest = key
        loadingRuns = true
        runsError = nil
        defer { if runRequest == key { loadingRuns = false } }
        do {
            let result = try await client.taskRuns(task.id)
            guard !Task.isCancelled, app.client === client, runRequest == key else { return }
            runs = result.sorted { $0.startedAt > $1.startedAt }
        } catch {
            guard !Task.isCancelled, app.client === client, runRequest == key else { return }
            runsError = String(localized: "Couldn’t load the run history.")
        }
    }

    private func runNow() async {
        busy = true; error = nil; defer { busy = false }
        do {
            if let updated = try await app.client.runTask(task.id) { task = updated }
            onChanged()
            await loadRuns()
        } catch { self.error = error.localizedDescription }
    }

    private func toggleEnabled() async {
        busy = true; error = nil; defer { busy = false }
        do {
            task = try await app.client.setTaskEnabled(task.id, enabled: !task.enabled)
            onChanged()
        } catch { self.error = error.localizedDescription }
    }

    private func cancelActive() async {
        busy = true; error = nil; defer { busy = false }
        do {
            if let updated = try await app.client.cancelTask(task.id) { task = updated }
            onChanged()
            await loadRuns()
        } catch { self.error = error.localizedDescription }
    }

    private func openArtifact(runId: String, artifact: LisaTaskArtifact) async {
        guard !busy, artifactAccess?.isAvailable == true else { return }
        busy = true; error = nil; defer { busy = false }
        let client = app.client
        do {
            let result = try await client.taskArtifactPreview(taskId: task.id, runId: runId, artifact: artifact)
            guard !Task.isCancelled, app.client === client else { return }
            preview = IdentifiablePreview(preview: result)
        } catch {
            self.error = error.localizedDescription
        }
    }
}

private struct IdentifiablePreview: Identifiable {
    let id = UUID()
    let preview: LisaTaskArtifactPreview
}
