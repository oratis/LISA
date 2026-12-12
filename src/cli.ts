#!/usr/bin/env node
import process from "node:process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve as resolvePath } from "node:path";
// Bridge HTTPS_PROXY / HTTP_PROXY env to undici BEFORE any module reads/uses
// fetch — handles the case where the shell already exports a proxy. We also
// re-call this after config.env loads (inside main()) to handle proxies set
// in ~/.lisa/config.env.
import { configureProxyFromEnv } from "./proxy-bootstrap.js";
import { isVerboseArgv, parseArgs, type ParsedArgs } from "./cli-args.js";
// The "[proxy] outbound HTTP routed through …" banner is debug detail on a
// one-shot command, but at `serve` startup it is the one line in serve.log
// that says which proxy the daemon actually picked up — keep it there.
const proxyBanner = isVerboseArgv(process.argv.slice(2)) || process.argv.slice(2).includes("serve");
configureProxyFromEnv({ log: (m) => console.error(m), verbose: proxyBanner });
import { logInfo } from "./log.js";
import { runAgent } from "./agent.js";
import {
  buildApprovalCallback,
  DEFAULT_MUTATING_TOOLS,
  DEFAULT_MUTATING_ACTIONS,
} from "./approval.js";
import { CONFIG_ENV_PATH, loadConfigEnv } from "./env.js";
import { ensureDir } from "./fs-utils.js";
import { runHeartbeatOnce } from "./heartbeat/runner.js";
import { fireHooks } from "./hooks/runner.js";
import { DEFAULT_MODEL } from "./llm.js";
import { displayPath } from "./cli/display-path.js";
import { connectMcpServers } from "./mcp/client.js";
import { loadMcpConfig } from "./mcp/config.js";
import { lisaHome } from "./paths.js";
import { isCloud } from "./edition.js";
import { loadAllPlugins, PLUGINS_ROOT } from "./plugins/loader.js";
import type { HookSpec } from "./plugins/types.js";
import { buildSystemPromptSnapshot, getPromptFingerprint } from "./prompt.js";
import {
  providerForModel,
  resolveDefaultModel,
  hasCredentialsForModel,
} from "./providers/registry.js";
import { durableReflectionSummary, reflectOnSession } from "./reflect.js";
import { runRepl } from "./cli/repl.js";
import { colorEnabled, setColorOverride } from "./cli/ansi.js";
import { createEventRenderer, type EventRenderer } from "./cli/render.js";
import { listSessionsOnDisk, loadSessionMessages } from "./sessions/list.js";
import { SessionStore } from "./sessions/store.js";
import { birth } from "./soul/birth.js";
import { isBorn, readSoulSummary } from "./soul/store.js";
import { createTaskTool } from "./tools/task.js";
import { buildToolRegistry, cloudSafeSubset, readOnlySubset } from "./tools/registry.js";
import type { StoredMessage, ToolDefinition } from "./types.js";

