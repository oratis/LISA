/* Offline scenario index. The frame is disposable, only review decisions persist. */
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const icons = {
  W: "M3 5h18v14H3z M3 9h18 M6 7h.1 M9 7h.1",
  M: "M3 4h18v13H3z M8 21h8 M12 17v4",
  I: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2z M10 5h4 M11 19h2",
  F: "M4 6h6v5H4z M14 13h6v5h-6z M7 11v4q0 1 2 1h5 M10 8h5q2 0 2 2v3",
  reset: "M3 11a9 9 0 1 1 1.5 6 M3 5v6h6",
  expand: "M9 3H3v6 M15 3h6v6 M3 15v6h6 M21 15v6h-6",
  moon: "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0",
  yes: "M4 12l5 5L20 6",
  no: "M14 6l4 4 M5 15L17 3l4 4L9 19l-6 2z",
  later: "M8 5v14m8-14v14",
  comment:
    "M21 14a3 3 0 0 1-3 3h-8l-6 4v-5a3 3 0 0 1-1-2V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3z M8 8h8 M8 12h6",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  info: "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M12 11v5 M12 8v.1",
  play: "M6 3v18l14-9z",
};
function ico(i, s = 17) {
  return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[i]}"/></svg>`;
}
const platforms = {
  W: ["Web", "web", "Web 工作台"],
  M: ["Mac", "mac", "Mac 原生窗口"],
  I: ["iOS", "ios", "Lisa Pocket"],
  F: ["Fleet", "fleet", "Web 与 Mac · Fleet"],
};
const items = [
  [
    "W1",
    1,
    "从第一句开始",
    "开场固定介绍工具、知识库和邮箱。不同宿主能做的事有差别。",
    "保留 Lisa 的问候，根据当前位置给出能直接编辑的起步示例。",
    "点一句建议，改写后发送。也可在上方切换日历配置，看建议如何变化。",
    "chat",
    "新会话",
  ],
  [
    "W2",
    0,
    "找回会话上下文",
    "载入失败可能看起来像新会话，快速切换还可能收到上一条会话的响应。",
    "保留目标标题和失败原因，只允许当前会话恢复内容。",
    "重试加载，或切到其他会话再返回。",
    "history",
    "历史加载失败",
  ],
  [
    "W3",
    1,
    "说清连接的下一步",
    "总览的连接动作会把示例填到聊天里，用户仍需完成后续授权。",
    "先看所需范围与将填入的内容，连接后回到原任务。",
    "选择 Google 日历，插入草稿并发送，再选择日历或取消。",
    "connectors",
    "连接器目录",
  ],
  [
    "W4",
    1,
    "把任务设对",
    "四种任务共用英文表单，填写时难以判断哪些字段会生效。",
    "按类型列出必填项，先预览触发时间，再决定是否启用。",
    "切换任务类型，保存草稿后再启用。",
    "tasks",
    "创建任务",
  ],
  [
    "W5",
    0,
    "让任务操作有回执",
    "删除缺少确认，失败与没有运行记录难以分辨。",
    "分开呈现运行错误、产物和操作结果，删除前核对具体任务。",
    "重试运行记录，查看产物，试试暂停或删除。",
    "task-detail",
    "运行记录加载失败",
  ],
  [
    "M1",
    1,
    "选择工作区",
    "首次打开时云端是主要选项，切换前看不清哪些数据会留下。",
    "并列说明两个工作区，切换时交代历史与本机能力的边界。",
    "选择我的 Mac，再从窗口切到云端并返回。",
    "mac-welcome",
    "原生欢迎视图",
  ],
  [
    "M2",
    0,
    "菜单栏状态",
    "服务在线但会话读取失败时，菜单栏也可能看起来一切空闲。",
    "分开显示服务与列表状态，旧数据附上时间，允许主动刷新。",
    "刷新菜单，查看正在运行和等待处理的会话。",
    "mac-menu",
    "原生菜单 · 在线空列表",
  ],
  [
    "M3",
    1,
    "委派前检查",
    "原生弹窗固定列出执行方式。提交后才发现不可用，草稿也已关闭。",
    "先检查终端可用性，启动失败保留草稿，成功后回到助手列表。",
    "检查可用性，选 Codex 试一次启动失败，再换 Lisa 开始任务。",
    "mac-dispatch",
    "原生委派视图",
  ],
  [
    "M4",
    0,
    "核对配对请求",
    "刷新失败时屏幕上仍可能留有可以点击的旧请求。",
    "过期数据暂停授权，重新拉取后核对具体设备和校验码。",
    "重新检查，核对验证码，再允许或忽略。",
    "mac-pairing",
    "原生配对视图",
  ],
  [
    "M5",
    1,
    "房间恢复",
    "独立房间加载失败后缺少恢复入口，重开窗口可能复用原页面。",
    "保留独立窗口，提供重试和回到主窗口的路径。",
    "重试加载，关闭后再从菜单打开。",
    "room",
    "本机 /room 正常画面",
  ],
  [
    "I1",
    1,
    "首次连接少选一次",
    "已选连接 Mac 后，下一屏仍要确认使用位置。",
    "直达扫码与安装帮助，被拒后就地再扫。",
    "选连接我的 Mac，查看指引并试一次重扫。",
    "ios-welcome",
    "模拟器 · 初次打开",
  ],
  [
    "I2",
    1,
    "房间先看待办",
    "房间里的待办排在九宫格与记忆之后，首屏看不到优先事项。",
    "保留房间和入口，把待办及数据是否完整放进首屏。",
    "查看待办列表，体验部分加载失败后重试。",
    "ios-0",
    "模拟器 · 已连接房间",
  ],
  [
    "I3",
    0,
    "切换前保护草稿",
    "切换位置会重建聊天。离开 Mac 前不容易意识到草稿会消失。",
    "切换前交代数据边界，提供保留在原处、放弃和返回的选择。",
    "编辑后点切换并留下，核对原草稿。再试丢弃后切云。",
    "ios-1",
    "模拟器 · 对话入口",
  ],
  [
    "I4",
    0,
    "辨明 Fleet 审批权限",
    "列表把只读和请求已过期都归为只读，用户难判断接下来能做什么。",
    "先显示单项权限，打开完整输入后才可决定。已处理的请求不能再批准。",
    "比较只读与可审任务，核对 Edit 的完整内容。",
    "ios-2",
    "模拟器 · 我的 Mac 入口",
  ],
  [
    "I5",
    1,
    "找回任务与交付物",
    "请求出错也可能显示无任务，筛选无结果和首次使用外观相同。",
    "区分失败、筛选和空列表，恢复后可继续打开产物。",
    "重试、调整筛选，再查看交付物。",
    "ios-0",
    "模拟器 · 房间入口",
  ],
  [
    "F1",
    1,
    "本机也能开始",
    "本机可直接运行，控制中心却把入口命名为「远程 Mac」，并提示连接另一台。",
    "用「Fleet 工作台」区分会话监控与项目执行，先选设备和项目。",
    "比较本机和离线设备，进入 LISA 工作区。",
    "control",
    "控制中心 · 远程 Mac",
  ],
  [
    "F2",
    0,
    "让待办直达原请求",
    "摘要混排完成与失败记录。点 Warden 的链接可能只改网址，页面仍留在控制中心。",
    "按处理状态分组，按来源和对象定位原请求。若已被处理，先更新列表。",
    "打开周报请求并核对状态，返回列表，再切换到最近动态。",
    "needs",
    "待办列表 · 模拟三条记录",
  ],
  [
    "F3",
    0,
    "在上下文中审批",
    "审批以 JSON 呈现，目标、具体改动和可操作范围需要用户自己拼合。",
    "并列显示任务、设备、文件前后差异和完整原文，决定只针对这一次。",
    "展开完整输入，再试拒绝或允许。对照 iOS 的 I4。",
    "approve",
    "相同 Edit 输入 · 模拟任务",
  ],
  [
    "F4",
    0,
    "分开新建与追加",
    "任务等待追加时，从命令面板选「新建任务」只会聚焦原任务输入框。",
    "显式区分新任务与追加，草稿按设备、项目和任务分开保存。",
    "写追加草稿，按 ⌘K 或点新建任务，切回来检查草稿。",
    "follow",
    "命令面板选择新建后的表单",
  ],
].map(([id, p, title, now, change, tryIt, file, caption]) => ({
  id,
  p,
  title,
  now,
  change,
  tryIt,
  file,
  caption,
  k: id[0],
}));
let active,
  dark = false,
  phone = innerWidth < 700,
  implemented = new URLSearchParams(location.search).get("view") === "implemented",
  current = implemented,
  focus = false,
  notes = {},
  memoryOnly = false,
  timer;
