# Lisa 0.38.0 — Keep your Mac awake while agents work

Lisa 0.38.0 adds a **Keep Mac awake** control to the Mac menu bar. Start a timer for a long download or let Lisa keep your Mac awake while a local agent works. The display can sleep while the work continues.

## Start a session from the menu bar

In **My Mac**, click Lisa in the menu bar and choose **Keep Mac awake** for an hour. Open **Wakie** to choose a different duration, add time or keep the display on. A sun beside the Lisa icon shows when a session is active. Click **End** to stop it. Manual sessions work even when the local Lisa service is offline.

## Follow local agents

Turn on **Wakie → While local agents work** to start an automatic session when an agent begins working. Lisa releases this request when the work finishes, the service goes offline or the activity report expires. A manual timer takes priority. Switching to Cloud or quitting Lisa ends its Wakie session. Fleet tasks keep their own independent power settings.

## Combine conditions

Open **View → Keep Mac Awake…** to follow an app, process or download, or build a rule. For example, combine **Local agents working** with **On external power** to limit automatic sessions to time at your desk. Agent activity uses the existing local status check. There is no additional service to install.

Ordinary sessions prevent idle sleep. Closing a laptop lid or choosing Sleep can still put your Mac to sleep. See the [Mac guide](https://github.com/oratis/LISA/blob/v0.38.0/docs/WAKIE.md) for permissions and examples.

## 在 Mac 上使用

切到「我的 Mac」，点击菜单栏中的 Lisa，选择「保持 Mac 唤醒」，默认持续一小时。也可以在「唤醒」菜单中启用「本机智能体工作时」。工作结束、服务离线或状态过期后，Lisa 会释放这项自动唤醒请求。无需单独安装 Wakie。