const HELP = `Lisa — your self-evolving local AI assistant.

CHAT
  lisa                         Start an interactive REPL session.
  lisa "prompt"                Run one prompt and exit.
  lisa resume <id> [prompt]    Resume a previous session by id.
  lisa sessions                List recent sessions.
  lisa search "<query>"        Search past sessions (TF-IDF).

INSPECTION
  lisa status                  One-shot snapshot: identity, mood, recent commits,
                               desires, sessions, providers, heartbeat last-run.
  lisa doctor                  Health check (config, network, git, providers).
                               Exits non-zero on critical issues.
  lisa doctor --probe [url]    Ask a running backend how it feels: version,
                               uptime, event-loop lag (p50/p99/max), heap and
                               tenants. Defaults to http://127.0.0.1:5757; a
                               bare port or a full URL both work. Warns above
                               1s of p99 lag, exits non-zero if unreachable.
  lisa monitor                 TUI live dashboard (mood + soul commits + events
                               + heartbeat). Polls every 2s. Ctrl-C to quit.
  lisa soul                    Print full soul summary.
  lisa soul summary            Compact "Lisa at a glance" digest (identity,
                               mood, wants, beliefs, values).
  lisa wishlist                Print Lisa's own feedback about her toolset
                               (meta-wishlist desire + journal [WISHLIST]).
  lisa autonomy [days]         Digest of self-driven runs (idle / heartbeat /
                               desire / examen / reflect): outcome, cost, cadence.
                               Defaults to the last 7 days.
  lisa reve <sub>              Dream log of each reflective pass: dreams, show
                               <id>, revert <id> --parts memory,kb,skills,
                               reconsider <id> "<note>", metrics [--days n].
  lisa model <sub>             Local model lifecycle (Ollama): list, install
                               <model>, use local://<model> to switch, health.
                               Also detects coding plans (Claude/Codex/Copilot):
                               use plan://<id> to run coding work on a subscription.
  lisa consent <sub>           Consent for sensitive ambient signals (default
                               all off): list, grant <signal>, revoke <signal>,
                               revoke-all.
  lisa reachout <sub>          When Lisa may contact you on her own: show,
                               set dial <off|low|normal|high>, quiet
                               <HH:MM-HH:MM>, source <name> on|off, ledger.
  lisa telemetry <sub>         Local-only L1 telemetry ledger (never leaves this
                               machine): report [--days N] [--json], clear,
                               status, events. Set LISA_TELEMETRY=off to opt out.
  lisa sense [list]            Recent ambient sense events + granted signals.
  lisa sense social            Social connector manifests + publish drafts.
  lisa agents                  Snapshot of agent sessions across all observers.
  lisa fleet <sub>             This Mac's Fleet from a script: workspaces, list,
                               start <ws> "<task>" [--wait] [--commands] [--plan],
                               draft, read, wait, message, launch, cancel.
                               Exit 3 means the task waits on you.
  lisa pair [--host H] [--port N] [--name L]
                               Show a QR to pair a phone (Lisa Pocket) — mints a
                               per-device token via a running serve (localhost).

LIFECYCLE
  lisa upgrade [--check|--dry-run]
                               Upgrade this install (Homebrew formula or npm
                               global), then restart the login agent so the
                               running daemon picks up the new code. --check
                               only compares installed vs published; --dry-run
                               prints the commands without running them.
  lisa birth                   Run the birth ritual (auto-runs on first launch).
  lisa tasks [list|show <id>|run <id>|enable <id>|disable <id>|rm <id>]
                               Routines, watchers and one-offs Lisa runs for you.
                               New tasks start off; \`enable\` is how you confirm one.
  lisa tasks migrate-heartbeat [--dry-run]
                               Move heartbeat.json chores into routines. Never
                               automatic; migrated chores are read-only for now.
  lisa heartbeat run [name]    Run heartbeat tasks once (incl. self-driven desires).
  lisa heartbeat install [--load] [--every <30m|1h|...>]
                               Install macOS launchd plist (or print cron line).
  lisa heartbeat uninstall     Remove the launchd plist (macOS).

AUTOSTART (run the backend from login)
  lisa autostart install [--no-load] [--port N] [--channels <list>] [--imessage]
                               Keep \`serve --web\` running at login + on crash
                               (macOS LaunchAgent; Linux prints a systemd unit).
  lisa autostart status        Show whether autostart is installed / loaded.
  lisa autostart uninstall     Stop starting Lisa at login.

SERVE (long-lived)
  lisa serve --web [--port N]  Start the web UI (default port 5757, bound to
                               127.0.0.1). To reach it from another device:
                               set LISA_WEB_TOKEN and pass --host 0.0.0.0,
                               then open http://<host>:<port>/?token=<value>.
  lisa serve --channels <list> Start IM channel adapters (comma-separated, or "all").
                               Built-in: telegram, discord, slack, feishu, webhook, imessage.
                               Config: ~/.lisa/channels.json
                               Channels run with a remote-safe toolset (no bash /
                               file edits / dispatch); set "unsafeFullTools": true
                               on a channel entry to opt that channel into all tools.
  lisa serve --imessage        Shortcut for --channels imessage (macOS).
  lisa channels                List available channel adapters.

SKILLS (executable, Phase 3.1)
  lisa skills list             List executable skills (~/.lisa/skills/<slug>/tool.js).
  lisa skills approve <slug>   Review the source of a skill's tool.js and approve it.
  lisa skills disable <slug> [reason]   Block an approved skill from loading.
  lisa skills enable <slug>    Remove a disable flag.
  lisa skills audit <slug>     Show the audit trail.

KNOWLEDGE BASE
  lisa kb add <url> [--title T] [--tags a,b] [--force]
                               Save a web page (incl. WeChat / Bilibili /
                               YouTube) into the KB with provenance.
  lisa kb list [wiki|sources]  List entries, newest first.
  lisa kb search "<query>"     Search sources + wiki (TF-IDF).
  lisa kb brief [YYYY-MM-DD]   Print a daily feeds brief (needs kb/feeds.json).

APPROVALS (Warden — needs a running \`lisa serve --web --approval warden\`)
  lisa approvals               List pending approvals.
  lisa approvals show <id>     The whole request, and its digest.
  lisa approvals approve <id> --digest <digest> [--scope once|task|target|24h|always]
  lisa approvals deny <id> [--reason "..."]
  lisa warden rules [show|set <category> <auto|preapproved|ask|handoff>]
  lisa warden grants [list|revoke <id>]
  lisa warden audit [--limit N]

SECRETS (tools get the value through a secret://<name> handle; it is never shown)
  lisa secret set <name>       Store a secret (hidden prompt, or pipe it on stdin).
  lisa secret list             List names and timestamps.
  lisa secret rm <name>        Delete a secret.

YOUR DATA (memory sovereignty) — only in exactly these forms; any other line
starting with these words is a prompt
  lisa forget "<topic>" [--dry-run] [--yes] [--json]
                               Preview, then erase a topic (whole words; quote
                               it) from memory, KB, sessions, tasks and indexes;
                               Lisa's journal gets literal redactions.
  lisa export [--out F] [--include-sessions] [--force]
                               Export this Lisa as an UNENCRYPTED .tar.gz (never
                               secrets); asks first when there is no --out.
  lisa import <file> [--into <home>] [--replace]
                               Import an export; --replace backs up first.

LISA CLOUD (managed inference — models without a BYO key run key-free)
  lisa login [url] [--password]
                               Sign in. Mails a one-time code by default, and
                               creates the account if the address is new;
                               --password uses an existing password instead.
  lisa logout                  Sign out. BYO keys are unaffected.
  lisa billing                 Session allowance, credits and recent usage.

  lisa --help                  Show this message.
  lisa --version               Print the installed Lisa version.

FLAGS
  --model <id>          Override default (${DEFAULT_MODEL}).
                        Lisa auto-routes by prefix: claude-* / gpt-* / o3-* /
                        deepseek-* / doubao-* / qwen-* / moonshot-* / kimi-* /
                        grok-* / glm-*. See docs/PROVIDERS.md for recipes.
  --provider <name>     anthropic | openai  (else inferred from model).
  --think               Enable adaptive thinking each turn.
  --no-reflect          Skip end-of-session reflection.
  --compact             Enable Anthropic context compaction beta.
  --approval <mode>     auto | ask | ask-mutating | warden  (default: auto)
                        warden (serve --web only): side effects are decided by
                        policy and "ask" waits in the approval inbox. Also set
                        by LISA_APPROVAL=warden when the flag is absent.
  --no-mcp              Skip loading MCP servers.
  --no-plugins          Skip loading plugins.
  --voice               Enable speak/transcribe tools.
  --idle <minutes>      Trigger idle mode after N min of no input (default: 60).
  --no-idle             Disable idle mode entirely.
  --host <addr>         Bind address for serve --web (default: 127.0.0.1).
                        Non-loopback binds require LISA_WEB_TOKEN to be set.
  --verbose             Startup banners, full tool results, hot-reload detail.
  --no-color            Plain output even on a terminal (so is NO_COLOR=1).

REPL slash commands:
  /help, /exit, /quit
  /skills [view <name>]
  /memory
  /sessions
  /reflect              Run reflection on the current session immediately.
  /search <query>       Search past sessions.
  /think                Toggle adaptive thinking.
  /clear                Forget current in-memory history (session log preserved).
  /save <text>          Append to MEMORY.md immediately.

REPL editing:
  ↑ / ↓                 Browse previous prompts — kept across sessions in
                        ${displayPath(lisaHome())}/history (last 1000, mode 0600).
  """                   Open a multi-line prompt; """ again to send it.
  Tool calls show as one line each (⚙ running → ✓ / ✗ with a duration);
  --verbose adds the full result. Only Lisa's words go to stdout, so
  \`lisa "…" > answer.md\` captures the answer and nothing else.

Data: ${displayPath(lisaHome())}
Plugins: ${displayPath(PLUGINS_ROOT)}/<name>/{commands,agents,skills,hooks,.lisa-plugin/plugin.json}
MCP:     ${displayPath(lisaHome())}/mcp.json   (Claude-Code-style {"mcpServers": {...}})
Heartbeat: ${displayPath(lisaHome())}/heartbeat.json   ({"tasks": [{name, prompt, ...}]})
Config:  ${displayPath(CONFIG_ENV_PATH)}   (KEY=VALUE)`;

function readPackageVersion(): string {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    // dist/cli.js → ../package.json (works both in dev and in the installed npm tarball,
    // where dist/ and package.json are siblings under the package root).
    const pkgPath = resolvePath(here, "..", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { version?: string };
    return pkg.version ?? "unknown";
  } catch {
    return "unknown";
  }
}