const key = "lisa-review-2026-12-13.v1",
  stage = $(".stage"),
  device = $("#device");
try {
  notes = JSON.parse(localStorage.getItem(key)) || {};
} catch {
  memoryOnly = true;
}
function say(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 2600);
}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(notes));
  } catch {
    memoryOnly = true;
    say("浏览器未允许存储，请导出本次记录");
  }
  draw();
}
function count() {
  return items.filter((it) => notes[it.id]?.vote).length;
}
function goto(id) {
  if (location.hash === "#" + id) select();
  else location.hash = id;
}
function pressed(el, v) {
  el.setAttribute("aria-pressed", v);
}
function select() {
  active = items.find((e) => e.id === location.hash.slice(1)) || items[0];
  current = implemented;
  $("#calendar").value = "on";
  draw();
  load();
  $("aside").scrollTop = 0;
}
function draw() {
  const { id, title, k, now, change, tryIt, p } = active;
  const state = notes[id] || {},
    others = items.filter((x) => x.k === k);
  $("nav").innerHTML = Object.entries(platforms)
    .map(
      ([key, [label]]) =>
        `<button data-goto="${key}1" aria-pressed="${key === k}">${ico(key)}${label}</button>`,
    )
    .join("");
  $("#platform").textContent = platforms[k][2];
  $("#list").innerHTML = others
    .map((x) => {
      const v = notes[x.id]?.vote;
      const mark = v
        ? ico({ 确认: "yes", 需调整: "no", 暂缓: "later" }[v], 16)
        : x.p
          ? ""
          : '<span class="urgent">P0</span>';
      return `<button data-goto="${x.id}" aria-pressed="${id === x.id}"><span class="num">${x.id}</span>${x.title}<span title="${v || "待确认"}" class="flag ${v === "确认" ? "good" : v === "需调整" ? "adjust" : ""}">${mark}</span></button>`;
    })
    .join("");
  $("#jump").innerHTML = others
    .map(
      (x) =>
        `<option value="${x.id}" ${x.id === id ? "selected" : ""}>${x.id} · ${x.title}</option>`,
    )
    .join("");
  $("#context").innerHTML =
    `<h3>现状 · P${p}</h3><p>${now}</p><h3>拟议调整</h3><p>${change}</p><h3 class="hint">${ico("play", 14)}试一试</h3><p>${tryIt}</p>`;
  $("#summary b").textContent = count() + " / " + items.length;
  $("#doc").href = platforms[k][1] + ".md";
  $("#topic").textContent = id + " · " + title;
  $("#intro").innerHTML = $("#context").innerHTML + "<p>19 项已确认 · 0.36.0 / Pocket 1.6</p>";
  $("#feedback").innerHTML =
    ico("comment") + '<span class="helpText">' + (state.note ? "已写意见" : "写意见") + "</span>";
  all("[data-v]").forEach((el) => pressed(el, state.vote === el.dataset.v));
  $("#prev").disabled = active === items[0];
  $("#next").innerHTML = active === items.at(-1) ? "汇总" : `<span>下一项</span>${ico("next", 16)}`;
}
function isPhone() {
  return active.k === "I" || (phone && active.k === "W");
}
function resize() {
  if (!active || current) return;
  const ios = active.k === "I",
    small = isPhone(),
    pad = focus ? 4 : innerWidth <= 700 ? 9 : 20;
  let aw = stage.clientWidth - 2 * pad,
    ah = stage.clientHeight - 2 * pad;
  const w = small ? 390 : Math.min(1520, Math.max(1060, aw)),
    h = small ? (ios ? 837 : 790) : Math.min(1010, Math.max(700, ah));
  const scale = Math.min(1, aw / (w + (small ? 20 : 0)), ah / (h + (small ? 20 : 0)));
  Object.assign(device.style, {
    width: w + "px",
    height: h + "px",
    transform: `translate(-50%,-50%) scale(${scale})`,
  });
  stage.classList.toggle("pan", focus && !small && aw < 820);
  $("iframe").style.height = h - (ios ? 47 : 0) + "px";
  $("#size").textContent = w + " × " + h + " · " + Math.round(scale * 100) + "%";
}
function load(reuse = false) {
  const { id, file, k, caption } = active;
  const mobile = isPhone(),
    ios = k === "I";
  $("#calendar").hidden = !["W1", "W3"].includes(id);
  $("#system").hidden = !ios;
  device.className = mobile ? (ios ? "phone ios" : "phone") : "";
  $("#screens").hidden = k !== "W";
  pressed($("#wide"), !mobile);
  pressed($("#narrow"), mobile);
  $("#theme").innerHTML = ico(dark ? "sun" : "moon") + (dark ? "浅色" : "深色");
  $("#theme").title = "切换演示外观";
  stage.classList.toggle("dark", dark && !current);
  pressed($("#implemented"), implemented);
  pressed($("#current"), current && !implemented);
  pressed($("#proposal"), !current);
  $("#tools").hidden = current;
  $("#baseLabel").hidden = !current;
  device.hidden = current;
  $("#baseline").hidden = !current;
  if (current) {
    let src = file;
    let text = caption;
    if (k === "W" && mobile && file === "chat") {
      src = "mobile";
      text = "移动端新会话";
    } else if (file === "chat" && dark) src = "chat-dark";
    if (implemented) {
      const capture = { W: "Chromium", M: "Mac 原生预览", I: "iOS 模拟器", F: "Chromium" };
      text = capture[k] + " · " + active.title;
    }
    $("#baseline").src = implemented ? "implemented/" + id + ".webp" : "current/" + src + ".webp";
    $("#baseline").alt = text;
    $("#baseLabel").textContent = implemented
      ? text + "  ·  示例数据截图"
      : "v0.35.0  ·  " + text + "  ·  静态";
  } else {
    resize();
    if (reuse === true) return;
    let frame = $("iframe"),
      el = document.createElement("iframe");
    el.title = id + " " + active.title;
    const option = $("#calendar").value === "off" ? "calendar=off&" : "";
    el.src = platforms[k][1] + ".html?" + option + "theme=" + (dark ? "dark" : "light") + "#" + id;
    el.style.height = frame.style.height;
    frame.replaceWith(el);
  }
}

