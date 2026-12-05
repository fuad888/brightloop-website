// OAuth 2.1 (authorization code + PKCE) for remote MCP clients such as Claude Desktop, which
// can't send a static bearer header. Single owner: the consent page asks for the MCP_TOKEN secret.
// Auth codes and access tokens are stateless HMAC-signed blobs keyed by MCP_TOKEN, so no table is
// needed. Rotating MCP_TOKEN revokes every issued code and token. Off (404) unless MCP_TOKEN is set.
import { Hono, type Context } from "hono";
import type { AppEnv } from "../env";
import { randomToken, safeEqual } from "../lib/crypto";
import { clientIp } from "../lib/security";
import { hit } from "../models/ratelimit";

export const oauth = new Hono<AppEnv>();

const CODE_TTL_S = 5 * 60;
const ACCESS_TTL_S = 30 * 24 * 3600;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 15 * 60_000;
const enc = new TextEncoder();
const dec = new TextDecoder();
const nowS = () => Math.floor(Date.now() / 1000);

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(s: string): Uint8Array {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (ch) => ch.charCodeAt(0));
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(`brightloop-oauth|${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function seal(secret: string, payload: Record<string, unknown>): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body));
  return `${body}.${b64url(new Uint8Array(sig))}`;
}

async function open(secret: string, token: string, kind: string): Promise<Record<string, unknown> | null> {
  if (token.length > 2048) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  let ok = false;
  try {
    ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), unb64url(sig), enc.encode(body));
  } catch {
    return null;
  }
  if (!ok) return null;
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(dec.decode(unb64url(body)));
  } catch {
    return null;
  }
  if (p.k !== kind || typeof p.exp !== "number" || p.exp < nowS()) return null;
  return p;
}

// Used by /mcp: true if the bearer token is a valid, unexpired OAuth access token.
export async function isAccessToken(secret: string, token: string): Promise<boolean> {
  return (await open(secret, token, "at")) !== null;
}

const origin = (c: Context<AppEnv>) => new URL(c.req.url).origin;

function validRedirect(u: unknown): boolean {
  if (typeof u !== "string" || u.length > 512) return false;
  try {
    const url = new URL(u);
    return url.protocol === "https:" || (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1"));
  } catch {
    return false;
  }
}

// Returns an error message for a bad authorization request, or null if it is usable.
function checkAuthRequest(q: Record<string, string>): string | null {
  if (q.response_type !== "code") return "response_type must be code";
  if (!q.client_id || q.client_id.length > 128) return "invalid client_id";
  if (!validRedirect(q.redirect_uri)) return "invalid redirect_uri";
  if (!q.code_challenge || q.code_challenge.length > 128) return "code_challenge is required";
  if (q.code_challenge_method !== "S256") return "code_challenge_method must be S256";
  if ((q.state ?? "").length > 512) return "state too long";
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const AUTH_FIELDS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state"] as const;

function consentPage(q: Record<string, string>, error: string | null): string {
  const hidden = AUTH_FIELDS.map((k) => `<input type="hidden" name="${k}" value="${esc(q[k] ?? "")}">`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>BrightLoop MCP access</title>
<style>body{font-family:system-ui,sans-serif;max-width:420px;margin:12vh auto;padding:0 16px;color:#111}
input[type=password]{width:100%;padding:10px;font-size:16px;box-sizing:border-box;margin:8px 0}
button{padding:10px 16px;font-size:16px;cursor:pointer}.err{color:#b00020}</style></head>
<body><h1>Allow access to BrightLoop MCP?</h1>
<p>Enter the owner token to let this app manage BrightLoop site content.</p>
${error ? `<p class="err">${esc(error)}</p>` : ""}
<form method="post" action="/oauth/authorize">${hidden}
<label>Owner token<input type="password" name="owner_token" autocomplete="off" required></label>
<button type="submit">Allow</button></form></body></html>`;
}

