# RUNBOOK — LISA Cloud 公开注册上线（S6）

**这是把 cloud.meetlisa.ai 从"审核 demo"推到"公开注册"的操作手册。**
承接 [RUNBOOK_ACCOUNTS_LAUNCH.md](RUNBOOK_ACCOUNTS_LAUNCH.md)（Apple/ASC 侧手续）与
[PLAN_WEB_SIGNUP_v1.0.md](PLAN_WEB_SIGNUP_v1.0.md)（S 系列设计）。**除注明外全部
需要 owner 凭据，由人工执行**；每一步幂等，可安全重跑。

先决条件：S1–S5 的 PR 已合并（Google 登录、OTP、birth 硬化、per-uid sweep、官网入口）。

---

## 0. 独立生产项目（一次性）

Demo 与个人项目混居 `oratis-491316`；公开注册前迁到专属项目，隔离账单与 IAM 爆炸半径。

```bash
gcloud projects create lisa-cloud-prod --name "LISA Cloud"
gcloud billing projects link lisa-cloud-prod --billing-account <BILLING_ACCOUNT_ID>
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  firestore.googleapis.com secretmanager.googleapis.com \
  cloudscheduler.googleapis.com --project lisa-cloud-prod
```

之后所有命令带 `PROJECT=lisa-cloud-prod`。（继续用旧项目也行——跳过本节，其余照旧。）

## 1. Firestore（多实例前置，B9）

```bash
gcloud firestore databases create --project $PROJECT --location us-central1 --type firestore-native
```

**导入现有账号**（服务仍在 `MAX_INSTANCES=1` 时执行；脚本幂等，tx 索引 create-only）：

```bash
# 先把 GCS 家目录同步到本地（或直接挂载）：
gcloud storage rsync -r gs://<project>-lisa-cloud-data /tmp/lisa-home
LISA_FIRESTORE=1 LISA_FIRESTORE_PROJECT=$PROJECT \
  LISA_FIRESTORE_TOKEN="$(gcloud auth print-access-token)" \
  npx tsx scripts/import-accounts-firestore.ts /tmp/lisa-home --dry-run   # 先看
# 去掉 --dry-run 正式导入；重复导入安全（已存在则跳过）
```

## 2. 部署（Secret Manager 模式 + Firestore 开启）

```bash
# 先生成并 export sweep bearer：内联在部署命令里的变量不会留在当前 shell，
# §5 的 Cloud Scheduler 会取到空值。export 让两处用同一个 token。
export LISA_SWEEP_TOKEN="$(openssl rand -hex 24)"

PROJECT=$PROJECT SECRETS_MODE=sm LISA_FIRESTORE=1 MAX_INSTANCES=3 \
  LISA_WEB_TOKEN=… ZHIPU_API_KEY=… ANTHROPIC_API_KEY=… \
  RESEND_API_KEY=… LISA_MAIL_FROM='LISA <no-reply@meetlisa.ai>' \
  STRIPE_SECRET_KEY=… STRIPE_WEBHOOK_SECRET=… \
  LISA_XLAYER_ADDRESS=… \
  LISA_CLOUD_APPLE_SIGNIN=1 LISA_CLOUD_APPLE_WEB_SID=… \
  LISA_GOOGLE_WEB_CLIENT_ID=… LISA_GOOGLE_IOS_CLIENT_ID=… \
  LISA_TURNSTILE_SITE_KEY=… LISA_TURNSTILE_SECRET=… \
  deploy/deploy.sh
```

- 脚本会**整体替换**环境变量：漏写哪一项，那项功能就随这次部署关闭，包括钱包收款（§7.7）。
- `SECRETS_MODE=sm`：敏感值进 Secret Manager（每次部署推新版本），容器经
  `--set-secrets` 引用，控制台 env 页不再可见明文。
- 部署脚本自带护栏：`MAX_INSTANCES>1` 必须配 `LISA_FIRESTORE=1`。

## 3. 第三方控制台开关（各一次性，人工）

