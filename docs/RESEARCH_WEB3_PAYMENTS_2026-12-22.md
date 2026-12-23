# Web3 与加密货币支付调研：收款通道、agent 支付协议与合规边界

> 调研日期：2026-12-22。代码基线：LISA `e125b311`（v0.36.0）。对应方案：[Web3 与加密货币支付接入方案](PLAN_WEB3_PAYMENTS_2026-12-22.md)。
> 证据标记：〔官方〕产品文档、法规原文或监管机构页面；〔二手〕媒体、竞品或汇总页；〔推断〕本文的判断。没有注册商户、没有调用任何支付接口，也没有做过链上转账。合规部分是工程团队的资料整理，不是法律或税务意见。

## 1. 主要发现

1. **LISA 现有的 Stripe Checkout 已满足稳定币收款的接入条件。** Stripe 的稳定币以动态支付方式出现在托管 Checkout 里，商户不用改结账代码；LISA 创建会话时没有写死 `payment_method_types`，正好走这条路径。剩下的门槛是账号资格和 Stripe 审核。
2. **资格取决于收款主体所在地。** 正式开放的只有美国主体，且不含纽约州；欧盟、香港、墨西哥、瑞士是非公开预览。
3. **独立加密收单商的格局在 2026 年变了。** 据二手资料，Coinbase Commerce 已于 2026-03-31 对美国和新加坡以外的商户关闭，而替代品 Coinbase Business 只开放给这两地的主体。
4. **agent 自主付款的协议已经可用，真实需求仍然很小。** x402 与 MPP 都有官方文档和服务商支持，但去掉刷量后的交易额只有百万美元级。
5. **最接近 LISA 的先例是 OpenRouter。** 它同样出售预付推理额度，做法是人用稳定币买额度、agent 用专门接口充值，两者都落到同一个余额，而不是对每次推理匿名收费。
6. **两条硬边界：iOS 应用内不能出现加密支付；不能向中国大陆用户提供或宣传。**

## 2. 收款通道对比

| 通道 | 主体要求 | 费用 | 到账 | 退款 | 对 LISA 的改动 |
|---|---|---|---|---|---|
| Stripe 稳定币 | 美国（纽约州除外）正式开放；欧盟、香港、墨西哥、瑞士为预览〔官方〕 | 1.5%〔官方〕 | 法币，进 Stripe 余额 | 支持全额和部分，以稳定币退回原钱包〔官方〕 | 结账代码不变，补退款失败处理与展示 |
| Coinbase Business Checkouts | 美国、新加坡〔二手〕 | 新加坡约 1%〔二手〕 | USDC；可按法币标价再换算〔官方〕 | 有全额与部分退款接口〔官方〕 | 新 provider、webhook、对账 |
| CoinGate | 需商户审核，未逐国核实 | 1%〔官方〕 | 未核实 | 有退款功能，流程未核实〔官方〕 | 同上 |
| NOWPayments | 需商户审核，未逐国核实 | 1%〔官方〕 | 未核实 | 未核实 | 同上 |
| BTCPay Server | 无，自托管 | 无平台费，付链上费〔官方〕 | 自己的钱包 | 自行转账 | 要运维节点、钱包和密钥 |

### 2.1 Stripe 稳定币

- **币种与网络**：USDC（Tempo、Ethereum、Solana、Polygon、Base）；USDP、USDG 仅限美国〔官方〕。
- **标价**：USD。单笔上限 10,000 美元；没有拒付，也不支持手动请款〔官方〕。
- **费用口径**：1.5% 已含法币转换、钱包与反洗钱筛查、欺诈防护和 gas 代付〔官方〕。
- **开通**：在 Dashboard 的 Payment methods 里申请 "Stablecoins and Crypto"，由 Stripe 审核，通过后对符合条件的顾客自动出现〔官方〕。
- **按国家控制**：Dashboard 的 Payment method rules 可以按顾客国家或金额显示、隐藏某个非银行卡支付方式，不用写代码；测试时用 `test+location_FR@example.com` 形式的邮箱模拟国家〔官方〕。
- **按会话控制**：创建 Checkout Session 时可传 `excluded_payment_method_types`，枚举值包含 `crypto`〔官方〕。
- **退款失败**：非银行卡退款在 Stripe 余额不足时直接失败，不会像银行卡那样挂起等待；失败时发出 `refund.failed`，商户要另想办法退给用户〔官方〕。
- **限制类业务**：由卖方自己维护的储值或点数"可能受到限额约束"〔官方〕。LISA 的预付额度属于这一类，开通前要向 Stripe 说明。
- **测试**：沙箱用 Polygon Amoy 测试网和 Circle 水龙头〔官方〕。

### 2.2 Coinbase Business