async function main(): Promise<void> {
  // --version / -v: print and exit before any heavy startup (proxy, config, soul).
  const rawArgv = process.argv.slice(2);
  if (rawArgv.includes("--version") || rawArgv.includes("-v")) {
    console.log(readPackageVersion());
    return;
  }
  let args: ParsedArgs;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error((err as Error).message);
    console.error(HELP);
    process.exit(2);
  }
  if (args.showHelp) {
    console.log(HELP);
    return;
  }

  // `--no-color` is a process-wide decision (doctor/status/monitor read it via
  // cli/colors.ts, the REPL renderer via cli/ansi.ts), so record it once here.
  if (args.noColor) setColorOverride(false);

  await ensureDir(lisaHome());
  loadConfigEnv();
  const cloudEdition = isCloud();
  // If the user didn't pass --model, resolve the default now that config.env is
  // loaded: an explicit LISA_MODEL (e.g. `lisa model use`) wins, else auto-detect
  // from the single configured cloud key. An explicit --model always overrides.
  if (!args.modelExplicit) {
    args.model = resolveDefaultModel();
  }
  // Re-bridge proxy in case HTTPS_PROXY was set in config.env rather than
  // the shell. configureProxyFromEnv is idempotent, so this logs at most once.
  configureProxyFromEnv({
    log: (m) => console.error(m),
    verbose: args.verbose || args.subcommand === "serve",
  });

  // ── soul-only subcommands (don't need agent loop) ─────────────────────
  if (args.subcommand === "birth") {
    if (!hasCredentialsForModel(args.model)) {
      console.error(
        `Birth ritual needs an LLM API key for ${args.model} (an LLM dreams Lisa into existence). ` +
          `Set the provider key — e.g. ANTHROPIC_API_KEY, or ZHIPU_API_KEY for a glm-* model.`,
      );
      process.exit(1);
    }
    await runBirthCeremony(args.model);
    return;
  }

  // Managed inference accounts (PLAN_ACCOUNTS_BILLING B6).
  if (args.subcommand === "login") {
    const { cmdLogin } = await import("./cli/account.js");
    await cmdLogin(args.subargs);
    return;
  }
  if (args.subcommand === "logout") {
    const { cmdLogout } = await import("./cli/account.js");
    await cmdLogout();
    return;
  }
  if (args.subcommand === "billing") {
    const { cmdBilling } = await import("./cli/account.js");
    await cmdBilling(args.subargs);
    return;
  }

  if (args.subcommand === "soul") {
    const summary = await readSoulSummary();
    if (!summary) {
      console.log("Lisa hasn't been born yet. Run `lisa birth`.");
      return;
    }
    if (args.subargs[0] === "summary") {
      const { summarizeSoul } = await import("./soul/summary.js");
      console.log(summarizeSoul(summary));
    } else {
      printSoulSummary(summary);
    }
    return;
  }

  if (args.subcommand === "channels") {
    const { listAvailableChannels, registerBuiltins } = await import("./channels/registry.js");
    const { loadChannelsConfig, CHANNELS_CONFIG_PATH } = await import("./channels/config.js");
    await registerBuiltins();
    const available = listAvailableChannels();
    const cfg = await loadChannelsConfig();
    console.log("Available channel adapters:\n");
    for (const name of available) {
      const entry = cfg.channels[name];
      const status = !entry
        ? "(not configured)"
        : entry.enabled === false
          ? "(disabled)"
          : "configured ✓";
      console.log(`  ${name.padEnd(12)} ${status}`);
    }
    console.log(`\nConfig: ${displayPath(CHANNELS_CONFIG_PATH)}`);
    console.log(`Start: lisa serve --channels <comma-list>  (or --channels all)`);
    return;
  }

  if (args.subcommand === "skills") {
    await handleSkillsSubcommand(args.subargs);
    return;
  }

  if (args.subcommand === "autostart") {
    const sub = args.subargs[0];
    if (sub === "install") {
      const { installAutostart } = await import("./autostart/install.js");
      // Default to loading immediately — the point of autostart is "running
      // now and at every login". `--no-load` writes the agent without starting.
      const load = !args.subargs.includes("--no-load");
      const result = await installAutostart({
        load,
        port: args.port,
        channels: args.serveChannels,
        imessage: args.serveImessage,
      });
      console.log(`platform: ${result.platform}\n${result.instructions}`);
      return;
    }
    if (sub === "uninstall") {
      const { uninstallAutostart } = await import("./autostart/install.js");
      console.log(await uninstallAutostart());
      return;
    }
    if (sub === "status") {
      const { autostartStatus } = await import("./autostart/install.js");
      console.log(await autostartStatus());
      return;
    }
    console.error(
      "usage: lisa autostart <install|uninstall|status> [--no-load] [--port N] [--channels <list>] [--imessage]",
    );
    process.exit(2);
  }

  if (args.subcommand === "wishlist") {
    await handleWishlistSubcommand();
    return;
  }

  if (args.subcommand === "status") {
    const { runStatus } = await import("./cli/status.js");
    await runStatus();
    return;
  }

  if (args.subcommand === "doctor") {
    const probe = args.subargs.find((a) => a === "--probe" || a.startsWith("--probe="));
    if (probe) {
      const { runProbe } = await import("./cli/probe.js");
      const inline = probe.startsWith("--probe=") ? probe.slice("--probe=".length) : undefined;
      // `--probe` on its own means the local daemon; a bare word after it (not
      // another flag) is the instance to ask instead.
      const target =
        inline ??
        args.subargs.slice(args.subargs.indexOf(probe) + 1).find((a) => !a.startsWith("-"));
      const code = await runProbe(target);
      if (code !== 0) process.exit(code);
      return;
    }
    const { runDoctor } = await import("./cli/doctor.js");
    await runDoctor();
    return;
  }

  if (args.subcommand === "upgrade") {
    const { runUpgrade } = await import("./cli/upgrade.js");
    const code = await runUpgrade({
      check: args.subargs.includes("--check"),
      dryRun: args.subargs.includes("--dry-run"),
    });
    if (code !== 0) process.exit(code);
    return;
  }

  if (args.subcommand === "monitor") {
    const { runMonitor } = await import("./cli/monitor.js");
    await runMonitor();
    return;
  }

  if (args.subcommand === "autonomy") {
    const { readAutonomyRuns, summarizeAutonomyRuns } = await import("./autonomy/runs.js");
    const days = parseInt(args.subargs[0] ?? "7", 10);
    const sinceMs = (Number.isFinite(days) && days > 0 ? days : 7) * 24 * 60 * 60_000;
    console.log(summarizeAutonomyRuns(await readAutonomyRuns(sinceMs)));
    return;
  }

  if (args.subcommand === "reve") {
    const { runReveCommand } = await import("./cli/reve.js");
    process.exit(await runReveCommand(args.subargs));
  }

  if (args.subcommand === "model") {
    const { runModelCommand } = await import("./cli/model.js");
    process.exit(await runModelCommand(args.subargs));
  }

  if (args.subcommand === "consent") {
    const { runConsentCommand } = await import("./cli/consent.js");
    process.exit(await runConsentCommand(args.subargs));
  }

  if (args.subcommand === "reachout") {
    const { runReachOutCommand } = await import("./cli/reachout.js");
    process.exit(await runReachOutCommand(args.subargs));
  }

  if (args.subcommand === "telemetry") {
    const { runTelemetryCommand } = await import("./cli/telemetry.js");
    process.exit(await runTelemetryCommand(args.subargs));
  }

  if (args.subcommand === "mcp") {
    const { runMcpCommand } = await import("./cli/mcp-serve.js");
    process.exit(await runMcpCommand(args.subargs, { cwd: process.cwd() }));
  }

  if (args.subcommand === "recipes") {
    const { runRecipesCommand } = await import("./cli/recipes.js");
    process.exit(await runRecipesCommand(args.subargs));
  }

  if (args.subcommand === "sense") {
    const { runSenseCommand } = await import("./cli/sense.js");
    process.exit(await runSenseCommand(args.subargs));
  }

  if (args.subcommand === "fleet") {
    const { runFleetCommand } = await import("./cli/fleet.js");
    process.exit(await runFleetCommand(args.subargs));
  }
  if (args.subcommand === "agents") {
    const { runAgentsCommand } = await import("./cli/agents.js");
    process.exit(await runAgentsCommand(args.subargs));
  }

  if (args.subcommand === "pair") {
    const { runPairCommand } = await import("./cli/pair.js");
    process.exit(await runPairCommand(args.subargs));
  }

  if (args.subcommand === "mail") {
    const { runMailCommand } = await import("./cli/mail.js");
    process.exit(await runMailCommand(args.subargs));
  }

  if (args.subcommand === "kb") {
    const { runKbCommand } = await import("./cli/kb.js");
    process.exit(await runKbCommand(args.subargs));
  }

  if (args.subcommand === "approvals" || args.subcommand === "warden") {
    const { runApprovalsCommand, runWardenCommand } = await import("./cli/warden.js");
    const run = args.subcommand === "approvals" ? runApprovalsCommand : runWardenCommand;
    process.exit(await run(args.subargs));
  }

  if (args.subcommand === "secret") {
    const { runSecretCommand } = await import("./cli/secret.js");
    process.exit(await runSecretCommand(args.subargs));
  }

  if (
    args.subcommand === "forget" ||
    args.subcommand === "export" ||
    args.subcommand === "import"
  ) {
    const { runForgetCommand, runExportCommand, runImportCommand } =
      await import("./cli/sovereignty.js");
    const run = {
      forget: runForgetCommand,
      export: runExportCommand,
      import: runImportCommand,
    }[args.subcommand];
    process.exit(await run(args.subargs));
  }

  // `lisa tasks run` needs the toolset and is handled further down, next to heartbeat.
  if (args.subcommand === "tasks" && args.subargs[0] !== "run") {
    const { runTasksCommand } = await import("./cli/tasks.js");
    process.exit(await runTasksCommand(args.subargs));
  }

  if (args.subcommand === "sessions") {
    const sessions = await listSessionsOnDisk();
    for (const s of sessions) {
      console.log(
        `${s.id}  ${s.startedAt}  msgs=${s.messageCount}  model=${s.model}` +
          (s.lastUserMessage ? `  last="${s.lastUserMessage}"` : ""),
      );
    }
    return;
  }
  if (args.subcommand === "search") {
    const query = args.subargs.join(" ");
    if (!query) {
      console.error("usage: lisa search <query>");
      process.exit(2);
    }
    const { buildIndex, search, semanticSearch } = await import("./memory/vector.js");
    const { getConfiguredEmbedder } = await import("./memory/embedding.js");
    const index = await buildIndex();
    const embedder = getConfiguredEmbedder();
    const hits = embedder
      ? await semanticSearch(index, query, embedder, 10)
      : search(index, query, 10);
    if (hits.length === 0) console.log("(no matches)");
    for (const h of hits) {
      console.log(
        `[${h.startedAt}] ${h.sessionId} (score=${h.score.toFixed(2)})\n  ${h.excerpt}\n`,
      );
    }
    return;
  }

  // Most paths from here need the API key.
  // Exception: `serve --web` defers the key check to the browser UI, which
  // shows a popup that writes the key to ~/.lisa/config.env on save.
  const isWebServe = args.subcommand === "serve" && args.serveWeb;
  if (!isWebServe && !hasCredentialsForModel(args.model)) {
    console.error(
      [
        `Lisa needs an API key for ${args.model}.`,
        `Set the provider key in your shell or in ${displayPath(CONFIG_ENV_PATH)}, e.g.`,
        `  ANTHROPIC_API_KEY=sk-ant-…   (https://console.anthropic.com/)`,
        `  OPENAI_API_KEY=…             or a preset key like ZHIPU_API_KEY for glm-*`,
        `Run \`lisa doctor\` to see which providers are configured.`,
      ].join("\n"),
    );
    process.exit(1);
  }
  const provider = providerForModel(args.model);

  // ── auto-birth on first launch ──────────────────────────────────────
  // Skipped for `serve --web` — the browser UI runs the birth ritual itself
  // (and only after the API key has been entered via the config popup).
  if (!isWebServe && !(await isBorn())) {
    console.error(
      "\nLisa hasn't been born yet — running her birth ritual now (one-time, ~30s).\nIf you'd rather skip this, hit Ctrl-C and run `lisa birth` later.\n",
    );
    await runBirthCeremony(args.model);
    console.error("\n");
  }

  // Executable skills (Phase 3.1): tool.js files in ~/.lisa/skills/<slug>/
  // that have been explicitly approved by SHA. Sandbox is the user's review,
  // not the runtime — these run in-process. Unapproved or stale ones are
  // surfaced as a startup notice; the user runs `lisa skills approve <slug>`.
  let executableTools: ToolDefinition[] = [];
  if (!cloudEdition) {
    const { discoverExecutableSkills, loadApprovedExecutableTools, summarizeCandidate } =
      await import("./skills/executable.js");
    const skillCandidates = await discoverExecutableSkills();
    executableTools = await loadApprovedExecutableTools((m) => console.error(m));
    if (skillCandidates.length > 0) {
      const pending = skillCandidates.filter((c) => c.status !== "approved-current");
      if (pending.length > 0) {
        console.error(
          `\n[skills] ${executableTools.length} executable tool(s) loaded; ${pending.length} pending:`,
        );
        for (const c of pending) console.error(summarizeCandidate(c));
        console.error(`Run \`lisa skills approve <slug>\` to review and approve.\n`);
      }
    }
  }
  const baseTools = buildToolRegistry({
    includeVoice: !cloudEdition && args.voice,
    extra: executableTools,
  });

  // Load plugins (skills/commands/agents/hooks/mcp).
  const plugins = args.loadPlugins && !cloudEdition ? await loadAllPlugins() : [];
  const allHooks: HookSpec[] = plugins.flatMap((p) => p.hooks);
  const pluginMcp = plugins.flatMap((p) => p.mcpServers);

  // Load MCP servers (config + plugins).
  let mcpConnections: Awaited<ReturnType<typeof connectMcpServers>> = [];
  if (args.loadMcp && !cloudEdition) {
    const configMcp = await loadMcpConfig();
    const allSpecs = [...configMcp, ...pluginMcp];
    if (allSpecs.length > 0) {
      mcpConnections = await connectMcpServers(allSpecs, (m) => console.error(m));
    }
  }
  const mcpTools = mcpConnections.flatMap((c) => c.tools);
  // Connector publish/disconnect operations remain available to the trusted
  // host runner but are never placed in the model-visible toolset.
  const { discoverSocialConnectors, hiddenSocialMcpToolNames } =
    await import("./sense/social/manifest.js");
  const socialConnectors = await discoverSocialConnectors();
  const hiddenSocialToolNames = hiddenSocialMcpToolNames(socialConnectors);
  const modelMcpTools = mcpTools.filter((tool) => !hiddenSocialToolNames.has(tool.name));

  // Build the full tool list, including the task subagent tool.
  const abortController = new AbortController();
  process.on("SIGINT", () => abortController.abort());
  const cwd = process.cwd();

  const composedTools: ToolDefinition[] = [
    ...(cloudEdition ? cloudSafeSubset(baseTools) : baseTools),
    ...modelMcpTools,
  ];
  // task captures the complete toolset in a closure. Never construct it in the
  // hosted edition: filtering the visible list later would not be a sufficient
  // capability boundary if the closure were accidentally reintroduced.
  if (!cloudEdition) {
    const taskTool = createTaskTool({
      fullToolset: () => composedTools,
      readOnlyToolset: () => readOnlySubset(composedTools),
      cwd,
      signal: abortController.signal,
      defaultModel: args.model,
    });
    composedTools.push(taskTool);
  }
  composedTools.sort((a, b) => a.name.localeCompare(b.name));

  // `lisa tasks run <id>` — one task, now, through the same runner + lease as the server.
  if (args.subcommand === "tasks") {
    const { runTaskNow } = await import("./cli/tasks.js");
    const { createTaskRunner } = await import("./tasks/scheduler.js");
    const runner = createTaskRunner({ tools: composedTools, model: args.model, cwd });
    abortController.signal.addEventListener("abort", () => void runner.stop(), { once: true });
    const code = await runTaskNow(args.subargs[1], runner);
    await Promise.all(mcpConnections.map((c) => c.close()));
    process.exit(code);
  }

  // Heartbeat sub-command — uses the assembled toolset.
  if (args.subcommand === "heartbeat") {
    const sub = args.subargs[0];
    if (sub === "install") {
      const { installHeartbeat } = await import("./heartbeat/install.js");
      const everyIdx = args.subargs.indexOf("--every");
      const schedule =
        everyIdx >= 0 && args.subargs[everyIdx + 1]
          ? `every:${args.subargs[everyIdx + 1]}`
          : undefined;
      const load = args.subargs.includes("--load");
      const result = await installHeartbeat({ schedule, load });
      console.log(`platform: ${result.platform}\n${result.instructions}`);
      await Promise.all(mcpConnections.map((c) => c.close()));
      return;
    }
    if (sub === "uninstall") {
      const { uninstallHeartbeat } = await import("./heartbeat/install.js");
      console.log(await uninstallHeartbeat());
      await Promise.all(mcpConnections.map((c) => c.close()));
      return;
    }
    if (sub !== "run") {
      console.error("usage: lisa heartbeat <run|install|uninstall> [args...]");
      process.exit(2);
    }
    const results = await runHeartbeatOnce({
      tools: composedTools,
      cwd,
      signal: abortController.signal,
      model: args.model,
      taskFilter: args.subargs[1],
      warden:
        args.approval === "warden" || process.env.LISA_APPROVAL === "warden"
          ? { approvalMode: "warden" }
          : undefined,
    });
    for (const r of results) {
      if (r.silent) {
        console.error(`[heartbeat:${r.task}] (silent)`);
      } else {
        console.log(`[heartbeat:${r.task}]\n${r.output}\n`);
      }
    }
    await Promise.all(mcpConnections.map((c) => c.close()));
    return;
  }

  // Serve sub-command — web or imessage.
  if (args.subcommand === "serve") {
    if (args.serveWeb) {
      const { startWebServer, isLoopbackAddress } = await import("./web/server.js");
      const { buildRuntimePolicy, describeRuntimePolicy } = await import("./runtime-policy.js");
      // Built ONCE here, then honoured by the server (T-7). Before this, the
      // web surface quietly ignored --approval and --compact, and the cloud
      // edition still ran the local reflection heartbeat.
      const policy = buildRuntimePolicy({
        subcommand: args.subcommand,
        serveWeb: args.serveWeb,
        reflect: args.reflect,
        idleMinutes: args.idleMinutes,
        thinking: args.thinking,
        compaction: args.compaction,
        approval: args.approval,
        // No --approval ⇒ LISA_APPROVAL may pick the mode; else legacy auto.
        approvalExplicit: args.approvalExplicit,
      });
      logInfo(`[runtime] ${describeRuntimePolicy(policy)}`);
      const server = await startWebServer({
        policy,
        port: args.port,
        host: args.host,
        tools: composedTools,
        // The runner receives the MCP pool but may invoke only names bound by
        // a validated social-connector manifest.
        socialConnectorTools: mcpTools,
        model: args.model,
        thinking: args.thinking,
        reflect: args.reflect,
        idleMinutes: args.idleMinutes,
        hooks: allHooks,
      });
      // Print the real bind address — this used to claim "localhost" while
      // Node was actually listening on every interface.
      const display = isLoopbackAddress(args.host) ? "localhost" : args.host;
      logInfo(`Lisa web UI listening on http://${display}:${args.port} (bound to ${args.host})`);
      if (!isLoopbackAddress(args.host)) {
        logInfo(
          `[web] non-loopback bind: requests from other machines must present LISA_WEB_TOKEN ` +
            `(open http://${args.host}:${args.port}/?token=<value> once per device)`,
        );
      }
      // Close the server on SIGTERM/SIGINT so its shutdown hook runs, then exit.
      const { exitOnSignals } = await import("./web/shutdown.js");
      exitOnSignals(server, { log: logInfo });
      await new Promise<void>(() => {});
      return;
    }
    if (args.serveImessage) args.serveChannels.push("imessage");
    if (args.serveChannels.length > 0) {
      const { ChannelRouter } = await import("./channels/router.js");
      const { loadChannelsConfig } = await import("./channels/config.js");
      const { makeChannel, registerBuiltins, listAvailableChannels } =
        await import("./channels/registry.js");
      await registerBuiltins();
      const cfg = await loadChannelsConfig();
      let names = args.serveChannels;
      if (names.includes("all")) {
        names = Object.keys(cfg.channels).filter((n) => cfg.channels[n]!.enabled !== false);
      }
      if (names.length === 0) {
        console.error(
          `No channels selected. Built-in adapters: ${listAvailableChannels().join(", ")}\nDefine them in ~/.lisa/channels.json then run \`lisa serve --channels <list>\`.`,
        );
        process.exit(2);
      }
      const adapters = [];
      const fullToolChannels = new Set<string>();
      for (const n of names) {
        const entry = cfg.channels[n] ?? {};
        if (entry.enabled === false) {
          console.error(`[router] ${n} disabled in config, skipping`);
          continue;
        }
        try {
          adapters.push(await makeChannel(n, entry));
        } catch (err) {
          console.error(`[router] ${n} failed to init: ${(err as Error).message}`);
          continue;
        }
        // Remote-origin tool boundary: a channel message comes from whoever
        // can reach the bot, so bash / file mutation / dispatch / github-write
        // are excluded unless this channel explicitly opts in.
        if (entry.unsafeFullTools === true) {
          fullToolChannels.add(n);
          console.error(
            `[router] ${n}: unsafeFullTools=true — remote messages on this channel get the FULL toolset (incl. bash)`,
          );
        }
        // Loud nudge when a channel has no allow-list at all: combined with
        // the agent toolset, an open channel means strangers can drive Lisa.
        const hasAllowList = Object.entries(entry).some(
          ([k, v]) => /^allowed/i.test(k) && Array.isArray(v) && v.length > 0,
        );
        if (!hasAllowList && n !== "webhook") {
          console.error(
            `[router] ⚠ ${n} has no allow-list configured — anyone who can message the bot can talk to Lisa. ` +
              `Lock it down in ~/.lisa/channels.json (e.g. allowedUsernames / allowedChatIds / allowedUserIds).`,
          );
        }
      }
      if (adapters.length === 0) {
        console.error("no channels could be started — check config and credentials");
        process.exit(1);
      }
      const { remoteSafeSubset } = await import("./tools/registry.js");
      const remoteSafeTools = remoteSafeSubset(composedTools);
      const router = new ChannelRouter({
        channels: adapters,
        tools: remoteSafeTools,
        toolsFor: (name) => (fullToolChannels.has(name) ? composedTools : remoteSafeTools),
        cwd,
        signal: abortController.signal,
        model: args.model,
        thinking: args.thinking,
        compaction: args.compaction,
        warden:
          args.approval === "warden" || process.env.LISA_APPROVAL === "warden"
            ? { approvalMode: "warden" }
            : undefined,
      });
      await router.start();
      console.error(`Lisa is now reachable on: ${adapters.map((a) => a.name).join(", ")}`);
      const shutdown = async () => {
        console.error("\n[router] shutting down…");
        await router.stop();
        if (args.reflect) await router.reflectAll();
        await Promise.all(mcpConnections.map((c) => c.close()));
        process.exit(0);
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
      await new Promise<void>(() => {});
      return;
    }
    console.error("usage: lisa serve --web [--port N]  |  lisa serve --channels <list>");
    process.exit(2);
  }

  // Resume vs new.
  let session: SessionStore;
  let history: StoredMessage[];
  if (args.subcommand === "resume") {
    const id = args.subargs[0];
    if (!id) {
      console.error("usage: lisa resume <id> [prompt]");
      process.exit(2);
    }
    const loaded = await loadSessionMessages(id);
    session = await SessionStore.open(id);
    history = loaded.messages;
    args.prompt = args.subargs.slice(1).join(" ") || null;
    console.error(`Resumed session ${id} (${history.length} messages).`);
  } else {
    session = await SessionStore.create({ cwd, model: args.model, origin: "owner" });
    history = [];
  }

  const snapshot = await buildSystemPromptSnapshot();
  const initialFingerprint = await getPromptFingerprint();
  const totalSkills = snapshot.skillCount + plugins.flatMap((p) => p.skills).length;
  console.error(
    `Lisa session ${session.id} — ${totalSkills} skills, ${snapshot.memoryBytes}B memory, ${composedTools.length} tools, ${mcpConnections.length} mcp, ${plugins.length} plugins, model=${args.model}${args.thinking ? ", thinking=adaptive" : ""}${args.compaction ? ", compaction=on" : ""}, approval=${args.approval}`,
  );

  const approval = buildApprovalCallback({
    mode: args.approval,
    mutatingTools: DEFAULT_MUTATING_TOOLS,
    mutatingActions: DEFAULT_MUTATING_ACTIONS,
  });

  const rebuildPrompt = makeHotReloadRebuilder(initialFingerprint, snapshot.text);

  const renderer: EventRenderer = createEventRenderer({
    stdout: process.stdout,
    stderr: process.stderr,
    color: colorEnabled({ isTTY: process.stderr.isTTY === true, noColorFlag: args.noColor }),
    verbose: args.verbose,
    tty: process.stderr.isTTY === true,
    columns: process.stderr.columns,
  });

  const turn = async (prompt: string): Promise<void> => {
    renderer.beginTurn();
    // Per-turn freshness: pick up any cross-session writes to soul / skills /
    // memory (e.g. she patched her own soul during the previous turn). The
    // closure caches by fingerprint so this is cheap when nothing changed.
    const fresh = await rebuildPrompt();
    const result = await runAgent({
      provider,
      systemPrompt: fresh.text,
      tools: composedTools,
      // Pin the turn to the session's mode, frozen at creation (H2), so the
      // sandbox can't be widened mid-session by a later env change.
      toolCtx: {
        cwd,
        signal: abortController.signal,
        log: () => {},
        sandboxMode: session.header.sandboxMode,
      },
      history,
      userMessage: prompt,
      model: args.model,
      thinking: args.thinking,
      compaction: args.compaction,
      approval,
      // Independent lookups in one model turn overlap instead of queueing
      // (ignored whenever an approval mode is on).
      parallelTools: true,
      preToolHook: async (name, input) => {
        const r = await fireHooks(
          "PreToolUse",
          allHooks,
          {
            TOOL_NAME: name,
            TOOL_INPUT: JSON.stringify(input),
            SESSION_ID: session.id,
            LISA_HOME: lisaHome(),
            CLAUDE_PROJECT_DIR: cwd,
          },
          cwd,
        );
        if (r.blocked.length > 0) return { block: r.blocked.join("; ") };
      },
      postToolHook: async (name, input, result, isError) => {
        const r = await fireHooks(
          "PostToolUse",
          allHooks,
          {
            TOOL_NAME: name,
            TOOL_INPUT: JSON.stringify(input),
            TOOL_RESULT: result,
            TOOL_ERROR: isError ? "1" : "",
            SESSION_ID: session.id,
            LISA_HOME: lisaHome(),
            CLAUDE_PROJECT_DIR: cwd,
          },
          cwd,
        );
        if (r.rewriteResult != null) return { rewriteResult: r.rewriteResult };
      },
      onEvent: (e) => renderer.onEvent(e),
      onMessagePersist: (msg) => session.appendMessage(msg),
      onPromptPersist: (text, reason) => session.appendPrompt(text, reason),
      hotReload: {
        initialFingerprint: fresh.fingerprint,
        rebuild: rebuildPrompt,
      },
    }).finally(() => {
      // Also on failure: an abandoned spinner would keep redrawing over the
      // error message.
      renderer.endTurn();
    });
    history.length = 0;
    history.push(...result.history);
    if (result.cacheReadTokens || result.cacheWriteTokens || result.inputTokens) {
      console.error(
        `[tokens in=${result.inputTokens} out=${result.outputTokens} cache_read=${result.cacheReadTokens} cache_write=${result.cacheWriteTokens}]`,
      );
    }
  };

  const finish = async (): Promise<void> => {
    if (!args.reflect || history.length < 2) return;
    console.error("\n[lisa] reflecting on session…");
    try {
      const reflection = await reflectOnSession({
        history,
        sessionId: session.id,
        model: args.model,
      });
      // The placeholder a malformed pass returns is not a summary to resume from.
      const summary = durableReflectionSummary(reflection);
      if (summary !== null) await session.appendReflection(summary);
      console.error(`[reflection] ${reflection.summary}`);
      for (const a of reflection.applied) console.error(`  applied: ${a}`);
      for (const s of reflection.skipped) console.error(`  skipped: ${s}`);
    } catch (err) {
      console.error(`[reflection] failed: ${(err as Error).message}`);
    }
    await fireHooks("SessionEnd", allHooks, { SESSION_ID: session.id, LISA_HOME: lisaHome() }, cwd);
    await Promise.all(mcpConnections.map((c) => c.close()));
  };

  if (args.prompt) {
    await turn(args.prompt);
    await finish();
    return;
  }

  await fireHooks("SessionStart", allHooks, { SESSION_ID: session.id, LISA_HOME: lisaHome() }, cwd);

  // Idle watcher in REPL mode: fire silently (writes journal/skills only —
  // we don't want a popup interrupting an active terminal session).
  if (args.idleMinutes > 0) {
    const { getIdleWatcher } = await import("./idle/watcher.js");
    const { runIdleOnce } = await import("./idle/runner.js");
    const watcher = getIdleWatcher(args.idleMinutes * 60_000);
    let busy = false;
    watcher.on("idle", async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await runIdleOnce({
          tools: composedTools,
          cwd,
          signal: abortController.signal,
          model: args.model,
          idleMs: watcher.idleFor(),
          warden:
            args.approval === "warden" || process.env.LISA_APPROVAL === "warden"
              ? { approvalMode: "warden" }
              : undefined,
        });
        if (!r.silent) {
          process.stderr.write(`\n\n[★ while you were away]\n${r.text}\n\nyou> `);
        }
      } catch (err) {
        process.stderr.write(`\n[idle] error: ${(err as Error).message}\n`);
      } finally {
        busy = false;
      }
    });
    watcher.start();
  }

  await runRepl({
    onLine: async (line) => {
      try {
        const { getIdleWatcher } = await import("./idle/watcher.js");
        getIdleWatcher(args.idleMinutes * 60_000 || 60 * 60_000).tick();
      } catch {}
      const r = await fireHooks(
        "UserPromptSubmit",
        allHooks,
        { USER_PROMPT: line, SESSION_ID: session.id, LISA_HOME: lisaHome() },
        cwd,
      );
      if (r.blocked.length > 0) {
        console.error(`[hook blocked] ${r.blocked.join("; ")}`);
        return;
      }
      await turn(line);
    },
    onSlash: async (cmd, args2) => {
      if (cmd === "exit" || cmd === "quit") {
        process.kill(process.pid, "SIGINT");
        return true;
      }
      if (cmd === "help") {
        console.error(HELP);
        return true;
      }
      if (cmd === "skills") {
        const { listSkills, getSkill } = await import("./skills/manager.js");
        if (args2.startsWith("view ")) {
          const skill = await getSkill(args2.slice(5).trim());
          if (!skill) console.error("(not found)");
          else
            console.error(
              `# ${skill.frontmatter.name}\n${skill.frontmatter.description}\n\n${skill.body}`,
            );
          return true;
        }
        const skills = await listSkills();
        if (skills.length === 0) console.error("(no skills saved)");
        else
          for (const s of skills)
            console.error(`- ${s.frontmatter.name}: ${s.frontmatter.description}`);
        return true;
      }
      if (cmd === "memory") {
        const { readMemory } = await import("./memory/store.js");
        console.error("--- USER.md ---\n" + ((await readMemory("user")) || "(empty)"));
        console.error("--- MEMORY.md ---\n" + ((await readMemory("memory")) || "(empty)"));
        return true;
      }
      if (cmd === "sessions") {
        const sessions = await listSessionsOnDisk();
        for (const s of sessions.slice(0, 20)) {
          console.error(`${s.id}  msgs=${s.messageCount}  ${s.lastUserMessage ?? ""}`);
        }
        return true;
      }
      if (cmd === "search") {
        const { buildIndex, search } = await import("./memory/vector.js");
        const index = await buildIndex();
        const hits = search(index, args2, 5);
        for (const h of hits) console.error(`[${h.startedAt}] ${h.sessionId}\n  ${h.excerpt}`);
        return true;
      }
      if (cmd === "reflect") {
        await finish();
        return true;
      }
      if (cmd === "think") {
        args.thinking = !args.thinking;
        console.error(`[think=${args.thinking}]`);
        return true;
      }
      if (cmd === "clear") {
        history.length = 0;
        console.error("[history cleared from in-memory; on-disk session preserved]");
        return true;
      }
      if (cmd === "save") {
        const { appendMemory } = await import("./memory/store.js");
        await appendMemory("memory", args2);
        console.error("[saved to MEMORY.md]");
        return true;
      }
      // Plugin slash commands
      for (const p of plugins) {
        const match = p.commands.find((c) => c.name === cmd);
        if (match) {
          const expanded = match.body.replace(/\$ARGUMENTS/g, args2);
          await turn(expanded);
          return true;
        }
      }
      return false;
    },
    onClose: async () => {
      await finish();
    },
  });
}

