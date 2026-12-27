// New Year season (flying Santa, snow, gift wheel). The layer is added to the finished HTML here instead
// of in the three page shells (public, customer panel, Palleto), so removing the season means deleting
// this file, its two lines in index.tsx, content/new-year.ts and public/assets/newyear.*.
//
// The spin is decided and recorded here (table ny_spins), never in the browser: the visitor gets an
// HttpOnly cookie, and asking again with it returns the same gift. Claiming issues a gift code
// (customer/commerce/gifts.ts) that outlives this season: one per mailbox and per device.
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { giftById } from "./content/gifts";
import { NEW_YEAR, NEW_YEAR_TEXT, SEGMENTS } from "./content/new-year";
import { announceGift } from "./customer/commerce/gift-notify";
import { giftEmailKey, insertGiftCode, newGiftCode } from "./customer/commerce/gifts";
import { giftsReady } from "./customer/commerce/ready";
import { dataKeyOk } from "./customer/config";
import { keyedHash } from "./customer/security";
import type { AppEnv } from "./env";
import { isLang, type Lang } from "./i18n/strings";
import { sha256Hex } from "./lib/crypto";
import { clientIp, sameOrigin, scriptJson } from "./lib/security";
import { isEmail, oneLine, str } from "./lib/validate";
import { hit } from "./models/ratelimit";
import { WHATSAPP_URL } from "./views/sections";

// Bump when public/assets/newyear.js or newyear.css changes.
const V = "20261228";

/** Public and customer pages only: not /admin, /pay (its own strict CSP), OAuth or the APIs. */
const PAGES = /^\/(en|de|az|account)(\/|$)/;

export const newYearOn = (env: Pick<AppEnv["Bindings"], "NEW_YEAR_LIVE">, now = Date.now()) =>
  env.NEW_YEAR_LIVE === "true" && now < NEW_YEAR.endsAt;

const data = (lang: Lang) => ({
  endsAt: NEW_YEAR.endsAt,
  wa: WHATSAPP_URL,
  privacy: `/${lang}/privacy`,
  gifts: SEGMENTS.map((s) => ({ id: s.id, lines: s.lines[lang], name: giftById(s.id)!.name[lang], terms: giftById(s.id)!.terms[lang] })),
  account: "/account/gifts",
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
// Generous on purpose: offices and mobile carriers share addresses. One gift per mailbox and device is enforced separately.
const SPINS_PER_DAY = 30;
const CLAIMS_PER_HOUR = 10;
/** Random id of this browser (also kept in localStorage): a second claim from it is refused. */
const DEVICE_COOKIE = "bl_dev";
const DEVICE_RE = /^[0-9a-f]{32}$/;
const MAX_BODY = 2048;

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
  const limit = Math.floor(0x1_0000_0000 / SEGMENTS.length) * SEGMENTS.length;
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n);
  while (n[0] >= limit);
  return SEGMENTS[n[0] % SEGMENTS.length].id;
}

/** An IPv6 subscriber holds a whole /64, so that is what counts as one network. */
function network(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = tail === undefined ? h : [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t];
  return full.slice(0, 4).map((x) => (parseInt(x, 16) || 0).toString(16)).join(":");
}

/** Hashes of every device id this request knows: the cookie and the copy the script kept. */
async function deviceHashes(c: Context<AppEnv>, sent: unknown): Promise<string[]> {
  const ids = [getCookie(c, DEVICE_COOKIE), typeof sent === "string" ? sent : ""].filter((v): v is string => !!v && DEVICE_RE.test(v));
  return Promise.all([...new Set(ids)].map((v) => keyedHash(c.env, "gift-device", v)));
}

/** The code already claimed on one of these devices, if any. */
async function claimedOnDevice(db: D1Database, hashes: string[]): Promise<boolean> {
  if (!hashes.length) return false;
  const row = await db
    .prepare(`SELECT 1 AS x FROM gift_codes WHERE campaign = ? AND device_hash IN (${hashes.map(() => "?").join(",")}) LIMIT 1`)
    .bind(NEW_YEAR.campaign, ...hashes)
    .first();
  return row != null;
}

const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");

export const newYearApi = new Hono<AppEnv>();