| 事项 | 在哪配 | 备注 |
|---|---|---|
| Google OAuth Client | GCP Console → Credentials → OAuth client (Web) | Authorized JS origin = `https://cloud.meetlisa.ai`；产出的 client id 即 `LISA_GOOGLE_WEB_CLIENT_ID`；同意屏(Branding)配 logo/域名 |
| Apple web Services ID | Apple Developer portal | 见 RUNBOOK_ACCOUNTS_LAUNCH §B8b；域名验证 cloud.meetlisa.ai |
| Turnstile widget | Cloudflare dash → Turnstile | hostname = cloud.meetlisa.ai；site key/secret 即两个 `LISA_TURNSTILE_*` |
| Resend 域名 | Resend dash | `meetlisa.ai` 已验证（B8a）；确认 SPF/DKIM 仍绿 |
| Stripe webhook | Stripe dash | endpoint `https://cloud.meetlisa.ai/api/billing/stripe/webhook`，事件 checkout.session.completed + checkout.session.async_payment_succeeded + charge.refunded + refund.updated + refund.failed + charge.dispute.created（部分退款只记录、不自动回收，见 §7.5；退款失败与稳定币见 §7.6） |

## 4. 域名 `cloud.meetlisa.ai`

```bash
gcloud beta run domain-mappings create --service lisa-cloud \
  --domain cloud.meetlisa.ai --project $PROJECT --region us-central1
```

Cloudflare DNS：`cloud` CNAME → `ghs.googlehosted.com`，**DNS-only（灰云）**——TLS 由
Google 管，代理会破坏证书签发。等 mapping 状态 ready（约 15 分钟）。

## 5. Cloud Scheduler：per-uid 自主性 sweep（S4）

```bash
URL="$(gcloud run services describe lisa-cloud --project $PROJECT --region us-central1 --format='value(status.url)')"
gcloud scheduler jobs create http lisa-autonomy-sweep --project $PROJECT \
  --schedule "*/30 * * * *" --location us-central1 \
  --uri "$URL/internal/autonomy/sweep" --http-method POST \
  --headers "Authorization=Bearer $LISA_SWEEP_TOKEN,Content-Type=application/json" \
  --message-body '{}'
```

半小时一跳是安全的：档位节奏（free 24h / t1 6h / t2 1h）由每用户 stamp 幂等控制，
空跳几乎零成本。验证：`curl -X POST -H "Authorization: Bearer $LISA_SWEEP_TOKEN" $URL/internal/autonomy/sweep` 应返回 `{"scanned":…}`。

## 6. 监控与告警

**先建通知渠道**——没绑渠道的告警只会安静地待在控制台里，等于没建：

```bash
CHANNEL=$(gcloud alpha monitoring channels create --project $PROJECT \
  --display-name "lisa-ops email" --type email \
  --channel-labels email_address=<OPS_EMAIL> --format 'value(name)')
```

公网 Uptime check 打 `/health`（无需凭据，HTTP 200，JSON 的 `ok` 表示健康状态）。
2026-10-07 实测 `cloud.meetlisa.ai/healthz` 被托管平台拦截为 404；
`/healthz` 仅用于可直达应用的内部 liveness 探测，不用于此公网监控：

```bash
gcloud monitoring uptime create lisa-cloud-health \
  --resource-type uptime-url --resource-labels host=cloud.meetlisa.ai \
  --path /health --project $PROJECT
```

手动检查可运行 `python3 scripts/check-cloud-health.py`，无需账号或凭据；它同时检查
`/health` 与 `/api/auth/config`，仅输出状态及 Cloudflare request ID。
2026-10-24 的排查确认：Python 默认 `User-Agent` 被 Cloudflare 以 **403 / 1010**
拦截，curl、Lisa Pocket 客户端标识及原生 URLSession 请求通过。1010 指向浏览器签名
检查，不等于应用拒绝登录；详见 [Cloudflare 官方说明](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/)。
脚本使用真实的 `LISA-HealthCheck/1.0` 标识，遇到 1010 会明确报
`cloudflare_browser_signature_block` 并非零退出。排查时应同时记录响应体、`CF-Ray`，
对照 Cloud Run 日志；不要仅凭一个脚本的 403 就改 IAM 或关闭全站防护。
公开端点正常不代表登录与 AI 聊天成功，后两项需要独立验收。

日志告警一：异常消费（meter.ts，>$10/天/用户）。实际输出是小写的
`[billing] ⚠ anomaly: …`（console.error → stderr → textPayload，severity ERROR）
——**不是**大写 `ANOMALY`，过滤串照抄下面这条，别凭记忆改：

```bash
cat > /tmp/policy-anomaly.json <<'EOF'
{
  "displayName": "lisa-cloud billing anomaly (>$10/day/user)",
  "combiner": "OR",
  "conditions": [{
    "displayName": "billing anomaly logged",
    "conditionMatchedLog": {
      "filter": "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"lisa-cloud\" AND textPayload:\"[billing] ⚠ anomaly\""
    }
  }],
  "alertStrategy": {"notificationRateLimit": {"period": "3600s"}, "autoClose": "86400s"}
}
EOF
gcloud alpha monitoring policies create --project $PROJECT \
  --policy-from-file /tmp/policy-anomaly.json --notification-channels "$CHANNEL"
```

