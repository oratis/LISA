"use strict";
(() => {
  const ft = window.LisaFleetLocale.text;
  window.LisaFleetLocale.apply(document);
  let visible = window.parent === window;
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    if (event.data?.type === "lisa-refresh-queue") syncNeedsMe();
    if (event.data?.type === "lisa-fleet-visibility") {
      visible = event.data.visible === true;
      if (visible) showQueue(event.data.queue === true, false);
      if (visible && !busy && !event.data.queue) guard(async () => { await discover(); await refreshRuns(); });
    }
  });
  const $ = (id) => document.getElementById(id);
  const make = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const btn = (text, fn) => {
    const b = make("button", text);
    b.type = "button";
    b.onclick = () => guard(fn);
    return b;
  };
  const messages = {
    sign_in_to_lisa_on_this_mac: ft("请先在这台 Mac 的 LISA 登录。"),
    workspace_grant_required: ft("请先在执行机上核对验证码并授权工作区。"),
    operation_generation_changed: ft("执行机已清理账本，旧操作不会重放。请刷新机器后重新发起任务。"),
    cleanup_preview_changed: ft("账本在预览后发生了变化，请重新预览清理。"),
    ledger_compaction_pending: ft("任务记录已删除，但存储压缩尚未完成。请关闭其他后端后重新执行清理。"),
    host_busy: ft("这台机器已有活动任务。"),
    claude_api_key_required: ft("在执行机的 LISA 后端配置 ANTHROPIC_API_KEY 后重启。"),
    claude_not_installed: ft("执行机未检测到 Claude Code。"),
    claude_native_binary_required:
      ft("此执行模式需要 macOS 原生 Claude Code。请在执行机上选择原生可执行文件。"),
    claude_binary_inside_project: ft("Claude Code 可执行文件须安装在授权工作区之外。"),
    agent_host_upgrade_required: ft("请在执行机上运行支持远程 Mac 控制的 LISA 版本。"),
    connection_interrupted: ft("连接中断。重新连接后可查询原操作收据。"),
    stale_approval: ft("审批已处理或已失效。"),
    workspace_replaced: ft("目录身份已变化，请在执行机上核对。"),
    git_worktree_unavailable: ft("请确认登记的是 Git 仓库根目录，且已有提交。"),
    codex_not_installed: ft("执行机未安装 Codex CLI。"),
    codex_native_binary_required: ft("执行机需要独立的原生 Codex CLI。"),
    codex_api_key_required: ft("请在执行机配置 OPENAI_API_KEY 后启动 Codex 复核。"),
    continuation_unavailable: ft("请先在执行机核实旧进程已退出，并确认原始上下文仍保留。"),
    continuation_preview_changed: ft("续接上下文或指令已变化，请重新预览。"),
    continuation_too_large: ft("续接上下文超过 96 KiB，请整理后新建任务。"),
    finish_source_first: ft("请先结束原任务，再预览交接。"),
    merge_source_changed: ft("原分支或提交已变化，请在执行机检查后手动合并。"),
    merge_source_dirty: ft("原仓库有未提交改动，请先在执行机处理。"),
    merge_hidden_index: ft("原仓库启用了隐藏索引项或稀疏检出，请先恢复完整工作区。"),
    merge_path_collision: ft("原仓库中有会被覆盖的忽略文件，已拒绝合并。"),
    merge_worktree_changed: ft("隔离工作区已变化，请选择与当前文件一致的检查点。"),
    merge_preview_changed: ft("合并内容或条件已变化，请重新预览。"),
    merge_origin_unavailable: ft("此工作区没有可验证的创建来源，不能自动合并。"),
    merge_no_changes: ft("此检查点与原分支没有差异。"),
    source_control_denied: ft("自动合并还需执行机所有者授权原仓库的控制权限。"),
    worktree_contains_ignored_files: ft("隔离工作区包含检查点未收录的忽略文件。请保留工作区，或在执行机手动处理这些文件。"),
    workspace_archived: ft("此工作区已经清理，仍可查看历史任务与改动。"),
    maintenance_pending: ft("上次文件操作的结果不确定，请执行机所有者核对后解除保留。"),
    maintenance_verification_required: ft("文件操作尚未结束，或尚未确认核对结果。"),
    restore_preview_changed: ft("文件、权限或目录身份已变化，请重新预览回退。"),
    restore_file_changed: ft("文件发生了并发改动，请检查内容后重新预览。"),
    unsafe_restore_path: ft("回退只支持原目录下的普通文件，不支持符号链接、硬链接或特殊文件。"),
    restore_regular_file_required: ft("检查点中的此项不是普通文件，请在执行机上手动处理。"),
    restore_file_limit: ft("文件超过 16 MiB 回退上限。"),
    preview_expired: ft("预览已过期，请重新预览。"),
    handoff_context_missing: ft("此历史任务未保存完整要求，不能生成交接包。"),
    handoff_too_large: ft("本轮交接内容超过上限（20 个文件 / 96 KiB），请选择范围更小的一轮。"),
    handoff_preview_changed: ft("交接内容已变化，请重新预览并确认。"),
    handoff_preview_expired: ft("交接预览已过期，请重新预览。"),
    checkpoint_unavailable: ft("检查点不完整或已清理，无法展示差异。"),
    secure_pocket_required: ft("请选择已通过安全配对的 Pocket；旧版配对需撤销后重新配对。"),
    base_not_found: ft("找不到指定的基线分支或提交。"),
    invalid_base: ft("基线名称无效。"),
    branch_exists: ft("同名分支已存在，请稍后重试。"),
    worktree_in_worktree: ft("此工作区本身就是任务 worktree，请回到原工作区发起。"),
    git_worktree_unavailable: ft("无法创建 worktree：请确认工作区是已有提交、位于分支上的 Git 仓库根目录。"),
    base_requires_worktree: ft("只有新建 worktree 时才能指定基线。"),
    invalid_concurrency: ft("并发数须在 1 到 8 之间。"),
    workbench_requires_claude: ft("只有 Claude Code 支持运行命令。"),
    pr_requires_task_worktree: ft("只有带独立分支的任务 worktree 可以创建拉取请求。"),
    pr_preview_expired: ft("拉取请求预览已过期或内容已变化，请重新预览。"),
    pr_failed: ft("推送或创建拉取请求失败。请确认执行机上的 Git 凭据和 gh 登录。"),
    pr_branch_changed: ft("worktree 已不在任务分支上。"),
    no_git_remote: ft("仓库没有可推送的远端。"),
    no_comments: ft("没有要发送的评论。"),
    invalid_path: ft("路径无效。"),
    unknown_editor: ft("不支持的编辑器。"),
    no_test_script: ft("仓库没有在 .lisa/workspace.json 中声明 test 脚本。"),
    no_run_script: ft("仓库没有声明 run 脚本。"),
    plan_requires_claude: ft("只有 Claude Code 支持先出计划。"),
    gh_not_signed_in: ft("执行机上的 gh 尚未登录 GitHub。"),
    linux_bubblewrap_required: ft("这台 Linux 执行机需要安装 bubblewrap（bwrap）才能运行任务。"),
    no_github_remote: ft("这个仓库没有 GitHub 远端。"),
    issues_unavailable: ft("暂时读不到 issue。"),
    scripts_untrusted: ft("请先在本机设置中信任仓库脚本。"),
  };
  const phase = {
    draft: ft("草稿，等你启动"),
    queued: ft("排队中"),
    preparing: ft("正在准备工作区"),
    running: ft("执行中"),
    approval: ft("等待审批"),
    waiting: ft("本轮已完成，可追加指令"),
    cancelling: ft("正在取消"),
    cancelled: ft("已取消"),
    completed: ft("已完成"),
    failed: ft("执行失败"),
    unknown: ft("上次中断，结果待核实"),
  };
  const outcome = {
    allowed: ft("已允许"),
    denied: ft("已拒绝"),
    expired: ft("超时未处理，按拒绝执行"),
    withdrawn: ft("智能体已撤回请求"),
    invalid: ft("批准时已过期或目标已变化，未执行"),
    cancelled: ft("任务已停止，未处理"),
  };
  const stopper = {
    controller: ft("控制端"),
    owner: ft("执行机所有者"),
    timeout: ft("一小时时限"),
    shutdown: ft("执行机后端退出"),
    revoked: ft("授权已撤销或收窄"),
    policy: ft("执行机关闭了远程控制"),
  };
  const reasons = {
    claude_exited: ft("Claude Code 进程异常退出"),
    claude_closed: ft("Claude Code 在本轮结束前退出"),
    claude_protocol_error: ft("Claude Code 的输出无法识别"),
    claude_input_closed: ft("Claude Code 的输入通道已关闭"),
    claude_launch_failed: ft("Claude Code 启动失败"),
    workspace_unavailable: ft("工作区已归档或不可用"),
    workspace_replaced: ft("工作区目录已变化"),
    agent_unavailable: ft("执行智能体不可用"),
    setup_failed: ft("工作区准备脚本失败"),
    sandbox_unavailable: ft("本机无法为脚本提供沙箱，未运行"),
  };
  // An entry type this page does not know yet is shown by name.
  function describe(e) {
    switch (e.type) {
      case "turn_started":
        return [ft("第 ") + e.turn + ft(" 轮开始"), e.prompt];
      case "approval_requested":
        return [ft("等待审批 · ") + e.tool + " " + e.target];
      case "approval_resolved":
        return [ft("审批结果 · ") + (outcome[e.outcome] || e.outcome)];
      case "tool_blocked":
        return [ft("工作区策略已拒绝 · ") + e.tool + " " + e.target];
      case "turn_completed":
        return [
          ft("第 ") + e.turn + ft(" 轮完成") + (e.blocked ? ft(" · 策略拒绝 ") + e.blocked + ft(" 次请求") : ""),
          (e.truncated ? "… " : "") + e.result,
        ];
      case "turn_failed":
        return [ft("第 ") + e.turn + ft(" 轮失败"), e.result];
      case "cancel_requested":
        return [ft("已请求取消 · ") + (stopper[e.by] || e.by)];
      case "run_ended":
        return [
          ft("任务结束 · ") +
            (phase[e.state] || e.state) +
            (e.reason ? " · " + (reasons[e.reason] || e.reason) : ""),
        ];
      case "outcome_unknown":
        return [ft("执行机后端曾重启，结果待核实。原操作不会重新执行。")];
      case "owner_released":
        return [ft("执行机所有者确认旧进程已退出，已释放执行位。")];
      case "orphan_released":
        return [
          e.process === "stopped"
            ? ft("执行机后端重启后停止了上一后端留下的 Claude 进程，已释放执行位。结果待核实。")
            : ft("执行机后端重启时旧 Claude 进程已退出，已释放执行位。结果待核实。"),
        ];
      case "continuation_started":
        return [ft("已从核实退出的任务创建独立续接会话；旧结果仍未核实。")];
      case "handoff_started":
        return [ft("第 ") + e.turn + ft(" 轮已交接给 ") + (e.agent || ft("新智能体")) + ft("；新任务独立授权。")];
      case "approval_decided":
        return [ft("Pocket 已发送审批决定 · ") + e.outcome];
      case "worktree_merged":
        return [ft("工作区已合并 · ") + e.commit + (e.cleaned ? ft(" · 隔离工作区已清理") : ft(" · 保留隔离工作区"))];
      case "file_restored":
        return [ft("已将 ") + e.target + ft(" 回退到第 ") + e.turn + ft(" 轮开始时的内容。")];
      case "checkpoints_cleared":
        return [ft("执行机所有者已清理此任务的改动检查点。")];
      case "run_drafted":
        return [ft("已写成草稿 · 来自 ") + (e.by || "")];
      case "mail_delivered":
        return [ft("收到 ") + e.count + ft(" 条来自其他任务的消息")];
      case "run_queued":
        return [ft("已排队，等待空闲的执行位。")];
      case "worktree_created":
        return [ft("已为此任务新建 worktree 与分支 · ") + e.branch + (e.port ? ft(" · 端口 ") + e.port : "")];
      case "setup_started":
        return [ft("正在运行工作区准备脚本")];
      case "setup_finished":
        return [ft("工作区准备脚本结束 · 退出码 ") + e.code, e.output];
      case "setup_skipped":
        return [ft("跳过工作区准备脚本 · ") + (e.reason === "untrusted" ? ft("脚本尚未在本机获得信任") : e.reason)];
      case "plan_updated":
        return [ft("计划更新"), (e.items || []).map((i) => (i.status === "completed" ? "☑ " : i.status === "in_progress" ? "▸ " : "☐ ") + i.content).join("\n")];
      case "subagent_started":
        return [ft("启动子智能体 · ") + (e.description || "")];
      case "rate_limited":
        return [ft("达到用量上限，将在 ") + new Date(e.resumeAt).toLocaleTimeString(window.LisaFleetLocale.language) + ft(" 自动继续")];
      case "checks_started":
        return [ft("开始运行测试")];
      case "checks_finished":
        return [(e.code === 0 ? ft("测试通过") : ft("测试未通过 · 退出码 ") + e.code), e.output];
      case "run_verified":
        return [ft("已按证据标为完成")];
      case "worktree_archived":
        return [ft("拉取请求已合并，任务 worktree 已清理；分支保留。")];
      case "pr_opened":
        return [ft("已推送并创建拉取请求 · ") + e.url];
      case "pr_failed":
        return [ft("推送或创建拉取请求失败"), e.reason];
      case "file_edited":
        return [ft("已手动编辑 ") + e.target];
      case "history_started":
        return [ft("此任务早于任务经过功能，记录从「") + (phase[e.state] || e.state) + ft("」开始。")];
      default:
        return [e.type];
    }
  }
  // Cursors are kept per account, Mac and task, so one Mac's history never lands on another.
  const timelines = new Map();
  let changesKey = "", changesSeq = -1, changesVersion = 0;
  function clearRestore() { $("restore").replaceChildren(); $("restore").hidden = true; }
  function clearMerge() { $("merge").replaceChildren(); $("merge").hidden = true; }
  function clearChanges() {
    clearRestore(); clearMerge();
    changesVersion++;
    changesKey = ""; changesSeq = -1;
    $("changes").hidden = true;
    $("change-turns").replaceChildren();
    $("change-files").replaceChildren();
    $("change-note").textContent = "";
    $("change-patch").textContent = "";
    $("change-patch").hidden = true;
  }
  let shown = "";
  let hosts = [],
    scope = "",
    host = null,
    cap = null,
    runs = [],
    observations = [],
    runId = "",
    pinnedRun = "",
    version = 0,
    busy = false,
    polling = false,
    listing = false;
  const notice = (text) => {
    $("notice").textContent = text;
  };
  const explain = (err) => messages[err.message] || err.message;
  // Keep drafts in memory. A receipt can only clear the revision that was sent.
  const drafts = new Map();
  let compose = null, pickedIssue = null;
  function rememberDraft() {
    if (!compose) return;
    drafts.set(compose.key, {
      text: $("prompt").value, agent: $("agent").value, base: $("base").value,
      isolation: $("isolation").checked, workbench: $("workbench").checked,
      plan: $("plan").checked, variants: $("variants").value, pickedIssue,
      revision: compose.revision,
    });
  }
  function selectDraft(run, append) {
    const target = append ? run.id : "";
    const key = JSON.stringify([scope, host.id, $("workspace").value, target]);
    if (compose?.key === key) return;
    rememberDraft();
    const d = drafts.get(key);
    compose = { key, target, revision: d?.revision || crypto.randomUUID() };
    $("prompt").value = d?.text || "";
    $("agent").value = (append ? run.agent : d?.agent) || $("agent").options[0]?.value || "";
    $("base").value = d?.base || "";
    $("isolation").checked = d?.isolation ?? true;
    $("plan").checked = !!d?.plan;
    $("workbench").checked = !!d?.workbench;
    $("variants").value = d?.variants || "1";
    pickedIssue = d?.pickedIssue || null;
    $("issue-list").replaceChildren();
    if (pickedIssue) $("issue-list").append(make("p", ft("分支会以 issue 编号命名，拉取请求会关闭这个 issue。")));
  }
  function resetSelection() {
    rememberDraft();
    compose = null;
  }
  function markEdited() {
    if (!compose) return;
    compose.revision = crypto.randomUUID();
    rememberDraft();
    render(false);
  }
  function changeMode(append) {
    showQueue(false);
    if (!host || !cap || !$("workspace").value) {
      $("hosts").querySelector("button")?.focus();
      notice(ft("请选择设备和工作区。"));
      return;
    }
    const run = currentRun();
    if (append && (!run || $("append-mode").disabled)) return;
    selectDraft(run, append);
    render(false);
    $("prompt").focus();
  }
  $("new-mode").onclick = () => changeMode(false);
  $("append-mode").onclick = () => changeMode(true);
  function clearWork() {
    resetSelection();
    version++;
    cap = null;
    runs = [];
    observations = [];
    clearHandoff();
    $("observations").replaceChildren();
    runId = "";
    pinnedRun = "";
    shown = "";
    timelines.clear();
    clearChanges(); clearReview();
    $("work").hidden = true;
    $("projects").replaceChildren();
    $("goals").hidden = true;
    $("goal-list").replaceChildren();
    clearTimeout(expiryTimer);
    $("runs").replaceChildren();
    $("timeline").hidden = true;
    $("timeline-list").replaceChildren();
    $("timeline-note").textContent = "";
    $("prompt").value = "";
    $("base").value = "";
    $("issue-list").replaceChildren();
    pickedIssue = null;
  }
  async function guard(fn) {
    try {
      await fn();
    } catch (e) {
      notice(explain(e));
    }
  }
  async function api(url, body) {
    const v = version;
    const res = await fetch(url, {
      method: body ? "POST" : "GET",
      cache: "no-store",
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = Error(data.error || ft("请求失败"));
      err.status = res.status;
      if (
        v === version &&
        (url === "/api/fleet/request" || url === "/api/fleet/hosts") &&
        (res.status === 401 || res.status === 403)
      ) {
        clearWork();
        drafts.clear();
        notice(explain(err));
      }
      throw err;
    }
    return data;
  }
  function remote(id, account, path, method = "GET", payload) {
    return api("/api/fleet/request", { hostId: id, scope: account, path, method, payload });
  }
  function key() {
    return "lisa.fleet.op." + scope + "." + host?.id;
  }
  function pending() {
    const value = sessionStorage.getItem(key());
    return value ? JSON.parse(value) : null;
  }
  function computer(studio, index) {
        return `<svg viewBox="0 0 152 114" class="computer" aria-hidden="true">
<defs><linearGradient id="metal${index}" x2="0" y2="1"><stop stop-color="#edf0f6"/><stop offset="1" stop-color="#a2a9b9"/></linearGradient><linearGradient id="sea${index}" x2="1" y2=".8"><stop stop-color="${studio ? "#d8dfea" : "#b3dbff"}"/><stop offset="1" stop-color="${studio ? "#78859c" : "#535bcc"}"/></linearGradient></defs>
<ellipse cx="76" cy="102" rx="67" ry="4" fill="#7085af" opacity=".15"/>
<g fill="url(#metal${index})">${studio ? '<path d="M66 80h20l4 17h10v3H52v-3h10z"/>' : ""}
<rect x="13" y="9" rx="6" width="126" height="${studio ? 78 : 86}" fill="#242836" stroke="#b1b4c3" stroke-width="2"/>
<rect x="17" y="13" width="118" height="${studio ? 70 : 78}" fill="url(#sea${index})" rx="3"/>
<path fill="${studio ? "#60718c" : "#343891"}" d="M17 62Q50 72 69 56T135 34V${studio ? 83 : 91}H17Z"/>
<path fill="${studio ? "#94a0b3" : "#7690fc"}" d="M17 56Q63 39 78 59T135 69V${studio ? 83 : 91}H17Z"/>
<path fill="${studio ? "#41506b" : "#203685"}" d="M17 76Q58 63 83 74T135 61V${studio ? 83 : 91}H17Z"/>
${studio ? "" : '<path d="M2 94h148q-3 7-15 7H17Q4 101 2 94"/><rect x="63" y="94" width="26" height="3" fill="#80899b" rx="2"/>'}</g></svg>`;
      }
  async function discover() {
    if (listing) return;
    listing = true;
    try {
      const d = await api("/api/fleet/hosts");
      if (scope && d.scope !== scope) {
        clearWork();
        drafts.clear();
        snapshot = null;
        drawQueue();
        syncNeedsMe();
        host = null;
        document.body.classList.remove("has-target");
        $("step-device").setAttribute("aria-current", "step");
        $("step-workspace").removeAttribute("aria-current");
        $("step-task").removeAttribute("aria-current");
        $("target").hidden = true;
      }
      scope = d.scope;
      hosts = d.hosts.sort((a, b) => Number(!!b.local) - Number(!!a.local));
      $("hosts").replaceChildren(
        ...hosts.map((h, index) => {
          const b = btn(h.name, async () => {
            await choose(h);
            if (host?.id === h.id) $("target").scrollIntoView({ block: "start", behavior: "instant" });
          });
          b.append(
            make(
              "small",
              h.local && h.online
                ? ft("本机 · 直接运行")
                : (h.online ? ft("在线") : ft("离线")) +
                    " · " +
                    (h.paired ? ft("已配对") : ft("等待配对")),
            ),
          );
          // SVG uses just a boolean and the numeric index, never the host name.
          b.insertAdjacentHTML("afterbegin", computer(!h.local, index));
          b.dataset.online = String(h.online);
          b.setAttribute("aria-pressed", String(host?.id === h.id));
          return b;
        }),
      );
      if (!hosts.some((h) => !h.local)) {
        const empty = make("div", ""); empty.className = "host-empty";
        empty.append(make("h3", hosts.some((h) => h.local) ? ft("连接另一台 Mac") : ft("连接你的第一台 Mac")), make("p", ft("在另一台 Mac 上登录同一个 LISA 账号，启用账号连接，再回到这里刷新设备。")), btn(ft("查看本机设置"), openSetup));
        $("hosts").append(empty);
      }
      const selected = hosts.find((h) => h.id === host?.id);
      if (host && !selected) {
        clearWork();
        host = null;
        document.body.classList.remove("has-target");
        $("step-device").setAttribute("aria-current", "step");
        $("step-workspace").removeAttribute("aria-current");
        $("step-task").removeAttribute("aria-current");
        $("target").hidden = true;
      } else if (selected && (selected.online !== host.online || selected.paired !== host.paired)) {
        await choose(selected);
      } else if (!host && hosts[0]?.local) {
        await choose(hosts[0]);
      }
    } finally {
      listing = false;
    }
  }
  async function choose(h) {
    clearWork();
    const v = version;
    host = h;
    document.body.classList.add("has-target");
    notice("");
    $("target").hidden = false;
    $("pairing").replaceChildren();
    $("connection-action").replaceChildren();
    $("step-device").removeAttribute("aria-current");
    $("step-workspace").setAttribute("aria-current", "step");
    $("step-task").removeAttribute("aria-current");
    $("name").textContent = h.name;
    $("fingerprint").textContent = h.id;
    for (const [i, b] of [...$("hosts").children].entries())
      b.setAttribute("aria-pressed", String(hosts[i]?.id === h.id));
    if (h.paired && !h.local)
      $("pairing").append(
        btn(ft("移除本机保存的配对"), async () => {
          if (!confirm(ft("移除这台 Mac 的配对？再次连接时需要重新核对验证码。"))) return;
          await api("/api/fleet/forget", { hostId: h.id });
          if (v !== version) return;
          await discover();
          const selected = hosts.find((x) => x.id === h.id);
          if (selected && host?.id === h.id) await choose(selected);
        }),
      );
    if (!h.online) {
      $("connection-action").append(make("p", ft("机器离线。恢复连接后可查询既有任务。")));
      return;
    }
    if (!h.paired) {
      $("connection-action").append(
        make("p", ft("首次连接需要在两台 Mac 上核对验证码，并选择允许访问的工作区。")),
        btn(ft("与这台 Mac 配对"), async () => {
          const p = await api("/api/fleet/pair", { hostId: h.id });
          if (v !== version) return;
          $("connection-action").replaceChildren(
            make("p", ft("在执行机的「配置这台 Mac 作为执行机」中核对 ") + p.code + ft(" 并授权。")),
            btn(ft("两端验证码一致，完成配对"), async () => {
              await api("/api/fleet/pair", { hostId: h.id, code: p.code });
              if (v !== version) return;
              await discover();
              const selected = hosts.find((x) => x.id === h.id);
              if (v === version && selected) await choose(selected);
            }),
          );
        }),
      );
      return;
    }
    const c = await remote(h.id, scope, "/capabilities");
    if (v !== version) return;
    cap = c;
    $("agent").replaceChildren(...(c.agents || [{ id: "claude-code" }]).map((a) => {
      const option = make("option", a.id === "codex" ? ft("Codex · 只读交接包复核") : a.id === "codex-workspace" ? ft("Codex · 目录读写（逐次审批）") : "Claude Code");
      option.value = a.id; return option;
    }));
    $("workspace").replaceChildren(
      ...c.workspaces.filter((w) => !w.branch).map((w) => {
        const o = make("option", w.name + (w.archived ? ft(" · 已归档") : ""));
        o.value = w.id;
        return o;
      }),
    );
    const projects = c.workspaces.filter((w) => !w.branch);
    document.querySelector(".workspace-bar").hidden = projects.length <= 5;
    document.querySelector(".task-layout").hidden = !projects.length;
    $("projects").hidden = projects.length > 5;
    if (!projects.length) {
      $("projects").append(make("p", h.local ? ft("尚未登记项目。") : ft("尚未授权工作区。请在执行机上登记项目，并为此设备授权。")));
      if (h.local) $("projects").append(btn(ft("登记目录"), () => { openSetup(); $("alias").focus(); }));
    }
    for (const project of projects.slice(0, 5)) {
      const b = btn(project.name, () => {
        $("workspace").value = project.id;
        $("workspace").onchange();
        $("runs").scrollIntoView({ block: "start" });
      });
      b.dataset.project = project.id;
      if (project.archived) b.append(make("small", ft(" · 已归档")));
      $("projects").append(b);
    }
    const saved = pending();
    const selected = saved?.selected ?? saved?.payload.workspaceId;
    if (selected && c.workspaces.some((w) => w.id === selected))
      $("workspace").value = selected;
    await refreshRuns(v);
    if (v === version) renderGoals();
  }
  // ── Goals: a written spec and checklist; tasks only after confirmation ────
  async function renderGoals() {
    const section = $("goals");
    if (!$("workspace").value || !cap?.features?.includes("goals")) { section.hidden = true; return; }
    section.hidden = false;
    const v = version, d = await remote(host.id, scope, "/goals").catch(() => ({ goals: [] }));
    if (v !== version) return;
    const gen = cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {};
    const title = document.createElement("input"); title.maxLength = 200; title.placeholder = ft("目标");
    const spec = document.createElement("textarea"); spec.rows = 4; spec.placeholder = ft("规格：要做到什么、不做什么、怎样算完成");
    const items = document.createElement("textarea"); items.rows = 3; items.placeholder = ft("每行一项，最多 12 项，每项成为一个任务");
    const create = btn(ft("保存规格（不会开始任何任务）"), () => guard(async () => {
      await remote(host.id, scope, "/goals", "POST", { hostId: host.id, workspaceId: $("workspace").value, title: title.value, spec: spec.value,
        items: items.value.split("\n").map((l) => l.trim()).filter(Boolean), ...gen });
      await renderGoals();
    }));
    const list = d.goals.map((g) => {
      const box = make("div", ""); box.className = "goal";
      const label = { spec: ft("待确认规格"), working: ft("进行中"), accepted: ft("已验收") }[g.state] || g.state;
      box.append(make("strong", g.title + " · " + label), make("pre", g.spec),
        ...g.items.map((i) => make("p", (i.verified ? "☑ " : "☐ ") + i.text + (i.state ? " · " + (phase[i.state] || i.state) : ""))));
      if (g.state === "spec" && cap.control) box.append(
        btn(ft("确认规格，写成草稿"), () => guard(async () => { await remote(host.id, scope, "/goals/" + g.id + "/confirm", "POST", { hostId: host.id, mode: "drafts", ...gen }); await refreshRuns(); await renderGoals(); })),
        btn(ft("确认规格并开始"), () => guard(async () => { await remote(host.id, scope, "/goals/" + g.id + "/confirm", "POST", { hostId: host.id, mode: "run", ...gen }); await refreshRuns(); await renderGoals(); })));
      return box;
    });
    $("goal-list").replaceChildren(...list, make("h4", ft("新目标")), title, spec, items, create,
      make("p", ft("每个任务完成后用「标为已验证完成」核对证据；全部核对后目标才算验收。")));
  }
  let runRequest = 0;
  async function refreshRuns(v = version, target = null) {
    if (!host || !cap || v !== version) return;
    const request = ++runRequest;
    const stale = () => v !== version || request !== runRequest ||
      (target && target.request !== openRequest);
    const d = await remote(host.id, scope, "/runs");
    if (stale()) return;
    if (typeof d.operationGeneration === "string" && d.operationGeneration !== cap.operationGeneration) {
      if (cap.operationGeneration !== undefined) {
        timelines.clear(); shown = ""; clearChanges(); clearHandoff();
        notice(ft("执行机账本已清理。旧操作不会重放；新任务使用新的操作代次。"));
      }
      cap.operationGeneration = d.operationGeneration;
    }
    // The normal feed has a bounded page. An older queue target stays pinned
    // only while its own endpoint continues to return that exact run.
    const pin = target?.id || pinnedRun;
    if (pin && !d.runs.some((r) => r.id === pin)) {
      try {
        const { run } = await remote(host.id, scope, "/runs/" + encodeURIComponent(pin));
        if (stale() || (!target && pin !== pinnedRun)) return;
        if (run?.id !== pin || (run.hostId && run.hostId !== host.id)) throw Error(ft("未找到原任务。"));
        d.runs.unshift(run);
      } catch (err) {
        if (stale() || (!target && pin !== pinnedRun)) return;
        clearWork();
        throw err;
      }
    }
    if (d.runs.some((r) => !cap.workspaces.some((w) => w.id === r.workspaceId))) {
      const fresh = await remote(host.id, scope, "/capabilities");
      if (stale()) return;
      cap.workspaces = fresh.workspaces;
    }
    // Commit the selection and its controls together. Until the feed returns,
    // a cached row is not evidence that its actions have been rendered.
    if (target) {
      const row = d.runs.find((r) => r.id === target.id);
      if (!row || (row.hostId && row.hostId !== host.id) ||
          (row.workspaceId !== target.wid && row.sourceWorkspaceId !== target.wid))
        throw Error(ft("未找到原任务。"));
      $("workspace").value = target.wid;
      selectRun(target.id);
      pinnedRun = target.id;
    }
    runs = d.runs;
    observations = d.observations || [];
    if (d.agents) cap.agents = d.agents;
    if (typeof d.control === "boolean") cap.control = d.control;
    render();
    $("work").hidden = false;
    await syncTimeline(v);
    await syncChanges(v);
    await syncReview(v);
    return !stale();
  }
  async function syncChanges(v = version) {
    const run = runs.find((r) => r.id === runId);
    if (!host || !run || !cap?.features?.includes("turn-changes")) { clearChanges(); return; }
    const key = timelineKey(run.id);
    if (changesKey !== key) { clearChanges(); changesKey = key; }
    if (changesSeq === run.lastSeq) return;
    const cv = changesVersion, id = host.id, account = scope;
    const valid = () => v === version && cv === changesVersion && runId === run.id;
    const d = await remote(id, account, "/runs/" + run.id + "/changes");
    if (!valid()) return;
    changesSeq = run.lastSeq;
    if (d.turns.some((t) => t.state === "cleared")) {
      changesVersion++;
      $("change-files").replaceChildren();
      $("change-patch").textContent = ""; $("change-patch").hidden = true;
      $("change-note").textContent = ft("检查点已由执行机所有者清理。");
      clearRestore(); clearMerge();
    }
    $("changes").hidden = false;
    const reason = {
      managed_worktree_required: ft("仅 LISA 创建的隔离 Git 工作区提供检查点"),
      snapshot_limit: ft("超过快照上限（2000 文件 / 16 MiB）"),
      checkpoint_limit: ft("已达单任务 100 轮检查点上限"),
      checkpoint_quota: ft("检查点存储已达到本机总配额，任务仍继续执行"),
      snapshot_unavailable: ft("快照未完成（目录变化、子模块或 Git 不可用）"),
      workspace_replaced: ft("工作区已被替换"),
      checkpoints_cleared: ft("检查点已清理"),
      snapshot_interrupted: ft("快照曾被中断"),
    };
    $("change-turns").replaceChildren(...d.turns.map((t) => {
      if (!t.available) return make("p", ft("第 ") + t.turn + ft(" 轮 · ") +
        (reason[t.reason] || (t.state === "running" ? ft("本轮进行中") : ft("结束检查点缺失"))));
      return btn(ft("查看第 ") + t.turn + ft(" 轮改动") + (t.state === "interrupted" ? ft("（中断时）") : ""), async () => {
        const request = ++changesVersion;
        clearRestore();
        $("change-files").replaceChildren(); $("change-patch").hidden = true;
        const current = () => v === version && changesKey === key && runId === run.id && changesVersion === request;
        clearMerge();
        const route = "/runs/" + run.id + "/changes/" + t.turn;
        const files = await remote(id, account, route);
        if (!current()) return;
        if (files.files.length && cap.control && cap.features.includes("file-restore") && !cap.workspaces.find((w) => w.id === run.workspaceId)?.archived && ["completed", "cancelled", "failed"].includes(run.state))
          $("restore").replaceChildren(btn(ft("撤销这一轮的全部改动"), async () => {
            if (!confirm(ft("把这一轮改动的 ") + files.files.length + ft(" 个文件都恢复到本轮开始时的内容？"))) return;
            for (const f of files.files) {
              const body = { hostId: id, workspaceId: run.workspaceId, turn: t.turn, file: f.id, ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}) };
              const packet = await remote(id, account, "/runs/" + run.id + "/restore-preview", "POST", body);
              await mutate("/runs/" + run.id + "/restore", { turn: t.turn, file: f.id, previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
            }
            notice(ft("这一轮的改动已撤销。"));
          })), $("restore").hidden = false;
        $("change-note").textContent = ft("第 ") + t.turn + ft(" 轮 · ") +
          (files.concurrent ? ft("工作区同时变化（HEAD 或索引改变）。") : ft("工作区差异，无法单独归因于智能体。")) +
          (files.files.length ? "" : ft("本轮没有记录到文件差异。"));
        if (cap.control && cap.features.includes("worktree-merge") && !cap.workspaces.find((w) => w.id === run.workspaceId)?.archived && ["completed", "cancelled", "failed"].includes(run.state)) {
          const section = $("merge"), cleanup = document.createElement("input"), label = make("label", "");
          cleanup.type = "checkbox";
          label.append(cleanup, document.createTextNode(ft("合并后清理这个隔离工作区")));
          const content = make("div", ""); let revision = 0;
          cleanup.onchange = () => { revision++; content.replaceChildren(); };
          const prepare = btn(ft("预览合并到原分支"), async () => {
            if (!current() || busy || pending()) return;
            const selected = ++revision, remove = cleanup.checked;
            const packet = await remote(id, account, "/runs/" + run.id + "/merge-preview", "POST", {
              hostId: id, workspaceId: run.workspaceId, turn: t.turn, cleanup: remove, operationGeneration: cap.operationGeneration });
            if (!current() || selected !== revision) return;
            const send = btn(ft("确认合并到原分支"), async () => {
              if (!current() || selected !== revision || busy || pending()) return;
              if (!confirm(ft("将以下全部改动作为一个新提交合并到「") + packet.sourceName + ft("」的 ") + packet.branch + "？" + (remove ? ft("确认后将清理此隔离工作区。") : ft("将保留此隔离工作区。")))) return;
              if (!current() || selected !== revision) return;
              clearMerge();
              await mutate("/runs/" + run.id + "/merge", { turn: t.turn, cleanup: remove, previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
            });
            content.replaceChildren(make("h4", packet.sourceName + " · " + packet.branch),
              make("p", ft("包含此检查点相对原分支的全部改动。原仓库须干净，且仍处于创建工作区时的提交。")),
              make("p", ft("基准 ") + packet.base + ft(" · 目标树 ") + packet.tree),
              make("pre", packet.files.map((f) => f.status + " · " + f.path).join("\n")),
              make("pre", (packet.truncated ? ft("差异超过 64 KiB，仅显示开头；完整文件列表和目标树如上。\n") : "") + packet.patch), send);
          });
          section.replaceChildren(label, prepare, content); section.hidden = false;
        }
        $("change-files").replaceChildren(...files.files.map((f) => btn(
          ({ A: ft("新增"), M: ft("修改"), D: ft("删除"), T: ft("类型变化") }[f.status] || f.status) + " · " + f.path, async () => {
            const fileRequest = ++changesVersion;
            clearRestore(); clearMerge();
            $("change-patch").hidden = true;
            const diff = await remote(id, account, route + "/" + f.id);
            if (v !== version || changesKey !== key || runId !== run.id || changesVersion !== fileRequest) return;
            renderPatch((diff.truncated ? ft("差异超过 64 KiB，以下仅为开头。\n") : "") + diff.patch, f.path);
            $("change-patch").hidden = false;
            if (!cap.workspaces.find((w) => w.id === run.workspaceId)?.archived && cap?.control && cap.features.includes("file-restore") && ["completed", "cancelled", "failed"].includes(run.state)) {
              const section = $("restore");
              const validRestore = () => v === version && changesKey === key && runId === run.id && changesVersion === fileRequest;
              const prepare = btn(ft("预览回退此文件"), async () => {
                if (!validRestore() || busy || pending()) return;
                const packet = await remote(id, account, "/runs/" + run.id + "/restore-preview", "POST",
                  { hostId: id, workspaceId: run.workspaceId, turn: t.turn, file: f.id, operationGeneration: cap.operationGeneration });
                if (!validRestore()) return;
                const describe = (side) => !side.exists ? ft("文件不存在") :
                  side.bytes + ft(" bytes · 权限 ") + side.mode.toString(8) + " · SHA-256 " + side.sha256 +
                  (side.binary ? ft("\n二进制文件") : "\n" + side.text + (side.truncated ? ft("\n内容超过 64 KiB，仅显示开头。") : ""));
                const send = btn(ft("确认回退此文件"), async () => {
                  if (!validRestore() || busy || pending()) return;
                  if (!confirm(ft("将 ") + packet.path + ft(" 回退到第 ") + t.turn + ft(" 轮开始时？当前内容将被覆盖；预览后有改动会拒绝执行。"))) return;
                  if (!validRestore()) return;
                  clearRestore();
                  await mutate("/runs/" + run.id + "/restore", { turn: t.turn, file: f.id,
                    previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
                });
                section.replaceChildren(make("h4", packet.path + ft(" · 回退预览")),
                  make("p", ft("仅修改这个文件，不改变 Git 暂存区。预览有效至 ") + new Date(packet.expiresAt).toLocaleString(window.LisaFleetLocale.language)),
                  make("h4", ft("当前内容")), make("pre", describe(packet.current)),
                  make("h4", ft("回退后的内容")), make("pre", describe(packet.target)), send);
              });
              section.replaceChildren(prepare); section.hidden = false;
            }
          })));
      });
    }));
    if (!d.turns.length) $("change-turns").textContent = ft("此任务没有检查点记录。");
  }
  function timelineKey(id) {
    return scope + "|" + host.id + "|" + id;
  }
  async function syncTimeline(v = version) {
    const r = runs.find((x) => x.id === runId);
    if (!host || !r || !cap?.features?.includes("run-events")) return;
    const account = scope,
      id = host.id,
      k = timelineKey(r.id);
    let t = timelines.get(k);
    if (!t) timelines.set(k, (t = { events: [], last: 0, busy: false }));
    if (t.busy || t.last === r.lastSeq) return;
    t.busy = true;
    try {
      for (let page = 0, more = true; more && page < 6; page++) {
        const d = await remote(
          id,
          account,
          "/runs/" + r.id + "/events?after=" + t.last + "&limit=100",
        );
        if (v !== version) return;
        if (d.reset) {
          t.events = [];
          t.last = 0;
        } else if (t.events.length && t.events[0].seq < d.firstSeq) {
          t.events = t.events.filter((e) => e.seq >= d.firstSeq);
        }
        for (const e of d.events)
          if (e.seq > t.last) {
            t.events.push(e);
            t.last = e.seq;
          }
        more = d.more;
      }
    } finally {
      t.busy = false;
    }
    if (v === version) renderTimeline();
  }
  function renderTimeline() {
    const r = cap?.features?.includes("run-events") ? runs.find((x) => x.id === runId) : null,
      t = r && timelines.get(timelineKey(r.id)),
      first = t?.events[0]?.seq,
      signature = t ? timelineKey(r.id) + "|" + t.last + "|" + first : "";
    if (!t) {
      shown = ""; $("timeline").hidden = true;
      $("timeline-list").replaceChildren(); $("timeline-note").textContent = "";
      return;
    }
    if (signature === shown) return;
    shown = signature;
    $("timeline").hidden = !t.events.length;
    $("timeline-note").textContent = first > 1
      ? ft("较早的记录已超出执行机的留存范围，以下从第 ") + first + ft(" 条开始。")
      : "";
    $("timeline-list").replaceChildren(
      ...t.events.map((e) => {
        const [label, detail] = describe(e),
          li = make("li", ""),
          time = make("time", new Date(e.at).toLocaleTimeString(window.LisaFleetLocale.language));
        time.dateTime = new Date(e.at).toISOString();
        li.append(time, make("span", label));
        if (detail) li.append(make("pre", detail));
        return li;
      }),
    );
  }
  let expiryTimer;
  const decisions = new Set();
  function renderApproval(card, run, actions, blocked) {
    const a = run.approval, data = a.input;
    const box = make("section", "");
    box.className = "approval";
    const workspace = cap.workspaces.find((w) => w.id === run.workspaceId);
    const location = [host.name, workspace?.name || run.workspaceId, workspace?.branch, "#" + run.id.slice(0, 8)];
    const deadline = Number.isFinite(a.expiresAt) ? a.expiresAt : 0;
    const label = make("small", "");
    const id = JSON.stringify([scope, host.id, run.id, a.id]);
    box.dataset.approval = id;
    const title = make("h3", ft("审批 ") + a.tool);
    title.className = "approval-title";
    box.append(title, make("small", location.filter(Boolean).join("  /  ")), label);
    const raw = make("pre", JSON.stringify(data, null, 2));
    if (a.tool === "Edit" && data && typeof data.file_path === "string" && data.file_path.trim() &&
        typeof data.old_string === "string" && typeof data.new_string === "string" &&
        Object.keys(data).length === 3) {
      box.append(make("strong", data.file_path));
      for (const [value, sign] of [[data.old_string, "− "], [data.new_string, "+ "]]) {
        const lines = make("pre", sign + value.split("\n").join("\n" + sign));
        lines.className = sign === "+ " ? "addition" : "deletion";
        box.append(lines);
      }
      const details = document.createElement("details");
      details.open = !!priorApproval?.expanded && priorApproval.id === id;
      details.append(make("summary", ft("完整工具输入")), raw);
      box.append(details);
    } else box.append(raw);
    function expire() {
      label.textContent = ft("此请求已过期或无法核对时限。请刷新任务。");
      for (const b of box.querySelectorAll("button")) b.remove();
    }
    const left = deadline - Date.now();
    if (decisions.has(id)) {
      label.textContent = ft("已提交决定，请核对任务状态。");
    } else if (left <= 0) expire();
    else if (!cap.control || !actions.approve || run.state !== "approval" || !a.id) {
      label.textContent = ft("当前无法审批。请核对权限与请求状态。");
    } else {
      label.textContent = ft("有效至 ") + new Date(deadline).toLocaleString(window.LisaFleetLocale.language);
      for (const [name, allow] of [[ft("允许这一次"), true], [ft("拒绝"), false]]) {
        const b = btn(name, () => {
          if (deadline <= Date.now()) return expire();
          if (!box.isConnected || currentRun()?.approval?.id !== a.id || !cap?.control || decisions.has(id)) return;
          return mutate("/runs/" + run.id + "/decisions", { approvalId: a.id, allow }, run.workspaceId);
        });
        b.disabled = blocked;
        b.dataset.action = allow ? "allow" : "deny";
        if (allow) b.className = "primary";
        box.append(b);
      }
      if (left < 2147483647) expiryTimer = setTimeout(expire, left);
    }
    card.append(box);
  }
  let priorApproval;
  function selectRun(id) {
    resetSelection();
    runId = id;
    pinnedRun = "";
    clearReview();
  }
  function render(rebuild = true) {
    if (!host || !cap) return;
    const wid = $("workspace").value,
      rows = runs.filter((r) => r.workspaceId === wid || r.sourceWorkspaceId === wid),
      active = rows.find((r) => ["queued", "preparing", "running", "waiting", "approval", "cancelling"].includes(r.state));
    if (!rows.some((r) => r.id === runId)) runId = (active || rows[0])?.id || "";
    renderTimeline();
    if (changesKey && changesKey !== timelineKey(runId)) clearChanges();
    if (handoffKey && (handoffKey !== timelineKey(runId) || handoffSeq !== rows.find((x) => x.id === runId)?.lastSeq || !(rows.find((x) => x.id === runId)?.capabilities?.handoff || rows.find((x) => x.id === runId)?.capabilities?.resume))) clearHandoff();
    $("observations").replaceChildren(...observations.filter((o) => o.workspaceId === wid && o.capabilities?.observe).map((o) =>
      make("p", o.agent + ft(" · 外部观察会话 · ") + o.state + ft(" · 仅观察"))));
    const r = rows.find((x) => x.id === runId),
      saved = pending(),
      blocked = busy || !!saved;
    for (const b of $("projects").querySelectorAll("[data-project]"))
      b.setAttribute("aria-pressed", String(b.dataset.project === wid));
    $("step-workspace").toggleAttribute("aria-current", !wid);
    $("step-task").toggleAttribute("aria-current", !!wid);
    if (wid) $("step-task").setAttribute("aria-current", "step");
    else $("step-workspace").setAttribute("aria-current", "step");
    $("retry").hidden = !saved;
    const anotherWorkspace = saved && (saved.selected ?? saved.payload.workspaceId) !== wid;
    $("retry").disabled = busy || !!anotherWorkspace;
    $("retry").textContent = anotherWorkspace ? ft("请切回原工作区核对收据") : ft("核对收据并重试原操作");
    const actions = r?.capabilities || (cap.features?.includes("session-capabilities") ? {} : {
      append: cap.control && r?.state === "waiting", approve: cap.control && !!r?.approval,
      cancel: cap.control && ["running", "waiting", "approval"].includes(r?.state),
    });
    const canAppend = !!(cap.control && actions.append && r?.state === "waiting");
    if (!compose) selectDraft(r, canAppend);
    const appending = !!compose.target;
    const appendReady = canAppend && compose.target === r.id;
    $("new-mode").setAttribute("aria-pressed", String(!appending));
    $("append-mode").setAttribute("aria-pressed", String(appending));
    $("append-mode").disabled = !canAppend;
    $("compose-target").textContent = [
      host.name, cap.workspaces.find((w) => w.id === wid)?.name,
      appending ? "#" + compose.target.slice(0, 8) + " · " + ft("沿用原任务上下文") : ft("独立上下文"),
    ].filter(Boolean).join("  /  ");
    const selectedAgent = $("agent").value;
    const provider = cap.agents?.find((a) => a.id === selectedAgent);
    const unavailable = provider ? provider.unavailable : cap.unavailable;
    $("capability").textContent = unavailable ? messages[unavailable] || unavailable
      : selectedAgent === "codex" ? ft("Codex 只读复核发送的文本与改动；不读取项目、不执行验证命令，不支持追加或审批；中断后可预览上下文并新建复核任务。内容使用执行机的 OpenAI API 配置发送。")
      : selectedAgent === "codex-workspace" ? ft("Codex · List / Read / Edit / Write 逐次审批，支持追加与取消；仅批准的目录内普通文件，不支持点文件、链接或执行命令。内容使用执行机的 OpenAI API 配置发送。")
      : ft("Claude Code · 文件操作逐次审批，可用工具取决于执行机上的版本。支持轮间追加与取消；确认旧进程退出后可创建续接任务。内容使用执行机的 Claude API 配置发送。");
    const activeRun = runs.find((x) => ["queued", "preparing", "running", "waiting", "approval", "cancelling"].includes(x.state));
    // A host that queues work takes a new task while others run; it starts when a slot frees.
    const queues = cap.features?.includes("run-queue");
    const worktrees = cap.features?.includes("task-worktrees") && !cap.workspaces.find((w) => w.id === wid)?.checkpoints;
    $("isolation-row").hidden = appending || !worktrees;
    $("memory-row").hidden = appending || !host?.local || !wid;
    $("variants-row").hidden = appending || !worktrees || !cap.features?.includes("best-of-n") || $("isolation").checked === false;
    $("issue-row").hidden = appending || !cap.features?.includes("issue-intake") || !wid || !worktrees;
    $("workbench-row").hidden = appending || !provider?.tools?.includes("workbench");
    $("plan-row").hidden = appending || !provider?.plan;
    $("start").disabled = appending || blocked || !$("prompt").value.trim() || !wid || cap.workspaces.find((w) => w.id === wid)?.archived || !cap.control || !!unavailable ||
      (cap.agents && !(provider?.start || (queues && provider?.queue))) || (!queues && runs.some((x) => ["queued", "preparing", "running", "waiting", "approval", "cancelling"].includes(x.state)));
    $("follow").disabled = blocked || !appending || !appendReady || !$("prompt").value.trim();
    $("follow").hidden = !appending;
    $("start").hidden = appending;
    $("compose-title").textContent = appending ? ft("继续当前任务") : ft("新建任务");
    $("agent").disabled = appending || blocked;
    $("start-hint").textContent = saved ? ft("上次操作的结果尚待确认。请先核对收据，避免重复执行。")
      : appending && !appendReady ? ft("原任务当前不可追加。草稿已保留，请检查任务与权限。")
      : !wid ? ft("尚未授权工作区。请在执行机上登记项目，并为此设备授权。")
      : !cap.control ? ft("当前设备只有查看权限。请在执行机上授予控制权限。")
      : cap.workspaces.find((w) => w.id === wid)?.archived ? ft("此工作区已归档，可查看历史任务。请选择其他工作区发起任务。")
      : unavailable ? messages[unavailable] || unavailable
      : queues && activeRun && !appending && !provider?.start ? ft("执行位已满。新任务会排队，前面的任务结束后自动开始。")
      : activeRun && !appending && !queues ? (activeRun.workspaceId !== wid ? ft("这台 Mac 正在处理其他工作区的任务。完成或取消后可开始新任务。") : r?.state === "approval" ? ft("请先处理任务中的审批请求。") : ft("任务正在进行中，完成本轮后可追加指令。"))
      : "";
    if (!rebuild) return;
    const list = $("runs"), previous = list.querySelector(".approval");
    clearTimeout(expiryTimer);
    priorApproval = previous && {
      id: previous.dataset.approval,
      expanded: previous.querySelector("details")?.open,
      focus: previous.contains(document.activeElement) ?
        document.activeElement.dataset.action || "summary" : null,
    };
    const selectFocused = list.querySelector("select") === document.activeElement;
    list.replaceChildren();
    if (!rows.length) {
      list.append(make("p", ft("此工作区暂无任务。")));
      return;
    }
    const select = document.createElement("select");
    select.setAttribute("aria-label", ft("选择任务"));
    for (const x of rows) {
      const o = make(
        "option",
        new Date(x.createdAt).toLocaleString(window.LisaFleetLocale.language) +
          " · " +
          (phase[x.state] || x.state) +
          " · " +
          x.id.slice(0, 8),
      );
      o.value = x.id;
      select.append(o);
    }
    select.value = runId;
    select.onchange = () => {
      selectRun(select.value);
      render();
      guard(async () => { await syncTimeline(); await syncChanges(); await syncReview(version, true); });
    };
    list.append(select);
    const card = make("article", "");
    card.dataset.state = r.state;
    card.append(make("strong", (r.agent || "claude-code") + " · " + (phase[r.state] || r.state)));
    if (r.updatedAt)
      card.append(make("small", ft(" · 最后更新 ") + new Date(r.updatedAt).toLocaleString(window.LisaFleetLocale.language)));
    if (r.usage)
      card.append(make("small", ft(" · 用量 ") + (r.usage.costUsd ? "$" + r.usage.costUsd.toFixed(2) + " · " : "") + Math.round(r.usage.tokens / 1000) + "k tokens"));
    if (r.result) card.append(make("pre", r.result));
    if (r.approval) renderApproval(card, r, actions, blocked);
    if (actions.launch) {
      const start = btn(ft("启动这个草稿"), () => mutate("/runs/" + r.id + "/launch", {}, r.workspaceId));
      start.disabled = blocked;
      card.append(start);
    }
    if (actions.cancel) {
      const b = btn(r.state === "queued" ? ft("撤回排队的任务") : r.state === "draft" ? ft("丢弃草稿") : ft("取消此任务"), () => mutate("/runs/" + r.id + "/cancel", {}, r.workspaceId));
      b.disabled = blocked;
      card.append(b);
    }
    if (actions.resume && cap.features?.includes("task-continuation")) {
      const resume = btn(ft("从已保存上下文续接"), () => openContinuation(r));
      resume.disabled = blocked; card.append(resume);
    }
    if (actions.handoff && cap.features?.includes("agent-handoff")) {
      const handoff = btn(ft("预览智能体交接"), () => openHandoff(r));
      handoff.disabled = blocked; card.append(handoff);
    }
    list.append(card);
    if (selectFocused) select.focus({ preventScroll: true });
    if (priorApproval?.focus && priorApproval.id === card.querySelector(".approval")?.dataset.approval)
      card.querySelector(priorApproval.focus === "summary" ? "summary" : '[data-action="' + priorApproval.focus + '"]')?.focus({ preventScroll: true });
  }
  let handoffKey = "", handoffSeq = -1, handoffVersion = 0;
  function clearHandoff() {
    handoffVersion++; handoffKey = ""; handoffSeq = -1;
    $("handoff").hidden = true; $("handoff").replaceChildren();
  }
  function openContinuation(run) {
    clearHandoff();
    const v = version, request = handoffVersion, key = timelineKey(run.id), id = host.id, account = scope;
    handoffKey = key; handoffSeq = run.lastSeq;
    const section = $("handoff"), instruction = document.createElement("textarea"), preview = make("pre", "");
    instruction.maxLength = 16000; instruction.setAttribute("aria-label", ft("续接的新指令"));
    let generation = 0, packet = null, body = null;
    const valid = () => v === version && request === handoffVersion && handoffKey === key && runId === run.id;
    const send = btn(ft("确认开始新的续接任务"), async () => {
      if (!valid() || !packet || !body || busy || pending()) return;
      await mutate("/runs/" + run.id + "/continue", { ...body, previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
    });
    send.disabled = true;
    const prepare = btn(ft("预览续接上下文"), async () => {
      if (!valid() || !instruction.value.trim()) return;
      const expected = generation;
      const selected = { hostId: id, workspaceId: run.workspaceId, agent: run.agent, text: instruction.value };
      const result = await remote(id, account, "/runs/" + run.id + "/continue-preview", "POST", { ...selected, operationGeneration: cap.operationGeneration });
      if (!valid() || expected !== generation) return;
      packet = result; body = selected; preview.textContent = result.prompt; send.disabled = false;
    });
    prepare.disabled = true;
    instruction.oninput = () => { generation++; packet = null; body = null; preview.textContent = ""; send.disabled = true; prepare.disabled = !instruction.value.trim(); };
    section.replaceChildren(make("h3", ft("创建新的续接任务")),
      make("p", ft("旧进程已确认退出，但它的最后结果仍未核实。输入新的指令；预览只包含已保存的原始要求和最近结果摘要，不包含旧审批或工具调用。新会话需要独立审批。")),
      instruction, prepare, preview, send);
    section.hidden = false;
  }
  async function openHandoff(run) {
    clearHandoff();
    const v = version, request = ++handoffVersion, key = timelineKey(run.id), id = host.id, account = scope;
    const turns = await remote(id, account, "/runs/" + run.id + "/changes");
    if (v !== version || request !== handoffVersion || runId !== run.id) return;
    handoffKey = key; handoffSeq = run.lastSeq;
    const section = $("handoff"), agent = document.createElement("select"), turn = document.createElement("select");
    agent.setAttribute("aria-label", ft("交接接收方")); turn.setAttribute("aria-label", ft("交接轮次"));
    for (const a of cap.agents.filter((a) => a.id !== run.agent && a.start)) {
      const option = make("option", a.id + (a.mode === "packet-review" ? ft(" · 只读交接包复核") : ft(" · 独立审批的新任务")));
      option.value = a.id; agent.append(option);
    }
    for (const t of turns.turns.filter((t) => t.available)) {
      const option = make("option", ft("第 ") + t.turn + ft(" 轮") + (t.state === "interrupted" ? ft("（中断）") : ""));
      option.value = t.turn; turn.append(option);
    }
    const verification = document.createElement("textarea");
    verification.setAttribute("aria-label", ft("验证说明")); verification.maxLength = 4000;
    const preview = make("pre", ""), send = btn(ft("确认发送交接包"), async () => {});
    send.hidden = true;
    let generation = 0;
    const invalidate = () => { generation++; preview.textContent = ""; send.hidden = true; };
    agent.onchange = turn.onchange = verification.oninput = invalidate;
    const prepare = btn(ft("生成交接预览"), async () => {
      invalidate(); const expected = generation;
      const body = { hostId: id, workspaceId: run.workspaceId, agent: agent.value, turn: Number(turn.value), verification: verification.value };
      const packet = await remote(id, account, "/runs/" + run.id + "/handoff-preview", "POST", { ...body, operationGeneration: cap.operationGeneration });
      if (v !== version || handoffKey !== key || expected !== generation || request !== handoffVersion) return;
      preview.textContent = host.name + " · " + packet.recipient.agent + "\n\n" + packet.prompt;
      send.hidden = false;
      send.onclick = () => guard(async () => {
        if (expected !== generation || handoffKey !== key) return;
        await mutate("/runs/" + run.id + "/handoff", { ...body, previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
      });
    });
    prepare.disabled = !agent.value || !turn.value;
    section.replaceChildren(make("h3", ft("智能体交接")),
      make("p", ft("接收方位于当前 Mac。仅交接初始要求、选中轮次的要求、结果和改动；其他轮次不包含。旧审批不会转移。")),
      agent, turn, make("p", ft("验证说明（由你提供，原样发送，不代表平台验证）")), verification, prepare, preview, send);
    section.hidden = false;
  }
  async function mutate(path, values, workspaceId = $("workspace").value, draft = null) {
    if (busy || pending()) return;
    const op = {
      path,
      account: scope,
      id: host.id,
      // The workspace chosen on the page, which a task worktree's run belongs under.
      selected: $("workspace").value,
      draft,
      payload: {
        ...values,
        workspaceId,
        hostId: host.id,
        operationId: crypto.randomUUID(),
        ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}),
      },
    };
    sessionStorage.setItem(key(), JSON.stringify(op));
    return submit(op, false);
  }
  async function submit(op, reconcile) {
    if (
      busy ||
      !op ||
      op.id !== host?.id ||
      op.account !== scope ||
      (op.selected ?? op.payload.workspaceId) !== $("workspace").value
    )
      return;
    const savedKey = key(),
      v = version;
    runRequest++;
    busy = true;
    render();
    try {
      let reply;
      if (reconcile) {
        try {
          reply = await remote(op.id, op.account, "/operations/" + op.payload.operationId);
        } catch (e) {
          if (e.status !== 404) throw e;
        }
      }
      if (v !== version || (op.selected ?? op.payload.workspaceId) !== $("workspace").value) return;
      if (!reply && reconcile && op.payload.approvalId) {
        // The receipt is absent. Do not post a decision for a different round.
        const run = currentRun(), a = run?.approval;
        if (cap.operationGeneration !== op.payload.operationGeneration ||
            !cap.control || !a || a.id !== op.payload.approvalId ||
            !op.path.startsWith("/runs/" + run.id + "/") || !run.capabilities?.approve ||
            !(a.expiresAt > Date.now())) {
          sessionStorage.removeItem(savedKey);
          notice(cap.operationGeneration !== op.payload.operationGeneration
            ? messages.operation_generation_changed : messages.stale_approval);
          return;
        }
      }
      if (!reply) {
        reply = await remote(op.id, op.account, op.path, "POST", op.payload);
        // launchDraft is idempotent and returns only the resulting run. It
        // has no operation ledger entry. Never infer success for other writes.
        if (reply?.status === undefined && reply?.run?.id &&
            op.path === "/runs/" + reply.run.id + "/launch" &&
            reply.run.hostId === op.id && reply.run.workspaceId === op.payload.workspaceId &&
            reply.run.state !== "draft" && Object.hasOwn(phase, reply.run.state))
          reply = { ...reply, status: "accepted" };
      }
      // An incomplete response is a transport failure, not a receipt.
      if (!reply?.run?.id || !["unknown", "accepted"].includes(reply.status) ||
          (reply.operationId && reply.operationId !== op.payload.operationId) ||
          (reply.run.hostId && reply.run.hostId !== op.id) ||
          ((op.payload.approvalId || op.path.endsWith("/messages")) && reply.run.id !== op.path.split("/")[2]))
        throw Error(messages.connection_interrupted);
      const accepted = reply.status === "accepted";
      if (op.payload.approvalId)
        decisions.add(JSON.stringify([op.account, op.id, op.path.split("/")[2], op.payload.approvalId]));
      sessionStorage.removeItem(savedKey);
      if (accepted && op.draft && drafts.get(op.draft.key)?.revision === op.draft.revision) {
        drafts.delete(op.draft.key);
        if (compose?.revision === op.draft.revision) {
          compose = null;
          $("prompt").value = "";
        }
      }
      if (v !== version || (op.selected ?? op.payload.workspaceId) !== $("workspace").value) return;
      if (!compose || !compose.target || compose.target === reply.run.id) {
        if (runId !== reply.run.id) pinnedRun = "";
        runId = reply.run.id;
      }
      if (reply.merge?.cleaned) { const w = cap.workspaces.find((w) => w.id === reply.run.workspaceId); if (w) w.archived = true; clearChanges(); }
      notice(
        reply.status === "unknown"
          ? ft("已登记，但执行结果不确定。请核对任务；原操作不会再次执行。") + (reply.merge?.commit ? ft("候选提交：") + reply.merge.commit + ft("，需在执行机核对是否已合并。") : "")
          : op.path.endsWith("/decisions") ? ft("决定已接收，执行结果请查看任务进度。") : ft("操作已接收。"),
      );
      await refreshRuns(v);
      return accepted;
    } catch (e) {
      if ([400, 403, 404, 409, 413, 415, 422, 507].includes(e.status))
        sessionStorage.removeItem(savedKey);
      if (v === version) notice(explain(e));
    } finally {
      busy = false;
      render();
    }
  }
  // ── Review loop: line comments, pull request, files ───────────────────────
  // Comments drafted on the diff are kept on this page until sent; the host
  // stores them when they are sent, and resends every one not yet resolved.
  let reviewDraft = [], reviewKey = "", reviewVersion = 0;
  function currentRun() { return runs.find((r) => r.id === runId); }
  function features(name) { return !!cap?.features?.includes(name); }
  function clearReview() {
    reviewVersion++; reviewKey = ""; reviewDraft = [];
    for (const id of ["compare", "review", "pr", "files", "preview", "terminal"]) { $(id).replaceChildren(); $(id).hidden = true; delete $(id).dataset.workspace; delete $(id).dataset.run; }
    closeTerminalView();
  }
  /** A diff whose lines can take a comment, anchored to the new file's line numbers. */
  function renderPatch(patch, file) {
    const box = $("change-patch");
    box.replaceChildren();
    const commentable = features("review-comments") && cap?.control;
    let line = 0;
    for (const text of patch.split("\n")) {
      const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
      const row = make("span", text + "\n");
      if (hunk) line = Number(hunk[1]);
      else if (!/^(diff |index |--- |\+\+\+ |\\)/.test(text) && line) {
        const anchor = text.startsWith("-") ? line : line++;
        if (commentable) {
          row.className = "commentable";
          row.title = ft("点击为这一行写评论");
          row.onclick = () => {
            const body = prompt(file + ":" + anchor + "\n" + ft("写给智能体的评论："));
            if (!body?.trim()) return;
            reviewDraft.push({ id: crypto.randomUUID(), path: file, line: anchor, body: body.trim() });
            renderReview();
          };
        }
      }
      box.append(row);
    }
  }
  async function renderReview(stored) {
    const run = currentRun();
    const section = $("review");
    if (!run || !features("review-comments")) { section.hidden = true; return; }
    if (stored === undefined && reviewKey === timelineKey(run.id) && section.dataset.stored) stored = JSON.parse(section.dataset.stored);
    stored = stored || [];
    const open = stored.filter((c) => c.state !== "resolved");
    if (!reviewDraft.length && !stored.length) { section.hidden = true; section.replaceChildren(); return; }
    const note = document.createElement("textarea");
    note.maxLength = 4000; note.rows = 2; note.placeholder = ft("补充说明（可选）");
    const canSend = !!run.capabilities?.append && cap.control;
    const send = btn(ft("把 ") + (reviewDraft.length + open.length) + ft(" 条评论发给智能体"), async () => {
      if (busy || pending()) return;
      const draft = reviewDraft;
      await mutate("/runs/" + run.id + "/review", {
        comments: draft.map(({ path, line, body }) => ({ path, line, body })),
        commentIds: draft.map((c) => c.id),
        ...(note.value.trim() ? { note: note.value.trim() } : {}),
      }, run.workspaceId);
      reviewDraft = [];
      await syncReview(version, true);
    });
    send.disabled = !canSend || !(reviewDraft.length || open.length);
    const items = [
      ...reviewDraft.map((c, i) => {
        const p = make("p", c.path + ":" + c.line + " · " + c.body + ft(" · 未发送 "));
        p.append(btn(ft("删除"), () => { reviewDraft.splice(i, 1); renderReview(); }));
        return p;
      }),
      ...stored.map((c) => {
        const p = make("p", c.path + ":" + c.line + " · " + c.body + " · " + (c.state === "resolved" ? ft("已解决") : c.state === "sent" ? ft("已发送，未解决") : ft("待发送")) + " ");
        if (cap.control) p.append(btn(c.state === "resolved" ? ft("重新打开") : ft("标为已解决"), async () => {
          await remote(host.id, scope, "/runs/" + run.id + "/comments-resolve", "POST", {
            hostId: host.id, workspaceId: run.workspaceId, ids: [c.id], resolved: c.state !== "resolved",
            ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}),
          });
          await syncReview(version, true);
        }));
        return p;
      }),
    ];
    section.replaceChildren(make("h3", ft("审查评论")), ...items, note, send,
      make("p", canSend ? ft("未解决的评论会随每次发送重新带上。") : ft("智能体完成本轮后可以发送。")));
    section.hidden = false;
  }
  // Polling must not wipe a half-written title or note: redraw only when the run moved on.
  let reviewStamp = "";
  async function syncReview(v = version, force = false) {
    const run = currentRun();
    if (!host || !run) { clearReview(); reviewStamp = ""; return; }
    const key = timelineKey(run.id);
    if (reviewKey !== key) { clearReview(); reviewKey = key; reviewStamp = ""; }
    const stamp = run.lastSeq + ":" + run.state;
    if (!force && stamp === reviewStamp) return;
    reviewStamp = stamp;
    const rv = reviewVersion, valid = () => v === version && rv === reviewVersion && runId === run.id;
    if (features("review-comments")) {
      const d = await remote(host.id, scope, "/runs/" + run.id + "/comments");
      if (!valid()) return;
      $("review").dataset.stored = JSON.stringify(d.comments);
      await renderReview(d.comments);
    }
    if (!valid()) return;
    renderCompare(run);
    await renderPullRequest(run, valid);
    if (valid()) renderFiles(run);
    if (valid()) await renderPreview(run);
    if (valid()) renderTerminal(run);
  }
  // ── Terminal: this Mac's own workspaces, kept in tmux when it is installed ──
  let xtermReady = null, termSession = null;
  function loadXterm() {
    xtermReady ??= new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = "/assets/fleet/vendor/xterm.css"; document.head.append(css);
      const core = document.createElement("script");
      core.src = "/assets/fleet/vendor/xterm.js";
      core.onerror = reject;
      core.onload = () => {
        const fit = document.createElement("script");
        fit.src = "/assets/fleet/vendor/addon-fit.js"; fit.onload = resolve; fit.onerror = reject;
        document.head.append(fit);
      };
      document.head.append(core);
    });
    return xtermReady;
  }
  function closeTerminalView() {
    if (!termSession) return;
    termSession.es.close(); termSession.observer.disconnect(); termSession.term.dispose();
    termSession = null;
  }
  function renderTerminal(run) {
    const section = $("terminal");
    if (!host?.local) { section.hidden = true; closeTerminalView(); return; }
    if (section.dataset.workspace === run.workspaceId && !section.hidden) return;
    section.dataset.workspace = run.workspaceId;
    closeTerminalView();
    const box = make("div", ""); box.className = "terminal-box";
    const note = make("p", "");
    const open = btn(ft("打开终端"), () => guard(async () => {
      await loadXterm();
      closeTerminalView();
      const term = new window.Terminal({ cursorBlink: true, fontSize: 13, scrollback: 5000 });
      const fit = new window.FitAddon.FitAddon();
      term.loadAddon(fit);
      box.replaceChildren(); term.open(box); fit.fit();
      const opened = await api("/api/fleet/terminal", { workspaceId: run.workspaceId, cols: term.cols, rows: term.rows });
      const base = "/api/fleet/terminal/" + opened.id;
      const es = new EventSource(base + "/stream");
      es.onmessage = (e) => term.write(JSON.parse(e.data));
      let queued = "", timer = 0;
      term.onData((d) => {
        queued += d;
        timer ||= setTimeout(() => {
          const data = queued; queued = ""; timer = 0;
          api(base + "/input", { data }).catch(() => {});
        }, 8);
      });
      term.onResize(({ cols, rows }) => api(base + "/resize", { cols, rows }).catch(() => {}));
      const observer = new ResizeObserver(() => fit.fit());
      observer.observe(box);
      termSession = { id: opened.id, es, term, observer };
      note.textContent = opened.persistent
        ? ft("终端运行在 tmux 中：关闭页面或重启 LISA 后再打开，会回到同一个会话。")
        : ft("未安装 tmux：关闭后终端随之结束。安装 tmux 可让终端在重启后保留。");
      term.focus();
    }));
    const end = btn(ft("结束终端"), () => guard(async () => {
      if (!termSession) return;
      await api("/api/fleet/terminal/" + termSession.id + "/close", { end: true });
      closeTerminalView(); box.replaceChildren(); note.textContent = "";
    }));
    section.replaceChildren(make("h3", ft("终端")), open, end, note, box);
    section.hidden = false;
  }
  let designHandler = null;
  window.addEventListener("message", (e) => designHandler?.(e));
  /** This Mac's task worktrees can run their dev server and show it here. */
  async function renderPreview(run) {
    const section = $("preview");
    const tree = cap.workspaces.find((w) => w.id === run.workspaceId);
    if (!host?.local || !tree?.branch || tree.archived) { section.hidden = true; return; }
    const draw = (s) => {
      const parts = [make("h3", ft("预览 · 端口 ") + (s.port || tree.port || ""))];
      if (s.running) {
        const frame = document.createElement("iframe");
        frame.src = s.url; frame.title = ft("开发服务器预览"); frame.className = "preview-frame";
        const picked = make("div", "");
        // Design Mode: the same app through its proxy origin, where a click describes an element.
        const design = document.createElement("input"); design.type = "checkbox"; design.disabled = !s.designUrl;
        const designLabel = make("label", ""); designLabel.className = "check";
        designLabel.append(design, " " + ft("设计模式：点选页面元素，附上说明发给智能体"));
        design.onchange = () => {
          frame.src = design.checked ? s.designUrl : s.url;
          frame.onload = () => { if (design.checked) frame.contentWindow.postMessage({ type: "lisa-design", on: true }, new URL(s.designUrl).origin); };
        };
        designHandler = (e) => {
          if (!s.designUrl || e.origin !== new URL(s.designUrl).origin || e.data?.type !== "lisa-pick") return;
          const d = e.data, note = document.createElement("textarea");
          note.rows = 2; note.placeholder = ft("想怎么改？");
          picked.replaceChildren(make("p", d.selector + " · " + d.page), make("pre", d.html.slice(0, 600)), note,
            btn(ft("发给智能体"), () => guard(async () => {
              const r = currentRun();
              if (!r?.capabilities?.append) { notice(ft("智能体完成本轮后才能接收；也可以新建任务。")); return; }
              const styles = Object.entries(d.styles).map(([k, v]) => k + ": " + v).join("; ");
              await mutate("/runs/" + r.id + "/messages", {
                text: "Design feedback on the element `" + d.selector + "` (page " + d.page + "):\n" + (note.value.trim() || "(see the element)") +
                  "\n\nElement HTML (start):\n" + d.html.slice(0, 2000) + "\n\nComputed styles: " + styles,
              }, r.workspaceId);
              picked.replaceChildren(make("p", ft("已发送。")));
            })));
        };
        const link = document.createElement("a"); link.href = s.url; link.target = "_blank"; link.rel = "noopener"; link.textContent = s.url;
        parts.push(link, btn(ft("停止开发服务器"), () => guard(async () => draw(await api("/api/fleet/dev-server", { runId: run.id, action: "stop" })))),
          btn(ft("刷新"), () => { frame.src = design.checked ? s.designUrl : s.url; }), designLabel, frame, picked, make("pre", s.output || ""));
      } else parts.push(make("p", ft("用仓库的 run 脚本在这个 worktree 启动开发服务器（需在本机设置中信任脚本）。")),
        btn(ft("启动开发服务器"), () => guard(async () => draw(await api("/api/fleet/dev-server", { runId: run.id, action: "start" })))));
      section.replaceChildren(...parts);
      section.hidden = false;
    };
    let status = { running: false, port: tree.port };
    try { status = await api("/api/fleet/dev-server?runId=" + run.id); } catch { /* shown as stopped */ }
    if (currentRun()?.id === run.id) draw({ port: tree.port, ...status });
  }
  /** The variants of one request side by side: state, tests, cost; keep one, discard the rest. */
  function renderCompare(run) {
    const section = $("compare");
    const siblings = run.group ? runs.filter((r) => r.group === run.group) : [];
    if (siblings.length < 2) { section.hidden = true; section.replaceChildren(); return; }
    const finished = (r) => ["completed", "cancelled", "failed", "unknown"].includes(r.state);
    section.replaceChildren(make("h3", ft("同一请求的 ") + siblings.length + ft(" 份结果")), ...siblings.map((r, i) => {
      const tree = cap.workspaces.find((w) => w.id === r.workspaceId);
      const row = make("div", ""); row.className = "variant" + (r.id === run.id ? " current" : "");
      row.append(make("strong", ft("方案 ") + (i + 1) + " · " + (phase[r.state] || r.state)),
        make("small", " · " + (r.checks === "passed" ? ft("测试通过") : r.checks === "failed" ? ft("测试未通过") : ft("未运行测试")) +
          (r.usage?.costUsd ? " · $" + r.usage.costUsd.toFixed(2) : "") + (tree?.archived ? ft(" · 已丢弃") : "")));
      if (r.id !== run.id) row.append(btn(ft("查看"), () => { selectRun(r.id); render(); guard(async () => { await syncTimeline(); await syncChanges(); await syncReview(version, true); }); }));
      if (cap.control && !tree?.archived && finished(r) && r.id !== run.id)
        row.append(btn(ft("丢弃这一份"), async () => {
          if (!confirm(ft("删除这份方案的 worktree 和分支？它的任务经过会保留。"))) return;
          await remote(host.id, scope, "/runs/" + r.id + "/discard", "POST", { hostId: host.id, workspaceId: r.workspaceId, confirmed: true,
            ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}) });
          await refreshRuns();
        }));
      return row;
    }), make("p", ft("选定一份后，在它的拉取请求面板中提交；其余可以丢弃。")));
    section.hidden = false;
  }
  async function renderPullRequest(run, valid) {
    const section = $("pr");
    const tree = cap.workspaces.find((w) => w.id === run.workspaceId);
    if (!features("pull-requests") || !tree?.branch) { section.hidden = true; return; }
    const status = await remote(host.id, scope, "/runs/" + run.id + "/pr");
    if (!valid()) return;
    const parts = [make("h3", ft("拉取请求 · ") + tree.branch)];
    if (status.pr) {
      const pr = status.pr;
      const link = document.createElement("a"); link.href = pr.url; link.textContent = pr.url; link.target = "_blank"; link.rel = "noopener";
      parts.push(link);
      if (pr.unavailable) parts.push(make("p", ft("暂时无法读取状态（需要执行机上的 gh 登录）。")));
      else parts.push(make("p", [pr.state + (pr.draft ? ft(" · 草稿") : ""),
        ft("检查：通过 ") + pr.checks.passing + ft(" · 失败 ") + pr.checks.failing + ft(" · 进行中 ") + pr.checks.pending,
        pr.review ? ft("评审：") + pr.review : ""].filter(Boolean).join(" · ")),
        ...(pr.checks.failed.length ? [make("p", ft("失败的检查：") + pr.checks.failed.join(", "))] : []));
      parts.push(btn(ft("刷新状态"), () => syncReview(version, true)));
      if (cap.control && cap.features?.includes("pr-automation") && !pr.unavailable && pr.state === "OPEN") {
        const fix = document.createElement("select");
        for (const [value, label] of [["off", ft("CI 失败时：不处理")], ["draft", ft("CI 失败时：写一个修复草稿")], ["run", ft("CI 失败时：直接开始修复任务")]]) {
          const o = make("option", label); o.value = value; fix.append(o);
        }
        fix.value = status.settings?.autoFix || "off";
        const merge = document.createElement("input"); merge.type = "checkbox"; merge.checked = !!status.settings?.autoMerge;
        const save = (patch) => guard(async () => {
          await remote(host.id, scope, "/runs/" + run.id + "/pr-settings", "POST", { hostId: host.id, workspaceId: run.workspaceId, ...patch,
            ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}) });
          notice(ft("已保存。"));
        });
        fix.onchange = () => save({ autoFix: fix.value });
        merge.onchange = () => {
          if (merge.checked && !confirm(ft("让 GitHub 在必需检查通过后自动合并这个拉取请求？"))) { merge.checked = false; return; }
          save({ autoMerge: merge.checked });
        };
        const label = make("label", ""); label.className = "check"; label.append(merge, " " + ft("检查通过后自动合并"));
        parts.push(fix, label);
      }
    }
    const finished = ["completed", "cancelled", "failed"].includes(run.state);
    if (cap.control && finished && !status.pr?.state?.match(/MERGED|CLOSED/)) {
      const title = document.createElement("input"); title.maxLength = 200; title.setAttribute("aria-label", ft("标题"));
      // Stacked pull requests: target another task's branch instead of the default one.
      const baseBranch = document.createElement("input"); baseBranch.maxLength = 200; baseBranch.setAttribute("aria-label", ft("目标分支"));
      baseBranch.placeholder = ft("目标分支（可选；填另一任务的分支即可堆叠）");
      baseBranch.setAttribute("list", "pr-bases");
      const bases = document.createElement("datalist"); bases.id = "pr-bases";
      for (const w of cap.workspaces.filter((x) => x.branch && x.id !== run.workspaceId && !x.archived)) { const o = document.createElement("option"); o.value = w.branch; bases.append(o); }
      const draft = document.createElement("label"); const box = document.createElement("input"); box.type = "checkbox"; draft.append(box, " " + ft("作为草稿"));
      const preview = make("div", "");
      parts.push(btn(status.pr ? ft("推送新的改动") : ft("提交、推送并创建拉取请求"), async () => {
        const body = { hostId: host.id, workspaceId: run.workspaceId, draft: box.checked, ...(title.value.trim() ? { title: title.value.trim() } : {}),
          ...(baseBranch.value.trim() ? { base: baseBranch.value.trim() } : {}),
          ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}) };
        const packet = await remote(host.id, scope, "/runs/" + run.id + "/pr-preview", "POST", body);
        if (!valid()) return;
        preview.replaceChildren(
          make("p", ft("将以你在执行机上的 Git 身份提交 ") + packet.files.length + ft(" 个文件，推送 ") + packet.branch + ft(" 到 ") + packet.remote + ft("，然后向 ") + packet.base + ft(" 发起拉取请求。")),
          make("pre", packet.title + "\n\n" + packet.body),
          ...(packet.files.length ? [make("pre", packet.files.join("\n"))] : []),
          btn(ft("确认推送"), async () => {
            await mutate("/runs/" + run.id + "/pr", { ...body, previewToken: packet.previewToken, expiresAt: packet.expiresAt }, run.workspaceId);
            await syncReview(version, true);
          }));
      }), make("label", ft("标题（可选，默认取自任务）")), title, baseBranch, bases, draft, preview);
    } else if (!finished && !status.pr) parts.push(make("p", ft("任务结束后可以提交并创建拉取请求。")));
    if (features("completion-evidence") && cap.control && finished) {
      const gen = cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {};
      const scope2 = { hostId: host.id, workspaceId: run.workspaceId, ...gen };
      parts.push(
        btn(ft("运行测试"), async () => {
          await remote(host.id, scope, "/runs/" + run.id + "/tests", "POST", scope2);
          notice(ft("测试已开始，结果会出现在任务经过中。"));
        }),
        btn(ft("标为已验证完成"), async () => {
          const r = await remote(host.id, scope, "/runs/" + run.id + "/verify", "POST", scope2);
          const names = { testPassed: ft("测试通过"), prUrl: ft("拉取请求"), screenshotPath: ft("截图") };
          notice(r.verified ? ft("已验证完成。") : ft("还缺少证据：") + r.missing.map((m) => names[m] || m).join(", "));
          await syncReview(version, true);
        }),
      );
    }
    section.replaceChildren(...parts);
    section.hidden = false;
  }
  function renderFiles(run) {
    const section = $("files");
    if (!features("workspace-files")) { section.hidden = true; return; }
    if (section.dataset.run === run.id && !section.hidden) return;
    section.dataset.run = run.id;
    const list = make("div", ""), view = make("div", "");
    const search = document.createElement("input"); search.placeholder = ft("在工作区中搜索…"); search.maxLength = 200;
    const go = (q) => remote(host.id, scope, "/runs/" + run.id + q);
    const open = async (dir) => {
      const d = await go("/files?path=" + encodeURIComponent(dir));
      list.replaceChildren(
        ...(dir ? [btn("..", () => open(dir.split("/").slice(0, -1).join("/")))] : []),
        ...d.entries.map((e) => btn((e.kind === "dir" ? "▸ " : "") + e.name, () =>
          e.kind === "dir" ? open((dir ? dir + "/" : "") + e.name) : show((dir ? dir + "/" : "") + e.name))));
    };
    const show = async (file) => {
      const d = await go("/file?path=" + encodeURIComponent(file));
      if (d.kind !== "text") { view.replaceChildren(make("p", file + " · " + d.kind + " · " + d.size + " bytes")); return; }
      const pre = make("pre", d.content);
      const parts = [make("h4", file), pre];
      const live = runs.some((r) => r.workspaceId === run.workspaceId && ["preparing", "running", "waiting", "approval", "cancelling"].includes(r.state));
      if (cap.control && !live && !file.split("/").some((p) => p.startsWith("."))) parts.push(btn(ft("编辑"), () => {
        const area = document.createElement("textarea"); area.value = d.content; area.rows = 16;
        view.replaceChildren(make("h4", file), area, btn(ft("保存"), async () => {
          await remote(host.id, scope, "/runs/" + run.id + "/file-save", "POST", { hostId: host.id, workspaceId: run.workspaceId, path: file, content: area.value,
            ...(cap.operationGeneration !== undefined ? { operationGeneration: cap.operationGeneration } : {}) });
          notice(ft("已保存 ") + file); await show(file);
        }));
      }));
      view.replaceChildren(...parts);
    };
    search.onkeydown = (e) => {
      if (e.key !== "Enter" || !search.value.trim()) return;
      e.preventDefault();
      guard(async () => {
        const d = await go("/search?q=" + encodeURIComponent(search.value.trim()));
        list.replaceChildren(...d.matches.map((m) => btn(m.path + ":" + m.line + " · " + m.text.trim(), () => show(m.path))),
          ...(d.matches.length ? [] : [make("p", ft("没有匹配。"))]));
      });
    };
    const editors = host.local ? [["vscode", "VS Code"], ["cursor", "Cursor"], ["finder", "Finder"]].map(([app, label]) =>
      btn(ft("在 ") + label + ft(" 中打开"), () => api("/api/fleet/open", { workspaceId: run.workspaceId, app }))) : [];
    const details = document.createElement("details");
    details.append(make("summary", ft("文件")), ...editors, search, list, view);
    details.ontoggle = () => { if (details.open && !list.childElementCount) guard(() => open("")); };
    section.replaceChildren(details);
    section.hidden = false;
  }
  // Memory goes into the instructions box, where the person sees and edits it before sending.
  $("memory-add").onclick = () => guard(async () => {
    const draft = compose;
    const d = await api("/api/fleet/context?workspaceId=" + $("workspace").value);
    if (draft !== compose) return;
    if (!d.text) { notice(ft("LISA 还没有关于这个项目的记忆。")); return; }
    $("prompt").value = ($("prompt").value.trim() + "\n\n" + d.text).trim();
    markEdited();
  });
  $("issue-pick").onclick = () => guard(async () => {
    const wid = $("workspace").value;
    const draft = compose;
    const d = await remote(host.id, scope, "/issues?workspace=" + wid);
    if (draft !== compose) return;
    $("issue-list").replaceChildren(...(d.issues.length ? d.issues.map((i) => btn("#" + i.number + " · " + i.title + (i.labels.length ? " · " + i.labels.join(", ") : ""), () => {
      pickedIssue = { number: i.number, url: i.url };
      $("prompt").value = ("Resolve GitHub issue #" + i.number + ": " + i.title + "\n" + i.url + "\n\n" + i.body).trim();
      $("issue-list").replaceChildren(make("p", ft("分支会以 issue 编号命名，拉取请求会关闭这个 issue。")));
      markEdited();
    })) : [make("p", ft("这个仓库没有打开的 issue。"))]));
  });
  $("task-form").onsubmit = (e) => {
    e.preventDefault();
    if (!compose) return;
    if (compose.target) { $("follow").click(); return; }
    if ($("start").disabled) return;
    const variants = $("variants-row").hidden ? 1 : Number($("variants").value) || 1;
    const draft = { ...compose }, v = version, wid = $("workspace").value;
    const request = {
      ...(variants > 1 ? { group: crypto.randomUUID(), queue: true } : {}),
      text: $("prompt").value,
      ...(cap.agents ? { agent: $("agent").value } : {}),
      ...(!$("isolation-row").hidden && $("isolation").checked ? { isolation: "worktree", ...($("base").value.trim() ? { base: $("base").value.trim() } : {}) } : {}),
      ...(cap.features?.includes("run-queue") ? { queue: true } : {}),
      ...(!$("workbench-row").hidden && $("workbench").checked ? { tools: "workbench" } : {}),
      ...(!$("plan-row").hidden && $("plan").checked ? { plan: true } : {}),
      // An issue counts only while the instructions still name it.
      ...(variants === 1 && pickedIssue && $("prompt").value.startsWith("Resolve GitHub issue #" + pickedIssue.number + ":") ? { issue: pickedIssue } : {}),
    };
    guard(async () => {
      for (let i = 1; i <= variants; i++) {
        if (v !== version || wid !== $("workspace").value || !cap?.control) return;
        if (!await mutate("/runs", request, wid, i === variants ? draft : null)) return;
      }
    });
  };
  $("follow").onclick = () => {
    const r = currentRun();
    if (!$("follow").disabled && compose?.target && compose.target === r?.id)
      guard(() => mutate("/runs/" + r.id + "/messages", { text: $("prompt").value }, r.workspaceId, { ...compose }));
  };
  $("task-form").addEventListener("input", markEdited);
  $("workspace").onchange = () => {
    selectRun("");
    render();
    guard(async () => { await syncTimeline(); await syncChanges(); await syncReview(version, true); });
  };
  $("retry").onclick = () => guard(() => submit(pending(), true));
  $("refresh").onclick = () =>
    guard(async () => {
      await discover();
      const h = hosts.find((x) => x.id === host?.id);
      if (h && cap) await refreshRuns();
      else if (h) await choose(h);
    });
  let localConnectionKey = "", localPolling = false, localRequest = 0, localLoading = 0;
  function renderLocalConnection(l, workspaces) {
    const connecting = l.enabled && l.signedIn && !l.online && !l.error;
    $("link-status").textContent = l.online ? ft("已连接账号中继") : connecting ? ft("正在连接账号中继…") : ft("账号中继未连接");
    $("connect").hidden = l.online;
    $("connect").disabled = connecting;
    const key = JSON.stringify([l.pending, l.devices, workspaces.map((w) => [w.id, w.name, w.archived])]);
    if (key === localConnectionKey) return;
    localConnectionKey = key;
    const selected = new Set([...$("requests").querySelectorAll("input:checked")].map((input) => input.dataset.grant));
    $("requests").replaceChildren();
    for (const p of l.pending.filter((x) => x.fleet && !x.waiting)) {
      const box = make("article", "");
      box.append(make("h3", ft("核对配对码 ") + p.code));
      const check = (s, key) => {
        const label = make("label", ""),
          cb = document.createElement("input");
        cb.type = "checkbox";
        cb.dataset.grant = p.id + ":" + p.code + ":" + key;
        cb.checked = selected.has(cb.dataset.grant);
        label.append(cb, document.createTextNode(s));
        box.append(label);
        return cb;
      };
      const options = workspaces.filter((w) => !w.archived).map((w) => [w.id, check(w.name, w.id)]);
      const write = check(ft("允许在选定目录启动和控制 Claude Code"), "control");
      box.append(
        btn(ft("验证码一致，授权选中目录"), async () => {
          await api("/api/fleet/grants", {
            deviceId: p.id,
            code: p.code,
            workspaces: options.filter((x) => x[1].checked).map((x) => x[0]),
            control: write.checked,
          });
          await local();
        }),
      );
      $("requests").append(box);
    }
    $("devices").replaceChildren(
      ...l.devices
        .filter((x) => x.fleet)
        .map((x) => {
          const row = make("p", x.name + " · " + x.id.slice(0, 8) + " ");
          row.append(
            btn(ft("撤销设备"), async () => {
              await api("/api/remote/revoke", { id: x.id });
              await local();
            }),
          );
          return row;
        }),
    );
  }
  async function local() {
    const request = ++localRequest;
    let d;
    localLoading++;
    try { d = await api("/api/fleet/local"); } finally { localLoading--; }
    if (request !== localRequest) return;
    const l = d.link;
    renderLocalConnection(l, d.workspaces);
    $("maintenance").replaceChildren();
    if (d.maintenance) {
      const box = $("maintenance");
      box.append(make("p", ft("文件操作：") + d.maintenance.kind + " · " + d.maintenance.phase + (d.maintenance.commit ? ft(" · 候选提交 ") + d.maintenance.commit : "") + ft("。为保护文件，暂不接受新任务。")));
      if (d.maintenance.releasable) box.append(btn(ft("核对文件操作后解除保留"), async () => {
        if (!confirm(ft("请先确认执行机上的 Git / 文件操作已结束，检查原分支、工作区与操作收据。解除保留不会重试原操作。确认已经核对？"))) return;
        await api("/api/fleet/maintenance/release", { confirmed: true }); await local();
      }));
    }
    const taskTrees = d.workspaces.filter((w) => w.taskBranch && !w.archived).length;
    const limit = document.createElement("input");
    limit.type = "number"; limit.min = "1"; limit.max = "8"; limit.value = String(d.concurrency ?? 2);
    limit.setAttribute("aria-label", ft("同时运行的任务数"));
    const awake = document.createElement("input"); awake.type = "checkbox"; awake.checked = d.keepAwake?.enabled !== false;
    awake.onchange = () => guard(async () => { await api("/api/fleet/keep-awake", { enabled: awake.checked }); await local(); });
    const awakeLabel = make("label", ""); awakeLabel.className = "check"; awakeLabel.append(awake, " " + ft("任务运行时保持本机唤醒") + (d.keepAwake?.active ? ft("（正在保持）") : ""));
    $("concurrency").replaceChildren(
      awakeLabel,
      make("label", ft("同时运行的任务数")), limit,
      btn(ft("保存"), async () => { await api("/api/fleet/concurrency", { limit: Number(limit.value) }); await local(); }),
      make("p", ft("同一工作区一次只运行一个任务；为任务新建 worktree 后，同一仓库的多个任务可以并行。当前任务 worktree：") + taskTrees),
    );
    $("local-workspaces").replaceChildren(
      ...d.workspaces.filter((w) => !w.taskBranch).map((w) => {
        const row = make("p", w.name + " · " + w.root + (w.checkpoints ? ft(" · 检查点已启用") : ""));
        if (w.archived) { row.append(make("span", ft(" · 已清理，保留历史"))); return row; }
        row.append(btn(ft("从当前提交创建隔离工作区"), async () => {
          await api("/api/fleet/worktrees", { workspaceId: w.id });
          await local();
          notice(ft("已创建独立工作区。请将新工作区授权给控制端；原目录未提交的内容不会带入。"));
        }));
        return row;
      }),
    );
    $("local-scripts").replaceChildren(...(d.scripts || []).map((sc) => {
      const w = d.workspaces.find((x) => x.id === sc.workspaceId);
      const box = make("div", ""); box.className = "script-trust";
      box.append(make("p", (w?.name || "") + " · " + sc.file + " · " + (sc.trusted ? ft("脚本已信任") : ft("脚本未信任：任务 worktree 不会运行它们"))));
      for (const k of ["setup", "run", "archive"]) if (sc[k]) box.append(make("pre", k + ": " + sc[k]));
      box.append(btn(sc.trusted ? ft("撤销信任") : ft("信任以上脚本"), async () => {
        if (!sc.trusted && !confirm(ft("这些脚本会在每个任务 worktree 中运行：只能写入该 worktree，不能读取 LISA 数据，可以访问网络。内容变化后需要重新信任。确认信任？"))) return;
        await api("/api/fleet/scripts/trust", { workspaceId: sc.workspaceId, hash: sc.hash, trusted: !sc.trusted }); await local();
      }));
      return box;
    }));
    $("local-runs").replaceChildren(
      ...d.runs.map((r) => {
        const row = make("p", r.id + " · " + (phase[r.state] || r.state) + " ");
        row.append(
          btn(r.state === "unknown" ? ft("确认旧进程已退出，释放执行机") : r.state === "queued" ? ft("撤回排队的任务") : ft("停止本机任务"), async () => {
            await api("/api/fleet/local-stop", {
              runId: r.id,
              confirmUnknown: r.state === "unknown",
            });
            await local();
          }),
        );
        return row;
      }),
    );
    $("checkpoint-runs").replaceChildren(...(d.checkpointRuns || []).filter((r) =>
      !["running", "waiting", "approval", "cancelling"].includes(r.state)).map((r) => {
        const row = make("p", ft("任务 ") + r.id.slice(0, 8) + " · ");
        row.append(btn(ft("删除此任务的改动检查点"), async () => {
          if (!confirm(ft("删除该任务的所有检查点和改动？任务时间线和工作区文件会保留。"))) return;
          await api("/api/fleet/checkpoints/clear", { runId: r.id }); await local();
        })); return row;
      }));
    const storage = $("storage"); storage.hidden = !d.storage; storage.replaceChildren();
    if (d.storage) {
      const quota = document.createElement("input"), days = document.createElement("input");
      quota.type = days.type = "number"; quota.min = "1"; quota.max = "16384"; days.min = "0"; days.max = "3650";
      quota.value = String(d.storage.quotaMiB); days.value = String(d.storage.retentionDays);
      quota.setAttribute("aria-label", ft("检查点配额 MiB")); days.setAttribute("aria-label", ft("检查点保留天数"));
      const save = btn(ft("保存存储策略"), async () => {
        if (Number(days.value) > 0 && !confirm(ft("自动删除已结束任务超过保留天数的检查点？工作区文件与任务账本会保留。"))) return;
        await api("/api/fleet/storage", { quotaMiB: Number(quota.value), retentionDays: Number(days.value) }); await local();
      });
      const cleanupPreview = make("div", "");
      const preview = btn(ft("预览完整账本清理"), async () => {
        const packet = await api("/api/fleet/ledger/preview", {});
        const confirmClear = btn(ft("确认清理全部任务记录"), async () => {
          if (!confirm(ft("删除所有远程任务、要求、结果、时间线、分享、回执及检查点？工作区文件和设备授权会保留；旧操作将失效。"))) return;
          await api("/api/fleet/ledger/clear", { previewToken: packet.previewToken, expiresAt: packet.expiresAt }); await local();
        });
        cleanupPreview.replaceChildren(make("p", ft("清理预览：") + packet.runs + ft(" 个任务、") + packet.receipts + ft(" 个回执及 ") + packet.usedBytes + ft(" bytes 检查点。")), confirmClear);
      });
      storage.append(make("h3", ft("任务存储")), make("p", ft("检查点使用 ") + (d.storage.usedBytes / 1048576).toFixed(1) + ft(" MiB；总配额达到后仅停止新增检查点。保留天数 0 表示不自动清理。")),
        make("label", ft("检查点配额 MiB")), quota, make("label", ft("检查点保留天数")), days, save, preview, cleanupPreview);
    }
    const pockets = l.devices.filter((x) => x.secure && !x.fleet);
    $("shares").replaceChildren();
    if (!pockets.length) $("shares").append(make("p", ft("请先在本机设置中安全配对 Pocket。")));
    else if (!d.shares?.length) $("shares").append(make("p", ft("本机还没有可分享的远程任务。")));
    else for (const r of d.shares) {
      const row = make("article", "");
      row.append(make("h4", r.workspaceName + " · " + r.id.slice(0, 8) + " · " + (phase[r.state] || r.state)),
        make("small", ft("创建于 ") + new Date(r.createdAt).toLocaleString(window.LisaFleetLocale.language)));
      for (const p of pockets) {
        const shared = r.viewers.includes(p.id);
        row.append(btn((shared ? ft("撤销查看 · ") : ft("允许查看 · ")) + p.name + " · " + p.id.slice(0, 8), async () => {
          await api("/api/fleet/shares", { deviceId: p.id, runId: r.id, enabled: !shared });
          await local();
        }));
        if (shared) {
          const approved = r.approvers?.includes(p.id) === true;
          row.append(btn((approved ? ft("撤销审批 · ") : ft("允许审批 · ")) + p.name, async () => {
            if (!approved && !confirm(ft("允许此 Pocket 查看完整工具输入并审批此任务？每次审批仍需在手机上确认；查看权限本身不包含审批。"))) return;
            await api("/api/fleet/shares", { deviceId: p.id, runId: r.id, enabled: true, approve: !approved });
            await local();
          }));
        }
      }
      $("shares").append(row);
    }
  }
  $("local").ontoggle = () => {
    if ($("local").open) guard(local);
  };
  $("local-refresh").onclick = () => guard(local);
  $("register").onsubmit = (e) => {
    e.preventDefault();
    guard(async () => {
      await api("/api/fleet/workspaces", {
        name: $("alias").value,
        directory: $("directory").value,
      });
      $("register").reset();
      await local();
      if (host?.local) await choose(host);
    });
  };
  $("connect").onclick = () =>
    guard(async () => {
      await api("/api/remote/connect", {});
      await local();
    });
  setInterval(async () => {
    if (!visible || document.hidden || !$("local").open || localPolling || localLoading) return;
    localPolling = true;
    const request = ++localRequest;
    try {
      const d = await api("/api/fleet/local");
      if (request === localRequest && visible && !document.hidden && $("local").open) renderLocalConnection(d.link, d.workspaces);
    } catch (e) {
      if (visible && $("local").open) notice(explain(e));
    } finally {
      localPolling = false;
    }
  }, 4000);
  setInterval(() => {
    if (visible && !document.hidden && !busy && !opening) guard(discover);
  }, 20000);
  setInterval(async () => {
    if (!visible || document.hidden || polling || busy || opening || !cap) return;
    polling = true;
    try {
      await refreshRuns();
    } catch (e) {
      notice(explain(e));
    } finally {
      polling = false;
    }
  }, 4000);
  function openSetup() {
    showQueue(false);
    $("local").open = true;
    $("local").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    $("local").querySelector("summary").focus();
  }
  $("setup").onclick = openSetup;
  $("change-device").onclick = () => {
    document.querySelector(".device-section").scrollIntoView({ block: "start", behavior: "instant" });
    $("hosts").querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  };
  // ── Needs me: one queue across Fleet, Warden, tasks and sessions ─────────
  const sourceNames = { fleet: "Fleet", warden: "Warden", task: ft("任务"), session: ft("本机会话") };
  let recent = false, snapshot = null, queueRequest = 0, queueError = "", openRequest = 0, opening = 0;
  function emit(data) {
    if (window.parent !== window) window.parent.postMessage(data, location.origin);
  }
  function showQueue(queue, notify = true) {
    const changed = $("needs-me").hidden === queue;
    $("bench").hidden = queue;
    $("needs-me").hidden = !queue;
    $("work-tab").setAttribute("aria-pressed", String(!queue));
    $("queue-tab").setAttribute("aria-pressed", String(queue));
    if (!changed) return;
    openRequest++;
    if (notify) {
      emit({ type: "lisa-fleet-tab", queue });
      if (window.parent === window) history.replaceState(null, "", queue ? "#needs-me" : location.pathname);
    }
    if (queue) { notice(""); syncNeedsMe(); }
    window.scrollTo(0, 0);
  }
  async function openRun(id) {
    const request = ++openRequest;
    const local = hosts.find((h) => h.local && h.online);
    const account = scope;
    if (!local || !id || busy) throw Error(ft("暂时无法打开原任务，请刷新后重试。"));
    const { run } = await remote(local.id, account, "/runs/" + encodeURIComponent(id));
    if (request !== openRequest || account !== scope) return;
    if (run?.id !== id || (run.hostId && run.hostId !== local.id)) throw Error(ft("未找到原任务。"));
    if (host?.id !== local.id || !cap) await choose(local);
    if (request !== openRequest || account !== scope || host?.id !== local.id || !cap) return;
    const wid = run.sourceWorkspaceId || cap.workspaces.find((w) => w.id === run.workspaceId)?.sourceId || run.workspaceId;
    if (![...$("workspace").options].some((o) => o.value === wid)) throw Error(ft("未找到原任务。"));
    opening = request;
    try {
      const rendered = await refreshRuns(version, { request, id, wid });
      if (request !== openRequest) return;
      if (!rendered || !cap || currentRun()?.id !== id || !host?.local || scope !== account)
        throw Error(ft("未找到原任务。"));
    } finally {
      if (opening === request) opening = 0;
    }
    showQueue(false);
    $("runs").scrollIntoView({ block: "start" });
    $("runs").querySelector("select")?.focus({ preventScroll: true });
  }
  async function openItem(item) {
    notice("");
    if (item.source === "fleet") {
      try { await openRun(item.id); }
      catch { notice(ft("暂时无法打开原任务，请刷新后重试。")); }
      return;
    }
    const id = encodeURIComponent(item.id);
    let link;
    if (item.source === "task") link = "tasks/" + id;
    else if (item.source === "warden") link = "warden/" + id;
    else if (item.source === "session") link = "control/session/" + id.replace("%2F", "/");
    if (link) window.open("/#" + link, "_top");
  }
  // Localize only known status strings. Never translate user or tool content.
  function queueDetail(item) {
    const text = item.detail;
    if (item.source === "warden" || item.source === "fleet") {
      if (text.startsWith("approval · ")) return ft("等待审批 · ") + text.slice(11);
    }
    if (item.source === "fleet") {
      if (text === "turn finished · waiting for you") return ft("继续当前任务");
      if (text === "interrupted · check the outcome") return ft("已中断，请核对结果");
      if (text === "draft · start it when ready") return ft("草稿，等待启动");
      if (Object.hasOwn(phase, text)) return phase[text];
    }
    if (item.source === "task") {
      if (text === "awaiting approval") return ft("等待审批");
      if (text === "awaiting input") return ft("等待输入");
      if (text === "failed") return ft("失败");
      if (text === "running") return ft("进行中");
    }
    return text;
  }
  function drawQueue() {
    const items = snapshot?.items || [];
    const pending = items.filter((i) => i.rank === "needs-me");
    const activity = items.filter((i) => i.rank !== "needs-me");
    const rows = recent ? activity : pending;
    const complete = snapshot && !queueError;
    const number = complete ? String(pending.length) : "…";
    $("queue-count").textContent = number;
    emit({ type: "lisa-fleet-count", count: complete ? pending.length : null });
    $("queue-pending").textContent = ft("待处理") + "  " + number;
    $("queue-recent").textContent = ft("最近动态") + "  " + (complete ? activity.length : "…");
    $("queue-pending").setAttribute("aria-pressed", String(!recent));
    $("queue-recent").setAttribute("aria-pressed", String(recent));
    $("queue-status").textContent = [queueError, snapshot ? ft("上次更新 ") + snapshot.time : ""].filter(Boolean).join(" · ");
    $("queue-status").classList.toggle("warning", !!queueError);
    $("queue-refresh").textContent = queueError ? ft("重试") : ft("刷新");
    const target = $("queue-items");
    const focused = target.contains(document.activeElement) && document.activeElement.dataset.key;
    const labels = { "needs-me": ft("待处理"), failed: ft("失败"), done: ft("已完成"), running: ft("进行中") };
    target.replaceChildren(...rows.map((item) => {
      const b = btn("", () => openItem(item));
      b.dataset.key = item.source + "/" + item.id;
      b.dataset.rank = item.rank;
      const time = new Date(item.at).toLocaleString(window.LisaFleetLocale.language);
      const body = make("span", "");
      body.append(make("strong", item.title), make("small", queueDetail(item)));
      b.append(make("span", sourceNames[item.source]), body, make("small", labels[item.rank] + " · " + time));
      return b;
    }));
    if (focused) [...target.children].find((b) => b.dataset.key === focused)?.focus({ preventScroll: true });
    if (!rows.length && complete) target.append(make("p", recent ? ft("暂无最近动态。") : ft("所有待办已处理。")));
  }
  async function syncNeedsMe() {
    const request = ++queueRequest;
    try {
      const data = await api("/api/needs-me");
      if (request !== queueRequest) return;
      if (!Array.isArray(data.items) || data.items.some((item) =>
        !item || !Object.hasOwn(sourceNames, item.source) || typeof item.id !== "string" ||
        typeof item.title !== "string" || typeof item.detail !== "string")) throw Error();
      const missing = data.unavailableSources;
      queueError = !Array.isArray(missing) ? ft("无法确认所有来源的状态。")
        : missing.length ? ft("部分来源暂不可用：") + missing.map((s) => sourceNames[s]).join(" / ") : "";
      snapshot = { items: data.items, time: new Date().toLocaleTimeString(window.LisaFleetLocale.language) };
    } catch (e) {
      if (request !== queueRequest) return;
      if (e.status === 401 || e.status === 403) snapshot = null;
      queueError = ft("刷新失败，请重试。");
    }
    drawQueue();
  }
  $("queue-refresh").onclick = syncNeedsMe;
  $("queue-pending").onclick = () => { recent = false; drawQueue(); };
  $("queue-recent").onclick = () => { recent = true; drawQueue(); };
  $("queue-tab").onclick = () => showQueue(true);
  $("work-tab").onclick = () => showQueue(false);
  // ── Command palette: everything on this page, by keyboard ────────────────
  const KEY_STORE = "lisa.fleet.paletteKey";
  let paletteKey = localStorage.getItem(KEY_STORE) || "k";
  function setShortcut() { $("commands").textContent = "⌘ / Ctrl " + paletteKey.toUpperCase(); }
  setShortcut();
  $("commands").onclick = openPalette;
  function commands() {
    const run = currentRun();
    const list = [
      [ft("新建任务"), () => changeMode(false)],
      ...(!$("append-mode").disabled && run ? [[ft("追加到原任务"), () => changeMode(true)]] : []),
      [ft("刷新设备"), () => guard(discover)],
      [ft("打开本机设置"), openSetup],
      [ft("查看需要我的事"), () => showQueue(true)],
      ...hosts.map((h) => [ft("切换到 ") + h.name + (h.local ? ft("（本机）") : ""), () => guard(() => { showQueue(false); return choose(h); })]),
      ...(cap ? cap.workspaces.filter((w) => !w.branch && !w.archived).map((w) => [ft("工作区 · ") + w.name, () => { showQueue(false); $("workspace").value = w.id; $("workspace").onchange(); }]) : []),
    ];
    if (run && $("needs-me").hidden) {
      if (run.capabilities?.cancel) list.push([ft("取消当前任务"), () => mutate("/runs/" + run.id + "/cancel", {}, run.workspaceId)]);
      if (!$("files").hidden) list.push([ft("浏览文件"), () => { const d = $("files").querySelector("details"); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } }]);
      if (!$("terminal").hidden) list.push([ft("打开终端"), () => $("terminal").querySelector("button")?.click()]);
      if (!$("preview").hidden) list.push([ft("预览"), () => $("preview").scrollIntoView({ block: "start" })]);
      if (!$("pr").hidden) list.push([ft("拉取请求"), () => $("pr").scrollIntoView({ block: "start" })]);
    }
    list.push([ft("更改命令面板快捷键…"), () => {
      const next = prompt(ft("按 ⌘/Ctrl 加哪个字母打开命令面板？"), paletteKey);
      if (next && /^[a-z]$/i.test(next.trim())) { paletteKey = next.trim().toLowerCase(); localStorage.setItem(KEY_STORE, paletteKey); setShortcut(); notice(ft("命令面板：⌘/Ctrl+") + paletteKey.toUpperCase()); }
    }]);
    return list;
  }
  function openPalette() {
    const dialog = $("palette"), input = $("palette-input"), list = $("palette-list");
    let all = commands(), shown = all, index = 0;
    const draw = () => {
      shown = all.filter(([label]) => label.toLowerCase().includes(input.value.trim().toLowerCase()));
      index = Math.min(index, Math.max(shown.length - 1, 0));
      list.replaceChildren(...shown.map(([label, run], i) => {
        const li = make("li", label);
        li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(i === index));
        li.onclick = () => { dialog.close(); run(); };
        return li;
      }));
    };
    input.value = ""; input.oninput = () => { index = 0; draw(); };
    input.onkeydown = (e) => {
      if (e.key === "ArrowDown") { index = Math.min(index + 1, shown.length - 1); draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { index = Math.max(index - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === "Enter" && shown[index]) { e.preventDefault(); dialog.close(); shown[index][1](); }
    };
    draw(); dialog.showModal(); input.focus();
  }
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === paletteKey && !e.target.closest?.(".xterm")) {
      e.preventDefault();
      if ($("palette").open) $("palette").close(); else openPalette();
    }
  });
  setInterval(() => { if (visible && !document.hidden) syncNeedsMe(); }, 10000);
  const initialRun = new URLSearchParams(location.hash.slice(1)).get("run");
  showQueue(location.hash === "#needs-me" || !!initialRun, false);
  if ($("needs-me").hidden) syncNeedsMe();
  window.parent.postMessage({ type: "lisa-fleet-ready" }, location.origin);
  guard(async () => {
    await discover();
    if (initialRun && !$("needs-me").hidden) await openItem({ source: "fleet", id: initialRun });
  });
})();
