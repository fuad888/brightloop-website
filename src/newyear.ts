// New Year season (flying Santa, snow, gift wheel). The layer is added to the finished HTML here instead
// of in the three page shells (public, customer panel, Palleto), so removing the season means deleting
// this file, its two lines in index.tsx, content/new-year.ts and public/assets/newyear.*.
//
// The spin is decided and recorded here (table ny_spins), never in the browser: the visitor gets an
// HttpOnly cookie, and asking again with it returns the same gift.
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { GIFTS, NEW_YEAR, NEW_YEAR_TEXT } from "./content/new-year";
import type { AppEnv } from "./env";
import { isLang, type Lang } from "./i18n/strings";
import { sha256Hex } from "./lib/crypto";
import { clientIp, sameOrigin, scriptJson } from "./lib/security";
import { isEmail, oneLine, str } from "./lib/validate";
import { hit } from "./models/ratelimit";
import { WHATSAPP_URL } from "./views/sections";

// Bump when public/assets/newyear.js or newyear.css changes.
const V = "20261227b";

/** Public and customer pages only: not /admin, /pay (its own strict CSP), OAuth or the APIs. */
const PAGES = /^\/(en|de|az|account)(\/|$)/;

export const newYearOn = (env: Pick<AppEnv["Bindings"], "NEW_YEAR_LIVE">, now = Date.now()) =>
  env.NEW_YEAR_LIVE === "true" && now < NEW_YEAR.endsAt;

const data = (lang: Lang) => ({
  endsAt: NEW_YEAR.endsAt,
  wa: WHATSAPP_URL,
  privacy: `/${lang}/privacy`,
  gifts: GIFTS.map((g) => ({ id: g.id, lines: g.lines[lang], name: g.name[lang], terms: g.terms[lang] })),
  t: NEW_YEAR_TEXT[lang],
});

export const newYear: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  if (!newYearOn(c.env) || !PAGES.test(new URL(c.req.url).pathname)) return;
  if (!c.res.headers.get("Content-Type")?.startsWith("text/html")) return;
  // <html lang> comes before <head> and <body>, so the language is known by the time they are reached.
  let lang: Lang = "en";
  c.res = new HTMLRewriter()
    .on("html", {
      element(el) {
        const l = el.getAttribute("lang") ?? "";
        if (isLang(l)) lang = l;
      },
    })
    .on("head", {
      element(el) {
        el.append(`<link rel="stylesheet" href="/assets/newyear.css?v=${V}">`, { html: true });
      },
    })
    .on("body", {
      element(el) {
        el.append(`<script type="application/json" id="ny-data">${scriptJson(data(lang))}</script><script src="/assets/newyear.js?v=${V}" defer></script>`, { html: true });
      },
    })
    .transform(c.res);
};

// ---------- Spin and claim: /api/new-year ----------

const COOKIE = "bl_ny";
const COOKIE_PATH = "/api/new-year";
const DAY_MS = 24 * 60 * 60 * 1000;
// Someone who clears cookies gets a new spin, so spins are capped per connection. Offices and mobile
// carriers share addresses, so the cap cannot be 1.
const SPINS_PER_DAY = 5;
const CLAIMS_PER_HOUR = 10;
const MAX_BODY = 2048;
/** Shared mail providers: two addresses there do not mean the same business. */
const FREE_MAIL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|mail|inbox|list|bk|yandex|gmx|web|t-online|proton|protonmail|aol)\./;

interface Spin {
  id: string;
  gift: string;
  claimed_at: number | null;
}

async function currentSpin(c: Context<AppEnv>): Promise<Spin | null> {
  const token = getCookie(c, COOKIE) ?? "";
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  return c.env.DB.prepare("SELECT id, gift, claimed_at FROM ny_spins WHERE id = ?").bind(await sha256Hex(token)).first<Spin>();
}

/** Every gift has the same chance: values that would favour the first ones are drawn again. */
function drawGift(): string {
  const limit = Math.floor(0x1_0000_0000 / GIFTS.length) * GIFTS.length;
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n);
  while (n[0] >= limit);
  return GIFTS[n[0] % GIFTS.length].id;
}

const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");

export const newYearApi = new Hono<AppEnv>();

