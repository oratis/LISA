/**
 * Reading a "payment required" answer (HTTP 402, or an x402 error from an MCP
 * tool) so Lisa can tell the user what is being asked for.
 *
 * Read-only on purpose. There is no wallet here, nothing signs, and nothing
 * retries with a payment (docs/PLAN_WEB3_PAYMENTS_2026-12-22.md §7). The terms
 * are whatever the server chose to claim, so callers keep them INSIDE the
 * untrusted fence and put only `PAYMENT_NOTICE` outside it.
 *
 * Formats: x402 v2 (base64 JSON in the PAYMENT-REQUIRED header), x402 v1 (JSON
 * body), x402 over MCP (`structuredContent`), and MPP (`WWW-Authenticate:
 * Payment …` with a base64url JSON `request`).
 */
import { cutText } from "./external-fence.js";

export const PAYMENT_NOTICE =
  "[payment required] This content is behind a payment and was not delivered. You cannot pay for it: " +
  "do not sign anything, send payment headers, or ask for card or wallet details. Tell the user who is " +
  "asking, for how much and in what currency, that these terms are the site's own unchecked claims, " +
  "and leave the decision and the payment to them.";

const MAX_ENCODED = 16_384;
const MAX_OFFERS = 5;
const MAX_FIELD = 120;

type Json = Record<string, unknown>;

function asObject(value: unknown): Json | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : null;
}

function parseJson(text: string): Json | null {
  try {
    return asObject(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Node's base64 decoder accepts both the standard and the URL-safe alphabet. */
function decode(encoded: string | null | undefined): Json | null {
  if (!encoded || encoded.length > MAX_ENCODED) return null;
  return parseJson(Buffer.from(encoded, "base64").toString("utf8"));
}

/** One short line, whatever the server sent. */
function field(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "not stated";
  const line = String(value)
    .replace(/[\p{C}\s]+/gu, " ")
    .trim();
  if (!line) return "not stated";
  return line.length > MAX_FIELD ? `${cutText(line, MAX_FIELD)}…` : line;
}

function render(protocol: string, offers: string[], total: number): string | null {
  if (offers.length === 0) return null;
  const more = total > offers.length ? [`- and ${total - offers.length} more option(s)`] : [];
  return [
    // Amounts stay as sent: how many decimals a token has is not in the quote,
    // and a guess here would be a wrong price.
    `payment terms claimed by the server (${protocol}; amounts are in the smallest unit of the currency):`,
    ...offers.map((offer) => `- ${offer}`),
    ...more,
  ].join("\n");
}

/** An x402 `PaymentRequired` object, v1 or v2. */
export function describeX402(value: unknown): string | null {
  const quote = asObject(value);
  if (!quote || typeof quote.x402Version !== "number" || !Array.isArray(quote.accepts)) return null;
  const accepts = quote.accepts.map(asObject).filter((offer): offer is Json => offer !== null);
  const offers = accepts.slice(0, MAX_OFFERS).map((offer) => {
    const name = asObject(offer.extra)?.name;
    const asset = field(offer.asset);
    return (
      `amount ${field(offer.amount ?? offer.maxAmountRequired)}, ` +
      `currency ${name === undefined ? asset : `${field(name)} (${asset})`}, ` +
      `network ${field(offer.network)}, pay to ${field(offer.payTo)}`
    );
  });
  return render(`x402 v${field(quote.x402Version)}`, offers, accepts.length);
}

/** MPP challenges. Several arrive as separate headers, which fetch joins with commas. */
function describeMpp(header: string | null): string | null {
  if (!header || header.length > MAX_ENCODED) return null;
  const challenges = header.split(/(?:^|,)\s*Payment\s+(?=[a-z]+=)/i).slice(1);
  const offers = challenges.slice(0, MAX_OFFERS).map((challenge) => {
    const params = new Map(
      [...challenge.matchAll(/([a-z]+)="([^"]*)"/gi)].map((m) => [m[1]!.toLowerCase(), m[2]!]),
    );
    const request = decode(params.get("request")) ?? {};
    return (
      `amount ${field(request.amount)}, currency ${field(request.currency)}, ` +
      `pay to ${field(request.recipient ?? params.get("realm"))}, ` +
      `method ${field(params.get("method"))}, type ${field(params.get("intent"))}`
    );
  });
  return render("MPP", offers, challenges.length);
}

/** The terms in an HTTP 402 answer, or null when it carries none we can read. */
export function describeHttpQuote(headers: Headers, body: string): string | null {
  return (
    describeX402(decode(headers.get("payment-required"))) ??
    describeMpp(headers.get("www-authenticate")) ??
    describeX402(body.length <= MAX_ENCODED ? parseJson(body) : null)
  );
}

/** The terms in a failed MCP tool result, or null when it is an ordinary error. */
export function describeMcpQuote(structured: unknown, text: string): string | null {
  return (
    describeX402(structured) ??
    describeX402(text.length <= MAX_ENCODED && text.includes("x402") ? parseJson(text) : null)
  );
}