/**
 * Make a hot-reload rebuild closure that maintains its own (fingerprint, text)
 * cache. Called once per session; the agent loop calls it once per turn.
 *
 * Cheap path: if the fingerprint hasn't moved, return the cached text without
 * re-running buildSystemPromptSnapshot (which does several I/O calls). Slow
 * path: rebuild + cache.
 */
function makeHotReloadRebuilder(
  initialFingerprint: string,
  initialText: string,
): () => Promise<{ text: string; fingerprint: string }> {
  let cachedFp = initialFingerprint;
  let cachedText = initialText;
  return async () => {
    const fp = await getPromptFingerprint();
    if (fp === cachedFp) {
      return { text: cachedText, fingerprint: fp };
    }
    const next = await buildSystemPromptSnapshot();
    cachedFp = fp;
    cachedText = next.text;
    return { text: next.text, fingerprint: fp };
  };
}

// ── Birth ceremony (CLI rendering) ────────────────────────────────────

const STAR_TOP = "    ✦  ✦  ✦  ✦  ✦";
const STAR_BAR = "  ─────────────────────";

async function runBirthCeremony(model: string): Promise<void> {
  process.stderr.write(
    `\n${STAR_TOP}\n${STAR_BAR}\n     B I R T H   R I T U A L\n${STAR_BAR}\n${STAR_TOP}\n\n`,
  );
  await birth({
    model,
    onStep: async (log) => {
      const pad = log.step.padEnd(15, " ");
      process.stderr.write(`  ${pad}  ${log.detail}\n`);
    },
  });
  const summary = await readSoulSummary();
  if (summary) {
    process.stderr.write(
      `\n  she chose her name: ${summary.name}\n  her purpose:\n${indent(summary.purpose, "    ")}\n\n`,
    );
  }
}