oauth.get("/.well-known/oauth-protected-resource", (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  const o = origin(c);
  return c.json({ resource: `${o}/mcp`, authorization_servers: [o], bearer_methods_supported: ["header"] });
});

oauth.get("/.well-known/oauth-authorization-server", (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  const o = origin(c);
  return c.json({
    issuer: o,
    authorization_endpoint: `${o}/oauth/authorize`,
    token_endpoint: `${o}/oauth/token`,
    registration_endpoint: `${o}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
  });
});

// Dynamic client registration (RFC 7591). Clients are not stored: the client_id is only an
// identifier, and the owner token on the consent page is what actually grants access.
oauth.post("/oauth/register", async (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  if ((await hit(c.env.DB, "oauth-register", clientIp(c.req.raw), RATE_WINDOW_MS)) > RATE_LIMIT) {
    return c.json({ error: "rate_limited" }, 429);
  }
  let body: Record<string, unknown>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_client_metadata" }, 400);
  }
  const uris = Array.isArray(body?.redirect_uris) ? body.redirect_uris : [];
  if (!uris.length || uris.length > 10 || !uris.every(validRedirect)) {
    return c.json({ error: "invalid_redirect_uri" }, 400);
  }
  return c.json({
    client_id: `bl-${randomToken(16)}`,
    client_id_issued_at: nowS(),
    client_name: typeof body.client_name === "string" ? body.client_name.slice(0, 100) : "MCP client",
    redirect_uris: uris,
    grant_types: ["authorization_code"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
  }, 201);
});

oauth.get("/oauth/authorize", (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  const q = Object.fromEntries(AUTH_FIELDS.map((k) => [k, c.req.query(k) ?? ""]));
  const err = checkAuthRequest(q);
  if (err) return c.text(err, 400);
  return c.html(consentPage(q, null));
});

oauth.post("/oauth/authorize", async (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  const form = await c.req.parseBody();
  const q = Object.fromEntries(AUTH_FIELDS.map((k) => [k, String(form[k] ?? "")]));
  const err = checkAuthRequest(q);
  if (err) return c.text(err, 400);

  if ((await hit(c.env.DB, "oauth", clientIp(c.req.raw), RATE_WINDOW_MS)) > RATE_LIMIT) {
    return c.html(consentPage(q, "Too many attempts. Try again in 15 minutes."), 429);
  }
  if (!(await safeEqual(String(form.owner_token ?? ""), c.env.MCP_TOKEN))) {
    return c.html(consentPage(q, "Wrong owner token."), 401);
  }

  const code = await seal(c.env.MCP_TOKEN, {
    k: "code", cid: q.client_id, ru: q.redirect_uri, cc: q.code_challenge, exp: nowS() + CODE_TTL_S,
  });
  const to = new URL(q.redirect_uri);
  to.searchParams.set("code", code);
  if (q.state) to.searchParams.set("state", q.state);
  return c.redirect(to.toString(), 302);
});

oauth.post("/oauth/token", async (c) => {
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  const f = await c.req.parseBody();
  const s = (k: string) => String(f[k] ?? "");
  c.header("Cache-Control", "no-store");

  if (s("grant_type") !== "authorization_code") return c.json({ error: "unsupported_grant_type" }, 400);
  const code = await open(c.env.MCP_TOKEN, s("code"), "code");
  if (!code || code.cid !== s("client_id") || code.ru !== s("redirect_uri")) {
    return c.json({ error: "invalid_grant" }, 400);
  }
  // PKCE: the verifier must hash to the challenge sent at /authorize.
  const verifier = s("code_verifier");
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return c.json({ error: "invalid_grant" }, 400);
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(verifier));
  if (b64url(new Uint8Array(digest)) !== code.cc) return c.json({ error: "invalid_grant" }, 400);

  const access = await seal(c.env.MCP_TOKEN, { k: "at", exp: nowS() + ACCESS_TTL_S });
  return c.json({ access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S });
});
