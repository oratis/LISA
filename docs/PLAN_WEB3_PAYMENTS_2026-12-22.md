# Web3 与加密货币支付接入方案

> 状态：**第 1 期与第 7 节的代码已实现，稳定币默认关闭、尚未启用**；进度见 [4.8](#48-实现状态)。启用前仍需所有者处理 [4.2](#42-所有者要做的事) 和[第 11 节](#11-需要所有者拍板)。第 2、3 期未开始。日期：2026-12-22。文中的行号和"现状"以基线 `e125b311`（v0.36.0）为准。
> 依据：[Web3 与加密货币支付调研](RESEARCH_WEB3_PAYMENTS_2026-12-22.md)，外部事实的出处都在调研里。
> 承接[账号与计费方案](PLAN_ACCOUNTS_BILLING_v1.0.md)，并遵守[常驻升级方案](PLAN_ALWAYS_ON_UPGRADE_2026-09-30.md)第 6 节"不做钱包、自主支付"的既有决定。

## 1. 结论

**先在现有 Stripe Checkout 里打开稳定币，不自建钱包，也不自己收币。** 用户用 USDC 付款，LISA 收到美元，余额、价格和入账流程都不变。

分三期，后一期都以前一期的数据为前提：

| 期 | 内容 | 启动条件 |
|---|---|---|
| 1 | Stripe 稳定币充值，并修好退款处理和充值入口 | Stripe 主体符合资格且审核通过 |
| 2 | 第二条收款通道 | 第 1 期不可用，或稳定币占比证明值得 |
| 3 | 供 agent 使用的充值接口 | 有真实用户要求让自己的 agent 充值 |

LISA 替用户向外付款不在三期之内，维持"购买一律交还给用户"。iOS 继续只用 Apple 内购。

## 2. 所有支付触点与处理

### 2.1 收款：用户付给 LISA

| # | 触点 | 现状 | 处理 | 期 |
|---|---|---|---|---|
| I1 | 网页充值 | [account-page.ts](../src/web/account-page.ts) 三个包，经 [stripe.ts:52](../src/billing/stripe.ts) 跳转托管 Checkout | 稳定币出现在同一个付款页 | 1 |
| I2 | Mac 客户端充值 | 打开网页 `/account`；只放行 `checkout.stripe.com`（[CloudWorkspace.swift:42](../packaging/mac-client/Sources/Lisa/CloudWorkspace.swift)） | 第 1 期不改；换服务商时加域名 | 1、2 |
| I3 | iOS 充值 | StoreKit 三个消耗型商品（[StoreView.swift:15](../packaging/ios-companion/Sources/StoreView.swift)） | **不接入**，不加文案或链接 | 无 |
| I4 | CLI | `lisa billing` 只显示余额（[account.ts:277](../src/cli/account.ts)） | 显示充值网址，不在终端收款 | 1 |
| I5 | 额度用尽提示 | 错误文案写 "Add credits"，网页端没有对应按钮 | 网页给出 `/account` 链接；iOS 保持现状 | 1 |
| I6 | 推理网关 `/gw/*` | 登录会话加额度检查，不足时返回 402 | 仍只认余额，**不接匿名按次付款** | 3 |
| I7 | 官网价格页 | [AssistantCloud.astro](../website/src/components/AssistantCloud.astro) 列出价格 | 英文页可说明；中文页不提 | 1 |
| I8 | 运营赠送额度 | `admin:` 前缀的人工入账 | 不变；用于退款失败后的补偿 | 1 |
| I9 | 开源赞助 | 仓库没有赞助入口 | 不做，与产品收入分开决定 | 无 |

### 2.2 付款：LISA 或 agent 付给别人

| # | 触点 | 现状 | 处理 |
|---|---|---|---|
| O1 | 浏览器或应用里的购买 | Warden 把 `purchase` 一律判为 `handoff`（[policy.ts:150](../src/warden/policy.ts)） | 不变，加密付款与钱包签名同样归入 |
| O2 | 网页抓取遇到 402 | [web_fetch.ts:587](../src/tools/web_fetch.ts) 原样返回状态行 | 告诉用户"此内容收费"和报价，不付款 |
| O3 | MCP 工具要求付款 | 当作普通工具错误返回 | 同 O2 |
| O4 | TakoAPI、自带 key 的模型商 | 用户与对方直接结算 | 不介入；对方是否收加密货币与 LISA 无关 |
| O5 | 模型商、GCP 等成本 | 公司账单 | 不改 |

## 3. 不变的约束

1. **余额仍是美元面值。** 不发代币、积分或 NFT，不按币价浮动。
2. **入账只走一个入口。** 所有通道都调用 `creditExternalTransaction`（[iap.ts:628](../src/billing/iap.ts)），由它保证每笔只入账一次。
3. **以服务端确认为准。** 浏览器跳回 `/account?paid=1` 不代表已付款，只有验签后的事件或主动查询才能入账。
4. **LISA 不持有私钥、助记词，也不代管用户资产。**
5. **每次推理仍经过统一准入**（[不变量](../.codex/INVARIANTS.md)的"计费与交易"第 4 条）。
6. **加密通道故障不影响银行卡和 Apple 内购。**

## 4. 第 1 期：Stripe 稳定币

### 4.1 为什么几乎不用改结账代码

`createCheckoutSession` 没有传 `payment_method_types`，Stripe 会按动态支付方式决定展示什么。账号开通 "Stablecoins and Crypto" 后，符合条件的顾客会自动看到它，付款成功后仍触发 LISA 已在处理的 `checkout.session.completed` 或 `checkout.session.async_payment_succeeded`。

这也意味着 **Dashboard 开关就是线上开关**：下面的代码没有上线之前，不要在生产账号里启用。

### 4.2 所有者要做的事

1. 确认收款主体的国家或州。美国纽约州以外可直接申请；欧盟、香港、墨西哥、瑞士要申请预览；其他地区跳到第 2 期评估。
2. 在 Stripe Dashboard 申请，并如实说明卖的是"卖方自己维护的预付 AI 额度"，因为这类储值可能受限额约束。
3. 用 Payment method rules 按国家隐藏稳定币，至少包含中国大陆。
4. 在 webhook 订阅里加 `refund.updated` 和 `refund.failed`。

### 4.3 代码改动

| 改动 | 位置 | 说明 |
|---|---|---|
| 服务端开关 | `createCheckoutSession` | 默认传 `excluded_payment_method_types[0]=crypto`，设 `LISA_STRIPE_STABLECOIN=1` 才放开。参数从 API 版本 2025-09-30 起支持；账号版本较旧而被拒时，改为只收银行卡再试一次，不会露出稳定币 |
| 退款失败 | `classifyStripeEvent` | 识别 `refund.failed`：写 error 日志并进入运营待办，**不自动恢复余额**；由运营核实后用 I8 补偿 |
| 退款漏扣（现有缺陷） | `sessionIdForPaymentIntent` | 见 4.4 |
| 记录付款方式 | 新的独立记录 | 见 4.5 |
| 充值入口 | 网页外壳、CLI、402 提示 | 对应 I4、I5；网页目前没有任何通往 `/account` 的链接，只有 Mac 客户端有 |
| 文案 | 账号页、隐私政策、支持页 | 说明退款以稳定币退回原钱包；隐私政策写明 Stripe 会处理钱包地址。中文隐私政策只作必要披露，不宣传 |
| 运维手册 | [RUNBOOK_CLOUD_PROD.md](RUNBOOK_CLOUD_PROD.md) | 事件清单、退款前先看可用余额、关闭步骤 |

不要给后台的 `FEATURES` 列表（[store.ts:10](../src/admin/store.ts)）加新开关：`parseState` 要求每一项都已存在，加了以后旧状态会校验失败，整个后台策略变为不可用。用环境变量，或先做状态迁移。

### 4.4 先修的现有缺陷：查询失败会漏扣退款

处理 `charge.refunded` 时要向 Stripe 反查会话 ID。`sessionIdForPaymentIntent`（[stripe.ts:176](../src/billing/stripe.ts)）在 Stripe 返回非 2xx 时给出 `null`，webhook 随后记一条 "unknown payment — ignored" 并返回 200，Stripe 就不再重试。结果是**钱已退、余额没扣**。银行卡退款今天就受影响。

修法：把"查询失败"与"确实没有对应会话"分开。前者抛错并返回 500，让 Stripe 重试；后者才忽略。查到会话、但交易索引里还没有入账记录时，同样要返回 500 重试，否则退款先于入账到达也会漏扣。

已用桩响应复现：Stripe 返回 500 和返回空列表时，这个函数的结果都是 `null`。

### 4.5 付款方式单独存

交易索引的解析器只保留已知字段（[iap.ts:383](../src/billing/iap.ts)），文件模式还会整份重写，所以直接加字段会在回滚到旧版本后丢失。新建 `lisa-payment-details/{transactionId}`（文件模式为独立 JSON）：

| 字段 | 内容 |
|---|---|
| `transactionId` | 与交易索引一致，如 `stripe-cs_…` |
| `provider`、`method` | `stripe`；`card`、`stablecoin` 或 `other` |
| `token`、`network` | 服务商返回时才写 |
| `refundId`、`refundState` | 有退款时才写；状态为 `pending`、`succeeded`、`failed`，同一笔退款只向前推进 |
| `updatedAt` | 时间戳 |

- 写入失败不能阻断入账，之后可以从服务商补回。
- **不存钱包地址和交易哈希**：交易哈希能反查到钱包，需要时到 Stripe 后台看。
- 账号删除后的保留规则与交易索引一致，并写进隐私政策。

### 4.6 事件与余额

| 事件 | 处理 | 余额 |
|---|---|---|
| 会话完成但 `payment_status` 不是 `paid` | 忽略，等异步成功 | 不变 |
| 会话完成且已付款，或异步付款成功 | 以 `stripe-<sessionId>` 入账 | 增加面值 |
| 同一事件重复到达 | 去重 | 不变 |
| `charge.refunded` 全额 | 扣回，允许余额为负 | 减去面值 |
| `charge.refunded` 部分 | 沿用现有人工结算 | 人工 |
| `refund.updated` | 只更新付款明细里的 `refundState` | 不变 |
| `refund.failed` | 告警，运营联系用户另行退款或补回额度 | 人工 |

稳定币退款是链上异步完成的。`charge.refunded` 在发起时还是完成时触发，文档没有写明，要在沙箱里确认；若在发起时触发，失败后就会出现"余额已扣、钱没退到"，这正是必须处理 `refund.failed` 的原因。

### 4.7 验收

1. 沙箱里用测试网 USDC 买 $4.99 包，余额只增加一次 $5.00；重放同一事件不变。
2. 开关关闭时付款页没有稳定币，银行卡照常。
3. 按国家隐藏生效：沙箱会话临时传入 `customer_email=test+location_CN@example.com`，付款页不出现稳定币。
4. 全额退款后余额扣回；模拟退款失败时有告警，余额不被自动改动。
5. 反查会话返回 500 时 webhook 也返回 500，重试后正确扣回。
6. iOS 应用里搜不到任何加密支付文案或链接。

**关闭**：先取消环境变量，再到 Dashboard 停用。已付款的会话仍要正常入账和退款，webhook 不能一起关。

### 4.8 实现状态

| 项 | 状态 |
|---|---|
| 退款漏扣（4.4） | 已实现：查不清就返回 500 等重投，先退款后入账也会重试 |
| 退款失败 | 已实现：error 日志加运营后台高优先级工单，不自动改余额 |
| 稳定币开关 | 已实现，默认关闭；后台"系统状态"可见 |
| 付款方式记录（4.5） | 已实现；后台交易列表和漏斗报表会显示 |
| 充值入口（I4、I5） | 已实现：网页设置页、402 提示、`lisa billing` |
| 向外付款的两处小改动（第 7 节） | 已实现 |
| 隐私政策、支持页、运维手册 | 已更新；隐私政策用"如提供"的条件说法，价格页等启用时再改 |
| Stripe 申请、国家规则、webhook 新事件 | **未做**，要所有者在 Dashboard 操作 |
| 沙箱验收（4.7） | **未做**，没有可用的 Stripe 沙箱账号；自动测试用的是模拟的 Stripe 响应 |
| `charge.refunded` 在稳定币退款的哪一步触发 | **未确认**，要在沙箱里看 |

启用和关闭的操作步骤见[运维手册 §7.6](RUNBOOK_CLOUD_PROD.md)。

## 5. 第 2 期：第二条收款通道

只在 Stripe 拒绝、主体不符合资格，或第 1 期数据证明值得时启动。

**选哪家**：主体在美国或新加坡，优先评估 Coinbase Business；其他地区再比较 CoinGate 等有商户审核的服务商。BTCPay 要自己管节点和密钥，不选。

**接口**：抽出四个动作，Stripe 作为第一个实现。

```ts
interface PaymentProvider {
  createCheckout(uid: string, pack: CreditPackId, origin: string): Promise<{ id: string; url: string }>;
  verifyWebhook(rawBody: string, headers: IncomingHttpHeaders): PaymentEvent | null;
  fetchPayment(id: string): Promise<PaymentEvent>; // 对账与超时后查询
  classifyRefund(event: PaymentEvent): RefundOutcome;
}
```

**规则**

- 交易 ID 用新前缀，如 `coinbase-<checkoutId>`，避免跨通道重复入账。
- 金额、币种、包和 uid 要与本地的下单记录核对，不能只信回调里的 metadata。
- 少付、过期后到账、重复付款一律进人工队列，不猜测入账。
- 每天拉取服务商订单，与交易索引双向核对：已付未入账、已入账但查无此单、退款未扣回。
- 只收 USDC，自动换成法币；不收 USDT 和价格波动的币种。

**要一起改的写死枚举**。漏掉后台那几处，新通道的收入会从统计里消失，或被标成 Stripe：

| 位置 | 内容 |
|---|---|
| [admin/data.ts](../src/admin/data.ts) 66、344、360、368、409、451 行 | 渠道识别与 `["apple", "stripe"]` 过滤 |
| [console/app.js](../src/web/assets/console/app.js) 481、497 行 | 非 Apple 的渠道一律显示为 Stripe |
| [billing/funnel.ts](../src/billing/funnel.ts) 86、134 行 | 购买漏斗来源 |
| [telemetry/schema.ts:232](../src/telemetry/schema.ts) | `PAYMENT_RAILS` |
| [admin/store.ts:491](../src/admin/store.ts) | 结账总开关只匹配 Stripe 路由 |
| [CloudWorkspace.swift:42](../packaging/mac-client/Sources/Lisa/CloudWorkspace.swift) | 允许外开的付款域名 |
| [deploy.sh:64](../deploy/deploy.sh) | 新密钥必须进 `SECRET_VARS`，否则即使用 Secret Manager 模式部署，它也会写成普通环境变量 |

## 6. 第 3 期：供 agent 使用的充值接口

让用户自己的 agent 给**用户的 LISA 账号**充值，之后照常按余额推理。

```text
POST /api/billing/purchases        带账号授权与 Idempotency-Key
  → 402 + 报价（10 分钟内有效）
  → agent 付款
GET  /api/billing/purchases/{id}   awaiting_payment → processing → credited | failed
```

- **授权单独发放**：只能充值，不能推理或读数据，可撤销，带单笔和每日上限。
- **幂等键挡不住第二次转账**：文档和错误信息都要写明，超时先查状态，不要重付。
- **只卖现有的包**，不开放任意金额。
- **协议**：优先用 Stripe 的机器支付（MPP 或 x402）。目前是预览版 API，要等正式版，或由所有者接受随时变更的风险。

**为什么不让 `/gw/*` 直接按次收 x402**：匿名请求没有账号，会绕过统一准入、花费上限和滥用控制；推理成本在生成完才知道，与固定报价不匹配；而目前没有用户提出这个需求。

## 7. LISA 向外付款

维持既有决定：**不做钱包，不自主付款。** 本方案只加两处小改动，可随第 1 期或单独做：

1. 抓取或 MCP 返回 402 时，识别 x402、MPP 的报价，向用户说明收款方、金额和币种。报价是外部不可信内容，只展示，不据此行动。
2. Warden 的购买词表（[classify.ts:352](../src/warden/classify.ts)）补上钱包签名、代币授权等说法；内容清理规则补上助记词。两处都要配误报测试。

如果将来重开这个决定，前提至少包括：一次性或限额的付款凭证、逐笔审批卡、收款方白名单、每日上限，以及密钥由服务商而不是 LISA 保管。

## 8. 地区与合规

| 要求 | 做法 |
|---|---|
| 中国大陆不可用 | Stripe 国家规则隐藏；中文页面不宣传；若运营人员或主体在境内，启用前先取得法律意见 |
| 制裁地区 | 依赖服务商筛查，同时保留国家规则；不提供绕过方法 |
| App Store | iOS 二进制、商店描述和审核备注都不提加密支付 |
| 税务与记账 | 以美元结算、不持币；与银行卡收入同样入账，由会计确认 |
| 储值规则 | 余额只能在 LISA 使用，不可转让、不可提现；不新增"加密进、法币出"的路径 |
| 退款 | 只退回原付款方式；不接受用户指定新钱包 |

最后一条很重要：允许换钱包退款，等于替别人转移资金。

## 9. 经济性

每个包在余额用完后的毛利，模型成本按面值的一半计算（`MARGIN` 为 2.0）：

| 售价 | 面值 | 模型成本上限 | 银行卡后剩余 | 稳定币后剩余 | Apple 15% 后剩余 | Apple 30% 后剩余 |
|---|---|---|---|---|---|---|
| $4.99 | $5.00 | $2.50 | $2.05 | **$2.42** | $1.74 | $0.99 |
| $9.99 | $10.50 | $5.25 | $4.15 | **$4.59** | $3.24 | $1.74 |
| $19.99 | $22.00 | $11.00 | $8.11 | **$8.69** | $5.99 | $2.99 |

银行卡按美国境内 2.9% + $0.30，稳定币按 1.5%；未计税费、退款和免费额度。

每笔只多赚 $0.37 到 $0.58，**不足以单独支撑第 2 期的开发和对账成本**。做第 1 期的理由是给没有国际信用卡的用户多一条路，以及没有拒付。不建议给稳定币额外折扣：省下的钱很少，还会让各端价格不一致。

## 10. 测试与度量

[不变量](../.codex/INVARIANTS.md)要求计费变更包含失败注入、重试和对账测试。除现有用例外，至少补：

- 反查会话的 5xx、超时、空结果三种情况分别处理；
- 事件乱序：退款先于入账到达时必须重试，不能丢；
- 入账成功但付款明细写入失败，余额正确且明细可补；
- 回滚到旧版本再升级，交易索引与付款明细都不丢；
- 开关默认关闭，缺少环境变量时不出现稳定币；
- 日志里没有钱包地址、签名和密钥。

上线后看四个数：稳定币占成功充值的比例、付款页放弃率、退款失败数、人工处理数。**连续 60 天占比低于 5%，就不启动第 2、3 期。** 这个阈值是建议值，没有历史数据支撑。

## 11. 需要所有者拍板

| # | 问题 | 建议 |
|---|---|---|
| D1 | Stripe 收款主体在哪个国家或州？ | 决定第 1 期能否开始，仓库里查不到 |
| D2 | 稳定币付款是否可退？ | 与银行卡同一政策，原路退回 |
| D3 | 除中国大陆和制裁地区外，还排除哪些国家？ | 由法律顾问给出排除清单。只对主体所在国开放虽然最稳，但会失去服务海外用户这个主要好处 |
| D4 | 谁来做法律和税务确认？ | 启用生产开关前完成 |
| D5 | 是否重开"不做钱包、自主支付"的决定？ | 不重开 |

4.4 的退款漏扣与 I4、I5 的充值入口不依赖以上任何一项，已经先做。

## 12. 明确不做

| 不做 | 理由 |
|---|---|
| 自己收币、托管钱包、保管私钥 | 安全与合规责任远大于省下的手续费 |
| 发行代币、积分或 NFT | 违反"不做不透明计费单位"的既有决定，并带来证券与监管风险 |
| 收 BTC、ETH、USDT | 价格波动、退款金额争议；USDT 在欧盟受限 |
| 匿名按次付费推理 | 绕过统一准入，见第 6 节 |
| iOS 内的加密支付或外链引导 | 违反 App Store 3.1.1 |
| 稳定币自动续费 | 账号与计费方案已定 v1 不做订阅 |