function note() {
  $("#noteTitle").textContent = active.id + " · " + active.title;
  $("#comment").value = notes[active.id]?.note || "";
  $("#note").showModal();
  $("#comment").focus();
}
$("#note form").onsubmit = (event) => {
  if (event.submitter?.value === "save") {
    (notes[active.id] ??= {}).note = $("#comment").value.trim();
    persist();
  }
};
function report() {
  $("#progress").textContent = ["确认", "需调整", "暂缓", "待确认"]
    .map((v) => v + " " + items.filter((e) => (notes[e.id]?.vote || "待确认") === v).length)
    .join("　");
  $("#storage").textContent = memoryOnly
    ? "当前仅保存在内存，请及时下载。"
    : "保存在当前浏览器，不自动提交。";
  $("#unseen").disabled = count() === items.length;
  $("#report").value =
    "# LISA 三端设计评审 · v0.35.0 / 275d36ac\n\n" +
    $("#progress").textContent +
    "\n\n" +
    items
      .map((e) => {
        let t = notes[e.id] || {};
        return (
          "- [" +
          (t.vote || "待确认") +
          "] " +
          e.id +
          " " +
          e.title +
          (t.note ? "\n  " + t.note.replaceAll("\n", "\n  ") : "")
        );
      })
      .join("\n");
  $("#record").showModal();
}
$("#unseen").onclick = () => {
  $("#record").close();
  let i = items.indexOf(active) + 1;
  goto([...items.slice(i), ...items.slice(0, i)].find((x) => !notes[x.id]?.vote).id);
};
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#report").value);
    $("#copy").textContent = "已复制";
    setTimeout(() => ($("#copy").textContent = "复制记录"), 1400);
  } catch {
    $("#report").select();
    document.execCommand("copy");
  }
};
$("#save").onclick = () => {
  const a = document.createElement("a");
  a.download = "LISA-UX-review.md";
  a.href = URL.createObjectURL(
    new Blob([$("#report").value], { type: "text/markdown;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
function zoom() {
  focus = !focus;
  document.body.classList.toggle("focus", focus);
  $("#exit").hidden = !focus;
  resize();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && focus) zoom();
});
document.addEventListener("click", (e) => {
  let b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.goto) goto(b.dataset.goto);
  if (b.dataset.v) {
    const t = (notes[active.id] ??= {});
    t.vote = t.vote === b.dataset.v ? "" : b.dataset.v;
    persist();
    if (t.vote === "需调整" && !t.note) note();
  }
});
$("#jump").onchange = (e) => goto(e.target.value);
for (const [el, id] of Object.entries({
  wide: "M",
  narrow: "I",
  prev: "prev",
  reset: "reset",
  info: "info",
  expand: "expand",
}))
  $("#" + el).innerHTML = ico(id);
all("[data-v]").forEach(
  (el, i) => (el.innerHTML = ico(["yes", "no", "later"][i], 16) + el.textContent),
);
$("#info").onclick = () => $("#guide").showModal();
$("#feedback").onclick = note;
$("#summary").onclick = report;
$("#exit").onclick = $("#expand").onclick = zoom;
$("#prev").onclick = () => goto(items[items.indexOf(active) - 1].id);
$("#next").onclick = () => {
  let next = items[items.indexOf(active) + 1];
  if (next) goto(next.id);
  else report();
};
matchMedia("(max-width: 699px)").addEventListener("change", (event) => {
  phone = event.matches;
  if (active.k === "W" && !current) load(true);
});
$("#calendar").onchange = () => load();
$("#reset").onclick = () => {
  $("#calendar").value = "on";
  load();
};
$("#theme").onclick = () => {
  dark = !dark;
  load();
};
$("#wide").onclick = () => {
  phone = false;
  load(true);
};
$("#narrow").onclick = () => {
  phone = true;
  load(true);
};
$("#implemented").onclick = () => {
  implemented = current = true;
  load();
};
$("#current").onclick = () => {
  implemented = false;
  current = true;
  load();
};
$("#proposal").onclick = () => {
  if (current) {
    implemented = current = false;
    load($("iframe").title === active.id + " " + active.title);
  }
};
addEventListener("hashchange", select);
new ResizeObserver(resize).observe(stage);
select();
