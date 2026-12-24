/**
 * /account — the signed-in self-service page for DESKTOP/WEB users
 * (PLAN_ACCOUNTS_BILLING B8c): session window, credits, Stripe top-up,
 * sign-out. Served post-gate, so an unauthenticated browser lands on the
 * login page instead. The iOS app never links here (3.1.1 hygiene) — its
 * purchases go through StoreKit.
 *
 * NOTE: one template literal — NO backticks inside (island.ts trap).
 */
import { PAGE_APPEARANCE_CSS, PAGE_APPEARANCE_JS } from "./page-appearance.js";

export const ACCOUNT_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LISA — Account</title>
<style>
  ${PAGE_APPEARANCE_CSS}
  * { box-sizing: border-box; margin: 0; }
  [hidden] { display: none !important; }
  body {
    min-height: 100vh; display: grid; place-items: center;
    background: var(--page-bg); color: var(--page-text);
    font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .card {
    width: min(92vw, 430px); padding: 32px 28px; border-radius: 16px;
    background: var(--page-card); border: 1px solid var(--page-border);
  }
  h1 { font-size: 22px; margin-bottom: 18px; }
  .row { display: flex; justify-content: space-between; margin: 8px 0; font-size: 15px; }
  .row .k { color: var(--page-muted); }
  .bar { height: 8px; border-radius: 4px; background: var(--page-border); overflow: hidden; margin: 10px 0 18px; }
  .bar > div { height: 100%; background: var(--page-success); }
  h2 { font-size: 14px; color: var(--page-muted); margin: 22px 0 8px; }
  button {
    width: 100%; margin-top: 8px; padding: 11px; border: 0; border-radius: 10px;
    background: var(--page-inset); color: var(--page-text); font-size: 15px; cursor: pointer;
    border: 1px solid var(--page-border); text-align: left; display: flex; justify-content: space-between;
  }
  button:hover { border-color: var(--page-accent); }
  button.quiet { background: transparent; border: 0; color: var(--page-muted); text-align: center; display: block; }
  .note { color: var(--page-muted); font-size: 12px; margin-top: 14px; }
  #walletpay .packs { display: flex; gap: 8px; }
  #walletpay .packs button { justify-content: center; }
  #wallet-panel { border: 1px solid var(--page-border); border-radius: 10px; padding: 12px; margin-top: 10px; font-size: 13px; }
  #wallet-panel code { display: block; overflow-wrap: anywhere; font-size: 14px; user-select: all; }
  #wallet-panel .copyrow { display: flex; align-items: center; gap: 10px; margin: 4px 0 12px; }
  #wallet-panel .copyrow code { flex: 1; }
  #wallet-panel .copyrow button { width: auto; margin: 0; padding: 6px 12px; align-items: center; }
  #wallet-status { margin-top: 12px; }
  .ok { color: var(--page-success); font-size: 13px; margin-bottom: 10px; display: none; }
</style>
<script>${PAGE_APPEARANCE_JS}</script>
</head>
<body>
<div class="card">
  <div class="note" style="margin: 0 0 10px"><a href="/" style="color:var(--page-accent)">← Back to Lisa</a></div>
  <h1>Your LISA account</h1>
  <div class="ok" id="paid-ok">✓ Payment received — credits are being applied.</div>
  <div class="row"><span class="k">Signed in as</span><span id="who">…</span></div>
  <div class="row"><span class="k">Tier</span><span id="tier">…</span></div>
  <div class="row"><span class="k">Daily allowance</span><span id="allow">…</span></div>
  <div class="bar"><div id="barfill" style="width:0%"></div></div>
  <div class="row"><span class="k">Welcome credit</span><span id="grant">…</span></div>
  <div class="row"><span class="k">Credits</span><span id="credits">…</span></div>

  <div id="topup" style="display:none">
    <h2>Add credits (never expire; any purchase also raises your free daily allowance for 30 days)</h2>
    <button data-pack="5"><span>$5.00 credits · Tier 1</span><b>$4.99</b></button>
    <button data-pack="10"><span>$10.50 credits (+5%) · Tier 1</span><b>$9.99</b></button>
    <button data-pack="20"><span>$22.00 credits (+10%) · Tier 2</span><b>$19.99</b></button>
    <div class="note" id="topup-error" role="alert" hidden>Checkout did not open. You have not been charged. Try again in a moment.</div>
    <div class="note" id="stablecoin-note" hidden>If you pay with a stablecoin, any refund goes back as a stablecoin to the wallet you paid from. We cannot send it to a different wallet.</div>
  </div>

  <div id="walletpay" hidden>
    <h2>Pay from a crypto wallet (USDC or USD₮0 on X Layer)</h2>
    <div class="packs">
      <button data-wallet-pack="5"><b>$4.99</b></button>
      <button data-wallet-pack="10"><b>$9.99</b></button>
      <button data-wallet-pack="20"><b>$19.99</b></button>
    </div>
    <div class="note" id="wallet-error" role="alert" hidden></div>
    <div id="wallet-panel" hidden>
      <div>Send exactly this amount</div>
      <div class="copyrow"><code id="wallet-amount"></code><button data-copy="wallet-amount">Copy</button></div>
      <div>To this address on X Layer</div>
      <div class="copyrow"><code id="wallet-address"></code><button data-copy="wallet-address">Copy</button></div>
      <button id="wallet-send" hidden><span>Pay with my browser wallet</span><b></b></button>
      <div role="status" id="wallet-status">Waiting for your payment. It usually takes about five minutes to confirm.</div>
      <div class="note">
        The amount is yours alone: it is how we know who paid, so every digit has to arrive. An exchange may take
        its fee out of the amount; send from your own wallet instead. Only X Layer works. A transfer on another
        network, or of another token, does not reach us and may be lost.
      </div>
      <div class="note">
        You can close this page; credits arrive once the network confirms. X Layer payments are public. A refund goes
        back to the wallet that paid. Not offered in mainland China or anywhere stablecoin payments are restricted.
      </div>
    </div>
  </div>

  <h2>Your Mac</h2>
  <div class="row" style="display:block; font-size: 13px; color: var(--page-muted);">
    Cloud Lisa carries her soul, memory, knowledge and chat. Terminal control,
    screen sense and local dispatch live on your own machine — by design.
    Pair the Mac app to bring them into this account (identity bridge, coming
    soon). <a href="https://meetlisa.ai/install" style="color:var(--page-accent)">Get the Mac app →</a>
  </div>

  <button class="quiet" id="logout">Sign out</button>
  <div class="note">Buying in the iOS app works too — credits roam with the account either way.</div>
</div>
<script>
  const $ = (id) => document.getElementById(id);
  if (location.search.includes("paid=1")) $("paid-ok").style.display = "block";
  const dollars = (m) => "$" + (Math.max(0, m || 0) / 1e6).toFixed(2);
  async function refresh() {
    const me = await fetch("/api/auth/me").then((r) => r.json()).catch(() => null);
    if (me && me.signedIn) $("who").textContent = me.email || me.uid;
    const q = await fetch("/api/billing/quota").then((r) => r.json()).catch(() => null);
    if (q && q.available) {
      $("tier").textContent = q.tier;
      $("allow").textContent = dollars(q.remainingMicroUSD) + " of " + dollars(q.windowMicroUSD) + " left";
      $("grant").textContent = dollars(q.grantMicroUSD);
      $("credits").textContent = dollars(q.paidMicroUSD);
      const pct = q.windowMicroUSD ? Math.min(100, 100 * (q.remainingMicroUSD / q.windowMicroUSD)) : 0;
      $("barfill").style.width = pct + "%";
    }
    const cfg = await fetch("/api/auth/config").then((r) => r.json()).catch(() => null);
    if (cfg && cfg.stripe) $("topup").style.display = "block";
    if (cfg && cfg.stripeStablecoin) $("stablecoin-note").hidden = false;
    if (cfg && cfg.wallet) $("walletpay").hidden = false;
  }
  refresh();
  document.querySelectorAll("#topup button").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      $("topup-error").hidden = true;
      const res = await fetch("/api/billing/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pack: btn.dataset.pack }),
      }).catch(() => null);
      btn.disabled = false;
      const body = res && res.ok ? await res.json().catch(() => null) : null;
      if (body && body.url) location.href = body.url;
      else $("topup-error").hidden = false;
    });
  });
  // ── Pay from a wallet ──
  const wallet = window.okxwallet || window.ethereum;
  let quote = null;
  let polling = 0;
  async function askWallet(path, pack) {
    const res = await fetch("/api/billing/wallet/" + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pack }),
    }).catch(() => null);
    const body = res && res.ok ? await res.json().catch(() => null) : null;
    return { status: res ? res.status : 0, body };
  }
  function walletError(text) {
    $("wallet-error").textContent = text;
    $("wallet-error").hidden = !text;
  }
  function watchPayment() {
    clearInterval(polling);
    const watched = quote;
    polling = setInterval(async () => {
      if (document.hidden) return;
      const { status, body: now } = await askWallet("check", watched.pack);
      if (quote !== watched) return;
      if (status === 404 || (now && now.address !== watched.address)) {
        clearInterval(polling);
        $("wallet-panel").hidden = true;
        walletError("These payment details are no longer valid. Do not send anything to the old address. Choose a pack again. If you have already paid and your credits do not arrive, contact support with the transaction hash.");
        return;
      }
      if (!now || now.payments <= watched.payments) return;
      clearInterval(polling);
      $("wallet-status").textContent = "✓ Payment received. Your credits have been added.";
      refresh();
    }, 15000);
  }
  document.querySelectorAll("[data-wallet-pack]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      walletError("");
      btn.disabled = true;
      const { status, body: next } = await askWallet("quote", btn.dataset.walletPack);
      btn.disabled = false;
      if (!next) {
        $("wallet-panel").hidden = true;
        clearInterval(polling);
        walletError(
          status === 403
            ? "Confirm your email address first: sign out, then sign in with an emailed code."
            : "Wallet payments are not available right now. Nothing has been charged. Try again in a moment.",
        );
        return;
      }
      quote = next;
      $("wallet-amount").textContent = quote.amount;
      $("wallet-address").textContent = quote.address;
      $("wallet-status").textContent =
        "Waiting for your payment. It usually takes about five minutes to confirm.";
      $("wallet-send").hidden = !wallet;
      $("wallet-send").disabled = false;
      $("wallet-send").querySelector("b").textContent = quote.amount + " " + quote.tokens[0].symbol;
      $("wallet-panel").hidden = false;
      watchPayment();
    });
  });
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await navigator.clipboard.writeText($(btn.dataset.copy).textContent).then(() => true, () => false);
      btn.textContent = ok ? "Copied" : "Select and copy";
      setTimeout(() => (btn.textContent = "Copy"), 1500);
    });
  });
  // Fills in the transfer; the wallet shows it and only the user can approve it.
  $("wallet-send").addEventListener("click", async () => {
    const { address, units, chainId, tokens } = quote;
    const chain = "0x" + chainId.toString(16);
    const pad = (hex) => hex.padStart(64, "0");
    walletError("");
    $("wallet-send").disabled = true;
    try {
      const [from] = await wallet.request({ method: "eth_requestAccounts" });
      await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain }] });
      if (Number(await wallet.request({ method: "eth_chainId" })) !== chainId) throw new Error("wrong network");
      const data = "0xa9059cbb" + pad(address.slice(2)) + pad(BigInt(units).toString(16));
      await wallet.request({ method: "eth_sendTransaction", params: [{ from, to: tokens[0].contract, value: "0x0", data }] });
      $("wallet-status").textContent = "Payment sent. Waiting for the network to confirm it, about five minutes.";
      return; // still disabled: a second click would pay again
    } catch (err) {
      walletError(
        err && err.code === 4001
          ? "You cancelled the payment in your wallet. Nothing was sent."
          : "Your wallet reported a problem. Check its history before you try again: the payment may have gone out. It needs enough " + tokens[0].symbol + " on X Layer, and some OKB for the fee.",
      );
    }
    $("wallet-send").disabled = false;
  });
  $("logout").addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.replace("/");
  });
</script>
</body>
</html>
`;