newYearApi.use("*", async (c, next) => {
  if (!newYearOn(c.env)) return c.json({ error: "not_found" }, 404);
  // Without the gift tables or the key a win could not become a code, so nothing is offered at all.
  if (!dataKeyOk(c.env) || !(await giftsReady(c.env.DB))) return c.json({ error: "unavailable" }, 503);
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
  // The script sends the device id it kept, for when the cookies were cleared.
  let sent: unknown = "";
  if (c.req.header("Content-Type")?.startsWith("application/json") && Number(c.req.header("Content-Length") || "0") <= 200) {
    sent = ((await c.req.json().catch(() => null)) as { device?: unknown } | null)?.device;
  }
  if (await claimedOnDevice(c.env.DB, await deviceHashes(c, sent))) return c.json({ error: "device_used" }, 409);
  if ((await hit(c.env.DB, "nyspin", network(clientIp(c.req.raw)), DAY_MS)) > SPINS_PER_DAY) return c.json({ error: "limit" }, 429);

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

  const db = c.env.DB;
  const spin = await currentSpin(c);
  const segment = spin && SEGMENTS.find((x) => x.id === spin.gift);
  const gift = segment && giftById(segment.id);
  if (!spin || !gift) return c.json({ error: "no_spin" }, 409);
  if (spin.claimed_at) return c.json({ ok: true });
  const ip = network(clientIp(c.req.raw));
  if ((await hit(db, "nyclaim", ip, 60 * 60 * 1000)) > CLAIMS_PER_HOUR) return c.json({ error: "limit" }, 429);

  const today = await db.prepare("SELECT COUNT(*) AS n FROM gift_codes WHERE campaign = ? AND created_at > ?").bind(NEW_YEAR.campaign, Date.now() - DAY_MS).first<{ n: number }>();
  if ((today?.n ?? 0) >= NEW_YEAR.claimsPerDay) return c.json({ error: "busy" }, 429); // the spin is kept for tomorrow

  const devices = await deviceHashes(c, body.device);
  if (await claimedOnDevice(db, devices)) return c.json({ error: "device_used" }, 409);
  const known = getCookie(c, DEVICE_COOKIE) ?? (typeof body.device === "string" ? body.device : "");
  const device = DEVICE_RE.test(known) ? known : newToken().slice(0, 32);

  // Shared networks are common (offices, mobile carriers), so the address only flags, it never refuses.
  const ipHash = await keyedHash(c.env, "ip", ip);
  const similar = await db
    .prepare("SELECT COALESCE(SUM(ip_hash = ?1), 0) AS network, COALESCE(SUM(lower(business) = lower(?2)), 0) AS business FROM gift_codes WHERE campaign = ?3 AND (ip_hash = ?1 OR lower(business) = lower(?2))")
    .bind(ipHash, business, NEW_YEAR.campaign)
    .first<{ network: number; business: number }>();
  const flags = [
    similar?.network ? `${similar.network} earlier claim(s) from the same network` : "",
    similar?.business ? `${similar.business} earlier claim(s) with the same business name` : "",
  ].filter(Boolean);

  const now = Date.now();
  const rawLang = typeof body.language === "string" ? body.language : "";
  const language: Lang = isLang(rawLang) ? rawLang : "en";
  const code = newGiftCode();
  const emailKey = await giftEmailKey(c.env, email);
  const message = [
    "New Year 2027 gift claim from the spin wheel.",
    `Gift: ${gift.name.en}`,
    `Code: ${code} (no expiry date)`,
    `Business: ${business}`,
    flags.length ? `CHECK: ${flags.join("; ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const unclaimed = { sql: "EXISTS (SELECT 1 FROM ny_spins WHERE id = ? AND claimed_at IS NULL)", binds: [spin.id] };

  let issued = false;
  try {
    // One transaction: the code, the lead the owner reads in /admin/leads and the claimed mark appear together,
    // and two claims of one spin cannot both pass (the spin is marked last).
    const results = await db.batch([
      insertGiftCode(db, { code, gift: gift.id, campaign: NEW_YEAR.campaign, email, emailKey, business, language, deviceHash: await keyedHash(c.env, "gift-device", device), ipHash, createdAt: now }, unclaimed),
      db.prepare(`INSERT INTO leads (name, email, service, message, language, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE ${unclaimed.sql}`)
        .bind(business, email, "New Year gift", message, language, now, spin.id),
      db.prepare("UPDATE ny_spins SET language = ?, claimed_at = ? WHERE id = ? AND claimed_at IS NULL").bind(language, now, spin.id),
    ]);
    issued = (results[0].meta.changes ?? 0) > 0;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/UNIQUE/i.test(msg) && /email_key/i.test(msg)) return c.json({ error: "email_used" }, 409);
    if (/UNIQUE/i.test(msg) && /device_hash/i.test(msg)) return c.json({ error: "device_used" }, 409);
    throw e;
  }
  if (!issued) return c.json({ ok: true });

  setCookie(c, DEVICE_COOKIE, device, { path: COOKIE_PATH, httpOnly: true, sameSite: "Lax", secure: new URL(c.req.url).protocol === "https:", maxAge: 400 * 24 * 60 * 60 });
  announceGift(c, c.env, { code, giftId: gift.id, email, business, lang: language, greeting: NEW_YEAR.greeting[language], campaignName: "New Year 2027 wheel", flags }, true);
  return c.json({ ok: true, code, device });
});
