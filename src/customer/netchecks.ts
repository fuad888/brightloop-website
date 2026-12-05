// Network-based registration checks. Both fail OPEN: a DNS or HIBP outage must never block a registration.
//  - MX check through Cloudflare DNS-over-HTTPS (result cached for one day per isolate).
//  - Have I Been Pwned "range" API (k-anonymity: only the first 5 hex chars of the SHA-1 leave the Worker).
// CUSTOMER_NET_CHECKS is a LOCAL TESTING switch ("off" skips both; "mock" uses deterministic fakes). It must never
// be set in wrangler.jsonc or as a production secret.
import type { Env } from "../env";
import { toHex } from "../lib/crypto";

const DOH = "https://cloudflare-dns.com/dns-query";
const HIBP = "https://api.pwnedpasswords.com/range/";
const DAY_MS = 86_400_000;
const TIMEOUT_MS = 2500;
const CACHE_MAX = 500;

export type MxResult = "ok" | "bad" | "unknown";
const mxCache = new Map<string, { result: MxResult; at: number }>();

interface DohAnswer { type: number; data: string }
interface DohResponse { Status: number; Answer?: DohAnswer[] }

async function doh(name: string, type: "MX" | "A" | "AAAA"): Promise<DohResponse | null> {
  try {
    const res = await fetch(`${DOH}?name=${encodeURIComponent(name)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return (await res.json()) as DohResponse;
  } catch {
    return null;
  }
}

/** "bad" only when DNS clearly says the domain cannot receive mail; anything uncertain is "unknown" (allowed). */
export async function checkMx(env: Env, rawDomain: string): Promise<MxResult> {
  const mode = env.CUSTOMER_NET_CHECKS;
  if (mode === "off") return "ok";
  if (mode === "mock") return rawDomain.toLowerCase().startsWith("nomx.") ? "bad" : "ok";
  let domain: string;
  try {
    domain = new URL(`http://${rawDomain}`).hostname; // punycode for IDN domains
  } catch {
    return "bad";
  }
  if (!/^[a-z0-9.-]+$/.test(domain) || !domain.includes(".")) return "bad";

  const cached = mxCache.get(domain);
  if (cached && Date.now() - cached.at < DAY_MS) return cached.result;

  let result: MxResult = "unknown";
  const mx = await doh(domain, "MX");
  if (mx) {
    if (mx.Status === 3) result = "bad"; // NXDOMAIN
    else if (mx.Status === 0) {
      const records = (mx.Answer ?? []).filter((r) => r.type === 15);
      if (records.length > 0) {
        // A single "0 ." record is a "null MX": the domain explicitly accepts no mail.
        const nullMx = records.every((r) => /^0\s+\.?$/.test(r.data.trim()));
        result = nullMx ? "bad" : "ok";
      } else {
        // No MX: mail servers fall back to the A/AAAA record (RFC 5321 5.1).
        const [a, aaaa] = await Promise.all([doh(domain, "A"), doh(domain, "AAAA")]);
        if (a && aaaa) result = (a.Answer ?? []).some((r) => r.type === 1) || (aaaa.Answer ?? []).some((r) => r.type === 28) ? "ok" : "bad";
      }
    }
  }
  if (result !== "unknown") {
    if (mxCache.size >= CACHE_MAX) mxCache.delete(mxCache.keys().next().value as string);
    mxCache.set(domain, { result, at: Date.now() });
  }
  return result;
}

/** Mock mode treats exactly this password as "leaked" so the rejection path can be tested offline. */
export const MOCK_LEAKED_PASSWORD = "Password123!";

/** True when the password appears in a known breach. Fails open (returns false) on any error. */
export async function isPwnedPassword(env: Env, password: string): Promise<boolean> {
  const mode = env.CUSTOMER_NET_CHECKS;
  if (mode === "off") return false;
  if (mode === "mock") return password === MOCK_LEAKED_PASSWORD;
  try {
    const sha1 = toHex(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password))).toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);
    const res = await fetch(HIBP + prefix, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return false;
    for (const line of (await res.text()).split("\n")) {
      const [s, count] = line.trim().split(":");
      if (s === suffix && Number(count) > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}