newYearApi.use("*", async (c, next) => {
  if (!newYearOn(c.env)) return c.json({ error: "not_found" }, 404);
  if (c.req.method === "POST" && !sameOrigin(c.req.raw)) return c.json({ error: "forbidden_origin" }, 403);
  await next();
  c.header("Cache-Control", "no-store");
});

newYearApi.get("/", async (c) => {
  const spin = await currentSpin(c);
  return c.json({ gift: spin?.gift ?? null, claimed: Boolean(spin?.claimed_at) });
});

newYearApi.post("/spin", async (c) => {
  const existing = await currentSpin(c);
  if (existing) return c.json({ gift: existing.gift, claimed: Boolean(existing.claimed_at) });
  if ((await hit(c.env.DB, "nyspin", clientIp(c.req.raw), DAY_MS)) > SPINS_PER_DAY) return c.json({ error: "limit" }, 429);

  const lang = c.req.query("lang") ?? "";
  const token = newToken();
  const gift = drawGift();
  await c.env.DB.prepare("INSERT INTO ny_spins (id, gift, language, created_at) VALUES (?, ?, ?, ?)")
    .bind(await sha256Hex(token), gift, isLang(lang) ? lang : "en", Date.now())
    .run();
  setCookie(c, COOKIE, token, { path: COOKIE_PATH, httpOnly: true, sameSite: "Lax", secure: new URL(c.req.url).protocol === "https:", maxAge: 60 * 24 * 60 * 60 });
  return c.json({ gift, claimed: false });
});

newYearApi.post("/claim", async (c) => {
  if (!c.req.header("Content-Type")?.startsWith("application/json")) return c.json({ error: "invalid" }, 400);
  if (Number(c.req.header("Content-Length") || "0") > MAX_BODY) return c.json({ error: "invalid" }, 400);
  const text = await c.req.text();
  let body: Record<string, unknown> = {};
  try {
    if (text.length <= MAX_BODY) body = (JSON.parse(text) as Record<string, unknown> | null) ?? {};
  } catch {
    /* handled as invalid below */
  }
  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (str(body._honey, 100)) return c.json({ ok: true });

  const email = oneLine(body.email, 150).toLowerCase();
  const business = oneLine(body.business, 100);
  if (!isEmail(email) || business.length < 2) return c.json({ error: "invalid" }, 400);

  const spin = await currentSpin(c);
  const gift = spin && GIFTS.find((g) => g.id === spin.gift);
  if (!spin || !gift) return c.json({ error: "no_spin" }, 409);
  if (spin.claimed_at) return c.json({ ok: true });
  if ((await hit(c.env.DB, "nyclaim", clientIp(c.req.raw), 60 * 60 * 1000)) > CLAIMS_PER_HOUR) return c.json({ error: "limit" }, 429);

  // Not refused, only pointed out to whoever reads the lead: "one spin per business".
  const domain = email.slice(email.indexOf("@") + 1);
  const similar = await c.env.DB.prepare(
    "SELECT COUNT(*) AS n FROM ny_spins WHERE claimed_at IS NOT NULL AND (lower(business) = lower(?1) OR (?2 <> '' AND substr(email, instr(email, '@') + 1) = ?2))",
  )
    .bind(business, FREE_MAIL.test(domain) ? "" : domain)
    .first<{ n: number }>();

  const now = Date.now();
  const rawLang = typeof body.language === "string" ? body.language : "";
  const language = isLang(rawLang) ? rawLang : "en";
  const message = [
    "New Year 2027 gift claim from the spin wheel.",
    `Gift: ${gift.name.en}`,
    `Conditions: ${gift.terms.en}`,
    `Business: ${business}`,
    "Valid until 31 January 2027, no cash alternative.",
    similar?.n ? `CHECK: ${similar.n} earlier claim(s) with the same business name or email domain.` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    // One transaction: the claim and the lead the owner reads in /admin/leads appear together.
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE ny_spins SET email = ?, business = ?, language = ?, claimed_at = ? WHERE id = ? AND claimed_at IS NULL")
        .bind(email, business, language, now, spin.id),
      c.env.DB.prepare(
        "INSERT INTO leads (name, email, service, message, language, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM ny_spins WHERE id = ? AND claimed_at = ?)",
      ).bind(business, email, "New Year gift", message, language, now, spin.id, now),
    ]);
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) return c.json({ error: "email_used" }, 409);
    throw e;
  }
  return c.json({ ok: true });
});
