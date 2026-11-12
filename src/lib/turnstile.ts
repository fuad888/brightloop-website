// Cloudflare Turnstile (CAPTCHA) for the contact form and the chat.
// Active only when both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set (Worker secrets),
// so the site keeps working before the keys exist.
import type { Env } from "../env";
import { safeEqual } from "./crypto";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function turnstileSiteKey(env: Env): string | null {
  const site = (env.TURNSTILE_SITE_KEY || "").trim();
  const secret = (env.TURNSTILE_SECRET_KEY || "").trim();
  return site && secret ? site : null;
}

/** Checks a widget token with Cloudflare. Fails closed: any error means "not verified". */
export async function verifyTurnstile(env: Env, token: unknown, ip: string, action: string): Promise<boolean> {
  if (typeof token !== "string" || token.length === 0 || token.length > 2048) return false;
  const body = new FormData();
  body.set("secret", (env.TURNSTILE_SECRET_KEY || "").trim());
  body.set("response", token);
  if (ip && ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean; action?: string };
    // The widget sets `action`; a token made for the contact form can't be reused for the chat.
    return data.success === true && (!data.action || data.action === action);
  } catch (e) {
    console.error("Turnstile verification failed", e);
    return false;
  }
}

// ---------- Chat pass ----------
// After one successful Turnstile check the chat gets a short-lived signed pass, so the visitor
// is only checked once per conversation. Signed with HMAC-SHA256 keyed by the Turnstile secret.

const PASS_TTL_MS = 60 * 60 * 1000;
const enc = new TextEncoder();

async function sign(env: Env, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode("chat-pass:" + (env.TURNSTILE_SECRET_KEY || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
  let s = "";
  for (const b of sig) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function issueChatPass(env: Env): Promise<string> {
  const exp = String(Date.now() + PASS_TTL_MS);
  return `v1.${exp}.${await sign(env, `v1.${exp}`)}`;
}

export async function checkChatPass(env: Env, pass: unknown): Promise<boolean> {
  if (typeof pass !== "string" || pass.length > 200) return false;
  const m = /^v1\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(pass);
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEqual(m[2], await sign(env, `v1.${m[1]}`));
}
