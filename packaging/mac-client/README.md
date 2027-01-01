# Lisa.app — native Mac client

On first launch, choose **LISA Cloud** or **My Mac**. For cloud conversations, choose **LISA Cloud** and sign in inside the app with the account used in Lisa Pocket. Select **LISA Cloud** in Pocket to use the same cloud conversations, memories and services on both devices. **Lisa ▸ Cloud Account…** opens the hosted account page, including sign-out.

Choose **My Mac** to open your local history and tools. Switch later with the window’s workspace picker or the **Workspace** menu. Lisa remembers your choice. Existing installations with a saved main window start in My Mac. Cloud works without the local backend. Local and hosted histories stay separate. Switching to LISA Cloud closes the Room window, hides Lisa Island and the status item, and turns off the global capture shortcuts.

To connect **Lisa Pocket** to **My Mac**, open **Lisa ▸ Lisa Account…**, sign in, then choose **Connect Lisa Pocket**. The account page shows the saved account and this Mac's live connection status. Compare all three groups of characters on both devices before approving a request. If the Mac cannot refresh the request, the code stays hidden until a fresh check succeeds. Pocket automatically uses encrypted LAN or cloud relay. No Tailscale is required. See [connection setup and deployment](../../docs/REMOTE_CONNECTIONS.md).

Email sign-in has separate email and six-digit-code steps, with a resend countdown,
inline errors, and an optional password route. A custom server is under **Advanced**.
Signing in connects Pocket immediately; applying the account to cloud models is a
separate, confirmed reconnect so it cannot silently interrupt a running conversation.
Sign-out first closes phone connections, then applies the cleared account. Its
confirmation explains that current responses and tasks will stop.

### Account visual previews

Debug builds can open the real account/device views with inert fixture data. These
previews never sign in, write account settings, authorize devices, or start a backend.
The preview entry point is excluded from release builds.

```sh
cd packaging/mac-client
swift build
"$(swift build --show-bin-path)/Lisa" --preview-cloud=connected --dark
"$(swift build --show-bin-path)/Lisa" --preview-cloud=code --light --compact
```

Scenes include `email`, `code`, `password`, `error`, `expired`, `connected`, `offline`,
`busy`, `devices`, `pairing`, `stale-pairing`, `legacy`, `waiting`, and `long-name`.
`swift test` also runs `LisaCloudTests`, including late-session-verification,
OTP destination binding, sign-out/reconnect ordering, and retry after failed apply.

Dockable macOS app hosting the LISA chat GUI. The always-on-top notch pill
("Lisa Island") is built in — toggle it from **Lisa ▸ Settings… ▸ Show Lisa
Island**. (It used to be a separate `LisaIsland.app`; its window code now
lives under [`Sources/Lisa/Island/`](Sources/Lisa/Island/).)

| | Chat window | Lisa Island (built-in) |
|---|---|---|
| What it is | Active conversation window | Passive observer (small pill at the notch) |
| Window chrome | standard (titlebar, traffic lights) | borderless, always on top |
| Loads | `/` (the chat GUI) | `/island` |
| How to show | opens at launch | Settings… ▸ Show Lisa Island |

My Mac opens `http://localhost:5757/`. LISA Cloud opens `https://cloud.meetlisa.ai/` in its own web view.

## Working in My Mac

Click Lisa in the menu bar to check activity. A warning beside the icon means the
agent list could not refresh. The last successful snapshot, when available, has
a timestamp. Select **Refresh** to check again.

Choose **Keep Mac awake** in the status menu for a one-hour session. Open
**Wakie** for a timer, display control or **While local agents work**. The
**View ▸ Keep Mac Awake…** command opens all controls, including triggers
and power safeguards. Switching to Cloud ends the local session. See the
[Wakie guide](../../docs/WAKIE.md) for behavior and permissions.

Choose **Delegate a task** for a Lisa-managed task. To use a local terminal agent,
select **Check availability**, then pick an available command. Use **Start task**
or ⌘Return. A failed start keeps the draft. If a receipt never arrives, copy the
draft and check the agent list before trying again.

Choose **View ▸ Open Room Window** to open Lisa’s room. If the page cannot load,
choose **Try again** or **Main window** to check the local service.

## Requirements

