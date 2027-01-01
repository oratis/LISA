# Keep this Mac awake

Choose **My Mac** in Lisa. Click Lisa in the menu bar, then **Keep Mac awake** to start the default one-hour session. An active session adds a sun beside the status icon. Click **End** to stop it.

The **Wakie** menu offers quick durations, an unlimited session, time extensions, display control and automatic sessions. **View ▸ Keep Mac Awake…** opens the full window, including app, process and download monitoring, schedules, device and network conditions, notifications, shortcuts, display settings, disk activity and power safeguards. The controls remain available if the local assistant service is offline.

在“我的 Mac”工作区，点击菜单栏里的 Lisa，再点“保持 Mac 唤醒”，即可开启默认的一小时会话。通过“唤醒”菜单选择时长、保持亮屏，或打开“本机智能体工作时”选项。也可以从“View → 保持 Mac 唤醒…”进入完整控制台。切换到 LISA Cloud 或退出会释放本工作区的保活。

## Follow local agent activity

**While local agents work** is off by default. Turn it on for an automatic session whenever any local agent is working. An error or a question from a different agent can still take precedence on the status badge.

For a more selective policy, leave the simple switch off. Open **Wakie ▸ Triggers**, create a rule requiring **All conditions**, and select **Local agents working** and **On external power**. Add a weekday schedule if desired. A manual timer takes priority. A deliberate stop suppresses the currently matching sources until their conditions clear.

Lisa reuses its existing local status poll. Only the work state and observation time reach WakieKit. An offline service or failed roster request immediately invalidates the activity source. The previous roster can remain visible with a warning. A missing heartbeat expires after 30 seconds at the next evaluation. Even an inverted condition requires a known state.

## Scope and permissions

- A manual session runs independently of agent activity. Closing the chat window keeps the local menu running. Switching to Cloud or quitting Lisa releases the current workspace's assertions and shortcuts.
- The existing Fleet task setting remains independent. A task, standalone Wakie or another app can hold its own assertion. Inspect `pmset -g assertions` if a Mac stays awake after ending a session.
- No extra app, account or privileged helper is needed for ordinary idle-sleep protection. The screen can sleep by default. A critical temperature always ends the session. An explicit sleep or a closed laptop lid can still put macOS to sleep.
- Location access for Wi-Fi names, Bluetooth access, alerts and Accessibility for the optional lock shortcut are opt-in. Lisa does not install a lid service. Closed-lid use requires a separately registered, same-team signed Wakie helper and local confirmation for a manual session. See [safeguards and recovery](https://github.com/oratis/Wakie/blob/main/docs/guide.md#closed-lid-protection).
- Preferences belong to Lisa. The standalone app has its own settings, AppleScript handlers, URL scheme, icon and login item. This integration adds no remote command or network endpoint.

## Implementation and verification

The native macOS target links [WakieKit](https://github.com/oratis/Wakie) through [SwiftPM](../packaging/mac-client/Package.swift). [MenuBarController](../packaging/mac-client/Sources/Lisa/MenuBarController.swift) activates and tears down one controller. [MenuSnapshot](../packaging/mac-client/Sources/Lisa/AgentMenu.swift) supplies a three-state observation. The agent details scroll when needed so the power controls and the other actions stay visible.

Run these commands from the repository root with a current Xcode toolchain and Node dependencies installed.

```sh
swift test --package-path packaging/mac-client
node --import tsx --test --test-name-pattern='keep awake' src/remote/fleet/tasks.test.ts
bash packaging/mac-client/build.sh
codesign --verify --deep --strict packaging/mac-client/Lisa.app
```

For isolated menu previews, run `LISA_WAKIE_RENDER_PATH="$PWD/packaging/mac-client/.build/previews" swift test --package-path packaging/mac-client --filter WakieTests`. These render local fixtures without starting the backend, loading real conversations or altering saved preferences.

To test manually, compare the menu with a working, idle and unavailable service. Start a manual timer, disconnect the service and check that the timer continues. Switch to LISA Cloud and verify that only Lisa's own Wakie assertions disappear. Then switch back and check that a fresh activity update is required.
