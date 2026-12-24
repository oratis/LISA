"use strict";
const $ = (s, root = document) => root.querySelector(s);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const count = (n) => (n == null ? "—" : new Intl.NumberFormat("zh-CN").format(n));
const money = (n) =>
  n == null
    ? "—"
    : "$" +
      (n / 1000000).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const precise = (n) => (n == null ? "—" : "$" + (n / 1000000).toFixed(4));
const time = (v) =>
  v
    ? new Date(v).toLocaleString("zh-CN", {
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
const percent = (n) => (n == null ? "—" : (n * 100).toFixed(1) + "%");
const decimal = (n) => (n == null ? "—" : n.toLocaleString("zh-CN", { maximumFractionDigits: 1 }));
const date = (v) => (v ? new Date(v).toLocaleDateString("zh-CN") : "—");
const icons = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  payments: "M3 5h18v14H3z M3 9h18 M7 15h3",
  usage: "M4 20h16 M7 16V9 M12 16V4 M17 16v-5",
  activity:
    "M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9H13a8.5 8.5 0 0 1 8 8z",
  models: "M12 3l9 5v8l-9 5-9-5V8z M12 12l9-4 M12 12L3 8 M12 12v9",
  features: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  tickets: "M21 15a4 4 0 0 1-4 4H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z M8 8h8 M8 12h5",
  access: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11 M9 12l2 2 4-4",
  audit: "M9 3h6v4H9z M9 5H5v16h14V5h-4 M8 12h8 M8 16h5",
  system: "M4 4h16v12H4z M8 20h8 M12 16v4",
  refresh: "M20 7v5h-5 M4 17v-5h5 M6 7a7 7 0 0 1 12-1l2 3 M4 15l2 3a7 7 0 0 0 12-1",
  export: "M12 3v12 M7 10l5 5 5-5 M5 16v5h14v-5",
  arrow: "M5 12h14 M14 7l5 5-5 5",
  logout: "M9 3H4v18h5 M12 12h9 M16 7l5 5-5 5",
  plus: "M12 5v14 M5 12h14",
};
const icon = (key) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key] || icons.overview}"/></svg>`;
const titles = {
  overview: ["运营总览", "OVERVIEW"],
  users: ["用户管理", "CUSTOMERS"],
  payments: ["交易与额度", "BILLING"],
  usage: ["模型用量", "USAGE ANALYTICS"],
  activity: ["会话与自治", "ACTIVITY"],
  models: ["模型管理", "MODEL CONTROLS"],
  features: ["功能管理", "FEATURE CONTROLS"],
  tickets: ["运营工单", "SUPPORT"],
  access: ["管理员与权限", "ACCESS CONTROL"],
  audit: ["操作审计", "AUDIT LOG"],
  system: ["系统状态", "SYSTEM HEALTH"],
};
const roles = { admin: "管理员", operator: "运营人员", analyst: "数据分析员" };
const featureNames = {
  chat: ["云端对话", "控制新的对话请求，已在执行的对话不受影响。"],
  voice: ["语音转写", "控制语音转写与听写接口。"],
  uploads: ["对话附件", "控制云端对话的图片与文件附件。"],
  gateway: ["托管模型网关", "控制 Mac、CLI 与应用的托管推理请求。"],
  knowledge: ["知识库管理接口", "控制知识库的浏览、搜索、添加和整理接口。"],
  tasks: ["任务管理接口", "控制云端任务接口与下一轮任务扫描；仍受部署配置限制。"],
  reflection: ["反思与后台扫描", "控制手动反思及后台自治扫描（包含定时任务）。"],
  connectors: ["连接器接口", "控制云端连接器管理接口；不会扩展原有能力权限。"],
  checkout: ["网页充值入口", "控制新建 Stripe 收银台，已支付订单和退款照常处理。"],
};
const errors = {
  login_required: "请先登录管理后台。",
  admin_access_required: "此账号没有后台访问权限。",
  invalid_credentials: "登录信息不正确，或账号尚未验证。",
  invalid_code: "验证码不正确或已过期，请重新获取。",
  otp_cooldown: "验证码请求过于频繁，请稍后重试。",
  email_unavailable: "验证码暂时无法发送，请稍后重试。",
  version_conflict: "数据已被其他操作更新。请刷新后重新提交。",
  protected_admin: "不能停用或移除当前管理员及主管理员。",
  forbidden: "你的角色没有此操作权限。",
  data_unavailable: "数据服务暂时不可用，请重试。",
  admin_store_unavailable: "管理数据暂时不可读，请重试。",
  rate_limited: "操作过于频繁，请稍后重试。",
  invalid_origin: "当前来源无法提交，请从正式后台地址重新打开。",
  reason_required: "请填写至少 3 个字的操作原因。",
  invalid_credit: "补偿额度必须为 $0.01–$1,000。",
  self_grant_forbidden: "不能给自己的账号补偿额度。",
  grant_limit_exceeded: "超出你的单笔补偿上限（运营 $50 / 管理员 $1,000）。",
  daily_grant_limit_exceeded: "已达你 24 小时内的补偿总额上限（运营 $200 / 管理员 $5,000）。",
  account_not_found: "未找到该用户。",
  transaction_not_found: "未找到这笔交易。",
  invalid_transaction: "只能标记钱包付款的交易。",
  invalid_field: "请检查填写内容。",
  invalid_ticket: "请检查工单的标题、状态和优先级。",
  admin_store_full: "后台数据容量已满。请先清理用户备注或处理未关闭的工单后再试。",
  ticket_archive_required: "未解决的工单已达 500 条，请先处理部分工单。",
  operations_archive_required: "补偿记录已达容量上限，请联系技术人员处理后继续。",
};
let me,
  data,
  page = titles[location.hash.slice(1)] ? location.hash.slice(1) : "overview";
let chartMetric = "turns";
let days = 30,
  filter = "",
  statusFilter = "all",
  pageNumber = 1,
  loading = false,
  modalSave = null,
  busy = false;