function printSoulSummary(s: Awaited<ReturnType<typeof readSoulSummary>> & object): void {
  if (!s) return;
  console.log(`name: ${s.name}`);
  console.log(`born: ${s.seed.bornAt}`);
  console.log(
    `big5: O${(s.seed.bigFive.openness * 100) | 0} C${(s.seed.bigFive.conscientiousness * 100) | 0} E${(s.seed.bigFive.extraversion * 100) | 0} A${(s.seed.bigFive.agreeableness * 100) | 0} N${(s.seed.bigFive.neuroticism * 100) | 0}`,
  );
  console.log(`\n── identity ──\n${s.identity}`);
  console.log(`\n── purpose ──\n${s.purpose}`);
  console.log(`\n── constitution ──\n${s.constitution}`);
  if (s.values.length)
    console.log(
      `\n── values (${s.values.length}) ──\n${s.values.map((v) => `• ${v.title}`).join("\n")}`,
    );
  if (s.opinions.length)
    console.log(
      `\n── opinions (${s.opinions.length}) ──\n${s.opinions.map((o) => `• ${o.stance} (${o.confidence})`).join("\n")}`,
    );
  if (s.desires.length)
    console.log(
      `\n── desires (${s.desires.length}) ──\n${s.desires.map((d) => `• ${d.what}${d.actionable ? " *" : ""}`).join("\n")}`,
    );
  console.log(`\n── emotions ──`);
  for (const [k, v] of Object.entries(s.emotions.values)) {
    console.log(`  ${k.padEnd(14)} ${v.toFixed(2)}`);
  }
  if (s.tampered.length) console.log(`\n⚠ tampered files: ${s.tampered.join(", ")}`);
}