日志告警二：5xx。服务端在 Cloud Run 上输出结构化 JSON（src/log.ts，
`K_SERVICE` 触发），真正的失败才是 severity=ERROR——直接盯请求 5xx 更稳：

```bash
cat > /tmp/policy-5xx.json <<'EOF'
{
  "displayName": "lisa-cloud 5xx",
  "combiner": "OR",
  "conditions": [{
    "displayName": "request finished with 5xx",
    "conditionMatchedLog": {
      "filter": "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"lisa-cloud\" AND log_name:\"run.googleapis.com%2Frequests\" AND httpRequest.status>=500"
    }
  }],
  "alertStrategy": {"notificationRateLimit": {"period": "3600s"}, "autoClose": "86400s"}
}
EOF
gcloud alpha monitoring policies create --project $PROJECT \
  --policy-from-file /tmp/policy-5xx.json --notification-channels "$CHANNEL"
```

预算告警（月 $200 起步，超 50/90/100% 邮件）：

```bash
gcloud billing budgets create --billing-account <BILLING_ACCOUNT_ID> \
  --display-name lisa-cloud --budget-amount 200USD \
  --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0
```

其余日志侧已内建：sweep 报告行 `[sweep] scanned…`（severity INFO，
jsonPayload.message）；Scheduler 首跳失败直接看 Cloud Scheduler 的执行历史。

## 7. 计费 outbox 与对账（T-8）

### 它是什么

结算一次计费推理是**两次写**：先记下"provider 已经收了钱、花了多少"，再从余额里扣。
T-8 之前只有第二次写是持久的，所以两次之间崩溃／Firestore 抖动／磁盘写满，
这笔账就**静默丢失**——用户拿到了推理，运营方付了成本，磁盘上没有任何东西记得为什么对不上。

usage outbox 让第一次写也持久、第二次写可重放：

```
append(pending) ──► debit(balance, eventId) ──► update(committed)
     append 失败 ⇒ FAIL CLOSED：不扣费、释放 permit、给调用方一个可重试的错误
     debit  失败 ⇒ 事件停在 failed，对账器稍后重试
     mark   失败 ⇒ 不算错误：钱已经对了，记录留着让对账器关闭
```

**幂等键在账本里，不在 outbox 里**：`debitTurn` 把 event id 记进余额文档的 `settled` 环，
和扣款在同一个原子更新里。所以重放是被"拿着钱的那一方"拒绝的，而不是靠调用方记得检查。
这也是"标记 committed"可以单独一次写的原因——`firestore.ts` 只有 CAS，没有 runTransaction。

存储：本地版是租户 billing 目录下的 `outbox.jsonl`（追加写，同 id 以最后一行为准）；
Cloud 是 `lisa-outbox/{uid}/events/{id}`（`exists:false` 创建 ⇒ 按 id 幂等）
加一个 `lisa-outbox/{uid}` 的 open 索引（本客户端没有 query API）。

### 怎么读对账报告

```bash
# 只看不动（推荐先跑这个）
lisa billing reconcile --dry-run
# 真跑一轮；--json 给监控用
lisa billing reconcile --json
# 只扫一个租户
lisa billing reconcile --uid <uid>
```

| 计数 | 含义 | 该有的样子 |
|---|---|---|
| `scanned` | 本轮看到的未关闭事件 | 正常几乎为 0 |
| `committed` | 本轮补上的扣款 | 偶发几个正常（崩溃/重启后） |
| `failed` | 这次没成，但还在 5 次重试预算内 | 持续 >0 说明账本还病着 |
| `escalated` | 本轮升级成 `needs_human` | **任何非 0 都要人看** |
| `skipped` | 故意没动：已 parked，或 pending 还在 5 分钟宽限期内 | 与 `needs_human` 数量对得上 |

serve 起来后台每 15 分钟自动跑一轮（启动后 30 秒先跑一次，把崩溃残留清掉），
多实例下用 `lisa-leases/billing-reconcile` 抢锁，一轮只有一个实例真跑。
日志按 `[billing] reconcile:` 找（severity INFO）。

### `needs_human` 怎么处理

事件在两种情况下停下来等人，日志是 severity ERROR、含 event id、脱敏 uid 和金额：