const canWrite = () => me?.role !== "analyst";
const isAdmin = () => me?.role === "admin";
async function api(path, payload) {
  const response = await fetch("/console/api/" + path, {
    credentials: "same-origin",
    cache: "no-store",
    headers: payload ? { "content-type": "application/json", "x-lisa-console": "1" } : {},
    ...(payload ? { method: "POST", body: JSON.stringify(payload) } : {}),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    result = { error: "data_unavailable" };
  }
  if (!response.ok) {
    const e = new Error(errors[result.error] || `操作失败（${result.error || response.status}）`);
    e.code = result.error;
    throw e;
  }
  return result;
}
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("show");
  setTimeout(() => $("#toast").classList.remove("show"), 4500);
}
function tag(text, kind = "") {
  return `<span class="tag ${kind}">${esc(text)}</span>`;
}
function empty(title = "暂无记录", description = "所选时间范围内没有可展示的数据。") {
  return `<div class="empty"><strong>${esc(title)}</strong>${esc(description)}</div>`;
}
function stat(label, value, hint, key = "overview") {
  return `<div class="stat"><div class="stat-label">${label}${icon(key)}</div><div class="stat-number">${value}</div><small>${hint}</small></div>`;
}
function panel(title, sub, content, action = "") {
  return `<section class="panel"><div class="panel-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${action}</div>${content}</section>`;
}
function userName(uid) {
  const u = data.users.find((u) => u.uid === uid);
  return u?.email || uid;
}
function userButton(u) {
  return `<button class="user-link" data-user="${esc(u.uid)}">${esc(u.email || u.uid)}<span class="cell-sub">${esc(u.kind)} · ${esc(u.uid.slice(0, 18))}</span></button>`;
}
function table(headers, rows) {
  return rows.length
    ? `<div class="table-wrap" tabindex="0" role="region" aria-label="可横向滚动的数据表"><table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : empty();
}
function paginated(headers, items, render) {
  const pages = Math.max(1, Math.ceil(items.length / 20));
  pageNumber = Math.min(pageNumber, pages);
  return (
    table(headers, items.slice((pageNumber - 1) * 20, pageNumber * 20).map(render)) +
    `<div class="pagination"><span>共 ${count(items.length)} 条 · 第 ${pageNumber} / ${pages} 页</span><div class="actions"><button class="small" data-page-step="-1" ${pageNumber === 1 ? "disabled" : ""}>上一页</button><button class="small" data-page-step="1" ${pageNumber === pages ? "disabled" : ""}>下一页</button></div></div>`
  );
}
function toolbar(placeholder, options = [], extra = "") {
  return `<div class="table-toolbar"><div class="actions"><label class="sr-only" for="filter">搜索</label><input id="filter" type="search" value="${esc(filter)}" placeholder="${esc(placeholder)}">${options.length ? `<label class="sr-only" for="status-filter">状态筛选</label><select id="status-filter">${options.map(([v, l]) => `<option value="${v}" ${statusFilter === v ? "selected" : ""}>${l}</option>`).join("")}</select>` : ""}</div>${extra}</div>`;
}
function matches(...values) {
  return values.join(" ").toLowerCase().includes(filter.toLowerCase());
}
function exportLink(dataset, label = "导出 CSV") {
  return `<button class="iconbtn" data-export="${dataset}">${icon("export")}${label}</button>`;
}
function shell() {
  const nav = (keys) =>
    keys
      .map(
        (k) =>
          `<a class="nav ${page === k ? "active" : ""}" href="#${k}" ${page === k ? 'aria-current="page"' : ""}>${icon(k)}${titles[k][0]}${page === k ? '<span class="arrow">›</span>' : ""}</a>`,
      )
      .join("");
  $("#root").innerHTML =
    `<div class="layout"><button class="menu-backdrop" data-menu-close aria-label="关闭导航" tabindex="-1"></button><aside id="console-navigation" class="sidebar" aria-label="后台导航"><button class="ghost mobile-close" data-menu-close aria-label="关闭导航">×</button><a class="brand" href="#overview"><img class="mark" src="/console/icon.png" alt=""><span><strong>LISA</strong><small>CONSOLE</small></span></a><div class="workspace"><span class="dot"></span><span>Lisa Cloud</span><span class="tag outline">${esc(me.environment)}</span></div><nav class="nav-scroll"><div class="nav-group">业务运营</div>${nav(["overview", "users", "payments", "usage", "activity"])}<div class="nav-group">管理中心</div>${nav(["models", "features", "tickets", "access", "audit", "system"])}</nav><div class="side-bottom"><a href="https://meetlisa.ai" target="_blank" rel="noopener">${icon("arrow")}访问 Lisa 官网</a><div class="account"><span class="avatar">${esc(me.email[0].toUpperCase())}</span><div class="account-info"><span title="${esc(me.email)}">${esc(me.email)}</span><small>${roles[me.role]}</small></div><button class="ghost logout" data-logout aria-label="退出登录">${icon("logout")}</button></div></div></aside><div class="content"><header class="topbar"><div class="breadcrumb"><button class="mobile-menu" data-menu aria-label="展开或关闭导航" aria-controls="console-navigation" aria-expanded="false">☰</button>工作空间<span>/</span><strong>${titles[page][0]}</strong></div><div class="top-status"><span class="dot"></span><span>运营工作空间</span>${themePicker()}</div></header><main id="main" tabindex="-1"></main></div></div>`;
  render();
}
function render() {
  if (!data) {
    $("#main").innerHTML = '<div class="empty">正在读取运营数据…</div>';
    return;
  }
  const descriptions = {
    overview: "掌握 Lisa 的增长、使用与运营状态。",
    users: "查看账户、用量与余额，处理用户运营事项。",
    payments: "查询充值入账、测试交易、赠送额度与退款状态。",
    usage: "追踪真实模型调用、Token 使用和账面消耗。",
    activity: "查看云端会话规模与后台自治结果。",
    models: "查看模型价格与使用情况，控制新的模型调用。",
    features: "统一管理云端功能的运营开关。",
    tickets: "记录并跟进账号、计费和产品问题。",
    access: "按职责分配权限，每次访问均由服务端校验。",
    audit: "追溯登录、导出与所有后台变更。",
    system: "查看服务配置、集成状态与数据覆盖范围。",
  };
  const dataset = {
    overview: "daily",
    users: "users",
    payments: "payments",
    usage: "usage",
    audit: "audit",
  }[page];
  $("#main").innerHTML =
    `<div class="page-head"><div><p class="eyebrow">${titles[page][1]}</p><h1>${titles[page][0]}</h1><p class="subtitle">${descriptions[page]}</p></div><div class="actions"><label class="sr-only" for="days">时间范围</label><select id="days" ${loading ? "disabled" : ""}>${[7, 30, 90].map((n) => `<option value="${n}" ${n === days ? "selected" : ""}>最近 ${n} 天</option>`).join("")}</select><button class="iconbtn" data-refresh ${loading ? "disabled" : ""}>${icon("refresh")}${loading ? "刷新中" : "刷新"}</button>${dataset ? exportLink(dataset) : ""}</div></div>${data.warnings.length ? `<div class="notice">数据覆盖提醒：${esc(data.warnings.join("；"))}</div>` : ""}${data.settings.paused ? '<div class="notice error">云端推理已暂停。管理员可前往「功能管理」恢复。</div>' : ""}<div id="page-content">${views[page]()}</div><footer><span>更新于 ${time(data.generatedAt)} · 按 UTC 日聚合，时间显示使用浏览器时区</span><span>LISA CONSOLE · 所有金额为 USD</span></footer>`;
}
function themePicker() {
  const current = document.documentElement.dataset.preference || "system";
  return `<label class="theme-control"><span class="sr-only">外观</span><select class="theme-picker" data-theme-picker>${[
    ["system", "跟随系统"],
    ["light", "浅色"],
    ["dark", "深色"],
  ]
    .map(([v, l]) => `<option value="${v}" ${v === current ? "selected" : ""}>${l}</option>`)
    .join("")}</select></label>`;
}
const chartMetrics = {
  turns: ["计量调用", "次"],
  active: ["活跃用户", "人"],
  registrations: ["新增用户", "人"],
  tokens: ["Token 用量", "Tokens"],
  faceMicroUSD: ["账面消耗", "USD"],
  creditMicroUSD: ["充值入账", "USD"],
};
function delta(key) {
  const before = data.comparison.summary[key],
    current = data.summary[key];
  const label =
    before === 0
      ? current === 0
        ? "持平"
        : "前期为 0"
      : `${current > before ? "+" : ""}${(((current - before) / before) * 100).toFixed(1)}%`;
  return `<span class="delta">${label}</span> <span class="delta-note">较前 ${days} 天同一时刻</span>`;
}
function chart() {
  const points = data.daily,
    key = chartMetric,
    [label, unit] = chartMetrics[key];
  const isMoney = key.endsWith("MicroUSD");
  const format = (value) =>
    isMoney ? (value < 10000 && value > 0 ? precise(value) : money(value)) : count(value);
  const peak = Math.max(...points.map((d) => d[key]), 0);
  const maximum = isMoney
      ? peak === 0
        ? 30000
        : Math.max(peak, 300)
      : Math.ceil(Math.max(peak, 1) / 3) * 3,
    w = 660,
    baseline = 178,
    top = 22;
  const coords = points.map((d, i) => [
    70 + (i * (w - 90)) / Math.max(1, points.length - 1),
    top + (1 - d[key] / maximum) * (baseline - top),
  ]);
  const line = coords
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");
  const grid = [0, 1, 2, 3]
    .map((i) => {
      const y = top + (i * (baseline - top)) / 3;
      return `<line class="chart-grid" x1="70" x2="640" y1="${y}" y2="${y}"/><text x="60" y="${y + 4}" text-anchor="end">${isMoney ? format(maximum * (1 - i / 3)) : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(maximum * (1 - i / 3))}</text>`;
    })
    .join("");
  const labels = [0, Math.floor((points.length - 1) / 2), points.length - 1]
    .map(
      (i) =>
        `<text x="${coords[i][0]}" y="207" text-anchor="middle">${points[i].day.slice(5).replace("-", "/")}</text>`,
    )
    .join("");
  return `<svg class="chart" viewBox="0 0 660 224" role="img" aria-label="最近 ${days} 天每日${label}趋势。完整数值见下方每日数据明细。"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop class="chart-area-stop" offset="0%" stop-opacity=".22"/><stop class="chart-area-stop" offset="100%" stop-opacity="0"/></linearGradient></defs>${grid}<path d="${line} L${coords.at(-1)[0]} ${baseline} L70 ${baseline} Z" fill="url(#area)"/><path class="chart-line" d="${line}"/>${labels}${coords.map((p, i) => `<circle class="chart-point" cx="${p[0]}" cy="${p[1]}" r="3"><title>${points[i].day} · ${label} ${format(points[i][key])} ${unit}</title></circle>`).join("")}</svg>`;
}
function trendPanel() {
  return `<section class="panel chart-panel"><div class="panel-head"><div><h2>增长与使用趋势</h2><p>最近 ${days} 天 · 按 UTC 日聚合</p></div><label><span class="sr-only">趋势指标</span><select id="chart-metric" class="chart-select">${Object.entries(
    chartMetrics,
  )
    .map(
      ([key, [label]]) =>
        `<option value="${key}" ${chartMetric === key ? "selected" : ""}>${label}</option>`,
    )
    .join(
      "",
    )}</select></label></div><div id="trend-chart">${chart()}</div><div class="chart-foot"><span><strong class="chart-number">${count(data.summary.registrations)}</strong>期间新增用户</span><span><strong class="chart-number">${money(data.summary.creditMicroUSD)}</strong>正式充值额度面值</span></div></section>`;
}
function tokenBars() {
  const t = data.analytics.tokens,
    total = data.summary.tokens;
  if (!total) return empty("暂无 Token 用量", "文本模型调用后将展示输入、输出与缓存构成。");
  return `<div class="panel-body distribution">${[
    ["input", "输入 Token"],
    ["output", "输出 Token"],
    ["cacheRead", "缓存读取"],
    ["cacheWrite", "缓存写入"],
  ]
    .map(
      ([key, label]) =>
        `<div class="distribution-row"><div class="source-label"><span>${label}</span><span class="num">${count(t[key])} <small class="muted">${percent(t[key] / total)}</small></span></div><svg viewBox="0 0 300 6" preserveAspectRatio="none" aria-hidden="true"><rect class="bar-track" width="300" height="6" rx="3"/><rect class="bar-fill" width="${(t[key] / total) * 300}" height="6" rx="3"/></svg></div>`,
    )
    .join("")}</div>`;
}
function dailyReport() {
  return `<details class="panel daily-report"><summary>每日数据明细<span>查看完整趋势数据，也可通过页面顶部导出 CSV</span></summary>${table(
    [
      "日期 · UTC",
      "新增用户",
      "活跃用户",
      "计量调用",
      "Tokens",
      "账面消耗",
      "充值面值",
      "充值用户",
      "自治运行 / 异常",
    ],
    data.daily
      .slice()
      .reverse()
      .map((d) => [
        esc(d.day),
        count(d.registrations),
        count(d.active),
        count(d.turns),
        count(d.tokens),
        precise(d.faceMicroUSD),
        money(d.creditMicroUSD),
        count(d.paidUsers),
        `${count(d.autonomyRuns)} / ${count(d.autonomyErrors)}`,
      ]),
  )}</details>`;
}
function healthRows(rows) {
  return `<div class="panel-body">${rows.map(([a, b]) => `<div class="health-row"><span class="muted">${a}</span><span>${b}</span></div>`).join("")}</div>`;
}
function sourceBars() {
  const sources = data.sources.slice().sort((a, b) => b.turns - a.turns),
    total = Math.max(1, data.summary.turns);
  const names = {
    chat: "云端对话",
    gw: "托管推理",
    reflect: "反思",
    birth: "首次初始化",
    task: "后台任务",
    voice_transcription: "语音转写",
    voice_transcribe: "语音转写",
    voice_dictation: "语音听写",
  };
  return sources.length
    ? `<div class="panel-body">${sources
        .slice(0, 6)
        .map(
          (s) =>
            `<div class="source-row"><div class="source-label"><span>${esc(names[s.source] || s.source)}</span><span class="muted num">${count(s.turns)} <small>次</small></span></div><svg viewBox="0 0 300 5" preserveAspectRatio="none" aria-hidden="true"><rect width="300" height="5" rx="2" class="bar-track"/><rect width="${Math.max(2, (s.turns / total) * 300)}" height="5" rx="2" class="bar-fill"/></svg></div>`,
        )
        .join("")}<p class="note">按服务端计量来源归类，包含模型与语音调用。</p></div>`
    : empty("等待首次调用", "用户开始使用后，这里将展示功能使用分布。");
}
const views = {
  overview() {
    const s = data.summary,
      a = data.analytics,
      e = a.engagement,
      b = a.billing;
    return `<div class="stats">${stat("累计用户", count(s.users), `期间新增 ${count(s.registrations)} · ${delta("registrations")}`, "users")}${stat("期间活跃用户", count(s.active), delta("active"), "activity")}${stat("计量调用", count(s.turns), delta("turns"), "usage")}${stat("账面消耗", money(s.faceMicroUSD), delta("faceMicroUSD"), "payments")}</div>
      <div class="grid-main">${trendPanel()}${panel(
        "运营状态",
        "当前云端服务",
        healthRows([
          [
            "推理服务",
            data.settings.paused || data.system.billingKill ? tag("已暂停", "warn") : tag("运行中"),
          ],
          ["默认模型", `<span class="mono">${esc(data.system.model)}</span>`],
          ["期间充值用户", `${count(s.paidUsers)} 人`],
          ["待处理工单", `${data.tickets.filter((t) => t.status !== "resolved").length} 条`],
          ["暂停账户", `${s.suspended} 人`],
        ]),
        '<a class="muted" href="#system">系统状态 ↗</a>',
      )}</div>
      <div class="section-heading"><h2>用户参与与使用深度</h2><p>活跃以产生计量调用为准</p></div>
      <div class="stats">${stat("今日活跃 · DAU", count(e.activeToday), "UTC 今日 00:00 至今", "users")}${stat("近 7 天活跃 · WAU", count(e.active7Days), "含今日 · 独立用户去重", "activity")}${stat("近 30 天活跃 · MAU", count(e.active30Days), "含今日 · 独立用户去重", "activity")}${stat("人均调用", decimal(e.turnsPerActiveUser), `所选 ${days} 天 · 调用 / 活跃用户`, "usage")}</div>
      <div class="analytics-grid">${panel(
        "参与概况",
        `所选 ${days} 天`,
        healthRows([
          ["跨日活跃用户", `${count(e.repeatActiveUsers)} 人`],
          ["跨日活跃占比", percent(e.repeatActiveRate)],
          ["新增且已使用", `${count(e.newActiveUsers)} 人`],
          ["单次平均消耗", precise(b.costPerTurnMicroUSD)],
        ]),
      )}${panel("Token 构成", `${count(s.tokens)} Tokens · 输入、输出及缓存`, tokenBars())}${panel("功能使用分布", "按计量来源归类", sourceBars())}</div>
      <p class="metric-note">跨日活跃指所选期间至少 2 个 UTC 日有调用，不等同于次日留存。DAU / WAU / MAU 使用固定窗口，不受顶部期间切换影响。环比对齐前期相同时刻，今日数据尚未结束。</p>
      <div class="tables-grid">${panel(
        "最近注册",
        "从账户目录读取",
        table(
          ["用户", "注册时间", "状态"],
          data.users
            .slice()
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 5)
            .map((u) => [
              userButton(u),
              date(u.createdAt),
              u.suspended
                ? tag("已暂停", "red")
                : tag(u.verified ? "已验证" : "待验证", u.verified ? "" : "warn"),
            ]),
        ),
        '<a class="muted" href="#users">全部用户 ↗</a>',
      )}${panel(
        "自治运行概况",
        "全部已读取记录 · 所选期间",
        healthRows([
          ["运行总数", count(a.autonomy.runs)],
          ["正常完成 / 无更新", `${count(a.autonomy.done)} / ${count(a.autonomy.noUpdate)}`],
          ["被阻止 / 异常", `${count(a.autonomy.blocked)} / ${count(a.autonomy.error)}`],
          ["正常运行占比", percent(a.autonomy.healthyRate)],
        ]),
        '<a class="muted" href="#activity">查看明细 ↗</a>',
      )}</div>${dailyReport()}`;
  },
  users() {
    const users = data.users.filter(
      (u) =>
        matches(u.email, u.uid, u.kind) &&
        (statusFilter === "all" ||
          (statusFilter === "suspended"
            ? u.suspended
            : statusFilter === "active"
              ? !u.suspended
              : !u.verified)),
    );
    return `<div class="stats">${stat("已读取账户", count(data.analytics.accounts.scanned), `账户目录共 ${count(data.summary.users)} 位`, "users")}${stat("已验证账户", count(data.analytics.accounts.verified), "当前已读取账户", "access")}${stat("期间新增", count(data.summary.registrations), delta("registrations"), "plus")}${stat("新增且已使用", count(data.analytics.engagement.newActiveUsers), "期间注册且产生计量调用", "activity")}</div><section class="panel">${toolbar(
      "搜索邮箱或用户 ID",
      [
        ["all", "全部账户"],
        ["active", "正常账户"],
        ["suspended", "已暂停"],
        ["unverified", "待验证"],
      ],
    )}${paginated(["用户", "账户状态", "等级 / 角色", "付费余额", "期间调用", "最近使用", "操作"], users, (u) => [userButton(u), u.suspended ? tag("已暂停", "red") : tag(u.verified ? "已验证" : "待验证", u.verified ? "" : "warn"), `${esc(u.tier || "—")}${u.role ? `<span class="cell-sub">${roles[u.role]}</span>` : ""}`, money(u.paidMicroUSD), count(u.turns), time(u.lastActiveAt), `<button class="small" data-user="${esc(u.uid)}">查看详情</button>`])}</section><p class="note">活跃以实际计量调用为准；登录时间单独保留。余额来自账户账本，暂停账户会阻止后续登录会话访问。</p>`;
  },
  payments() {
    const p = data.payments.filter(
      (p) =>
        matches(p.transactionId, userName(p.uid), p.productId) &&
        (statusFilter === "all" || p.channel === statusFilter),
    );
    const names = {
      apple: "Apple IAP",
      stripe: "Stripe",
      wallet: "钱包 · X Layer",
      grant: "运营赠送",
      sandbox: "沙盒测试",
      other: "其他 / 历史",
    };
    const statuses = {
      credited: "已入账",
      pending: "入账中",
      refunded: "已退款",
      refund_pending: "退款处理中",
    };
    const methods = { card: "银行卡", stablecoin: "稳定币", other: "其他方式" };
    const paidWith = (t) =>
      t.method
        ? `<span class="cell-sub">${esc([methods[t.method] || t.method, (t.token || "").toUpperCase(), t.network].filter(Boolean).join(" · "))}</span>`
        : "";
    return `<div class="stats">${stat("正式充值入账", money(data.summary.creditMicroUSD), "Apple 正式、Stripe 与钱包 · 额度面值", "payments")}${stat("充值用户", count(data.summary.paidUsers), `最近 ${days} 天独立充值用户`, "users")}${stat("运营赠送", money(data.summary.grantMicroUSD), "独立记账，不计入正式充值", "plus")}${stat("退款记录", count(data.analytics.billing.refundedTransactions), "所选期间创建的正式交易", "audit")}</div><div class="stats">${stat("正式入账笔数", count(data.analytics.billing.creditedTransactions), "Apple 正式、Stripe 与钱包 · 当前状态已入账", "payments")}${stat("平均每笔充值", money(data.analytics.billing.averageCreditMicroUSD), "正式入账面值 / 入账笔数", "payments")}${stat("人均充值额度", money(data.analytics.billing.creditPerPayerMicroUSD), "正式入账面值 / 独立充值用户", "users")}${stat("待处理交易", count(data.analytics.billing.pendingTransactions), "正式交易入账中或退款处理中", "audit")}</div><div class="section-grid">${panel(
      "正式支付渠道",
      "当前已入账交易",
      table(
        ["渠道", "笔数", "额度面值"],
        data.analytics.billing.channels.map((c) => [
          names[c.channel] || c.channel,
          count(c.transactions),
          money(c.creditMicroUSD),
        ]),
      ),
    )}${panel(
      "退款概况",
      "按所选期间创建的正式交易统计",
      healthRows([
        ["已退款笔数", count(data.analytics.billing.refundedTransactions)],
        ["已退款额度面值", money(data.analytics.billing.refundedMicroUSD)],
      ]),
    )}</div><br><div class="notice">充值入账是额度面值，包含礼包奖励；不等于实收收入。净收入、平台手续费与税费请以支付平台结算报表为准。</div><section class="panel">${toolbar(
      "搜索交易 ID、邮箱或商品",
      [
        ["all", "全部渠道"],
        ["apple", "Apple IAP"],
        ["stripe", "Stripe"],
        ["wallet", "钱包 · X Layer"],
        ["grant", "运营赠送"],
        ["sandbox", "沙盒测试"],
        ["other", "其他 / 历史"],
      ],
    )}${paginated(["交易 / 商品", "用户", "渠道", "入账面值", "状态", "时间"], p, (t) => [`<span class="mono">${esc(t.transactionId)}</span><span class="cell-sub">${esc(t.productId)}</span>`, esc(userName(t.uid)), tag(names[t.channel], t.channel === "sandbox" ? "warn" : t.channel === "grant" ? "gray" : "") + paidWith(t), money(t.microUSD), tag(statuses[t.status] || t.status, t.status === "refunded" ? "gray" : t.status !== "credited" ? "warn" : "") + (t.refundState === "failed" ? tag("退款失败", "warn") : "") + (isAdmin() && t.channel === "wallet" && ["credited", "refund_pending"].includes(t.status) ? `<button type="button" data-wallet-refund="${esc(t.transactionId)}">标记已退款</button>` : ""), time(t.at)])}</section><p class="note">需要为用户补偿额度时，请进入「用户管理 → 用户详情 → 补偿额度」。Apple 与 Stripe 的退款由支付平台处理并自动同步；钱包付款要先从收款钱包原路退回，再点「标记已退款」扣回额度。</p>`;
  },
  usage() {
    const usage = data.usage.filter((u) => matches(u.model, u.source, userName(u.uid)));
    return `<div class="stats">${stat("计量调用", count(data.summary.turns), "包含文本与语音计量", "usage")}${stat("Token 总量", count(data.summary.tokens), "输入、输出及缓存 Token", "models")}${stat("账面消耗", money(data.summary.faceMicroUSD), "保留调用时的实际计量价格", "payments")}${stat("活跃模型", count(data.models.filter((m) => m.turns > 0).length), "所选期间有调用的模型", "models")}</div><div class="stats">${stat("缓存读取占比", percent(data.analytics.tokens.cacheReadRate), "缓存读取 / 全部输入（含缓存写入）", "models")}${stat("单次平均消耗", precise(data.analytics.billing.costPerTurnMicroUSD), "账面消耗 / 计量调用", "payments")}${stat("语音调用", count(data.analytics.media.operations), "转写与听写操作", "activity")}${stat("语音时长", decimal(data.analytics.media.durationMs / 60000) + " 分钟", "音频内容时长，不是响应延迟", "activity")}</div><div class="grid-main">${panel(
      "模型消耗",
      "按使用记录统计",
      table(
        ["模型", "调用", "Tokens", "账面消耗"],
        data.models
          .filter((m) => m.turns > 0)
          .sort((a, b) => b.faceMicroUSD - a.faceMicroUSD)
          .map((m) => [esc(m.model), count(m.turns), count(m.tokens), precise(m.faceMicroUSD)]),
      ),
    )}${panel("调用来源", "功能使用情况", sourceBars())}</div><section class="panel">${toolbar("搜索模型、来源或用户")}${data.usageTruncated ? '<div class="notice">明细显示最近 1,000 条，顶部汇总使用读取到的全部记录。</div>' : ""}${paginated(["时间", "用户", "模型 / 来源", "输入 / 输出", "音频时长", "账面消耗"], usage, (u) => [time(u.at), esc(userName(u.uid)), `${esc(u.model)}<span class="cell-sub">${esc(u.source)}</span>`, `${count(u.inputTokens)} / ${count(u.outputTokens)}`, u.durationMs ? `${(u.durationMs / 1000).toFixed(1)}s` : "—", precise(u.faceMicroUSD)])}</section>`;
  },
  activity() {
    const users = data.users.filter((u) => matches(u.email, u.uid));
    return `<div class="stats">${stat("云端会话", count(data.summary.sessions), "当前存储中的会话文件总数", "activity")}${stat("任务记录", count(data.summary.tasks), "当前存储中的任务总数", "audit")}${stat("自治运行", count(data.analytics.autonomy.runs), `最近 ${days} 天 · 全部已读取记录`, "usage")}${stat("异常运行", count(data.analytics.autonomy.error), "自治运行结果为 error", "system")}</div><section class="panel">${toolbar("搜索用户邮箱或 ID")}${paginated(["用户", "会话", "知识来源", "任务", "期间调用", "最近使用"], users, (u) => [userButton(u), count(u.sessions), count(u.knowledge), count(u.tasks), count(u.turns), time(u.lastActiveAt)])}</section><div class="note">这里只读取会话数量、计量信息与自治结果，不展示用户的对话正文、知识库内容或记忆。</div><br>${panel(
      "近期自治运行",
      data.autonomyTruncated
        ? "明细仅显示最近 1,000 条，汇总包含全部已读取记录"
        : "任务内容与私人笔记不会展示",
      table(
        ["用户", "类型", "结果", "耗时", "时间"],
        data.autonomy
          .slice(0, 30)
          .map((r) => [
            esc(userName(r.uid)),
            esc(r.kind),
            tag(r.outcome, r.outcome === "error" ? "red" : r.outcome === "blocked" ? "warn" : ""),
            `${(r.durationMs / 1000).toFixed(1)}s`,
            time(r.at),
          ]),
      ),
    )}`;
  },
  models() {
    return `<div class="notice">下架模型会拒绝新的推理请求，不改变正在执行的调用。价格表与默认模型随服务版本发布，后台展示其当前生效值。</div><section class="panel">${table(
      ["模型", "状态", "输入 / 百万 Tokens", "输出 / 百万 Tokens", "期间消耗", "操作"],
      data.models.map((m) => [
        `<span class="mono">${esc(m.model)}</span>${m.current ? '<span class="cell-sub">当前默认模型</span>' : ""}`,
        tag(m.disabled ? "已下架" : "允许调用", m.disabled ? "warn" : ""),
        m.price ? money(m.price.inPerM) : "未配置",
        m.price ? money(m.price.outPerM) : "未配置",
        precise(m.faceMicroUSD),
        `<button class="small" data-model="${esc(m.model)}" ${!isAdmin() ? "disabled" : ""}>${m.disabled ? "恢复调用" : "下架模型"}</button>`,
      ]),
    )}</section><p class="note">列表包含默认模型、所选期间使用过的模型及已下架模型。价格版本 v${data.system.pricesVersion}，展示的是 Lisa 账面价格；缓存和长上下文按各自费率计量。</p><br>${panel("管理其他模型", "输入完整模型 ID，对尚未使用的模型设置调用限制", `<div class="panel-body"><form id="model-form" class="actions"><label class="sr-only" for="model-name">模型 ID</label><input id="model-name" name="model" placeholder="例如 gemini-2.5-flash" required maxlength="120"><button ${!isAdmin() ? "disabled" : ""}>设置调用限制</button></form></div>`)}`;
  },
  features() {
    return `<form id="features-form"><section class="panel"><div class="feature"><div><h3>暂停全部计量推理</h3><p>暂停新的云端模型与语音调用，账户查询、充值回调和后台仍可使用。</p></div><label class="check"><span class="sr-only">暂停全部计量推理</span><input type="checkbox" name="paused" ${data.settings.paused ? "checked" : ""} ${!isAdmin() ? "disabled" : ""}></label></div>${Object.entries(
      featureNames,
    )
      .map(
        ([key, [name, description]]) =>
          `<div class="feature"><div><h3>${name}</h3><p>${description}</p></div><label class="check"><span class="sr-only">启用${name}</span><input type="checkbox" name="${key}" ${data.settings.features[key] ? "checked" : ""} ${!isAdmin() ? "disabled" : ""}></label></div>`,
      )
      .join(
        "",
      )}<div class="form-footer"><label class="sr-only" for="settings-reason">变更原因</label><input id="settings-reason" name="reason" placeholder="填写本次变更原因（必填）" minlength="3" maxlength="500" required><button class="primary" ${!isAdmin() ? "disabled" : ""}>保存功能配置</button></div></section></form><p class="note">开关在下一次请求时由服务端执行，并记录配置变更前后值。开启开关不会启用部署中未配置的功能。</p>`;
  },
  tickets() {
    const status = { open: "待处理", in_progress: "处理中", resolved: "已解决" },
      priority = { normal: "普通", high: "高", urgent: "紧急" };
    const items = data.tickets
      .filter(
        (t) =>
          matches(t.title, t.note, t.assignee, userName(t.uid)) &&
          (statusFilter === "all" || t.status === statusFilter),
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return `<section class="panel">${toolbar(
      "搜索标题、负责人或用户",
      [
        ["all", "全部状态"],
        ["open", "待处理"],
        ["in_progress", "处理中"],
        ["resolved", "已解决"],
      ],
      `<button class="primary iconbtn" data-ticket="new" ${!canWrite() ? "disabled" : ""}>${icon("plus")}新建工单</button>`,
    )}${paginated(["工单", "关联用户", "优先级", "状态", "负责人", "更新时间", "操作"], items, (t) => [esc(t.title), esc(t.uid ? userName(t.uid) : "—"), tag(priority[t.priority], t.priority === "urgent" ? "red" : t.priority === "high" ? "warn" : "gray"), tag(status[t.status], t.status === "open" ? "warn" : ""), esc(t.assignee || "待分配"), time(t.updatedAt), `<button class="small" data-ticket="${esc(t.id)}">查看</button>`])}</section><p class="note">工单为内部运营记录；不会自动向用户发送邮件或通知。</p>`;
  },
  access() {
    const all = new Map(Object.entries(data.roles));
    me.owners.forEach((e) => all.set(e, "admin"));
    return `<div class="section-grid">${[
      ["admin", "可管理用户、额度、功能、模型、人员权限与全部运营数据。"],
      ["operator", "可查询数据、处理普通用户、记录工单和发放补偿额度。"],
      ["analyst", "仅可查看和导出运营数据，不能修改账户或配置。"],
    ]
      .map(
        ([r, desc]) =>
          `<section class="panel module-card"><h3>${roles[r]}</h3><p>${desc}</p>${tag(r)}</section>`,
      )
      .join(
        "",
      )}</div><br><section class="panel"><div class="panel-head"><div><h2>后台成员</h2><p>邮箱所有权验证后生效</p></div><button class="primary iconbtn" data-role="new" ${!isAdmin() ? "disabled" : ""}>${icon("plus")}添加成员</button></div>${table(
      ["邮箱", "角色", "状态", "操作"],
      [...all].map(([email, role]) => [
        esc(email),
        tag(roles[role]),
        me.owners.includes(email) ? tag("主管理员", "gray") : tag("已授权"),
        me.owners.includes(email)
          ? '<span class="muted">受保护</span>'
          : `<button class="small" data-role="${esc(email)}" ${!isAdmin() ? "disabled" : ""}>编辑权限</button>`,
      ]),
    )}</section>`;
  },
  audit() {
    const entries = data.audit.filter((a) => matches(a.actor, a.action, a.target, a.reason));
    return `<section class="panel">${toolbar("搜索操作人、动作、对象或原因")}${paginated(["时间", "操作人", "动作", "对象", "原因", "详情"], entries, (a) => [time(a.at), esc(a.actor), tag(a.action, "gray"), `<span class="mono">${esc(a.target)}</span>`, esc(a.reason), `<button class="small" data-audit="${esc(a.id)}">查看</button>`])}</section><p class="note">配置变更与审计一同持久化。额度操作记录申请与完成状态，并以唯一操作 ID 防止重复入账。</p>`;
  },
  system() {
    const s = data.system,
      q = s.quota;
    return `<div class="section-grid">${panel(
      "运行环境",
      "当前服务实例",
      healthRows([
        ["服务版本", esc(s.version)],
        ["发布版本", `<span class="mono">${esc(s.revision)}</span>`],
        [
          "实例运行时间",
          `${Math.floor(s.uptimeSeconds / 3600)}h ${Math.floor(s.uptimeSeconds / 60) % 60}m`,
        ],
        ["数据存储", esc(s.storage)],
        ["模型价格版本", `v${s.pricesVersion}`],
      ]),
    )}${panel(
      "服务集成",
      "仅展示配置状态，不显示凭据",
      healthRows([
        ["邮箱验证码", tag(s.email ? "已配置" : "未配置", s.email ? "" : "warn")],
        ["Google 登录", tag(s.google ? "已配置" : "未配置", s.google ? "" : "gray")],
        ["Apple 登录", tag(s.apple ? "已配置" : "未配置", s.apple ? "" : "gray")],
        ["Stripe 支付", tag(s.stripe ? "已配置" : "未配置", s.stripe ? "" : "warn")],
        [
          "Stripe 稳定币",
          tag(s.stripeStablecoin ? "已开启" : "未开启", s.stripeStablecoin ? "" : "gray"),
        ],
        ["模型供应商", esc(s.providers.join(" / ") || "未配置")],
      ]),
    )}${panel(
      "额度与成本控制",
      "当前服务版本生效的规则",
      healthRows([
        ["全局日消耗上限", `$${count(s.dailyCapUSD)}`],
        ["每用户速率上限", `${s.rpm} 次 / 分钟`],
        ["免费额度周期", `${q.windowHours} 小时`],
        ["已验证 / 未验证额度", `${money(q.verified)} / ${money(q.unverified)}`],
        ["Tier 1 / Tier 2", `${money(q.tier1)} / ${money(q.tier2)}`],
        ["欢迎额度", money(q.signup)],
        ["环境紧急开关", tag(s.billingKill ? "已暂停" : "正常", s.billingKill ? "red" : "")],
      ]),
    )}${panel(
      "数据与能力边界",
      "当前后台覆盖范围",
      `<div class="panel-body"><p class="note">业务数据来自 Lisa Cloud 的账户、交易与计量记录。用户 Mac 上的本地会话与使用不会自动上传，因此不计入本站运营数据。</p><p class="note">用量日志每账户保留最近 5,000 条。超出保留范围或读取异常会显示提醒。活跃用户指期间产生计量调用的用户，未把单纯登录计为活跃。</p><p class="note">现金收入、广告转化与 App Store 下载量尚未接入。本后台不会用模拟数据补齐这些指标。</p>${healthRows(
        [
          ["云端任务", tag(s.cloudTasks ? "已配置" : "部署未启用", s.cloudTasks ? "" : "gray")],
          ["Mac 远程连接", tag(s.relay ? "已配置" : "部署未启用", s.relay ? "" : "gray")],
        ],
      )}</div>`,
    )}</div>`;
  },
};

function showDialog(title, content, onSave = null) {
  modalSave = onSave;
  const dialog = $("#dialog");
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="ghost" data-close aria-label="关闭">✕</button></div><form id="dialog-form"><div class="dialog-body">${content}<div class="inline-error" id="dialog-error" role="alert"></div>${onSave ? '<div class="dialog-actions"><button class="primary" id="dialog-save">确认保存</button><button type="button" data-close>取消</button></div>' : ""}</div></form>`;
  if (!dialog.open) dialog.showModal();
}
const reasonField = () =>
  '<label>操作原因<textarea name="reason" required minlength="3" maxlength="500" placeholder="说明变更原因，记录将保留在操作审计中"></textarea></label>';
