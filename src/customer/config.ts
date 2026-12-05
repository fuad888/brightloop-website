// Pure "may the customer module run here?" rules. No imports on purpose: scripts/customer-smoke.mjs loads this file
// in a plain Node process to test the rules for a non-local host, which a local `wrangler dev` cannot simulate.
//
// Rules for a request:
//  - EMAIL_DEV_LOG / CUSTOMER_NET_CHECKS are local-testing switches (they print tokens / skip the MX and leak checks):
//    the module refuses to run on a non-local host while either is set.
//  - CUSTOMER_DATA_KEY must be present and 32 bytes (base64).
//  - Turnstile keys (TURNSTILE_SITE_KEY + TURNSTILE_SECRET_KEY) are MANDATORY on every non-local host. The login lockout
//    relies on a captcha path: without Turnstile an account-wide lock could only be waited out, i.e. anyone who knows a
//    customer's email could keep them out. With Turnstile a locked account still accepts the right password plus a
//    fresh Turnstile pass. The OWNER MUST SET BOTH TURNSTILE KEYS on staging and production before enabling the module.
//    Locally (no keys) the per-(email, IP) lock and the high global limit apply instead; that is for development only.

interface ConfigEnv {
  CUSTOMER_DATA_KEY?: string;
  EMAIL_DEV_LOG?: string;
  CUSTOMER_NET_CHECKS?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}

/** Hosts a developer machine serves from. */
export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/** True when CUSTOMER_DATA_KEY is present and decodes to exactly 32 bytes. */
export function dataKeyOk(env: ConfigEnv): boolean {
  try {
    if (!env.CUSTOMER_DATA_KEY) return false;
    return atob(env.CUSTOMER_DATA_KEY.trim().replace(/-/g, "+").replace(/_/g, "/")).length === 32;
  } catch {
    return false;
  }
}

export type BlockReason = "test-switch" | "data-key" | "turnstile";

/** Why the module must answer 503 for this host, or null when it may run (migration check is separate). */
export function moduleBlockReason(env: ConfigEnv, hostname: string): BlockReason | null {
  const local = isLocalHost(hostname);
  if (!local && (env.EMAIL_DEV_LOG === "true" || !!env.CUSTOMER_NET_CHECKS)) return "test-switch";
  if (!dataKeyOk(env)) return "data-key";
  if (!local && !((env.TURNSTILE_SITE_KEY || "").trim() && (env.TURNSTILE_SECRET_KEY || "").trim())) return "turnstile";
  return null;
}