- **重试用尽**（5 次）：`[billing] outbox event <id> → needs_human after 5 attempts`
- **不能证明重放安全**：`replay_window`（事件比账本幂等窗口还老，重放和重复扣款无法区分）
  或 `account_missing`（uid 已经没有账号记录了）

处理步骤：

1. `lisa billing reconcile --uid <uid>` 看清单，拿到 event id、金额、`lastError`。
2. 先修根因（余额文档损坏？Firestore 权限？账号被删了？）。
3. 根因修好后，`lisa billing reconcile --uid <uid> --retry-human` 让它再自动走一轮。
4. 只有当**这笔钱不该再扣**（比如账号已注销并退款、或你已手工改过余额）时，才手工关闭：

```bash
lisa billing reconcile --uid <uid> --resolve <event-id>
```

`--resolve` **不扣款**，只把记录关掉。钱还欠着的话，先手工改余额再 resolve，顺序别反。

### 手工补偿配方（本地版 / 单实例）

余额和 outbox 都在租户 home 下，对账前后各留一份：

```bash
UID=<uid>; H=~/.lisa/users/$UID/billing
cp $H/balance.json /tmp/balance.before.json
cat $H/outbox.jsonl | jq -c 'select(.status != "committed")'   # 还开着的事件
# 手工加一笔（micro-USD，整数），改完再 --resolve 对应事件
jq '.paidMicroUSD -= 4200' $H/balance.json > $H/balance.next && mv $H/balance.next $H/balance.json
```

改 `balance.json` 时**不要**动 `settled` 数组：那是幂等环，手工删条目会让重放变成重复扣款。
`usage.jsonl` 是审计源，随时可以拿来重算 outbox 对不上的部分。

### 开关

`LISA_BILLING_OUTBOX=0` 只关掉 outbox 那一次写，T-8 之前就有的 fail-closed 检查一个都不动。
**它不是急停开关**——关掉它等于回到"崩溃就丢账"的旧行为。要停计费用 `LISA_BILLING_KILL=1`（见下节）。

### 7.5 2026-11 M0 变更（运营需知）

- **面值倍率 1.4× → 2.0×**，价目表按 2026-11-07 官方价重做（`PRICES_VERSION` 3）。已购余额仍以面值美元计，但同样的余额能买到的 token 约为之前的 70%。
- **免费额度**：24 小时滚动窗口，已验证账号 $0.30、未验证 $0.10；30 天内购买 ≥ $4.99 → $0.60、≥ $19.99 → $1.20。已验证账号首次使用时一次性获得 $2 欢迎额度，仅限标准模型；按登录身份（Apple / Google subject、已验证邮箱）的单向哈希认领，记录在 Firestore `lisa-grant-claims/{hash}`（文件模式为全局 home 的 `welcome-grants.json`），删号后保留，删号重登不会再发一次。
- **计费按单次模型调用**：对话轮次里每次模型调用单独定价（长上下文阶梯按单次请求判断），中途失败或客户端断开的轮次也按已发生的调用结算。
- **共享 token 在托管版不再授权**：`LISA_WEB_TOKEN` 与旧设备 token 只在 `LISA_CLOUD_SHARED_TOKEN_OK=1` 时可用（演示用，不计量）。生产不要设置。
- **IAP 必须绑定账号**：托管版拒绝没有 `appAccountToken` 的交易（`unbound_transaction`）。
- **Stripe**：只有 `payment_status: "paid"` 的会话入账；部分退款写一条 error 日志 `[stripe] partial refund needs manual settlement`，由运营手工按比例扣减，不再整包回收。之后如果把剩余部分也退掉，系统会按整包扣回：先把之前手工扣掉的部分补回去。
- **网关**：只转发 `/v1/messages`（Anthropic）和 `/v1/chat/completions`（OpenAI 兼容），其它路径 404；Anthropic / OpenAI 面按余额钳制输出 token。不按 token 计费的请求一律 400 `unsupported_request`：Anthropic 服务端工具（web search/fetch、code execution、advisor、MCP）、`mcp_servers`、`container`、`fallbacks`、`speed`；OpenAI 兼容的音频/实时/搜索模型、音频输入输出、`web_search_options`、非 function 工具、Fast/Ultrafast `service_tier`、`n > 1`。
- **删号**：Firestore 模式下同时删除余额、usage outbox 与异常告警文档；交易索引保留用于退款。
- **漏斗事件**：托管版在 `/data/analytics/events-YYYY-MM-DD.<实例>.jsonl` 追加假名化事件（登录结果、建号、完成的对话轮次、准入拒绝、购买、退款）。查看基线：