function userDialog(uid) {
  const u = data.users.find((u) => u.uid === uid);
  if (!u) return;
  showDialog(
    "用户详情",
    `<p class="subtitle break">${esc(u.email || u.uid)}</p><div class="detail-grid">${[
      ["用户 ID", u.uid],
      ["注册方式", u.kind],
      ["注册时间", time(u.createdAt)],
      ["最近登录", time(u.lastLoginAt)],
      ["付费余额", money(u.paidMicroUSD)],
      ["期间消耗", precise(u.faceMicroUSD)],
    ]
      .map(([l, v]) => `<div class="break"><small>${l}</small>${esc(v)}</div>`)
      .join(
        "",
      )}</div><label>运营备注<textarea name="note" maxlength="2000" ${!canWrite() ? "disabled" : ""}>${esc(u.note)}</textarea></label><label class="check"><input type="checkbox" name="suspended" ${u.suspended ? "checked" : ""} ${!canWrite() ? "disabled" : ""}>暂停此账户的后续访问</label>${canWrite() ? reasonField() : ""}<div class="dialog-actions"><button type="button" data-credit="${esc(uid)}" ${!canWrite() ? "disabled" : ""}>补偿额度</button><button type="button" data-revoke="${esc(uid)}" ${!isAdmin() ? "disabled" : ""}>退出所有设备</button></div>`,
    canWrite()
      ? (f) =>
          action({
            action: "user",
            uid,
            note: f.get("note"),
            suspended: f.has("suspended"),
            reason: f.get("reason"),
          })
      : null,
  );
}
function creditDialog(uid) {
  const id = crypto.randomUUID();
  showDialog(
    "补偿额度",
    `<p class="subtitle">为 ${esc(userName(uid))} 增加付费余额。此记录归入运营赠送，不计为实际收入。</p><label>补偿金额（USD）<input type="number" name="amount" min="0.01" max="${isAdmin() ? 1000 : 50}" step="0.01" required placeholder="例如 5.00"></label>${reasonField()}`,
    (f) =>
      action({
        action: "credit",
        uid,
        id,
        microUSD: Math.round(Number(f.get("amount")) * 1000000),
        reason: f.get("reason"),
      }),
  );
}
function walletRefundDialog(id) {
  const t = data.payments.find((t) => t.transactionId === id);
  if (!t) return;
  showDialog(
    "标记钱包付款已退款",
    `<p class="subtitle break">${esc(id)}</p><p class="subtitle">从 ${esc(userName(t.uid))} 的余额扣回 ${money(t.microUSD)}，不能撤销。系统不会替你转账：请先从收款钱包把钱退回付款的那个钱包，再在这里确认。</p>${reasonField()}`,
    (f) => action({ action: "wallet_refund", id, reason: f.get("reason") }),
  );
}
function modelDialog(model) {
  const disabled = !!data.models.find((m) => m.model === model)?.disabled;
  showDialog(
    disabled ? "恢复模型调用" : "下架模型",
    `<p class="subtitle break">${esc(model)} · ${disabled ? "恢复后允许新的模型调用。" : "下架后拒绝新的模型调用。"}</p>${reasonField()}`,
    (f) => action({ action: "model", model, disabled: !disabled, reason: f.get("reason") }),
  );
}
function ticketDialog(id) {
  const t = data.tickets.find((t) => t.id === id) || {
    id: "",
    uid: "",
    title: "",
    note: "",
    status: "open",
    priority: "normal",
    assignee: me.email,
  };
  showDialog(
    t.id ? "编辑工单" : "新建工单",
    `<label>标题<input name="title" value="${esc(t.title)}" maxlength="200" required></label><label>关联用户<select name="uid"><option value="">无关联用户</option>${data.users.map((u) => `<option value="${esc(u.uid)}" ${u.uid === t.uid ? "selected" : ""}>${esc(u.email || u.uid)}</option>`).join("")}</select></label><div class="detail-grid"><label>优先级<select name="priority">${[
      ["normal", "普通"],
      ["high", "高"],
      ["urgent", "紧急"],
    ]
      .map(([v, l]) => `<option value="${v}" ${v === t.priority ? "selected" : ""}>${l}</option>`)
      .join("")}</select></label><label>状态<select name="status">${[
      ["open", "待处理"],
      ["in_progress", "处理中"],
      ["resolved", "已解决"],
    ]
      .map(([v, l]) => `<option value="${v}" ${v === t.status ? "selected" : ""}>${l}</option>`)
      .join(
        "",
      )}</select></label></div><label>负责人<input name="assignee" value="${esc(t.assignee)}" maxlength="254"></label><label>问题与处理记录<textarea name="note" maxlength="3000">${esc(t.note)}</textarea></label>${canWrite() ? reasonField() : ""}`,
    canWrite() ? (f) => action({ action: "ticket", id: t.id, ...Object.fromEntries(f) }) : null,
  );
}
function roleDialog(email) {
  const isNew = email === "new";
  showDialog(
    isNew ? "添加后台成员" : "编辑后台权限",
    `<label>邮箱<input type="email" name="email" value="${isNew ? "" : esc(email)}" ${isNew ? "" : "readonly"} required maxlength="254"></label><label>角色<select name="role">${Object.entries(
      { ...roles, ...(!isNew ? { none: "移除后台权限" } : {}) },
    )
      .map(
        ([v, l]) =>
          `<option value="${v}" ${v === (data.roles[email] || "analyst") ? "selected" : ""}>${l}</option>`,
      )
      .join(
        "",
      )}</select></label><p class="subtitle">授权只会在对方验证邮箱所有权后生效，不会自动发送邀请。</p>${reasonField()}`,
    (f) => action({ action: "role", ...Object.fromEntries(f) }),
  );
}
async function action(payload) {
  await api("action", { revision: data.revision, ...payload });
  $("#dialog").close();
  toast("操作已保存，并写入审计记录。");
  await load();
}
async function load() {
  if (loading) return;
  loading = true;
  const range = $("#days");
  if (range) range.disabled = true;
  const button = $("[data-refresh]");
  if (button) {
    button.disabled = true;
    button.textContent = "刷新中";
  }
  try {
    data = await api(`snapshot?days=${days}`);
    render();
  } catch (e) {
    if (e.code === "login_required") {
      data = null;
      login();
      return;
    }
    if (data) toast(e.message);
    else
      $("#main").innerHTML =
        `<div class="notice error">${esc(e.message)}</div><button data-refresh>重新加载</button>`;
  } finally {
    loading = false;
    const range = $("#days");
    if (range) range.disabled = false;
    const b = $("[data-refresh]");
    if (b) {
      b.disabled = false;
      b.innerHTML = icon("refresh") + "刷新";
    }
  }
}
function login(message = "") {
  me = null;
  data = null;
  $("#root").innerHTML =
    `<div class="login-layout"><section class="login-art"><a class="brand" href="https://meetlisa.ai"><img class="mark" src="/console/icon.png" alt=""><span><strong>LISA</strong><small>CONSOLE</small></span></a><div><p class="eyebrow">THE OPERATIONS WORKSPACE</p><h1>让每一个想法，<br><span>都有下一步。</span></h1><p>连接产品、用户与日常运营。<br>用真实数据，让每一步更清晰。</p></div><div class="login-orbit"></div><div class="login-footer">LISA · AI PERSONAL ASSISTANT</div></section><main id="main" class="login-main" tabindex="-1"><div class="login-theme">${themePicker()}</div><div class="login-box"><p class="eyebrow">WELCOME BACK</p><h2>登录管理后台</h2><p>使用已授权的邮箱，安全访问运营工作空间。</p><form id="login-form" class="login-form"><label>管理员邮箱<input type="email" name="email" autocomplete="username" required placeholder="name@example.com" maxlength="254"></label><label>邮箱验证码<div class="code-row"><input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="6 位验证码" required><button type="button" id="request-code">获取验证码</button></div></label><div class="inline-error" id="login-error" role="alert">${esc(message)}</div><button class="primary" id="login-submit">登录工作空间 →</button></form><details><summary>使用已有密码登录</summary><form id="password-form" class="login-form"><label>邮箱<input type="email" name="email" autocomplete="username" required></label><label>密码<input type="password" name="password" autocomplete="current-password" required maxlength="256"></label><button>密码登录</button></form></details><div class="login-foot">仅对已获授权的管理人员开放。<br>登录会话有效期为 8 小时，所有管理变更均会记录。</div><div class="login-help"><a href="https://meetlisa.ai">← 返回 Lisa 官网</a></div></div></main></div>`;
}
async function start() {
  try {
    me = await api("me");
    shell();
    await load();
  } catch (e) {
    login(e.code === "login_required" ? "" : e.message);
  }
}
document.addEventListener("click", async (e) => {
  if (e.target.closest('.sidebar a[href^="#"]') && $(".layout.menu-open")) setMenu(false);
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.hasAttribute("data-menu")) {
    setMenu(!$(".layout").classList.contains("menu-open"));
    return;
  }
  if (b.hasAttribute("data-menu-close")) {
    setMenu(false);
    return;
  }
  if (b.hasAttribute("data-close")) {
    $("#dialog").close();
    return;
  }
  if (b.hasAttribute("data-refresh")) {
    await load();
    return;
  }
  if (b.hasAttribute("data-logout")) {
    try {
      await api("logout", {});
      login();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (b.hasAttribute("data-export")) {
    const dataset = b.dataset.export;
    try {
      const response = await fetch(
        `/console/api/export?dataset=${encodeURIComponent(dataset)}&days=${days}`,
        { credentials: "same-origin" },
      );
      if (!response.ok) {
        const result = await response.json();
        throw new Error(errors[result.error] || "导出失败");
      }
      const blob = await response.blob(),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = `lisa-${dataset}-${days}d.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("报表已导出。");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (b.dataset.pageStep) {
    pageNumber += Number(b.dataset.pageStep);
    $("#page-content").innerHTML = views[page]();
    return;
  }
  if (b.dataset.user) {
    userDialog(b.dataset.user);
    return;
  }
  if (b.dataset.credit) {
    creditDialog(b.dataset.credit);
    return;
  }
  if (b.dataset.model) {
    modelDialog(b.dataset.model);
    return;
  }
  if (b.dataset.ticket) {
    ticketDialog(b.dataset.ticket);
    return;
  }
  if (b.dataset.role) {
    roleDialog(b.dataset.role);
    return;
  }
  if (b.dataset.walletRefund) walletRefundDialog(b.dataset.walletRefund);
  if (b.dataset.revoke) {
    const uid = b.dataset.revoke;
    showDialog(
      "退出所有设备",
      `<p class="subtitle">${esc(userName(uid))} 的所有应用与后台会话将失效，需要重新登录。</p>${reasonField()}`,
      (f) => action({ action: "revoke_sessions", uid, reason: f.get("reason") }),
    );
    return;
  }
  if (b.dataset.audit) {
    const a = data.audit.find((a) => a.id === b.dataset.audit);
    showDialog(
      "操作记录",
      `<p class="subtitle">${esc(a.actor)} · ${time(a.at)}</p><div class="details-text">${esc(JSON.stringify(a, null, 2))}</div>`,
    );
    return;
  }
  if (b.id === "request-code") {
    const input = $("#login-form [name=email]");
    if (!input.reportValidity()) return;
    b.disabled = true;
    $("#login-error").textContent = "";
    try {
      await api("login", { method: "request-code", email: input.value });
      toast("验证码已发送，请检查邮箱。");
      let remaining = 60;
      b.textContent = `${remaining} 秒后重试`;
      const timer = setInterval(() => {
        remaining--;
        b.textContent = remaining ? `${remaining} 秒后重试` : "获取验证码";
        if (!remaining) {
          clearInterval(timer);
          b.disabled = false;
        }
      }, 1000);
    } catch (err) {
      $("#login-error").textContent = err.message;
      b.disabled = false;
    }
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches("[data-theme-picker]")) {
    try {
      localStorage.setItem("lisa-site-theme", e.target.value);
    } catch {}
    applySiteTheme(e.target.value);
  }
  if (e.target.id === "chart-metric") {
    chartMetric = e.target.value;
    $("#trend-chart").innerHTML = chart();
  }
  if (e.target.id === "days") {
    days = Number(e.target.value);
    pageNumber = 1;
    load();
  }
  if (e.target.id === "status-filter") {
    statusFilter = e.target.value;
    pageNumber = 1;
    $("#page-content").innerHTML = views[page]();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "filter") {
    const cursor = e.target.selectionStart;
    filter = e.target.value;
    pageNumber = 1;
    $("#page-content").innerHTML = views[page]();
    const field = $("#filter");
    field.focus();
    try {
      field.setSelectionRange(cursor, cursor);
    } catch {}
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target,
    values = new FormData(form);
  if (busy) return;
  busy = true;
  const submit = form.querySelector("button:not([type=button])");
  if (submit) submit.disabled = true;
  try {
    if (form.id === "login-form" || form.id === "password-form") {
      await api("login", {
        method: form.id === "login-form" ? "verify-code" : "password",
        ...Object.fromEntries(values),
      });
      await start();
    } else if (form.id === "dialog-form" && modalSave) await modalSave(values);
    else if (form.id === "features-form") {
      const features = Object.fromEntries(Object.keys(featureNames).map((k) => [k, values.has(k)]));
      await action({
        action: "settings",
        paused: values.has("paused"),
        features,
        reason: values.get("reason"),
      });
    } else if (form.id === "model-form") modelDialog(String(values.get("model")).trim());
  } catch (err) {
    const error = $("#dialog[open] #dialog-error") || $("#login-error");
    if (error) error.textContent = err.message;
    else toast(err.message);
  } finally {
    busy = false;
    if (submit) submit.disabled = false;
  }
});
function setMenu(open) {
  const layout = $(".layout");
  if (!layout) return;
  layout.classList.toggle("menu-open", open);
  $(".content").inert = open;
  $("[data-menu]").setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("nav-open", open);
  if (open) $(".sidebar .nav.active").focus();
  else $("[data-menu]").focus();
}
document.addEventListener("keydown", (e) => {
  if (!$(".layout.menu-open")) return;
  if (e.key === "Escape") {
    setMenu(false);
    return;
  }
  if (e.key === "Tab") {
    const items = [...$(".sidebar").querySelectorAll("a,button,select")].filter(
      (el) => el.getClientRects().length && !el.disabled,
    );
    const first = items[0],
      last = items.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
matchMedia("(max-width:700px)").addEventListener("change", (e) => {
  if (!e.matches && $(".layout.menu-open")) setMenu(false);
});
window.addEventListener("hashchange", () => {
  if (!me) return;
  document.body.classList.remove("nav-open");
  page = titles[location.hash.slice(1)] ? location.hash.slice(1) : "overview";
  filter = "";
  statusFilter = "all";
  pageNumber = 1;
  shell();
  window.scrollTo(0, 0);
});
start();