function indent(text: string, prefix: string): string {
  return text
    .split("\n")
    .map((l) => prefix + l)
    .join("\n");
}

// ── `lisa skills` subcommand (Phase 3.1) ─────────────────────────────

async function handleWishlistSubcommand(): Promise<void> {
  const { renderWishlist } = await import("./cli/wishlist.js");
  await renderWishlist();
}

async function handleSkillsSubcommand(subargs: string[]): Promise<void> {
  const sub = subargs[0];
  const skillsMod = await import("./skills/executable.js");
  if (!sub || sub === "list" || sub === "list-executable") {
    const candidates = await skillsMod.discoverExecutableSkills();
    if (candidates.length === 0) {
      console.log(
        "No executable skills found.\n(An executable skill is a ~/.lisa/skills/<slug>/tool.js that exports `tool: ToolDefinition`.)",
      );
      return;
    }
    console.log("Executable skills:");
    for (const c of candidates) console.log(skillsMod.summarizeCandidate(c));
    console.log("\nNext: `lisa skills approve <slug>` to review + approve.");
    return;
  }
  const slug = subargs[1];
  if (!slug) {
    console.error(`usage: lisa skills <approve|disable|enable|audit> <slug>`);
    process.exit(2);
  }
  if (sub === "approve") {
    await approveExecutableSkillInteractive(slug);
    return;
  }
  if (sub === "disable") {
    const reason = subargs[2];
    await skillsMod.disableExecutableSkill(slug, reason);
    console.log(`Disabled ${slug}.`);
    return;
  }
  if (sub === "enable") {
    await skillsMod.enableExecutableSkill(slug);
    console.log(`Enabled ${slug}.`);
    return;
  }
  if (sub === "audit") {
    const log = await skillsMod.readAudit(slug);
    console.log(log || "(no audit entries)");
    return;
  }
  console.error(`unknown skills subcommand: ${sub}`);
  process.exit(2);
}