```bash
gcloud storage cp -r gs://$PROJECT-lisa-cloud-data/analytics ./funnel
lisa billing funnel --dir ./funnel --days 30
```

### 7.6 Stripe 退款与稳定币

依据：[Web3 与加密货币支付接入方案](PLAN_WEB3_PAYMENTS_2026-12-22.md)第 4 节。

**webhook 的约定**：返回 200 表示"已处理或与 LISA 无关"；没能确定结果就返回 500，Stripe 会在三天内反复重投。所以看到 `[stripe] webhook handling failed` 时先查原因，不要急着手工改余额，重投会自己补上。退款等不到对应入账时，24 小时后改为建工单并返回 200，避免 Stripe 因长期报错停用整个 endpoint。

**拒付**（`charge.dispute.created`）：系统建一张高优先级工单，不动余额。在 Stripe 后台限期内回应；不要另外退款，否则会付两次。

**退款失败**（`refund.failed`）：钱没有退到用户手里，但额度可能已经扣回。系统会打一条 error 日志 `[stripe] refund failed and needs manual settlement`，并在运营后台建一张高优先级工单，**不会自动改余额**。在 Stripe 后台核实后二选一：换一种方式退款，或在用户详情里补偿额度，然后关掉工单。**补偿额度之后不要再退款**：这笔交易已标为已退款，系统不会再次扣回。失败原因是 `charge_for_pending_refund_disputed` 时，只处理争议，不要另外退款。

**补回以前漏扣的退款**（只需在本次修复上线后做一次）：旧版本在反查 Stripe 失败时会把退款当成"不是我们的"丢掉，钱退了而额度没扣。

1. 找出被丢掉的退款。日志默认只保留 30 天，更早的要在 Stripe 后台按"已退款"逐笔核对运营后台的交易状态：

```bash
gcloud logging read 'resource.labels.service_name="lisa-cloud" AND "refund for unknown payment"' \
  --project "$PROJECT" --freshness=30d --format='value(timestamp,textPayload,jsonPayload.message)'
```

2. 先确认这笔退款现在的状态是**成功**；已经失败的不要重发，否则会扣掉没收到退款的人的额度。然后在 Stripe 后台打开对应的 `charge.refunded` 事件，点 Resend（15 天以内）；更早的用 CLI（30 天以内）：

```bash
stripe events resend evt_XXX --webhook-endpoint=we_XXX
```

3. 到运营后台确认该交易变成"已退款"。重发是安全的：同一笔只会扣一次。超过 30 天的由运营手工扣减。

**启用稳定币**，按顺序做，前一步没完成不要做下一步：

1. 部署包含本节代码的版本，**先不设** `LISA_STRIPE_STABLECOIN`。
2. 在上面的 webhook 里加上 `refund.updated`、`refund.failed` 和 `charge.dispute.created`。
3. 在沙箱里走完方案 §4.7 的验收。
4. 在 Stripe Dashboard 申请 "Stablecoins and Crypto"，如实说明卖的是卖方自己维护的预付 AI 额度。
5. 用 Payment method rules 按国家隐藏稳定币，至少包含中国大陆，其余按法律顾问给出的清单。
6. 设 `LISA_STRIPE_STABLECOIN=1` 重新部署，买一笔最小的包并全额退款。
7. 需要时再更新英文价格页。中文页面不宣传。

**关闭稳定币**：去掉 `LISA_STRIPE_STABLECOIN` 重新部署，再到 Dashboard 停用。不要动 webhook：已付款的会话仍要入账和退款。

**稳定币退款前**先看 Stripe 可用余额是否够；退款以稳定币退回付款的钱包。用户要求退到另一个钱包时一律拒绝，这等于替别人转移资金。

**付款方式记录**在 Firestore `lisa-payment-details/{transactionId}`（文件模式为全局 home 的 `payment-details.json`），只有方式、币种、网络和退款状态，不含钱包地址和交易哈希。缺失不影响余额，重发付款事件即可补上。

### 7.7 钱包收款（X Layer）

依据：[方案 §5.1](PLAN_WEB3_PAYMENTS_2026-12-22.md)。用户把 USDC 或 USDT0 直接转到收款钱包，服务端只读链上记录来入账。**环境变量里只放地址，任何时候都不要放私钥或助记词。**

**启用**