Checkouts API 提供单次有效的托管付款页：`X-Idempotency-Key` 幂等、自定义 metadata、默认 24 小时过期，状态为 `ACTIVE`、`PROCESSING`、`COMPLETED`、`EXPIRED`、`FAILED`、`REFUNDED`、`PARTIALLY_REFUNDED`〔官方〕。webhook 覆盖付款成功、失败、过期与退款成功、失败，签名是 HMAC-SHA256〔官方〕。响应里可能带 `x402_url`，同一笔订单可以由人或 agent 支付〔官方〕。

主体资格没能从官方页面确认：帮助中心对自动抓取返回 403，"仅美国和新加坡"是根据 MoonPay 的迁移指南（同业竞品）和 Cointelegraph 的报道归纳的，接入前要向 Coinbase 核实。

## 3. agent 支付协议

| 协议 | 机制 | 状态 | 适合什么 |
|---|---|---|---|
| x402 v2 | 服务端返回 402 与付款要求，客户端签名授权，facilitator 验证并上链结算 | 规范公开〔官方〕；基金会挂在 Linux Foundation 下，2026-07-14 开始运作〔二手〕 | 单次、固定价格的 API 或内容 |
| MPP（Stripe、Tempo） | 同样基于 402 挑战，支持稳定币和卡令牌；会话模式可按 token 累计 | Stripe 侧为预览版 API〔官方〕 | 需要会话累计、或同时收卡的服务 |

- **最低金额**：Stripe 机器支付的稳定币最低 0.01 美元，卡令牌最低 0.50 美元〔官方〕。
- **facilitator 成本**：CDP 每月前 1,000 笔免费，之后每笔 0.001 美元，每笔都做制裁与交易风险筛查〔官方〕。
- **不可逆**：x402 付款没有撤销，退款是商户另外发起的一笔转账〔官方〕。
- **真实规模**：a16z 统计 30 天内宣称 2,400 万美元，链上可见约 300 万，剔除刷量后约 160 万〔二手〕。Visa 与 Artemis 的调整后累计口径约 1,900 万美元（截至 2026-04-21），前 1% 买家约占九成〔二手〕。

这与[常驻升级方案](PLAN_ALWAYS_ON_UPGRADE_2026-09-30.md)里"x402 真实交易很少"的判断一致，三个月来没有出现推翻它的证据。

## 4. 同类做法：OpenRouter

- 人用加密货币买额度收 5%，银行卡收 5.5%（最低 0.80 美元）；最低购买 5 美元，经 Coinbase 收款〔官方〕。
- agent 充值走 `POST /api/v1/credits/purchases`：带 `Idempotency-Key`，先返回 402 报价（10 分钟过期），付款后轮询 `awaiting_payment`、`processing`、`credited`、`failed`〔官方〕。
- 文档反复强调同一个幂等键**挡不住第二次转账**，超时后要先查状态而不是重付〔官方〕。
- 加密付款不退款〔官方〕。

〔推断〕LISA 可以照搬"付款只换余额、余额再走统一准入"的结构。"不退款"不建议照搬：Stripe 稳定币支持原路退回，没有必要给加密用户更差的条款。

## 5. 平台与监管边界

| 范围 | 事实 | 对 LISA 的影响 |
|---|---|---|
| Apple 3.1.1 | 应用不得用加密货币或钱包解锁功能〔官方〕 | iOS 不出现任何加密入口、文案或链接 |
| Apple 3.1.3(b) | 多平台服务可以让用户使用在别处买到的内容，前提是应用内也以 IAP 提供〔官方〕 | 网页充的余额可在 iOS 使用，现状不变 |
| Epic 诉 Apple | 最高法院 2026-06-30 受理，外链佣金问题未决〔二手〕 | 不因此放宽 iOS 方案 |
| 中国大陆 | 银发〔2026〕42 号：虚拟货币相关业务属非法金融活动；境外单位和个人不得非法向境内主体提供相关服务；互联网企业不得提供展示、营销和导流；明知仍提供协助的境内单位和个人要追责〔官方〕 | 不向大陆用户提供；中文页面不宣传；运营人员若在境内，先取得法律意见 |
| 美国制裁 | OFAC 指引适用严格责任，建议地理定位、IP 拦截与钱包筛查；有服务商因未筛查商户的买家而和解的案例〔官方〕 | 优先选自带筛查的服务商，并保留按国家关闭的能力 |
| 美国 GENIUS Act | 2027-01-18 生效，OCC 最终规则针对发行方〔二手〕 | 未见对普通收款商户的直接义务，生效前复核 |
| 欧盟 MiCA | 过渡期 2026-07-01 结束；USDT 退出受监管平台，USDC、EURC 已获授权〔二手〕 | 不收 USDT |
| 香港 | 《稳定币条例》自 2025-08-01 起对发行人发牌〔官方〕 | 约束发行方；收款资格看服务商 |
| 美国税务 | 收到加密货币按公允价值计入收入，之后处置另计损益〔官方〕 | 以法币结算可避开持币损益核算 |