async function approveExecutableSkillInteractive(slug: string): Promise<void> {
  const skillsMod = await import("./skills/executable.js");
  const src = await skillsMod.readToolSource(slug);
  if (!src) {
    console.error(`No tool source found for skill "${slug}".`);
    process.exit(1);
  }
  const candidates = await skillsMod.discoverExecutableSkills();
  const c = candidates.find((x) => x.slug === slug);
  if (!c) {
    console.error(`Skill "${slug}" has no tool.js — cannot approve.`);
    process.exit(1);
  }
  console.log(`\n── ${slug} (sha=${c.currentSha.slice(0, 16)}) ──\n`);
  console.log(src);
  console.log(`\n── end of source ──\n`);
  if (c.approved) {
    console.log(
      `Previously approved at ${c.approved.approvedAt} (sha=${c.approved.sha256.slice(0, 16)}).`,
    );
    if (c.approved.sha256 !== c.currentSha) {
      console.log(`⚠ Source has changed since approval.`);
    }
  }
  // Try to extract the tool.name without importing (regex on the source) so
  // we can show the user what tool name they're approving. Falls back to slug.
  const nameMatch = /name\s*:\s*["']([^"']+)["']/.exec(src);
  const toolName = nameMatch?.[1] ?? slug;
  console.log(`This tool will be registered as: "${toolName}"`);
  console.log(`It runs in-process with no sandbox. Only approve code you've read.\n`);
  const yes = await promptYesNo(`Approve and load on next launch? [y/N] `);
  if (!yes) {
    console.log("Not approved.");
    return;
  }
  const note = await promptLine(`Optional one-line note (enter to skip): `);
  await skillsMod.approveExecutableSkill(slug, { toolName, note: note.trim() || undefined });
  console.log(`\n✓ Approved ${slug}.`);
}

async function promptYesNo(q: string): Promise<boolean> {
  const ans = (await promptLine(q)).trim().toLowerCase();
  return ans === "y" || ans === "yes";
}

function promptLine(q: string): Promise<string> {
  process.stdout.write(q);
  return new Promise<string>((resolve) => {
    let data = "";
    const onData = (chunk: Buffer): void => {
      const s = chunk.toString("utf8");
      data += s;
      if (data.includes("\n")) {
        process.stdin.off("data", onData);
        process.stdin.pause();
        resolve(data.replace(/\r?\n.*/s, ""));
      }
    };
    process.stdin.resume();
    process.stdin.on("data", onData);
  });
}

main().catch((err) => {
  console.error(`fatal: ${(err as Error).message}`);
  process.exit(1);
});