1. 在 OKX 钱包里核对地址：网络选 X Layer，确认显示的地址与要配置的一致（`0x…` 和 `XKO…` 是同一个账户）。建议用一个只收款的地址，自己的其他转账会产生"对不上账号"的工单。
2. 部署时加上 `LISA_XLAYER_ADDRESS=…`。值不合法时功能保持关闭，日志有 `LISA_XLAYER_ADDRESS is not an X Layer address`。
3. 在账号页买最小的包，用自己的钱包按显示的金额付款。约 5 分钟后额度到账，运营后台"支付"里出现渠道"钱包 · X Layer"。
4. 把钱原路退回，在后台点"标记已退款"，确认额度扣回。

**关闭**：去掉 `LISA_XLAYER_ADDRESS` 重新部署。关闭后不再扫描，**在途的付款也不会入账**；如果只是暂停收款，用后台的"充值"开关，它停止报价但继续入账。重新打开同一地址会从停下的区块接着扫。

**换地址**：写成 `LISA_XLAYER_ADDRESS=新地址,旧地址`。用户只会看到第一个，两个地址上的付款都会入账；已打开的付款页会提示重新选包。如果直接删掉旧地址，之后转到那里的钱不会入账，也不会有工单。任何一个地址写错，整个功能保持关闭。

**退款**：先从收款钱包转回**付款的那个钱包**，再点"标记已退款"。系统不会替你转账，也不会核对你是否真的转了。账号已注销时第一次点会报错，再点一次即可。用户要求退到别的钱包时一律拒绝。付款来自交易所时，先向用户确认该地址能收款，否则退款可能丢失。

**工单"钱包收到一笔对不上账号的付款"**：多半是用户改了金额，或交易所从金额里扣了手续费。请用户提供交易哈希，并确认是从自己的账户发出的，再补偿额度或原路退回。链上记录是公开的，**只有交易哈希不能证明是本人付的**。

**工单"钱包付款已收到，但无法入账"**：付款人明确，但该账号的余额记录损坏。修复后在用户详情里补偿额度，系统不会自动重试这一笔。

**工单"有区块的转账太多，读不出来"**：多半是有人刷垃圾转账，系统已跳过那个区块。只有用户反映没到账时才需要去区块浏览器核对。

**工单"钱包收款入账延迟超过 1 小时"**：系统在追赶，付款会晚到但不会丢。停用一段时间后重新开启时会出现，属正常；数字持续变大才需要处理。

**工单"钱包收款已停止入账超过 1 小时"**：先看最近的 `[wallet]` 日志。节点故障就换 `LISA_XLAYER_RPC`；存储故障先恢复存储。如果总是卡在同一个区块，先在区块浏览器核对该区块里有没有付款，再把 Firestore `lisa-wallet-scan/{小写 0x 地址}` 的 `block` 改成那个区块号，并删掉 `stuckSince` 和 `idleSince`，系统会从下一块继续。

**日志**：`[wallet] payments not read, will retry` 是节点或存储暂时不可用，会自动重试；`[wallet] N blocks still to read` 长时间不下降时检查节点。默认用 OKX 的两个公共节点，可用 `LISA_XLAYER_RPC=https://a,https://b` 替换。

**扫描由谁触发**：每分钟一次的定时器、付款页的轮询，以及 Cloud Scheduler 的 sweep。空闲实例的定时器可能停顿，所以 §5 的 Scheduler 必须在运行。

## 8. 急停开关（记住这三个）

| 开关 | 效果 |
|---|---|
| `LISA_BILLING_KILL=1` 重部署 | 立停一切计量推理（登录/账号页仍可用） |
| Cloudflare Turnstile 调成 Managed-challenge 全量 | 注册口收紧到人类 |
| `gcloud run services update lisa-cloud --max-instances 0` | 整站下线（保数据） |

## 9. 上线冒烟清单

- [ ] 无痕窗口 → cloud.meetlisa.ai → 登录页三种方式齐全（Google/Apple/邮箱+验证码）
- [ ] 新邮箱注册 → 收到验证码邮件 → birth 仪式打字机完整跑完 → 落进 island
- [ ] `DELETE /api/account`（账号页删除）→ 再登录 404/需重注册，家目录已消失
- [ ] 免费窗口计量在账号页可见；Stripe 测试卡充值到账
- [ ] 官网 meetlisa.ai 导航「登录」与 /cloud 页链接可达
- [ ] sweep 手动 curl 返回报告；Scheduler 首跳成功
- [ ] `lisa billing reconcile --dry-run` 返回全 0；日志里看得到 `[billing] reconcile:` 心跳