## 6. 没有核实的部分

- LISA 收款主体的国家或州、Stripe 账号类型、现有退款条款：仓库里没有记录。
- Stripe 是否会批准"预付 AI 额度"使用稳定币：要提交申请才知道。
- 稳定币付款与退款在 webhook 里的完整字段：下载的 Charge 与 Refund 对象文档没有列出加密支付子字段，要在沙箱里抓真实事件。
- Coinbase Business 的主体资格与费率；CoinGate、NOWPayments 的逐国可用性和退款流程。
- 有多少 LISA 用户想用加密货币付款：没有任何数据。
- 以下六个来源只读了搜索摘要，没有打开原文：Linux Foundation、Cointelegraph、The Defiant、TNW、The Paypers、CoinPaprika。引用其中的日期和数字前要先核对原文。

## 7. 来源

访问日期均为 2026-12-22。

**Stripe**：[稳定币付款](https://docs.stripe.com/payments/stablecoin-payments) · [开通步骤](https://docs.stripe.com/payments/accept-stablecoin-payments) · [动态支付方式](https://docs.stripe.com/payments/payment-methods/dynamic-payment-methods) · [支付方式规则](https://docs.stripe.com/payments/payment-method-rules) · [Checkout Session 参数](https://docs.stripe.com/api/checkout/sessions/create) · [退款](https://docs.stripe.com/refunds) · [费用](https://stripe.com/pricing/local-payment-methods) · [限制类业务](https://stripe.com/legal/restricted-businesses) · [机器支付](https://docs.stripe.com/payments/machine) · [x402](https://docs.stripe.com/payments/machine/x402) · [MPP](https://docs.stripe.com/payments/machine/mpp) · [MPP 会话](https://docs.stripe.com/payments/machine/mpp/sessions)

**Coinbase 与其他收单商**：[Checkouts API](https://docs.cdp.coinbase.com/coinbase-business/checkout-apis/overview) · [webhook 验签](https://docs.cdp.coinbase.com/webhooks/verify-signatures) · [CDP facilitator](https://docs.cdp.coinbase.com/x402/seller/facilitator) · [x402 FAQ](https://docs.cdp.coinbase.com/x402/support/faq) · [Commerce 关闭与迁移（MoonPay）](https://www.moonpay.com/newsroom/coinbase-commerce-shutdown-guide-for-merchants) · [Coinbase Business 进入新加坡（Cointelegraph）](https://cointelegraph.com/news/coinbase-business-singapore-first-international-expansion) · [CoinGate 费用](https://coingate.com/pricing) · [NOWPayments 费用](https://nowpayments.io/pricing) · [BTCPay FAQ](https://docs.btcpayserver.org/FAQ/General/)

**协议与市场**：[x402 v2 规范](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md) · [x402 Foundation](https://www.linuxfoundation.org/press/linux-foundation-announces-operational-launch-of-x402-foundation-to-standardize-internet-native-payments-for-ai-agents-and-applications) · [a16z 的交易额分析](https://a16zcrypto.com/posts/article/ai-agent-payments-honest-number) · [Visa 与 Artemis 口径（The Defiant）](https://thedefiant.io/converge/infrastructure/visa-s-sheffield-pegs-adjusted-x402-volume-at-19m) · [OpenRouter FAQ](https://openrouter.ai/docs/faq) · [OpenRouter agent 充值](https://openrouter.ai/docs/guides/features/agent-credit-purchases)

**平台与监管**：[App Store 审核指南](https://developer.apple.com/app-store/review/guidelines/) · [最高法院受理 Epic 案（TNW）](https://thenextweb.com/news/supreme-court-apple-epic-contempt-app-store-commission) · [银发〔2026〕42 号（证监会）](https://www.csrc.gov.cn/csrc/c100028/c7614318/content.shtml) · [OFAC 虚拟货币合规指引](https://ofac.treasury.gov/media/913571/download?inline) · [IRS 虚拟货币问答](https://www.irs.gov/individuals/international-taxpayers/frequently-asked-questions-on-virtual-currency-transactions) · [GENIUS Act 的 OCC 规则（The Paypers）](https://thepaypers.com/regulations/news/occ-finalises-genius-act-rule-for-payment-stablecoin-issuers) · [MiCA 过渡期结束（CoinPaprika）](https://coinpaprika.com/news/mica-transitional-period-ends-1-july-2026/) · [香港金管局稳定币发行人制度](https://www.hkma.gov.hk/eng/key-functions/international-financial-centre/stablecoin-issuers/)