- macOS 13 or later
- Swift 5.9+ (bundled with Xcode 15 / current Command Line Tools)
- Access to GitHub on the first build to resolve the pinned [WakieKit](https://github.com/oratis/Wakie) Swift package
- LISA running at `localhost:5757` (`lisa serve --web`)

The app doesn't require you to install the backend by hand: if the `lisa` CLI
isn't there, **Lisa ▸ Set Up Backend…** walks through it (see below).

## Backend setup wizard

The download is one click, but the backend is a separate npm package — so the
app ships a guided sheet instead of assuming a terminal. Open it from
**Lisa ▸ Set Up Backend…**, from **Set Up…** in the menu-bar popover, or from
**Set up backend…** on the offline splash; it also opens on its own when a
start attempt finds no `lisa` on your PATH.

It checks Node.js and the backend on your *login* shell (`zsh -lc`, plus
explicit nvm / fnm / Volta / Homebrew / `~/.npm-global` paths — a GUI app
doesn't read `~/.zshrc`, so a Node that "works in Terminal" would otherwise be
invisible), then shows exactly one next step:

| It found | You get |
|---|---|
| No Node.js (or older than 22.19) | `brew install node` with a Copy button, a nodejs.org link, and **Re-check** |
| Node.js but no backend | **Install backend** — runs `npm install -g @oratis/lisa` with live output and a spinner, then starts `lisa serve --web` |
| Everything | **Start backend**, plus **Update backend** to pull the latest release |

If the global install fails, the failure is classified rather than dumped: an
`EACCES` gets the standard no-sudo fix (move npm's prefix to `~/.npm-global`,
add it to `~/.zprofile`) shown verbatim with **Apply fix and retry**; a network
failure gets a retry; an `EBADENGINE` sends you back to the Node.js step.

`~/.lisa/serve-command.txt` still overrides everything — with it in place the
wizard reports ready and never checks for the CLI, because you own that command
line.

Terminal remains a first-class path; the wizard's own footer spells it out:

```sh
npm install -g @oratis/lisa   # one-time
lisa serve --web              # start the backend
```

## Build

```sh
# From the repository root
npm ci
bash packaging/mac-client/build.sh
```

Output: `Lisa.app` in this directory. App icon is generated at build
time from `src/web/assets/lisa-mascot.png` via `sips` + `iconutil` —
no binary blobs committed to git.

### Optional interactive CLI runtime

For a build that includes interactive Claude/Codex terminals, compile `node-pty`
against the embedded Node version, then pass `LISA_EMBED_PTY_DIR` (the absolute
package directory) to the build. `embed-runtime.sh` checks both `pty.node` and
`spawn-helper` against every architecture in `LISA_EMBED_ARCHS`; an arm64-only
module must not be shipped in a universal app. It copies only `package.json`,
`lib/` and those two binaries (an npm install's `prebuilds/` and node-gyp
intermediates would be unsigned Mach-O files that fail notarization), ad-hoc
signs them, and checks that the embedded Node can load the module. The release
signing script then signs both binaries with the same Team ID as the hardened
embedded Node. Do not disable library validation to work around a mismatched
signature.

Enable the installed terminal capability with `LISA_PTY_AGENTS=1`. The delegate
dialog checks `/api/agents/pty/status` and disables unavailable choices. Coding
Plans uses normal child processes and does not require this optional module.
Codex detection supports PATH, `LISA_PTY_CODEX_CMD`, and ChatGPT/Codex application
bundles; detection, login checks, dispatch and the PTY bridge all use the same
discovered absolute executable. Overrides must be absolute paths, and empty or
relative `PATH` entries are ignored, so a binary inside a task's project is never
picked up in place of the one that was checked.

## Run

Start LISA first:

```sh
lisa serve --web
```

Then:

```sh
open Lisa.app
```

A 1200×800 window opens with the chat GUI. Window position + size are
remembered across launches (via `NSWindow.frameAutosaveName`).

## Install

```sh
cp -r Lisa.app /Applications/
```

To launch at login: System Settings → General → Login Items → drag in
`/Applications/Lisa.app`.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `⌘N` | New / show window |
| `⌘W` | Close window (app stays in Dock) |
| `⌘R` | Reload chat |
| `⌘F` | Find in the current local conversation |
| `⌃⌘F` | Toggle fullscreen |
| `⇧⌘R` | Open the Room window in My Mac |
| `⌘M` | Minimize |
| `⌘H` | Hide |
| `⌘Q` | Quit |

## Architecture

```
Sources/LisaSetup/
└── BackendSetup.swift  # pure setup logic: probe/install scripts, decide(), failure classes

Sources/Lisa/
├── main.swift                    # NSApplication boot (.regular policy)
├── AppDelegate.swift             # window lifecycle + standard menu bar
├── MainWindow.swift              # NSWindow + frame autosave + WebContent VC
├── WebContent.swift              # WKWebView + auto-retry + external link handler
├── BackendController.swift       # spawn/probe/restart `lisa serve --web`
├── BackendSetupController.swift  # the install wizard's AppKit sheet
└── ShellRunner.swift             # `zsh -lc` + streamed, ANSI-stripped output
```

`LisaSetup` is AppKit-free on purpose so the wizard's decisions are unit-tested:

```sh
swift test    # Tests/LisaSetupTests
```

Lisa Island uses the local backend in My Mac. The hosted workspace uses WebKit’s account cookies and has no native local-tool bridge.

## Distribution

Currently **ad-hoc signed only**. First launch on macOS Gatekeeper
will prompt; right-click → Open the first time, or:

```sh
xattr -dr com.apple.quarantine Lisa.app
```

Apple Developer ID signing + notarization + Homebrew Cask are Phase 4
of [`docs/MAC_ISLAND_PLAN.md`](../../docs/MAC_ISLAND_PLAN.md).

## License

MIT — same as the parent LISA repo.
