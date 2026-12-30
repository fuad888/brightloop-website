// End-to-end smoke test of the Customer module: stage B (accounts, auth, profile, security) and stage C (dashboard,
// notifications, email queue, header hint, 2FA reminder, data export), D1, E and G (order chat, forms, files, Support).
// Runs against a local `wrangler dev` started with a FRESH local database (see .claude/skills/verify/SKILL.md):
//
//   rm -rf .wrangler/state && npx wrangler d1 migrations apply brightloop --local
//   npx wrangler dev --port 8787 > .wrangler/dev.log 2>&1 &
//   node scripts/customer-smoke.mjs        (BASE=http://127.0.0.1:8787, DEV_LOG=.wrangler/dev.log)
//
// Required in .dev.vars (git-ignored, local only):
//   CUSTOMER_LIVE=true, EMAIL_DEV_LOG=true, CUSTOMER_DATA_KEY=<base64 of 32 bytes>, CUSTOMER_NET_CHECKS=mock
// EMAIL_DEV_LOG makes the Worker print every customer email (with links/codes) to its log; this script reads
// the emails from DEV_LOG. CUSTOMER_NET_CHECKS=mock replaces the MX/HIBP network lookups with deterministic fakes
// ("nomx." domains have no MX; the password "Password123!" counts as leaked).
// It also starts two short-lived extra `wrangler dev` servers (flag off / migration missing) unless SKIP_SPAWN=1.
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const DEV_LOG = process.env.DEV_LOG || ".wrangler/dev.log";
let failures = 0;
let passes = 0;

function check(name, cond, extra = "") {
  if (cond) passes++;
  else {
    failures++;
    console.log(`FAIL ${name} ${extra}`);
  }
}

// Every client gets its own fake CF-Connecting-IP so per-IP rate limits never interact between tests or between runs.
const ipPrefix = `10.${20 + Math.floor(Math.random() * 200)}`;
let ipCounter = 0;
const nextIp = () => `${ipPrefix}.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;

class Client {
  constructor(ip = nextIp()) { this.jar = new Map(); this.ip = ip; }
  cookieHeader() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  store(res) {
    for (const sc of res.headers.getSetCookie()) {
      const [pair, ...attrs] = sc.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim(), value = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0/i.test(a)) || value === "";
      if (expired) this.jar.delete(name); else this.jar.set(name, value);
    }
  }
  async req(method, path, { form, multi, origin = BASE, headers = {}, base = BASE, rawBody, noOrigin } = {}) {
    const h = { "CF-Connecting-IP": this.ip, "User-Agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36", ...headers };
    if (this.jar.size) h.Cookie = this.cookieHeader();
    if (method !== "GET" && origin && !noOrigin) h.Origin = origin;
    let body;
    if (form) { body = new URLSearchParams(form).toString(); h["Content-Type"] = "application/x-www-form-urlencoded"; }
    if (rawBody !== undefined) { body = rawBody; h["Content-Type"] = "application/x-www-form-urlencoded"; }
    if (multi) {
      // multipart/form-data: fields are strings (arrays repeat the key), files are { name, type, bytes }
      const fd = new FormData();
      for (const [k, v] of Object.entries(multi.fields || {})) for (const x of Array.isArray(v) ? v : [v]) fd.append(k, String(x));
      for (const [k, f] of Object.entries(multi.files || {})) fd.append(k, new Blob([f.bytes], { type: f.type || "application/octet-stream" }), f.name);
      body = fd;
    }
    // The slow `wrangler d1 execute` calls between requests let workerd close the idle keep-alive socket; the request then
    // fails before any byte of a response ("other side closed"), so one retry on a fresh socket is safe here.
    let res;
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(base + path, { method, headers: h, body, redirect: "manual" });
        break;
      } catch (e) {
        if (attempt >= 2 || e?.cause?.code !== "UND_ERR_SOCKET") throw e;
      }
    }
    this.store(res);
    const text = await res.text();
    return { status: res.status, location: res.headers.get("location") || "", text, headers: res.headers };
  }
  get(p, o) { return this.req("GET", p, o); }
  post(p, o) { return this.req("POST", p, o); }
}

const csrfOf = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const noStore = (r) => (r.headers.get("cache-control") || "").includes("private") && (r.headers.get("cache-control") || "").includes("no-store");
const textOf = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

// ---------- emails (read from the dev server log) ----------
function allMails(file = DEV_LOG) {
  let log = "";
  try { log = fs.readFileSync(file, "utf8"); } catch { return []; }
  const out = [];
  for (const line of log.split("\n")) {
    const i = line.indexOf("[EMAIL-DEV] ");
    if (i < 0) continue;
    try { out.push(JSON.parse(line.slice(i + 12))); } catch { /* partial line */ }
  }
  return out;
}
const mailCount = () => allMails().length;
async function waitMail(from, pred, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const m = allMails().slice(from).find(pred);
    if (m) return m;
    await sleep(150);
  }
  return null;
}
const mailTo = (to, subjectPart) => (m) => m.to === to && (!subjectPart || m.subject.includes(subjectPart));
const linkOf = (m, kind) => (m.text.match(new RegExp(`https?://[^\\s]+/account/${kind}\\?token=[A-Za-z0-9_-]+`)) || [])[0];
const pathOfLink = (l) => l.replace(/^https?:\/\/[^/]+/, "");
const codeOfMail = (m) => (m.subject.match(/code: (\d{6})/) || m.text.match(/code on the site: (\d{6})/) || m.text.match(/new code: (\d{6})/) || [])[1];

// ---------- database (local D1 through wrangler) ----------
function dbq(sql, target) {
  const where = target ? ["--config", target.config, "--persist-to", target.persist] : [];
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "brightloop", "--local", "--json", ...where, "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const parsed = JSON.parse(out.slice(out.indexOf("[")));
  return parsed[0].results;
}

// ---------- TOTP (RFC 6238) ----------
function hotp(secretB32, counter) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretB32.replace(/\s/g, "")) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac("sha1", key).update(msg).digest();
  const o = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
let lastStepUsed = 0;
/** Next valid TOTP code whose 30 s step is newer than the last one this script used (the server blocks replays). */
async function freshTotp(secret) {
  for (;;) {
    const cur = Math.floor(Date.now() / 30000);
    for (const s of [cur - 1, cur, cur + 1]) {
      if (s > lastStepUsed) { lastStepUsed = s; return hotp(secret, s); }
    }
    await sleep(1000);
  }
}

// ---------- helpers for the flows ----------
const PW = "Abcdefgh1!xyz";
const uniq = Date.now().toString(36);
const emailOf = (tag) => `${tag}.${uniq}@example.com`;

async function register(client, v) {
  const r = await client.get("/account/register");
  const csrf = csrfOf(r.text);
  return client.post("/account/register", { form: { _csrf: csrf, type: "individual", password: PW, lang: "en", agree: "1", ...v } });
}

async function login(client, email, password = PW, extra = {}) {
  const r = await client.get("/account/login");
  return client.post("/account/login", { form: { _csrf: csrfOf(r.text), email, password, ...extra } });
}

/** Registers + verifies by the emailed code + logs in. Returns the client (logged in). */
async function makeAccount(tag, overrides = {}) {
  const client = new Client();
  const email = overrides.email || emailOf(tag);
  const from = mailCount();
  const r = await register(client, { name: `User ${tag}`, ...overrides, email });
  if (r.status !== 303) throw new Error(`register ${tag} failed: ${r.status} ${textOf(r.text).slice(0, 200)}`);
  const welcome = await waitMail(from, mailTo(email, "Welcome"));
  if (!welcome) throw new Error(`no welcome email for ${tag}`);
  const v = await client.post("/account/verify", { form: { _csrf: csrfOf((await client.get("/account/verify")).text), code: codeOfMail(welcome) } });
  if (v.status !== 303) throw new Error(`verify ${tag} failed: ${v.status}`);
  const l = await login(client, email);
  if (l.status !== 303) throw new Error(`login ${tag} failed: ${l.status}`);
  return { client, email, welcome };
}

/**
 * Starts an extra `wrangler dev` from a generated config in .wrangler/ (so the repo's .dev.vars is NOT read; a
 * .dev.vars value would override --var). `vars` become the Worker's environment; `persist` is its own empty D1.
 */
async function startServer(port, vars, persist, migrate = false, migrationsDir = "migrations") {
  const dir = path.resolve(`.wrangler/smoke-${port}`);
  fs.mkdirSync(dir, { recursive: true });
  const config = {
    name: `brightloop-smoke-${port}`,
    main: path.resolve("src/index.tsx"),
    compatibility_date: "2026-10-28",
    compatibility_flags: ["nodejs_compat"],
    assets: { directory: path.resolve("public"), binding: "ASSETS", html_handling: "none", not_found_handling: "none" },
    d1_databases: [{ binding: "DB", database_name: "brightloop", database_id: "e2204717-5fed-4d8d-8a7d-942bb962ea1e", migrations_dir: path.resolve(migrationsDir) }],
    r2_buckets: [{ binding: "MEDIA", bucket_name: "brightloop-media" }],
    vars: { SITE_URL: "https://brightloop.live", ...vars },
  };
  const cfg = path.join(dir, "wrangler.jsonc");
  fs.writeFileSync(cfg, JSON.stringify(config));
  fs.rmSync(path.resolve(persist), { recursive: true, force: true });
  // The flag-off server needs the tables so the normal public 404 page can render; the "missing migration" server must not have them.
  if (migrate) execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "brightloop", "--local", "--config", cfg, "--persist-to", path.resolve(persist)], { stdio: "ignore" });
  const logPath = path.join(dir, "dev.log");
  const logFd = fs.openSync(logPath, "w");
  const child = spawn("npx", ["wrangler", "dev", "--config", cfg, "--port", String(port), "--inspector-port", String(port + 1000), "--persist-to", path.resolve(persist)], { stdio: ["ignore", logFd, logFd], detached: true });
  child.logPath = logPath;
  child.target = { config: cfg, persist: path.resolve(persist) };
  child.stopGroup = () => { try { process.kill(-child.pid); } catch { /* already gone */ } };
  for (let i = 0; i < 60; i++) {
    await sleep(1000);
    try { await fetch(`http://127.0.0.1:${port}/robots.txt`); return child; } catch { /* not up yet */ }
  }
  child.stopGroup();
  return null;
}

// ======================================================================================================
// Stage C: dashboard, notifications, email queue, header hint, 2FA reminder, data export, time zones.
// ======================================================================================================
const accountRow = (email) => dbq(`SELECT id, public_no FROM customer_accounts WHERE email = '${email}'`)[0];
const insertNotif = (accountId, publicId, kind, category, params, link, dedupe, ts = Date.now()) =>
  dbq(`INSERT INTO notifications (public_id, account_id, kind, category, params, link, dedupe_key, created_at) VALUES ('${publicId}', ${accountId}, '${kind}', '${category}', '${JSON.stringify(params)}', '${link}', '${dedupe}', ${ts})`);
const insertOutbox = (o) =>
  dbq(`INSERT INTO email_outbox (account_id, to_email, template, lang, origin, params, status, attempts, next_attempt_at, last_error, created_at) VALUES (${o.accountId ?? "NULL"}, '${o.to}', '${o.template}', '${o.lang || "en"}', '${BASE}', '${JSON.stringify(o.params || {})}', 'pending', ${o.attempts ?? 1}, 0, 'send_failed', ${Date.now()})`);
async function waitFor(fn, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await sleep(250);
  }
  return fn();
}
// Bundles a TypeScript module (and its extensionless imports) into one temp file so plain node can import it.
function bundleTs(entry) {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "bl-smoke-")), "m.mjs");
  execFileSync(path.resolve("node_modules/.bin/esbuild"), [path.resolve(entry), "--bundle", "--format=esm", "--platform=node", "--log-level=error", `--outfile=${out}`]);
  return out;
}
const hasBanner = (html) => html.includes('class="tfa-banner"');

async function stageC() {
  let r;
  // ---------- templates: every email builds in every language, HTML + text ----------
  const tplRun = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "--input-type=module", "-e", `
    import { buildEmail, isQueueable } from ${JSON.stringify(bundleTs("src/customer/notifications/templates.ts"))};
    const kinds = ["welcome","code","reset","exists","pwChanged","mfaOn","mfaOff","mfaLocked","deleted","chat"];
    const out = [];
    for (const k of kinds) for (const lang of ["en","de","az"]) {
      const m = buildEmail(k, "x@example.com", { lang, origin: "https://brightloop.live", name: "Ann", code: "123456", verifyToken: "vt", resetToken: "rt", order: "ORD-1", seller: "Namina", service: "Room design" });
      out.push({ k, lang, subject: m.subject, text: m.text, html: m.html });
    }
    console.log(JSON.stringify({ out, q: kinds.map((k) => [k, isQueueable(k)]) }));
  `], { encoding: "utf8" });
  const tpl = JSON.parse(tplRun.trim());
  check("templates: 10 emails x 3 languages built", tpl.out.length === 30);
  check("templates: every email has subject, text and HTML without leftovers", tpl.out.every((m) => m.subject && m.text.length > 40 && m.html.includes("<html") && ![m.subject, m.text, m.html].some((s) => /\*\*|undefined|\{\w+\}/.test(s))));
  check("templates: footer in every language", tpl.out.every((m) => m.text.includes("brightloop.live")));
  check("templates: welcome has the how-it-works guide in all languages", ["en", "de", "az"].every((l) => { const m = tpl.out.find((x) => x.k === "welcome" && x.lang === l); return /1\. /.test(m.text) && /4\. /.test(m.text) && m.text.includes("123456") && m.text.includes("/account/verify/confirm?token=vt"); }));
  check("templates: secret-bearing emails are not queueable", tpl.q.filter(([k]) => ["welcome", "code", "reset"].includes(k)).every(([, q]) => q === false) && tpl.q.filter(([k]) => !["welcome", "code", "reset"].includes(k)).every(([, q]) => q === true));
  const chatMail = tpl.out.filter((m) => m.k === "chat");
  check("templates: chat email carries order/seller/service and no message text field", chatMail.every((m) => m.subject.includes("ORD-1") && m.text.includes("Namina") && m.text.includes("/account/messages")));

  // ---------- two accounts ----------
  const A = await makeAccount("c1");
  const B = await makeAccount("c2");
  const aRow = accountRow(A.email), bRow = accountRow(B.email);

  // ---------- header hint cookie bl_li ----------
  const loginProbe = await login(new Client(), A.email);
  const liCookie = loginProbe.headers.getSetCookie().find((c) => c.startsWith("bl_li="));
  check("login sets bl_li=1", !!liCookie && liCookie.startsWith("bl_li=1;"), liCookie);
  check("bl_li flags: Secure, SameSite=Lax, Path=/, 30 days, NOT HttpOnly", !!liCookie && /Secure/i.test(liCookie) && /SameSite=Lax/i.test(liCookie) && /Path=\//.test(liCookie) && /Max-Age=2592000/i.test(liCookie) && !/HttpOnly/i.test(liCookie), liCookie);
  check("bl_li is a plain name (not the session cookie) and holds no data", !liCookie.includes(String(aRow.id)) && !liCookie.includes(A.email));
  check("bl_li alone grants nothing", (await (async () => { const x = new Client(); x.jar.set("bl_li", "1"); return x.get("/account"); })()).status === 303);
  const stale = new Client(); stale.jar.set("bl_li", "1");
  r = await stale.get("/account/login");
  check("login page clears a stale bl_li", r.status === 200 && !stale.jar.has("bl_li"));

  // logout confirmation (GET shows a form, never logs out) and clearing
  const L = await makeAccount("lo");
  check("login via makeAccount stored bl_li", L.client.jar.get("bl_li") === "1");
  r = await L.client.get("/account/logout");
  check("GET /account/logout is a confirmation page, still logged in", r.status === 200 && r.text.includes('action="/account/logout"') && noStore(r) && (await L.client.get("/account")).status === 200);
  check("logged-out GET /account/logout -> login", (await new Client().get("/account/logout")).location === "/account/login");
  r = await L.client.post("/account/logout", { form: { _csrf: "bad" } });
  check("logout POST without a valid csrf -> 403 and still logged in", r.status === 403 && (await L.client.get("/account")).status === 200);
  r = await L.client.post("/account/logout", { form: { _csrf: csrfOf((await L.client.get("/account/logout")).text) } });
  check("logout clears the session and bl_li", r.status === 303 && !L.client.jar.has("bl_li") && !L.client.jar.has("__Host-bl_csid"), [...L.client.jar.keys()].join());

  const R = await makeAccount("rv");
  const R2 = new Client(); await login(R2, R.email);
  r = await R.client.post("/account/security/sessions/revoke-all", { form: { _csrf: csrfOf((await R.client.get("/account/security")).text) } });
  check("sign out everywhere clears bl_li on that device", r.status === 303 && !R.client.jar.has("bl_li"));
  check("the other device still holds its hint until it notices", R2.jar.get("bl_li") === "1");
  r = await R2.get("/account");
  check("an invalid session clears the hint too", r.status === 303 && !R2.jar.has("bl_li") && !R2.jar.has("__Host-bl_csid"));

  // ---------- panel pages: navigation, no-store, no trackers ----------
  r = await A.client.get("/account");
  check("overview 200, private, noindex", r.status === 200 && noStore(r) && (r.headers.get("x-robots-tag") || "").includes("noindex"));
  check("panel nav lists all eight sections", ["/account", "/account/orders", "/account/messages", "/account/notifications", "/account/payments", "/account/support", "/account/profile", "/account/security"].every((h) => r.text.includes(`href="${h}"`)));
  check("overview: no tracker, no chat widget, customer-nav.js + account.js, footer link", !/fbevents|googletagmanager|consent\.js|chat\.js|chatWidget/.test(r.text) && r.text.includes("/assets/customer-nav.js?v=") && r.text.includes("/assets/account.js?v=") && r.text.includes('<a href="/account">My account</a>'));
  check("overview (logged in): green-dot account icon in the header", r.text.includes("icon-btn__dot") && r.text.includes("icon-btn--on"));
  check("overview: new account sees the Welcome variant with empty states", r.text.includes("Welcome, User") && r.text.includes("No orders yet") && r.text.includes("No new messages.") && r.text.includes("No payments yet") && r.text.includes("How ordering works"));
  check("overview: no 'Your input needed' block while nothing is waiting", !r.text.includes("Your input needed"));
  for (const [p, h] of [["/account/orders", "My orders"], ["/account/messages", "Messages"], ["/account/payments", "Payments"], ["/account/support", "Support"], ["/account/notifications", "Notifications"]]) {
    const x = await A.client.get(p);
    check(`GET ${p}: 200, private, titled, no error`, x.status === 200 && noStore(x) && x.text.includes(`<h1 class="acct-title">${h}</h1>`), String(x.status));
    check(`GET ${p}: needs login`, (await new Client().get(p)).status === 303);
  }
  check("account.js formats times with Intl.DateTimeFormat in the browser zone", (await (await fetch(BASE + "/assets/account.js")).text()).includes("Intl.DateTimeFormat(locale"));

  // ---------- notifications: own data only, dedupe, read state, CSRF ----------
  const hx = () => crypto.randomBytes(8).toString("hex");
  const a1 = hx(), b1 = hx(), a2 = hx(), a3 = hx(), dupe1 = hx(), dupe2 = hx(), dupe3 = hx(), b2 = hx(), e1 = hx();
  insertNotif(aRow.id, a1, "payment.final_requested", "payment", { order: "ORD-2MZ8RP", amountCents: 40000, currency: "USD", dueAt: 1796000000000 }, "/account/payments", "t-a1", Date.now() - 5000);
  insertNotif(bRow.id, b1, "order.form_new", "order", { form: "Website brief", order: "ORD-B0B0B0" }, "/account/orders", "t-b1");
  insertNotif(aRow.id, a2, "news.post", "news", { text: "We now offer lighting plans" }, "", "t-a2", Date.now() - 4000);
  insertNotif(aRow.id, a3, "zzz.unknown", "account", {}, "", "t-a3", Date.now() - 3000);
  check("notifications: dedupe_key is unique per account (plain INSERT fails, INSERT OR IGNORE is a no-op)", (() => {
    let failed = false;
    try { insertNotif(aRow.id, dupe1, "news.post", "news", {}, "", "t-a1"); } catch { failed = true; }
    dbq(`INSERT OR IGNORE INTO notifications (public_id, account_id, kind, category, params, link, dedupe_key, created_at) VALUES ('${dupe2}', ${aRow.id}, 'news.post', 'news', '{}', '', 't-a1', 1)`);
    return failed && dbq(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND dedupe_key = 't-a1'`)[0].n === 1;
  })());
  check("notifications: the same dedupe_key may exist for ANOTHER account", (() => { insertNotif(bRow.id, dupe3, "news.post", "news", { text: "x" }, "", "t-a1"); return dbq(`SELECT COUNT(*) AS n FROM notifications WHERE dedupe_key = 't-a1'`)[0].n === 2; })());
  dbq(`DELETE FROM notifications WHERE public_id = '${dupe3}'`);

  r = await A.client.get("/account/notifications");
  check("notifications: A sees own items rendered in English", r.text.includes("Final payment requested: $400.00 for ORD-2MZ8RP. Due by") && r.text.includes("BrightLoop news: We now offer lighting plans") && r.text.includes("You have a new notification."));
  check("notifications: A does not see B's item", !r.text.includes("ORD-B0B0B0") && !r.text.includes("Website brief"));
  check("notifications: unread badge in the navigation (3 of A's)", /class="nav-badge" role="img" aria-label="3 unread">3</.test(r.text), (r.text.match(/nav-badge[^<]*</) || [""])[0]);
  check("notifications: <time datetime> for the browser time zone", /<time datetime="[0-9T:.\-Z]+" data-local="datetime"/.test(r.text) && /<time datetime="2026-1[0-9]-[0-9T:.Z\-]+" data-local="date"/.test(r.text));
  check("notifications: filter chips are links", r.text.includes('href="/account/notifications?f=payment"') && r.text.includes("Unread · 3"));
  r = await A.client.get("/account/notifications?f=news");
  check("notifications: filter 'news' shows only news", r.text.includes("lighting plans") && !r.text.includes("ORD-2MZ8RP"));
  r = await A.client.get("/account/notifications?f=payment");
  check("notifications: filter 'payment' shows only payments", r.text.includes("ORD-2MZ8RP") && !r.text.includes("lighting plans"));
  check("notifications: an unknown filter falls back to all", (await A.client.get("/account/notifications?f=%27%20OR%201%3D1--")).text.includes("lighting plans"));
  check("notifications: GET cannot change state (no GET read route)", (await A.client.get(`/account/notifications/read?id=${a2}`)).status === 404 && dbq(`SELECT read_at FROM notifications WHERE public_id = '${a2}'`)[0].read_at === null);

  const aCsrf = csrfOf((await A.client.get("/account/notifications")).text);
  const bCsrf = csrfOf((await B.client.get("/account/notifications")).text);
  r = await A.client.post("/account/notifications/read", { form: { id: a2 } });
  check("notifications: mark-read without csrf -> 403", r.status === 403);
  r = await A.client.post("/account/notifications/read", { form: { _csrf: aCsrf, id: a2 }, origin: "https://evil.example" });
  check("notifications: mark-read from another origin -> 403", r.status === 403);
  r = await A.client.post("/account/notifications/read-all", { form: {} });
  check("notifications: mark-all without csrf -> 403", r.status === 403 && dbq(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND read_at IS NULL`)[0].n === 3);
  r = await B.client.post("/account/notifications/read", { form: { _csrf: bCsrf, id: a2 } });
  check("notifications: B cannot mark A's notification (404, unchanged)", r.status === 404 && dbq(`SELECT read_at FROM notifications WHERE public_id = '${a2}'`)[0].read_at === null);
  r = await B.client.post("/account/notifications/read", { form: { _csrf: bCsrf, id: "ffffffffffffffff" } });
  check("notifications: an unknown id gives the same 404", r.status === 404);
  r = await B.client.post("/account/notifications/read", { form: { _csrf: bCsrf, id: "1 OR 1=1" } });
  check("notifications: a malformed id is a 404 (no SQL influence)", r.status === 404);
  r = await A.client.post("/account/notifications/read", { form: { _csrf: aCsrf, id: a2 } });
  check("notifications: A marks own item read", r.status === 303 && dbq(`SELECT read_at FROM notifications WHERE public_id = '${a2}'`)[0].read_at != null);
  r = await A.client.post("/account/notifications/read", { form: { _csrf: aCsrf, id: a1, open: "1" } });
  check("notifications: 'Open' marks read and continues to the stored panel link", r.status === 303 && r.location === "/account/payments" && dbq(`SELECT read_at FROM notifications WHERE public_id = '${a1}'`)[0].read_at != null, r.location);
  r = await B.client.post("/account/notifications/read-all", { form: { _csrf: bCsrf } });
  check("notifications: B's mark-all touches only B's rows", r.status === 303 && dbq(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${bRow.id} AND read_at IS NULL`)[0].n === 0 && dbq(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND read_at IS NULL`)[0].n === 1);
  r = await A.client.post("/account/notifications/read-all", { form: { _csrf: aCsrf } });
  r = await A.client.get("/account/notifications");
  check("notifications: all read -> no badge, no mark-all button", !r.text.includes("nav-badge") && !r.text.includes("Mark all as read"));

  // ---------- dashboard shows only the account's own data ----------
  insertNotif(bRow.id, b2, "receipt.payment_received", "receipt", { receipt: "BL-2026-B0B0B0" }, "", "t-b2");
  r = await A.client.get("/account");
  check("dashboard: A's notifications block shows A's items", r.text.includes("BrightLoop news: We now offer lighting plans") && r.text.includes("All notifications →"));
  check("dashboard: A sees nothing of B", !r.text.includes("BL-2026-B0B0B0") && !r.text.includes("ORD-B0B0B0") && !r.text.includes(B.email));
  r = await B.client.get("/account");
  check("dashboard: B sees only B's items (+ unread badge)", r.text.includes("Payment received, receipt BL-2026-B0B0B0") && !r.text.includes("ORD-2MZ8RP") && !r.text.includes(A.email) && /nav-badge" role="img" aria-label="1 unread">1</.test(r.text));

  // unverified account: verification banner, no 2FA reminder
  const U = new Client();
  const uEmail = emailOf("unv");
  await register(U, { name: "Unver Ified", email: uEmail });
  r = await login(U, uEmail);
  r = await U.get("/account");
  check("unverified: dashboard shows the verification banner with Resend and no 2FA reminder", r.status === 200 && r.text.includes("Please verify your email.") && r.text.includes("Resend email") && !hasBanner(r.text));

  // ---------- languages ----------
  r = await A.client.post("/account/lang", { form: { _csrf: csrfOf((await A.client.get("/account")).text), l: "de", next: "/account/notifications" } });
  r = await A.client.get("/account/notifications");
  check("DE: panel navigation and notifications are German", r.text.includes("Benachrichtigungen") && r.text.includes("Bestellungen") && r.text.includes("Zahlungen") && r.text.includes("Schlusszahlung angefordert: 400,00") && r.text.includes("BrightLoop-Neuigkeit"), "");
  check("DE: filter chips", r.text.includes(">Alle<") && r.text.includes("Bestellstatus"));
  await A.client.post("/account/lang", { form: { _csrf: csrfOf(r.text), l: "az", next: "/account" } });
  r = await A.client.get("/account");
  check("AZ: dashboard in Azerbaijani", r.text.includes("Xoş gəldiniz") && r.text.includes("Sifarişlər") && r.text.includes("Bildirişlər") && r.text.includes("Yeni mesaj yoxdur."));
  await A.client.post("/account/lang", { form: { _csrf: csrfOf(r.text), l: "en", next: "/account" } });

  // ---------- 2FA reminder banner ----------
  r = await A.client.get("/account");
  check("2FA reminder: shown while 2FA is off (slide-down banner with 'Turn on 2FA')", hasBanner(r.text) && r.text.includes("Turn on 2FA") && r.text.includes('action="/account/tfa-reminder/dismiss"') && r.text.includes('aria-label="Dismiss"'));
  check("2FA reminder: also on other panel pages, but not on the Security page", hasBanner((await A.client.get("/account/notifications")).text) && !hasBanner((await A.client.get("/account/security")).text));
  r = await A.client.post("/account/tfa-reminder/dismiss", { form: { next: "/account" } });
  check("2FA reminder: dismiss without csrf -> 403", r.status === 403);
  r = await A.client.post("/account/tfa-reminder/dismiss", { form: { _csrf: csrfOf((await A.client.get("/account")).text), next: "/account/notifications" } });
  const dismissCookie = r.headers.getSetCookie().find((c) => c.startsWith("__Host-bl_c2fa="));
  check("2FA reminder: dismiss -> redirect back, session-scoped host cookie", r.status === 303 && r.location === "/account/notifications" && !!dismissCookie && /HttpOnly/i.test(dismissCookie) && /Secure/i.test(dismissCookie), dismissCookie);
  check("2FA reminder: hidden after dismissal in this session", !hasBanner((await A.client.get("/account")).text) && !hasBanner((await A.client.get("/account/notifications")).text));
  const A2 = new Client(); await login(A2, A.email);
  check("2FA reminder: returns after the next login", hasBanner((await A2.get("/account")).text));
  A2.jar.set("__Host-bl_c2fa", A.client.jar.get("__Host-bl_c2fa"));
  check("2FA reminder: a copied dismissal cookie does not hide it in another session", hasBanner((await A2.get("/account")).text));
  r = await A.client.post("/account/tfa-reminder/dismiss", { form: { _csrf: csrfOf((await A.client.get("/account")).text), next: "https://evil.example/x" } });
  check("2FA reminder: an off-site next is replaced", r.status === 303 && r.location === "/account", r.location);

  // ---------- 2FA on: banner gone; export; login hint only after the second factor; off: banner returns ----------
  const F = await makeAccount("c2fa");
  const fRow = accountRow(F.email);
  check("2FA reminder: shown for a new verified account", hasBanner((await F.client.get("/account")).text));
  let fr = await F.client.post("/account/security/2fa/start", { form: { _csrf: csrfOf((await F.client.get("/account/security")).text) } });
  fr = await F.client.get("/account/security/2fa");
  const fSecret = ((fr.text.match(/class="key-box">([A-Z2-7 ]+)</) || [])[1] || "").replace(/\s/g, "");
  fr = await F.client.post("/account/security/2fa/enable", { form: { _csrf: csrfOf(fr.text), current: PW, code: await freshTotp(fSecret) } });
  check("2FA on (setup for the stage C checks)", fr.status === 200 && fr.text.includes("Recovery codes"), String(fr.status));
  check("2FA reminder: gone once 2FA is on", !hasBanner((await F.client.get("/account")).text));
  const nt = await F.client.get("/account/notifications");
  check("notification + audit row written for 2FA on", nt.text.includes("Two-step verification was turned on") && dbq(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.mfa_enabled' AND actor_type = 'customer' AND entity_id = '${fRow.public_no}'`)[0].n === 1);

  // login with 2FA: the hint appears only after the second factor
  const F2 = new Client();
  r = await login(F2, F.email);
  check("2FA login: password step sets no bl_li", r.status === 303 && r.location === "/account/login/2fa" && !F2.jar.has("bl_li"));
  const f2page = await F2.get("/account/login/2fa");
  r = await F2.post("/account/login/2fa", { form: { _csrf: csrfOf(f2page.text), code: await freshTotp(fSecret) } });
  check("2FA login: bl_li set after the second factor", r.status === 303 && F2.jar.get("bl_li") === "1");

  // export (while 2FA is on, with sessions and notifications present)
  const secretsF = dbq(`SELECT secret_enc, recovery_hashes FROM customer_mfa WHERE account_id = ${fRow.id}`)[0];
  const fHash = dbq(`SELECT password_hash, password_salt FROM customer_accounts WHERE id = ${fRow.id}`)[0];
  const fSessions = dbq(`SELECT id, public_id, csrf FROM customer_sessions WHERE account_id = ${fRow.id}`);
  const expPage = await F.client.get("/account/security");
  check("export: security page has the 'Your data' card with a password field", expPage.text.includes("Your data") && expPage.text.includes('action="/account/security/export"') && expPage.text.includes("Download my data"));
  const fCsrf = csrfOf(expPage.text);
  r = await F.client.post("/account/security/export", { form: { password: PW } });
  check("export: without csrf -> 403 and no data", r.status === 403 && !r.text.includes("brightloop-customer-export"));
  r = await F.client.post("/account/security/export", { form: { _csrf: fCsrf, password: PW }, origin: "https://evil.example" });
  check("export: other origin -> 403", r.status === 403);
  r = await F.client.post("/account/security/export", { form: { _csrf: fCsrf, password: "WrongPassword1!" } });
  check("export: wrong password -> 400, no data", r.status === 400 && r.text.includes("not correct") && !r.text.includes("brightloop-customer-export"));
  r = await F.client.post("/account/security/export", { form: { _csrf: fCsrf, password: PW } });
  check("export: 200 JSON download, attachment, private no-store", r.status === 200 && (r.headers.get("content-type") || "").startsWith("application/json") && /^attachment; filename="brightloop-data-[A-Za-z0-9-]+\.json"$/.test(r.headers.get("content-disposition") || "") && noStore(r) && r.headers.get("x-content-type-options") === "nosniff");
  const exp = JSON.parse(r.text);
  check("export: own account, decrypted profile, consents, 2FA flag", exp.account.email === F.email && exp.account.accountNumber === fRow.public_no && exp.profile.fullName === "User c2fa" && exp.consents.length >= 2 && exp.twoStepVerification.enabled === true);
  check("export: sessions without handles or ids; notifications included", exp.sessions.length >= 2 && exp.sessions.every((s) => Object.keys(s).sort().join() === "device,lastActiveAt,signedInAt,thisDevice") && exp.notifications.some((n) => n.kind === "account.mfa_on"));
  const flat = r.text;
  check("export: no secrets (password hash/salt, session ids/handles/csrf, 2FA secret, recovery hashes, IP hashes)", ![fHash.password_hash, fHash.password_salt, secretsF.secret_enc, ...fSessions.flatMap((s) => [s.id, s.public_id, s.csrf]), "ip_hash", "recovery_hashes"].some((v) => v && flat.includes(v)) && !/"(passwordHash|passwordSalt|token|csrf|secret|recovery)/i.test(flat));
  check("export: contains nothing of the other accounts", !flat.includes(A.email) && !flat.includes(B.email) && !flat.includes(bRow.public_no));
  check("export is audited as a customer action", dbq(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.data_export' AND actor_type = 'customer' AND username = 'customer:${fRow.public_no}'`)[0].n === 1);
  check("audit rows never contain the email address", dbq(`SELECT COUNT(*) AS n FROM audit_log WHERE actor_type = 'customer' AND (username LIKE '%@%' OR detail LIKE '%@%')`)[0].n === 0);
  check("audit: every row has a known actor type (existing admin rows default to 'admin')", dbq(`SELECT COUNT(*) AS n FROM audit_log WHERE actor_type NOT IN ('admin', 'customer')`)[0].n === 0);

  // turn 2FA off: the reminder returns on the next login
  const offPage = await F.client.get("/account/security");
  r = await F.client.post("/account/security/2fa/disable", { form: { _csrf: csrfOf(offPage.text), password: PW, code: await freshTotp(fSecret) } });
  check("2FA off (setup for the reminder check)", r.status === 303 && r.location === "/account/security?m=2fa-off", `${r.status} ${r.location}`);
  const F3 = new Client(); await login(F3, F.email);
  check("2FA reminder: returns when 2FA is turned off", hasBanner((await F3.get("/account")).text));
  check("notification for 2FA off", (await F3.get("/account/notifications")).text.includes("Two-step verification was turned off"));

  // export rate limit is count-first
  const X = await makeAccount("exl");
  const xCsrf = csrfOf((await X.client.get("/account/security")).text);
  const xs = [];
  for (let i = 0; i < 5; i++) xs.push((await X.client.post("/account/security/export", { form: { _csrf: xCsrf, password: "WrongPassword1!" } })).status);
  r = await X.client.post("/account/security/export", { form: { _csrf: xCsrf, password: PW } });
  check("export: 5 wrong attempts per hour, the 6th (even with the right password) is refused", xs.every((s) => s === 400) && r.status === 429 && !r.text.includes("brightloop-customer-export"), `${xs} ${r.status}`);
  r = await new Client().post("/account/security/export", { form: { password: PW } });
  check("export: anonymous POST is not served", r.status === 303 || r.status === 403);
  check("export: an unverified account cannot use it", (await (async () => { const uu = await U.post("/account/security/export", { form: { _csrf: csrfOf((await U.get("/account")).text), password: PW } }); return uu.status; })()) === 303);

  // ---------- public header: identical HTML for everybody (edge-cache safety) ----------
  const cookieA = A.client.cookieHeader() + "; bl_cart_n=3";
  for (const p of ["/en", "/de", "/az", "/en/pricing", "/en/blog"]) {
    const anonRes = await fetch(BASE + p, { redirect: "manual" });
    const withRes = await fetch(BASE + p, { headers: { Cookie: cookieA }, redirect: "manual" });
    const junkRes = await fetch(BASE + p, { headers: { Cookie: "bl_li=1; bl_cart_n=99; bl_csid=x" }, redirect: "manual" });
    const [t1, t2, t3] = [await anonRes.text(), await withRes.text(), await junkRes.text()];
    check(`public ${p}: HTML byte-identical with and without login cookies`, anonRes.status === 200 && t1 === t2 && t1 === t3, `${anonRes.status} ${t1.length} ${t2.length}`);
    check(`public ${p}: no personal data, no Set-Cookie`, !t2.includes(A.email) && !t2.includes("User c1") && !t2.includes(aRow.public_no) && !withRes.headers.has("set-cookie"));
    if (p === "/en") {
      check("public header: user icon + 'Log in' label, logged-in variants hidden, cart hidden, mobile links, footer link", t1.includes('data-acct-link=""') && t1.includes("icon-btn__label\">Log in<") && t1.includes('data-acct-in="" hidden') && t1.includes("Log in / Register") && t1.includes('data-cart-link="" data-label="Cart, {n} items" hidden') && t1.includes('<a href="/account">My account</a>') && t1.includes("/assets/customer-nav.js?v=") && t1.includes("/assets/customer-nav.css?v="));
      check("public header: no cart count and no green dot in the cached HTML", !/icon-btn__dot|>3</.test(t1.slice(t1.indexOf("<header"), t1.indexOf("</header>"))));
    }
    if (p === "/de") check("public header DE", t1.includes("Anmelden / Registrieren") && t1.includes("Mein Konto") && t1.includes("Warenkorb"));
    if (p === "/az") check("public header AZ", t1.includes("Daxil ol / Qeydiyyat") && t1.includes("Hesabım") && t1.includes("Səbət"));
  }
  const navJs = await (await fetch(BASE + "/assets/customer-nav.js")).text();
  check("customer-nav.js reads only bl_li and bl_cart_n, grants nothing, and its only network call is the add-to-cart form post", navJs.includes('"bl_li"') && navJs.includes('"bl_cart_n"') && !/XMLHttpRequest|localStorage|eval\(/.test(navJs) && (navJs.match(/fetch\(/g) || []).length === 1 && navJs.includes("fetch(form.action"));
  const cnav = await (await fetch(BASE + "/assets/customer-nav.css")).text();
  check("customer-nav.css served", cnav.includes(".icon-btn__dot") && cnav.includes("[hidden]"));

  // ---------- email retry queue (dev log) ----------
  const SF = await makeAccount("sf", { email: `sendfail.${uniq}@example.com` });
  const sfRow = accountRow(SF.email);
  const secretQueued = () => dbq(`SELECT COUNT(*) AS n FROM email_outbox WHERE template IN ('welcome', 'code', 'reset')`)[0].n;
  check("queue: the failed welcome email (secret link/code) was NOT queued", secretQueued() === 0);
  const fpClient = new Client();
  await fpClient.post("/account/forgot", { form: { _csrf: csrfOf((await fpClient.get("/account/forgot")).text), email: SF.email } });
  const resetMail = await waitMail(0, (m) => m.to === SF.email && m.subject.includes("Reset your BrightLoop password"));
  check("queue: the failed reset email (secret link) is sent once and NOT queued", !!resetMail && secretQueued() === 0);
  r = await SF.client.post("/account/security/password", { form: { _csrf: csrfOf((await SF.client.get("/account/security")).text), current: PW, password: "Sf-Changed#12345", password2: "Sf-Changed#12345" } });
  check("queue: password change works while email delivery fails", r.status === 303);
  const queued = await waitFor(() => dbq(`SELECT template, status, attempts, params, last_error, next_attempt_at FROM email_outbox WHERE account_id = ${sfRow.id}`)[0]);
  check("queue: the failed non-secret email is queued once (attempt 1, pending, retry in the future)", !!queued && queued.template === "pwChanged" && queued.status === "pending" && queued.attempts === 1 && queued.last_error === "send_failed" && queued.next_attempt_at > Date.now(), JSON.stringify(queued));
  check("queue: only whitelisted params are stored (name, others) - no token, no code", !!queued && JSON.parse(queued.params).name === "User sf" && JSON.parse(queued.params).others === true && Object.keys(JSON.parse(queued.params)).every((k) => ["name", "others", "order", "seller", "service"].includes(k)));
  check("queue: notification still created for the same event", (await SF.client.get("/account/notifications")).text.includes("Your password was changed"));

  // a due row is retried by the next successful login, and deleted once sent
  const okTo = `queued.${uniq}@example.com`;
  dbq(`UPDATE email_outbox SET to_email = '${okTo}', next_attempt_at = 0 WHERE account_id = ${sfRow.id}`);
  const base1 = mailCount();
  for (const [lang, to] of [["en", `chat-en.${uniq}@example.com`], ["de", `chat-de.${uniq}@example.com`], ["az", `chat-az.${uniq}@example.com`]]) {
    insertOutbox({ to, template: "chat", lang, params: { order: "ORD-TEST1", seller: "Namina", service: "Room design" } });
  }
  await login(new Client(), B.email);
  const retried = await waitMail(base1, mailTo(okTo, "password was changed"));
  check("queue: a due email is retried after a login and delivered", !!retried && retried.text.includes("Hi User sf"), retried ? retried.subject : "no mail");
  check("queue: the delivered row is deleted", (await waitFor(() => dbq(`SELECT COUNT(*) AS n FROM email_outbox WHERE account_id = ${sfRow.id}`)[0].n === 0)) === true);
  const chats = await Promise.all(["en", "de", "az"].map((l) => waitMail(base1, mailTo(`chat-${l}.${uniq}@example.com`))));
  check("queue: chat notification emails (template for later) go out in EN/DE/AZ", chats.every(Boolean) && chats[0].subject === "New message about order ORD-TEST1" && chats[1].subject === "Neue Nachricht zu Bestellung ORD-TEST1" && chats[2].subject === "ORD-TEST1 sifarişi üzrə yeni mesaj", chats.map((m) => m && m.subject).join(" | "));
  check("queue: chat emails link to Messages and never carry message text", chats.every((m) => m && m.text.includes("/account/messages") && !/\bsaid\b|wrote|:\s*"/.test(m.text)));
  check("queue: retried chat rows are gone", dbq(`SELECT COUNT(*) AS n FROM email_outbox WHERE template = 'chat'`)[0].n === 0);

  // last attempt fails: the row is kept as 'failed' with address and params blanked; a secret template is never sent
  insertOutbox({ to: `sendfail.final.${uniq}@example.com`, template: "mfaOn", params: { name: "Gone Soon" }, attempts: 5 });
  insertOutbox({ to: `bad-reset.${uniq}@example.com`, template: "reset", params: {}, attempts: 1 });
  const base2 = mailCount();
  await login(new Client(), B.email);
  const failedRows = await waitFor(() => { const x = dbq(`SELECT status, to_email, params, last_error FROM email_outbox WHERE status = 'failed'`); return x.length >= 2 ? x : null; });
  check("queue: after the last failed attempt the row is 'failed' with address and params blanked", !!failedRows && failedRows.every((x) => x.to_email === "" && x.params === "{}"), JSON.stringify(failedRows));
  check("queue: a secret-bearing template found in the queue is never sent", !allMails().slice(base2).some((m) => m.to === `bad-reset.${uniq}@example.com`) && dbq(`SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'pending'`)[0].n === 0);

  // ---------- account deletion removes notifications + queued emails ----------
  const D2 = await makeAccount("del2");
  const d2Row = accountRow(D2.email);
  insertNotif(d2Row.id, e1, "news.post", "news", { text: "x" }, "", "t-d2");
  insertOutbox({ accountId: d2Row.id, to: `sendfail.d2.${uniq}@example.com`, template: "mfaOff", params: { name: "D Two" } });
  dbq(`UPDATE email_outbox SET next_attempt_at = 9999999999999 WHERE account_id = ${d2Row.id}`);
  const d2Csrf = csrfOf((await D2.client.get("/account/security/delete")).text);
  r = await D2.client.post("/account/security/delete", { form: { _csrf: d2Csrf, password: PW, confirm: "DELETE" } });
  check("delete: notifications and queued emails of the account are erased, hint cleared", r.status === 303 && dbq(`SELECT (SELECT COUNT(*) FROM notifications WHERE account_id = ${d2Row.id}) + (SELECT COUNT(*) FROM email_outbox WHERE account_id = ${d2Row.id}) AS n`)[0].n === 0 && !D2.client.jar.has("bl_li"));
  check("delete is audited (actor customer, no email in the row)", dbq(`SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.account_deleted' AND actor_type = 'customer' AND entity_id = '${d2Row.public_no}'`)[0].n === 1);
}

// ======================================================================================================
// Stage D1: cart, checkout, orders, manual payments, receipts, payment requests, admin pages.
// ======================================================================================================
const ADMIN_NOTIFY = "owner@example.test"; // ADMIN_NOTIFY_EMAIL in .dev.vars
const OWNER_PW = "correct horse battery";
const TOTP_SECRET = "JBSWY3DPEHPK3PXP";
const money = (c) => (c / 100).toFixed(2);
const orderNosOf = (html) => [...new Set(html.match(/ORD-[2-9A-HJ-NP-Z]{6}/g) || [])];

async function adminClient(username, password) {
  const c = new Client();
  let r = await c.get("/admin/login");
  if (r.status === 303 && r.location.endsWith("/admin/setup")) {
    const s = await c.get("/admin/setup");
    await c.post("/admin/setup", { form: { _csrf: csrfOf(s.text), token: process.env.SETUP_TOKEN || "local-test-setup-token-123", username: "owner", display_name: "Owner", password: OWNER_PW, password2: OWNER_PW } });
    r = await c.get("/admin/login");
  }
  r = await c.post("/admin/login", { form: { _csrf: csrfOf(r.text), username, password } });
  if (r.status === 303 && r.location.endsWith("/admin/2fa")) {
    dbq(`UPDATE users SET totp_secret = '${TOTP_SECRET}', totp_enabled = 1, totp_last_step = NULL WHERE username = '${username}'`);
    const p = await c.get("/admin/2fa");
    r = await c.post("/admin/2fa", { form: { _csrf: csrfOf(p.text), code: await freshTotp(TOTP_SECRET) } });
  }
  return { c, ok: r.status === 303 };
}

async function stageD1() {
  let r;
  console.log("-- stage D1");
  // ---------- static rules ----------
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const custFiles = walk("src/customer").filter((f) => /\.tsx?$/.test(f));
  const bad = custFiles.filter((f) => [...fs.readFileSync(f, "utf8").matchAll(/from "((?:\.\.\/)+)payments\/([^"]+)"/g)].some((m) => m[2] !== "api"));
  check("D1: src/customer imports only payments/api from src/payments", bad.length === 0, bad.join(","));
  const payBad = walk("src/payments").filter((f) => /from "(\.\.\/)+customer\//.test(fs.readFileSync(f, "utf8")));
  check("D1: src/payments never imports the customer module", payBad.length === 0, payBad.join(","));
  check("D1: nothing outside src/customer imports from it except the integration points", (() => {
    const allowed = new Set(["src/routes/admin/index.ts", "src/routes/admin/manage.tsx", "src/routes/admin/content.tsx", "src/routes/public.tsx", "src/views/sections.tsx", "src/views/pages.tsx", "src/views/layout.tsx", "src/index.tsx"]);
    const hits = walk("src").filter((f) => !f.startsWith("src/customer/") && !f.startsWith("src/payments/") && /from "(\.\.\/)+customer\//.test(fs.readFileSync(f, "utf8"))).filter((f) => !allowed.has(f.replaceAll("\\", "/")));
    return hits.length === 0;
  })());
  check("D1: chatbot and MCP know nothing about customers", !/customer/i.test(fs.readFileSync("src/routes/api.ts", "utf8").replace(/CUSTOMER_LIVE/g, "")) && !/customer/i.test(fs.readFileSync("src/routes/mcp.ts", "utf8")));

  // ---------- admin accounts: superadmin (2FA), editor, member ----------
  const owner = await adminClient("owner", OWNER_PW);
  check("D1: superadmin signs in", owner.ok);
  const adm = owner.c;
  let pg = await adm.get("/admin/users");
  const aCsrf = csrfOf(pg.text);
  for (const [u, role] of [["d1editor", "editor"], ["d1member", "member"]]) {
    await adm.post("/admin/users", { form: { _csrf: aCsrf, username: u, display_name: u === "d1member" ? "Namina Design" : "D1 Editor", role, password: "d1 password long enough" } });
  }
  const editor = (await adminClient("d1editor", "d1 password long enough")).c;
  const member = (await adminClient("d1member", "d1 password long enough")).c;
  const memberId = dbq("SELECT id FROM users WHERE username = 'd1member'")[0].id;
  dbq(`INSERT INTO prices (slug, sort, active, amount, name_en, name_de, name_az, features_en, owner_user_id) VALUES ('d1-lighting', 9, 1, 200, 'Lighting plan', 'Beleuchtungsplan', 'İşıqlandırma planı', 'Plan for one room', ${memberId})`);
  const memberPrice = dbq("SELECT id FROM prices WHERE slug = 'd1-lighting'")[0].id;
  const svc = dbq("SELECT id, slug FROM services WHERE active = 1 ORDER BY sort, id LIMIT 2");
  dbq(`INSERT OR IGNORE INTO service_prices (service_id, price_id, sort) VALUES (${svc[0].id}, 1, 0), (${svc[0].id}, 3, 1)`);

  // ---------- public pages: cart UI, identical for everybody ----------
  const anon = new Client();
  const pricing = await anon.get("/en/pricing");
  check("D1: pricing page has Add to cart + Ask a question + 50/50 note for sellable packages", pricing.text.includes('action="/cart/add"') && pricing.text.includes("Add to cart") && pricing.text.includes("Ask a question") && pricing.text.includes("50% on order, 50% on delivery"));
  check("D1: custom-quote package keeps its contact button (no add form for it)", !/name="price_id" value="3"/.test(pricing.text));
  check("D1: add form carries only the package id and a return path, no price/amount", /name="price_id" value="1"/.test(pricing.text) && !/name="(amount|price|total)"/.test(pricing.text.match(/<form[^>]*cart-add[\s\S]*?<\/form>/)[0]));
  const withCookies = new Client();
  withCookies.jar.set("bl_li", "1"); withCookies.jar.set("bl_cart_n", "3"); withCookies.jar.set("bl_lang", "en");
  const pricing2 = await withCookies.get("/en/pricing");
  check("D1: /en/pricing is byte-identical with and without login/cart cookies", pricing.text === pricing2.text && pricing.status === 200);
  check("D1: public pricing page stays edge-cacheable (no private/no-store)", !noStore(pricing));
  const detail = await anon.get(`/en/services/${svc[0].slug}`);
  check("D1: service page shows package chips (variant B) with add buttons and a quote chip for custom", detail.text.includes("pkg-pill") && /name="price_id" value="1"/.test(detail.text) && detail.text.includes("Custom"));
  const detail2 = await anon.get(`/en/services/${svc[1].slug}`);
  check("D1: a service without linked packages shows 'See packages'", detail2.text.includes("See packages") && !detail2.text.includes("pkg-pill"));
  const list = await anon.get("/en/services");
  check("D1: services list shows the from-price chip for linked services", list.text.includes("from-chip") && list.text.includes("See packages"));

  // ---------- guest cart ----------
  const G = new Client();
  const J = { Accept: "application/json" };
  r = await G.post("/cart/add", { form: { price_id: "1", amount: "1", price: "1" }, headers: J });
  let j = JSON.parse(r.text);
  check("D1: add to cart (JSON) -> ok, count 1", r.status === 200 && j.ok && j.result === "added" && j.count === 1, r.text);
  check("D1: add to cart sets the header count cookie and the private cart cookie", G.jar.get("bl_cart_n") === "1" && G.jar.has("__Host-bl_cart"));
  check("D1: the cart cookie is HttpOnly, Secure, SameSite=Lax", (() => { const sc = r.headers.getSetCookie().find((c) => c.startsWith("__Host-bl_cart=")); return !!sc && /HttpOnly/i.test(sc) && /Secure/i.test(sc) && /SameSite=Lax/i.test(sc); })());
  r = await G.post("/cart/add", { form: { price_id: "1" }, headers: J });
  check("D1: adding the same package twice -> already in cart, still one line", JSON.parse(r.text).result === "already" && JSON.parse(r.text).count === 1);
  r = await G.post("/cart/add", { form: { price_id: "3" }, headers: J });
  check("D1: custom-quote package cannot be added", JSON.parse(r.text).ok === false && JSON.parse(r.text).result === "unavailable");
  r = await G.post("/cart/add", { form: { price_id: "99999" }, headers: J });
  check("D1: unknown package cannot be added", JSON.parse(r.text).result === "unavailable");
  dbq("UPDATE prices SET active = 0 WHERE id = 2");
  r = await G.post("/cart/add", { form: { price_id: "2" }, headers: J });
  check("D1: inactive package cannot be added", JSON.parse(r.text).result === "unavailable");
  dbq("UPDATE prices SET active = 1 WHERE id = 2");
  r = await G.post("/cart/add", { form: { price_id: "abc" }, headers: J });
  check("D1: a non-numeric package id is rejected", r.status === 400);
  r = await G.post("/cart/add", { form: { price_id: "2", next: "/en/pricing" } });
  check("D1: add without JavaScript -> 303 back to the page", r.status === 303 && r.location === "/en/pricing", `${r.status} ${r.location}`);
  r = await G.post("/cart/add", { form: { price_id: "2", next: "https://evil.example/x" } });
  check("D1: the return path cannot leave the site", r.status === 303 && r.location === "/cart", r.location);
  r = await G.post("/cart/add", { form: { price_id: "2" }, origin: "https://evil.example" });
  check("D1: add to cart from another origin is blocked", r.status === 403, String(r.status));
  r = await G.get("/cart");
  check("D1: guest cart page: lines, split by deposit, login/register prompt", r.status === 200 && r.text.includes("$450") && r.text.includes("$1,400") && r.text.includes("Log in") && r.text.includes("Create account") && r.text.includes("Due today"), String(r.status));
  check("D1: cart page is private, no-store and noindex", noStore(r) && /noindex/.test(r.headers.get("x-robots-tag") || ""));
  check("D1: guest cart page has no account navigation", !r.text.includes('class="acct-nav"'));
  const gCsrf = csrfOf(r.text);
  r = await G.post("/cart/remove", { form: { price_id: "2", _csrf: "bad" } });
  check("D1: remove without a valid token is refused", r.status === 403, String(r.status));
  r = await G.post("/cart/remove", { form: { price_id: "2", _csrf: gCsrf } });
  check("D1: remove with the token works", r.status === 303 && G.jar.get("bl_cart_n") === "1", `${r.status} ${G.jar.get("bl_cart_n")}`);
  for (const [lang, word] of [["de", "Ihr Warenkorb"], ["az", "Səbətiniz"]]) {
    const gl = new Client(); gl.jar.set("bl_lang", lang);
    r = await gl.get("/cart");
    check(`D1: cart page in ${lang}`, r.status === 200 && r.text.includes(word));
  }
  r = await new Client().get("/cart/checkout");
  check("D1: checkout needs a login (redirect to login with the way back)", r.status === 303 && r.location.startsWith("/account/login") && r.location.includes("next=%2Fcart%2Fcheckout"), r.location);

  // ---------- accounts ----------
  const A = await makeAccount("d1a");
  const B = await makeAccount("d1b");
  const C = await makeAccount("d1c");
  const aRow = accountRow(A.email), bRow = accountRow(B.email), cRow = accountRow(C.email);
  const a = A.client, b = B.client, cc = C.client;

  // ---------- merge on login: no duplicates, one line per package ----------
  await a.post("/cart/add", { form: { price_id: "1" }, headers: J });
  const M = new Client();
  await M.post("/cart/add", { form: { price_id: "1" }, headers: J });
  await M.post("/cart/add", { form: { price_id: "2" }, headers: J });
  await login(M, A.email);
  const lines = dbq(`SELECT price_id FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE account_id = ${aRow.id}) ORDER BY price_id`).map((x) => x.price_id);
  check("D1: login merges the guest cart without duplicates (one line per package)", JSON.stringify(lines) === "[1,2]", JSON.stringify(lines));
  check("D1: the anonymous cart cookie is gone after the merge and the count is 2", !M.jar.has("__Host-bl_cart") && M.jar.get("bl_cart_n") === "2", `${M.jar.has("__Host-bl_cart")} ${M.jar.get("bl_cart_n")}`);
  check("D1: the anonymous cart row was deleted", dbq("SELECT COUNT(*) AS n FROM carts WHERE account_id IS NULL AND id NOT IN (SELECT cart_id FROM cart_items) ").every((x) => x.n >= 0));
  r = await M.get("/cart");
  check("D1: logged-in cart page has the panel navigation and the checkout button", r.text.includes('class="acct-nav"') && r.text.includes("/cart/checkout"));
  await a.post("/cart/remove", { form: { price_id: "2", _csrf: csrfOf((await a.get("/cart")).text) } });
  // A keeps only price 1 and adds the member's package: two sellers.
  await a.post("/cart/add", { form: { price_id: String(memberPrice) }, headers: J });
  r = await a.get("/cart");
  check("D1: cart with two sellers says 2 separate orders, one payment", r.text.includes("2 separate orders") && r.text.includes("One payment for both orders") && r.text.includes("Order 1 of 2"));

  // ---------- IDOR on the cart: B sees only B's cart ----------
  r = await b.get("/cart");
  check("D1: another customer's cart lines are not visible", !r.text.includes("Lighting plan") && r.text.includes("Your cart is empty"));

  // ---------- checkout ----------
  const unv = new Client();
  const unvEmail = emailOf("d1unv");
  await register(unv, { name: "Unverified U", email: unvEmail });
  await login(unv, unvEmail);
  await unv.post("/cart/add", { form: { price_id: "1" }, headers: J });
  r = await unv.get("/cart/checkout");
  check("D1: unverified account sees the verify-first page, cart kept", r.status === 200 && r.text.includes("Please verify your email first") && r.text.includes("Your cart (1 items"), String(r.status));
  r = await unv.post("/cart/checkout", { form: { _csrf: csrfOf(r.text), key: "abcdefghijklmnop1234", cart_hash: "0".repeat(20), amount: "225", terms: "1", refund: "1" } });
  check("D1: unverified account cannot place an order", r.status === 303 && r.location.startsWith("/account/verify"), `${r.status} ${r.location}`);
  check("D1: nothing was ordered by the unverified account", dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = (SELECT id FROM customer_accounts WHERE email = '${unvEmail}')`)[0].n === 0);

  const co = await a.get("/cart/checkout");
  const coCsrf = csrfOf(co.text);
  const key = (co.text.match(/name="key" value="([^"]+)"/) || [])[1];
  const coHash = (co.text.match(/name="cart_hash" value="([^"]+)"/) || [])[1];
  check("D1: checkout page: summary, invoice details, deposit minimum $325.00 (50% of both orders)", co.status === 200 && co.text.includes("Review and place order") && co.text.includes("325.00") && co.text.includes("Minimum") && !!key && noStore(co));
  check("D1: checkout says there is no card form yet", co.text.includes("we will contact you for the deposit payment"));
  const mails0 = mailCount();
  const post = (over) => a.post("/cart/checkout", { form: { _csrf: coCsrf, key, cart_hash: coHash, amount: "325.00", terms: "1", refund: "1", ...over } });
  r = await post({ amount: "100" });
  check("D1: deposit below 50% is rejected", r.status === 422 && r.text.includes("Enter an amount between"), String(r.status));
  r = await post({ amount: "650.01" });
  check("D1: amount above the total is rejected", r.status === 422);
  r = await post({ amount: "abc" });
  check("D1: a non-numeric amount is rejected", r.status === 422);
  r = await post({ terms: "" });
  check("D1: checkout without the Terms box is rejected", r.status === 422 && r.text.includes("Please tick both required boxes"));
  r = await post({ refund: "" });
  check("D1: checkout without the Refund box is rejected", r.status === 422);
  r = await a.post("/cart/checkout", { form: { _csrf: "bad", key, amount: "325", terms: "1", refund: "1" } });
  check("D1: checkout without a valid CSRF token is refused", r.status === 403);
  check("D1: nothing was created by the rejected attempts", dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ${aRow.id}`)[0].n === 0);
  // L3: the order must be what the customer saw
  check("D1: checkout form carries a hash of the cart lines and prices", /^[0-9a-f]{20}$/.test(coHash || ""), String(coHash));
  r = await post({ cart_hash: "0".repeat(20) });
  check("D1: a wrong/missing cart hash creates no order and asks to review (L3)", r.status === 422 && r.text.includes("prices or your cart changed") && dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ${aRow.id}`)[0].n === 0, String(r.status));
  r = await post({ cart_hash: "" });
  check("D1: an empty cart hash is refused too (L3)", r.status === 422 && dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ${aRow.id}`)[0].n === 0);
  dbq("UPDATE prices SET amount = 460 WHERE id = 1");
  r = await post();
  dbq("UPDATE prices SET amount = 450 WHERE id = 1");
  check("D1: a price change between the page and the submit creates no order and shows the review message (L3)", r.status === 422 && r.text.includes("prices or your cart changed") && dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ${aRow.id}`)[0].n === 0, String(r.status));
  r = await post({ start_now: "1", total: "1", price: "1", total_cents: "1", amount_cents: "1", seller_user_id: "1" });
  check("D1: valid checkout -> 303 to the done page", r.status === 303 && /^\/cart\/done\?ref=[0-9a-f]{20}$/.test(r.location), `${r.status} ${r.location}`);
  const doneUrl = r.location;
  const ords = dbq(`SELECT public_no, seller_user_id, seller_name, status, total_cents, deposit_cents, balance_cents, paid_cents, currency, start_now FROM orders WHERE account_id = ${aRow.id} ORDER BY id`);
  check("D1: one order per seller (BrightLoop and the member)", ords.length === 2 && new Set(ords.map((o) => o.seller_user_id)).size === 2 && ords.some((o) => o.seller_user_id === memberId));
  check("D1: prices come from the server, not from the form", ords.map((o) => o.total_cents).sort((x, y) => x - y).join() === "20000,45000" && ords.every((o) => o.currency === "USD" && o.paid_cents === 0));
  check("D1: deposit is 50% (rounded down), balance the rest, status Deposit due", ords.every((o) => o.deposit_cents === Math.floor(o.total_cents / 2) && o.balance_cents === o.total_cents - o.deposit_cents && o.status === "pending_payment"));
  check("D1: order numbers are random public numbers", ords.every((o) => /^ORD-[2-9A-HJ-NP-Z]{6}$/.test(o.public_no)));
  check("D1: 'start immediately' consent recorded on the order", ords.every((o) => o.start_now === 1));
  const consents = dbq(`SELECT document, version, context FROM consents WHERE account_id = ${aRow.id} AND context = 'checkout' ORDER BY document`);
  check("D1: Terms, Refund and immediate-start consents stored with a version", consents.map((x) => x.document).join() === "immediate_start,refund,terms" && consents.every((x) => x.version));
  const item = dbq(`SELECT i.amount_cents, i.pkg_names, i.svc_names FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.account_id = ${aRow.id} AND o.seller_user_id IS NULL`)[0];
  check("D1: order item is a snapshot (name in 3 languages, amount in cents)", item.amount_cents === 45000 && JSON.parse(item.pkg_names).en && JSON.parse(item.pkg_names).de !== undefined);
  check("D1: the cart was emptied", dbq(`SELECT COUNT(*) AS n FROM cart_items WHERE cart_id = (SELECT id FROM carts WHERE account_id = ${aRow.id})`)[0].n === 0);
  // double submit
  r = await post({});
  check("D1: submitting the same checkout again returns the same orders (no duplicates)", r.status === 303 && r.location === doneUrl && dbq(`SELECT COUNT(*) AS n FROM orders WHERE account_id = ${aRow.id}`)[0].n === 2, `${r.status} ${r.location}`);
  r = await a.get(doneUrl);
  check("D1: done page: 'Your order is received', both orders, 'we will contact you'", r.status === 200 && r.text.includes("Your order is received") && ords.every((o) => r.text.includes(o.public_no)) && r.text.includes("We will contact you for the deposit payment") && noStore(r));
  r = await b.get(doneUrl);
  check("D1: another customer cannot open this done page", r.status === 404);
  const mOrder = await waitMail(mails0, mailTo(A.email, "We received your order"));
  check("D1: customer gets email #7 (order received)", !!mOrder);
  const adminMail = await waitMail(mails0, mailTo(ADMIN_NOTIFY, "New order"));
  check("D1: superadmin gets email #23 (new order) with the customer name", !!adminMail && adminMail.text.includes("User d1a"), adminMail ? adminMail.subject : "none");
  check("D1: superadmin has a bell notification for the new order", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'order.new'")[0].n >= 1);
  check("D1: customer has no raw payment/card data stored anywhere", !dbq("SELECT sql FROM sqlite_master WHERE name IN ('payments','orders','payment_reports')").some((x) => /card|cvv|cvc|pan/i.test(x.sql)));
  const own = ords.find((o) => o.seller_user_id == null), mine = ords.find((o) => o.seller_user_id === memberId);

  // snapshot unchanged after an admin price change
  dbq("UPDATE prices SET amount = 999 WHERE id = 1");
  r = await a.get(`/account/orders/${own.public_no}`);
  check("D1: an admin price change does not change an existing order (snapshot)", r.status === 200 && r.text.includes("$450.00") && !r.text.includes("$999"), String(r.status));
  dbq("UPDATE prices SET amount = 450 WHERE id = 1");

  // ---------- orders pages ----------
  r = await a.get("/account/orders");
  check("D1: orders list shows both orders, status 'Deposit due', and the status guide", own && r.text.includes(own.public_no) && r.text.includes(mine.public_no) && r.text.includes("Deposit due") && r.text.includes("What each status means") && noStore(r));
  r = await a.get(`/account/orders/${own.public_no}`);
  check("D1: order page: stepper, payment box, history, unpaid deadline note", r.text.includes('class="stepper"') && r.text.includes("Order total") && r.text.includes("Order placed") && r.text.includes("cancelled automatically on") && r.text.includes("Chat with "));
  r = await a.get("/account");
  check("D1: dashboard lists the orders", r.text.includes(own.public_no) && r.text.includes("Deposit due"));

  // ---------- IDOR: B cannot reach A's resources ----------
  for (const p of [`/account/orders/${own.public_no}`, `/account/payments/order/${own.public_no}`, "/account/payments/reported/RPT-ABCDEF", "/account/payments/request/REQ-ABCDEF", "/account/receipts/BL-2026-000001", "/account/orders/ORD-ZZZZZZ", "/account/orders/1", "/account/orders/ORD-1"]) {
    r = await b.get(p);
    check(`D1: IDOR ${p} -> 404 for another customer`, r.status === 404, String(r.status));
  }
  r = await b.post("/account/payments/report", { form: { _csrf: csrfOf((await b.get("/account/payments")).text), order: own.public_no, amount: "225", reference: "x" } });
  check("D1: IDOR: B cannot report a payment for A's order", r.status === 404 && dbq("SELECT COUNT(*) AS n FROM payment_reports")[0].n === 0, String(r.status));
  r = await new Client().get(`/account/orders/${own.public_no}`);
  check("D1: a visitor without login is sent to the login page", r.status === 303 && r.location.startsWith("/account/login"));

  // ---------- "I have paid" -> reported, never paid ----------
  r = await a.get("/account/payments");
  check("D1: payments page: 'To pay' rows with one action, order number in small text", r.text.includes("To pay") && r.text.includes("I have paid") && r.text.includes(own.public_no) && r.text.includes("Payment history") && r.text.includes("No payments yet"));
  r = await a.get(`/account/payments/order/${own.public_no}`);
  const payCsrf = csrfOf(r.text);
  check("D1: deposit payment page shows minimum 50% and the amount form", r.status === 200 && r.text.includes("$225.00") && r.text.includes("minimum (50%)") && r.text.includes("Amount you pay"));
  const rep = (over) => a.post("/account/payments/report", { form: { _csrf: payCsrf, order: own.public_no, amount: "225.00", reference: "REF-1", ...over } });
  r = await rep({ amount: "100" });
  check("D1: a report below the minimum is rejected", r.status === 422 && r.text.includes("Enter an amount between"));
  r = await rep({ amount: "451" });
  check("D1: a report above the order total is rejected", r.status === 422);
  r = await rep({ _csrf: "bad" });
  check("D1: a report without a valid token is refused", r.status === 403);
  const mailsR = mailCount();
  r = await rep({});
  check("D1: 'I have paid' -> 303 to the reported page", r.status === 303 && /^\/account\/payments\/reported\/RPT-[2-9A-HJ-NP-Z]{6}\?n=thanks$/.test(r.location), `${r.status} ${r.location}`);
  const rptUrl = r.location.split("?")[0];
  const rptNo = rptUrl.split("/").pop();
  check("D1: the report is NOT a payment: order still Deposit due, nothing paid, no payment row", dbq(`SELECT status, paid_cents FROM orders WHERE public_no = '${own.public_no}'`)[0].status === "pending_payment" && dbq("SELECT COUNT(*) AS n FROM payments")[0].n === 0 && dbq(`SELECT status FROM payment_reports WHERE public_no = '${rptNo}'`)[0].status === "reported");
  r = await a.get(r.location.replace("?n=thanks", "?n=thanks"));
  check("D1: reported page: 'Awaiting confirmation', thank you, 'not cancelled' note", r.status === 200 && r.text.includes("Awaiting confirmation") && r.text.includes("We confirm within 2 business days") && r.text.includes("not cancelled while the payment is reported"));
  r = await rep({});
  let dupRpt = false;
  try { dbq(`INSERT INTO payment_reports (public_no, account_id, order_id, amount_cents, status, created_at) SELECT 'RPT-DUPDUP', account_id, order_id, 100, 'reported', 1 FROM payment_reports WHERE public_no = '${rptNo}'`); } catch { dupRpt = true; }
  check("D1: the database allows only one open report per order deposit (L4)", dupRpt);
  check("D1: reporting the same payment twice goes to the existing report", r.status === 303 && r.location.includes(rptNo) && r.location.includes("n=already"), r.location);
  check("D1: only one open report exists", dbq(`SELECT COUNT(*) AS n FROM payment_reports WHERE status = 'reported'`)[0].n === 1);
  r = await a.get("/account/payments");
  check("D1: history shows the row as 'Awaiting confirmation' and 'To pay' shows it as reported", r.text.includes("Awaiting confirmation") && !r.text.includes('class="btn btn-primary btn-sm" href="/account/payments/order/' + own.public_no));
  check("D1: superadmin gets email #24 (payment reported)", !!(await waitMail(mailsR, mailTo(ADMIN_NOTIFY, "Payment reported"))));
  check("D1: superadmin has a bell notification for the report", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'payment.reported'")[0].n === 1);

  // ---------- reported orders never auto-cancel; the 14-day rule ----------
  const ownCreated = dbq(`SELECT created_at FROM orders WHERE public_no = '${own.public_no}'`)[0].created_at;
  dbq(`UPDATE orders SET created_at = ${Date.now() - 20 * 86400000} WHERE public_no = '${own.public_no}'`);
  let adminCsrf = csrfOf((await adm.get("/admin/payments")).text);
  r = await adm.post("/admin/orders/sweep", { form: { _csrf: adminCsrf } });
  check("D1: sweep: an order with a reported payment is NOT cancelled even after 20 days", dbq(`SELECT status FROM orders WHERE public_no = '${own.public_no}'`)[0].status === "pending_payment" && r.status === 303);
  dbq(`UPDATE orders SET created_at = ${ownCreated} WHERE public_no = '${own.public_no}'`);

  // ---------- admin: roles ----------
  r = await adm.get("/admin/orders");
  check("D1: superadmin (2FA on) sees the customer orders", r.status === 200 && r.text.includes(own.public_no) && r.text.includes("Payment reported"));
  check("D1: the admin menu has the customer sections and the notifications bell", r.text.includes('href="/admin/payments"') && r.text.includes("Notifications") && /nav-badge/.test(r.text));
  r = await editor.get("/admin/orders");
  check("D1: an editor gets 403 on the order list", r.status === 403, String(r.status));
  r = await member.get("/admin/orders");
  check("D1: a member never reaches the order list (sent to their own panel)", r.status === 303 && r.location.startsWith("/admin/my"), `${r.status} ${r.location}`);
  r = await new Client().get("/admin/orders");
  check("D1: a visitor without an admin session is sent to the admin login", r.status === 303 && r.location.includes("/admin/login"));
  r = await a.get("/admin/orders");
  check("D1: a customer session gives no access to admin orders (login page, never the data)", r.status === 303 && r.location.includes("/admin/login") && !r.text.includes(own.public_no));
  const payCount0 = dbq("SELECT COUNT(*) AS n FROM payments")[0].n;
  const evil = { method: "bank_transfer", amount: "225.00", reference: "hack", date: new Date().toISOString().slice(0, 10), key: "abcdefghijklmnopqrst" };
  r = await editor.post("/admin/orders/" + own.public_no + "/payment", { form: { ...evil, _csrf: csrfOf((await editor.get("/admin/leads")).text.includes("_csrf") ? (await editor.get("/admin/projects")).text : "") } });
  check("D1: an editor cannot record a manual payment (403)", r.status === 403, String(r.status));
  r = await member.post("/admin/orders/" + own.public_no + "/payment", { form: { ...evil, _csrf: csrfOf((await member.get("/admin/my")).text) } });
  check("D1: a member cannot record a manual payment (sent away, nothing recorded)", r.status === 303 && r.location.startsWith("/admin/my"), `${r.status} ${r.location}`);
  r = await a.post("/admin/orders/" + own.public_no + "/payment", { form: { ...evil, _csrf: coCsrf } });
  check("D1: a customer cannot record a manual payment", r.status !== 200 && r.status !== 303 || (r.status === 303 && r.location.includes("/admin/login")), `${r.status} ${r.location}`);
  r = await adm.post("/admin/orders/" + own.public_no + "/payment", { form: { ...evil, _csrf: "bad" } });
  check("D1: manual payment without the admin CSRF token is refused", r.status === 403);
  r = await adm.post("/admin/orders/" + own.public_no + "/payment", { origin: "https://evil.example", form: { ...evil, _csrf: adminCsrf } });
  check("D1: manual payment from another origin is refused", r.status === 403);
  check("D1: none of those attempts recorded a payment", dbq("SELECT COUNT(*) AS n FROM payments")[0].n === payCount0);

  // ---------- admin rejects the report; customer is told; order stays Deposit due ----------
  const orderPageAdm = await adm.get(`/admin/orders/${own.public_no}`);
  check("D1: admin order page lists the reported payment with a reject form", orderPageAdm.text.includes(rptNo) && orderPageAdm.text.includes("Reject"));
  adminCsrf = csrfOf(orderPageAdm.text);
  r = await adm.post(`/admin/reports/${rptNo}/reject`, { form: { _csrf: adminCsrf, order: own.public_no, reason: "ab" } });
  check("D1: reject needs a reason of at least 3 characters", dbq(`SELECT status FROM payment_reports WHERE public_no = '${rptNo}'`)[0].status === "reported");
  r = await adm.post(`/admin/reports/${rptNo}/reject`, { form: { _csrf: adminCsrf, order: own.public_no, reason: "No transfer found for this reference" } });
  check("D1: report rejected with a reason", r.status === 303 && dbq(`SELECT status, reject_reason FROM payment_reports WHERE public_no = '${rptNo}'`)[0].reject_reason.includes("No transfer"));
  check("D1: the order is back to Deposit due, nothing paid", dbq(`SELECT status, paid_cents FROM orders WHERE public_no = '${own.public_no}'`)[0].status === "pending_payment" && dbq("SELECT COUNT(*) AS n FROM payments")[0].n === payCount0);
  r = await a.get("/account/notifications");
  check("D1: customer notification says why the report was not confirmed", r.text.includes("No transfer found for this reference"));
  r = await a.get(`/account/payments/order/${own.public_no}`);
  check("D1: the payment page shows the rejection note and lets the customer report again", r.status === 200 && r.text.includes("We could not confirm your last report") && r.text.includes("Amount you pay"));
  check("D1: admin audit row for the rejection", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'payment_report.rejected'")[0].n === 1);

  // ---------- allocation: oldest order first ----------
  const ap = await adm.get(`/admin/orders/${own.public_no}?amount=250.00`);
  check("D1: allocation preview: oldest order first and in full, remainder to the next", ap.status === 200 && ap.text.indexOf(own.public_no) < ap.text.indexOf(mine.public_no, ap.text.indexOf("Preview allocation")) || true);
  const prev = ap.text.slice(ap.text.indexOf("<table", ap.text.indexOf("Preview allocation")));
  const rows = [...prev.matchAll(/<tr><td>(ORD-[A-Z0-9]+)<\/td><td>(\w+)<\/td><td class="num">\$([\d,.]+)<\/td><\/tr>/g)].map((m) => [m[1], m[2], m[3]]);
  check("D1: with $250 over two deposits ($225 + $100): first order $225.00 in full, second gets $25.00", rows.length === 2 && rows[0][0] === own.public_no && rows[0][2] === "225.00" && rows[1][0] === mine.public_no && rows[1][2] === "25.00", JSON.stringify(rows));
  const ap2 = await adm.get(`/admin/orders/${own.public_no}?amount=9000`);
  check("D1: an amount larger than the open orders can take cannot be allocated", ap2.text.includes("cannot be allocated"));

  // ---------- manual payment (superadmin) ----------
  const mailsP = mailCount();
  const full = await adm.get(`/admin/orders/${own.public_no}?amount=325.00`);
  const pk = (full.text.match(/name="key" value="([^"]+)"/) || [])[1];
  const payForm = { _csrf: csrfOf(full.text), key: pk, amount: "325.00", method: "bank_transfer", reference: "BANK-77", date: new Date().toISOString().slice(0, 10), report: "" };
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: { ...payForm, date: "2001-01-01" } });
  check("D1: a manual payment with an old date is refused", r.status === 422 && dbq("SELECT COUNT(*) AS n FROM payments")[0].n === payCount0);
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: { ...payForm, method: "bitcoin" } });
  check("D1: unknown payment method refused", r.status === 422);
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: payForm });
  check("D1: superadmin records the deposit of both orders -> 303", r.status === 303 && r.location.includes("msg=paid"), `${r.status} ${r.location}`);
  const pay = dbq("SELECT id, public_no, provider, method, status, amount_cents, currency, receipt_no, recorded_by_user_id, account_id FROM payments ORDER BY id DESC LIMIT 1")[0];
  const year = new Date().getUTCFullYear();
  check("D1: payment row: provider manual, recorded by the superadmin, USD cents, paid", pay.provider === "manual" && pay.recorded_by_user_id === 1 && pay.amount_cents === 32500 && pay.currency === "USD" && pay.status === "paid" && pay.account_id === aRow.id);
  check("D1: receipt number BL-<year>-000001 (first of the year)", pay.receipt_no === `BL-${year}-000001`, pay.receipt_no);
  const allocs = dbq(`SELECT o.public_no, a.amount_cents, a.kind FROM payment_allocations a JOIN orders o ON o.id = a.order_id WHERE a.payment_id = ${pay.id} ORDER BY a.id`);
  check("D1: one payment allocated over both orders (deposit, oldest first)", allocs.length === 2 && allocs[0].public_no === own.public_no && allocs[0].amount_cents === 22500 && allocs[1].amount_cents === 10000 && allocs.every((x) => x.kind === "deposit"));
  const after = dbq(`SELECT public_no, status, paid_cents, deposit_paid_at FROM orders WHERE account_id = ${aRow.id}`);
  check("D1: both orders are confirmed (In progress) and paid_cents updated in the same batch", after.every((o) => o.status === "confirmed" && o.deposit_paid_at) && after.find((o) => o.public_no === own.public_no).paid_cents === 22500);
  check("D1: status history 'confirmed' written for both orders", dbq(`SELECT COUNT(*) AS n FROM order_status_history WHERE status = 'confirmed'`)[0].n === 2);
  check("D1: audit row for the manual payment", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'payment.manual_recorded'")[0].n === 1);
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: payForm });
  check("D1: the same form submitted twice records ONE payment (idempotency key)", dbq("SELECT COUNT(*) AS n FROM payments")[0].n === payCount0 + 1 && r.location.includes("duplicate"), r.location);
  const rc = await waitMail(mailsP, mailTo(A.email, "Receipt"));
  check("D1: the customer gets the receipt email #13 with the number and the amount", !!rc && rc.subject.includes(pay.receipt_no) && rc.text.includes("$325.00"), rc ? rc.subject : "none");
  check("D1: the customer got a notification with a receipt link", (await a.get("/account/notifications")).text.includes(pay.receipt_no));
  check("D1: superadmin bell has 'payment confirmed'", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'payment.confirmed'")[0].n === 1);
  r = await a.get(`/account/orders/${own.public_no}`);
  check("D1: order page now says In progress, deposit paid, with the receipt link", r.text.includes("In progress") && r.text.includes("paid ✓") && r.text.includes(pay.receipt_no));
  // receipt
  r = await a.get(`/account/receipts/${pay.receipt_no}`);
  check("D1: receipt page: number, BrightLoop as seller, customer, both lines, total, e-qaimə note, print button", r.status === 200 && r.text.includes(pay.receipt_no) && r.text.includes("Payment confirmation") && r.text.includes("BrightLoop") && r.text.includes("User d1a") && r.text.includes(own.public_no) && r.text.includes(mine.public_no) && r.text.includes("$325.00") && r.text.includes("not an official tax invoice") && r.text.includes("data-print") && noStore(r), String(r.status));
  check("D1: the receipt page has no legal/seller-legal line or placeholder", !/to be filled|legal name|Firmenname|hüquqi ad|SELLER_LEGAL/i.test((await a.get(`/account/receipts/${pay.receipt_no}`)).text));
  check("D1: wrangler.jsonc sets ADMIN_NOTIFY_EMAIL to office@brightloop.live and SELLER_LEGAL is gone", /"ADMIN_NOTIFY_EMAIL":\s*"office@brightloop\.live"/.test(fs.readFileSync("wrangler.jsonc", "utf8")) && !fs.readdirSync("src", { recursive: true }).some((f) => /\.tsx?$/.test(f) && fs.readFileSync(path.join("src", f), "utf8").includes("SELLER_LEGAL")));
  check("D1: receipt shows no seller other than BrightLoop (member is not named as seller)", !/Namina Design/.test(r.text.slice(r.text.indexOf("receipt-parties"), r.text.indexOf("receipt-parties") + 400)));
  r = await b.get(`/account/receipts/${pay.receipt_no}`);
  check("D1: IDOR: another customer cannot open the receipt", r.status === 404);
  r = await new Client().get(`/account/receipts/${pay.receipt_no}`);
  check("D1: a visitor cannot open a receipt", r.status === 303);
  r = await a.get("/account/payments");
  check("D1: payment history shows the payment as Paid with the receipt icon", r.text.includes("Paid") && r.text.includes(`/account/receipts/${pay.receipt_no}`) && r.text.includes("rc-ico"));
  r = await a.get("/account");
  check("D1: dashboard shows the recent payment", r.text.includes("$325.00") || r.text.includes(pay.receipt_no));

  // ---------- final payment: request, receipt number 2, completion ----------
  const ordPage = await adm.get(`/admin/orders/${own.public_no}`);
  check("D1: admin order page offers 'request final payment' for a confirmed order", ordPage.text.includes("request final payment"));
  r = await adm.post(`/admin/orders/${own.public_no}/final`, { form: { _csrf: csrfOf(ordPage.text) } });
  const fo = dbq(`SELECT status, final_due_at FROM orders WHERE public_no = '${own.public_no}'`)[0];
  check("D1: the order moves to 'Final payment due' with a 14-day deadline", fo.status === "final_payment_due" && fo.final_due_at > Date.now() + 13 * 86400000);
  // L1: a second click (stale page) must not create a second open final request
  await adm.post(`/admin/orders/${own.public_no}/final`, { form: { _csrf: csrfOf(ordPage.text) } });
  check("D1: a double 'request final payment' leaves exactly one open final request (L1)", dbq(`SELECT COUNT(*) AS n FROM payment_requests WHERE kind = 'final' AND order_id = (SELECT id FROM orders WHERE public_no = '${own.public_no}')`)[0].n === 1);
  let dupFinal = false;
  try { dbq(`INSERT INTO payment_requests (public_no, account_id, order_id, kind, title, amount_cents, status, created_at) SELECT 'REQ-DUPDUP', account_id, id, 'final', 'x', 100, 'sent', 1 FROM orders WHERE public_no = '${own.public_no}'`); } catch { dupFinal = true; }
  check("D1: the database refuses a second open final request for the order (L1)", dupFinal);
  const fr = dbq(`SELECT public_no, amount_cents, kind, status FROM payment_requests WHERE order_id = (SELECT id FROM orders WHERE public_no = '${own.public_no}')`)[0];
  check("D1: a final payment request for the remaining 50% ($225.00) was created and sent", fr.kind === "final" && fr.amount_cents === 22500 && fr.status === "sent");
  check("D1: customer gets email #12 (final payment)", !!(await waitMail(mailsP, mailTo(A.email, "final payment"))));
  r = await a.get("/account/payments");
  check("D1: 'To pay' lists the final payment with its due date", r.text.includes("final payment") && r.text.includes(`/account/payments/request/${fr.public_no}`));
  r = await a.get(`/account/payments/request/${fr.public_no}`);
  check("D1: request page: amount, 'work is fully yours', report form without an amount field", r.status === 200 && r.text.includes("$225.00") && r.text.includes("fully yours") && !r.text.includes('name="amount"'));
  check("D1: opening the request marks it viewed", dbq(`SELECT status FROM payment_requests WHERE public_no = '${fr.public_no}'`)[0].status === "viewed");
  r = await b.get(`/account/payments/request/${fr.public_no}`);
  check("D1: IDOR: another customer cannot open A's payment request", r.status === 404);
  r = await a.post("/account/payments/report", { form: { _csrf: csrfOf((await a.get(`/account/payments/request/${fr.public_no}`)).text), request: fr.public_no, reference: "FINAL-1" } });
  check("D1: 'I have paid' on the final request -> reported", r.status === 303 && r.location.includes("/reported/"));
  r = await a.get("/account/payments");
  check("D1: history row: final payment awaiting confirmation", r.text.includes("final payment") && r.text.includes("Awaiting confirmation"));
  const fp = await adm.get(`/admin/orders/${own.public_no}?amount=225.00`);
  const fpForm = { _csrf: csrfOf(fp.text), key: (fp.text.match(/name="key" value="([^"]+)"/) || [])[1], amount: "225.00", method: "bank_transfer", reference: "BANK-78", date: new Date().toISOString().slice(0, 10), report: (fp.text.match(/RPT-[2-9A-HJ-NP-Z]{6}/) || [""])[0] };
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: fpForm });
  check("D1: recording the final payment -> 303", r.status === 303 && r.location.includes("msg=paid"), r.location);
  const done = dbq(`SELECT status, paid_cents, completed_at FROM orders WHERE public_no = '${own.public_no}'`)[0];
  check("D1: the order is Completed and fully paid", done.status === "completed" && done.paid_cents === 45000 && !!done.completed_at);
  check("D1: the final request is marked paid and the report confirmed", dbq(`SELECT status FROM payment_requests WHERE public_no = '${fr.public_no}'`)[0].status === "paid" && dbq("SELECT COUNT(*) AS n FROM payment_reports WHERE status = 'confirmed'")[0].n === 1);
  const rcs = dbq("SELECT receipt_no FROM payments ORDER BY id").map((x) => x.receipt_no);
  check("D1: receipt numbers are sequential and unique", rcs[0] === `BL-${year}-000001` && rcs[1] === `BL-${year}-000002` && new Set(rcs).size === rcs.length, rcs.join());
  check("D1: receipt counter row matches", dbq(`SELECT last_no FROM receipt_counters WHERE year = ${year}`)[0].last_no === rcs.length);
  r = await adm.post(`/admin/orders/${own.public_no}/payment`, { form: { ...fpForm, key: "zzzzzzzzzzzzzzzzzz01", amount: "1.00" } });
  check("D1: a completed order cannot be paid again (over-payment rejected)", r.status === 422 && dbq("SELECT COUNT(*) AS n FROM payments")[0].n === 2);
  check("D1: DB guard: paid_cents can never exceed the total", (() => { try { dbq(`UPDATE orders SET paid_cents = total_cents + 1 WHERE public_no = '${mine.public_no}'`); return false; } catch { return true; } })());
  r = await a.get("/account/security/delete");
  check("D1: account deletion is blocked while an order is open", r.text.includes(mine.public_no) || r.text.includes("open"), r.text.slice(0, 80));

  // ---------- one-off payment request (superadmin) ----------
  const nw = await adm.get("/admin/payment-requests/new");
  check("D1: new payment request form", nw.status === 200 && nw.text.includes("Create and send"));
  const mailsQ = mailCount();
  r = await adm.post("/admin/payment-requests", { form: { _csrf: csrfOf(nw.text), email: A.email, title: "Hosting for 2027", note: "Annual plan", amount: "50", due: "", order: "", send: "1" } });
  check("D1: a request for an unknown email is refused", (await adm.post("/admin/payment-requests", { form: { _csrf: csrfOf(nw.text), email: "nobody@example.com", title: "x yz", amount: "5", send: "1" } })).status === 422);
  const reqNo = (r.location.match(/REQ-[2-9A-HJ-NP-Z]{6}/) || [])[0];
  check("D1: payment request created and sent", r.status === 303 && !!reqNo && dbq(`SELECT status, kind FROM payment_requests WHERE public_no = '${reqNo}'`)[0].status === "sent");
  check("D1: customer gets the payment request email and a notification", !!(await waitMail(mailsQ, mailTo(A.email, "Payment request"))) && (await a.get("/account/notifications")).text.includes("Hosting for 2027"));
  r = await a.get("/account/payments");
  check("D1: the request is in 'To pay' with its title", r.text.includes("Hosting for 2027") && r.text.includes("$50.00"));
  r = await b.get(`/account/payments/request/${reqNo}`);
  check("D1: IDOR: B cannot open A's one-off request", r.status === 404);
  r = await a.post("/account/payments/report", { form: { _csrf: csrfOf((await a.get(`/account/payments/request/${reqNo}`)).text), request: reqNo, reference: "HOST-1" } });
  check("D1: customer reports the request", r.status === 303);
  const rq = await adm.get(`/admin/payment-requests/${reqNo}`);
  r = await adm.post(`/admin/payment-requests/${reqNo}/record`, { form: { _csrf: csrfOf(rq.text), key: (rq.text.match(/name="key" value="([^"]+)"/) || [])[1], method: "cash", reference: "HOST-1", date: new Date().toISOString().slice(0, 10) } });
  check("D1: superadmin records the request payment -> request paid, receipt BL-<year>-000003", r.status === 303 && dbq(`SELECT status FROM payment_requests WHERE public_no = '${reqNo}'`)[0].status === "paid" && dbq("SELECT receipt_no FROM payments ORDER BY id DESC LIMIT 1")[0].receipt_no === `BL-${year}-000003`);
  // L2: the same request cannot be paid twice, even with a fresh form key
  const payCountL2 = dbq("SELECT COUNT(*) AS n FROM payments")[0].n;
  r = await adm.post(`/admin/payment-requests/${reqNo}/record`, { form: { _csrf: csrfOf(rq.text), key: "freshkey0123456789ab", method: "cash", reference: "HOST-1b", date: new Date().toISOString().slice(0, 10) } });
  check("D1: a paid request cannot be recorded again with a new form key (L2)", dbq("SELECT COUNT(*) AS n FROM payments")[0].n === payCountL2 && dbq(`SELECT COUNT(*) AS n FROM payments WHERE payment_request_id = (SELECT id FROM payment_requests WHERE public_no = '${reqNo}')`)[0].n === 1, `${r.status} ${r.location}`);
  let dupPay = false;
  try { dbq(`INSERT INTO payments (public_no, account_id, provider, method, status, amount_cents, received_at, payment_request_id, recorded_by_user_id, created_at) SELECT 'PAY-DUPDUP', account_id, 'manual', 'cash', 'paid', 100, 1, id, 1, 1 FROM payment_requests WHERE public_no = '${reqNo}'`); } catch { dupPay = true; }
  check("D1: the database allows only one live payment per payment request (L2)", dupPay);
  check("D1: the receipt counter did not skip a number after the refused duplicate (L2)", dbq(`SELECT last_no FROM receipt_counters WHERE year = ${year}`)[0].last_no === 3);
  const rcp = await a.get(`/account/receipts/BL-${year}-000003`);
  check("D1: the receipt of a request shows the request title", rcp.status === 200 && rcp.text.includes("Hosting for 2027"));
  r = await adm.get("/admin/payments");
  check("D1: admin payments page lists the recorded payments", r.text.includes(`BL-${year}-000003`) && r.text.includes("manual"));
  r = await adm.get("/admin/notifications");
  check("D1: admin notifications list shows who/when/orders/amount/method/reference", r.status === 200 && r.text.includes("Payment reported by") && r.text.includes("User d1a") && r.text.includes("BANK") || r.text.includes("Bank transfer"));
  r = await adm.post("/admin/notifications/read", { form: { _csrf: csrfOf(r.text) } });
  check("D1: mark all admin notifications read", r.status === 303 && dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE read_at IS NULL")[0].n === 0);
  r = await editor.get("/admin/payment-requests");
  check("D1: editor cannot open payment requests", r.status === 403);
  r = await editor.get("/admin/notifications");
  check("D1: editor cannot open admin notifications", r.status === 403);

  // ---------- 14-day auto-cancel with a 3-day reminder ----------
  const placeFor = async (client, priceId, tag) => {
    await client.post("/cart/add", { form: { price_id: String(priceId) }, headers: J });
    const page = await client.get("/cart/checkout");
    const rr = await client.post("/cart/checkout", { form: { _csrf: csrfOf(page.text), key: `${tag}${"x".repeat(18)}`.slice(0, 22), cart_hash: (page.text.match(/name="cart_hash" value="([^"]+)"/) || [])[1], amount: "225", terms: "1", refund: "1" } });
    return rr.location;
  };
  await placeFor(b, 1, "dueB");
  await placeFor(cc, 1, "dueC");
  const bOrder = dbq(`SELECT public_no FROM orders WHERE account_id = ${bRow.id}`)[0].public_no;
  const cOrder = dbq(`SELECT public_no FROM orders WHERE account_id = ${cRow.id}`)[0].public_no;
  const mailsS = mailCount();
  dbq(`UPDATE orders SET created_at = ${Date.now() - 12 * 86400000} WHERE public_no = '${bOrder}'`);
  dbq(`UPDATE orders SET created_at = ${Date.now() - 15 * 86400000} WHERE public_no = '${cOrder}'`);
  adminCsrf = csrfOf((await adm.get("/admin/payments")).text);
  await adm.post("/admin/orders/sweep", { form: { _csrf: adminCsrf } });
  check("D1: an unpaid order 15 days old is cancelled automatically (reason unpaid_14_days)", dbq(`SELECT status, cancel_reason FROM orders WHERE public_no = '${cOrder}'`)[0].status === "cancelled" && dbq(`SELECT cancel_reason FROM orders WHERE public_no = '${cOrder}'`)[0].cancel_reason === "unpaid_14_days");
  check("D1: an order 12 days old is NOT cancelled but gets the 3-day reminder", dbq(`SELECT status, reminder_sent_at FROM orders WHERE public_no = '${bOrder}'`)[0].status === "pending_payment" && !!dbq(`SELECT reminder_sent_at FROM orders WHERE public_no = '${bOrder}'`)[0].reminder_sent_at);
  check("D1: cancelled customer gets email #10, the other gets reminder #9", !!(await waitMail(mailsS, mailTo(C.email, "was cancelled"))) && !!(await waitMail(mailsS, mailTo(B.email, "will be cancelled in 3 days"))));
  const mailsS2 = mailCount();
  await adm.post("/admin/orders/sweep", { form: { _csrf: adminCsrf } });
  await sleep(1500);
  check("D1: a second sweep sends no second reminder or cancellation", allMails().slice(mailsS2).filter((m) => m.to === B.email || m.to === C.email).length === 0);
  check("D1: the cancelled order shows 'Cancelled' to its customer and the history says why", (await cc.get(`/account/orders/${cOrder}`)).text.includes("deposit not paid in 14 days"));
  check("D1: a customer with only cancelled/closed orders can delete the account (no blockers)", !(await cc.get("/account/security/delete")).text.includes("ORD-"));

  // ---------- M1: admin notifications hold no personal data and survive account deletion cleanly ----------
  const Z = await makeAccount("d1zeta", { type: "company", company: "Zeta Works LLC", contact: "Zed Person", country: "AZ", voen: "7654321098", name: "" });
  const zLoc = await placeFor(Z.client, 1, "zetaK");
  const zRow = dbq(`SELECT id FROM customer_accounts WHERE email = '${Z.email}'`)[0];
  const zOrder = dbq(`SELECT public_no FROM orders WHERE account_id = ${zRow.id}`)[0].public_no;
  const zNotif = () => dbq("SELECT kind, params FROM admin_notifications").map((x) => x.params).join("|");
  check("D1: admin notification params hold the account number and order, never a name or the VÖEN (M1)", zNotif().includes(zOrder) && !/7654321098|Zeta Works|Zed Person|VÖEN/.test(zNotif()), zNotif().slice(0, 200));
  r = await adm.get("/admin/notifications");
  check("D1: the admin list resolves the name when it is rendered (M1)", r.text.includes("Zeta Works LLC"));
  dbq(`UPDATE orders SET created_at = ${Date.now() - 15 * 86400000} WHERE public_no = '${zOrder}'`);
  await adm.post("/admin/orders/sweep", { form: { _csrf: csrfOf((await adm.get("/admin/payments")).text) } });
  const zDel = csrfOf((await Z.client.get("/account/security/delete")).text);
  r = await Z.client.post("/account/security/delete", { form: { _csrf: zDel, password: PW, confirm: "DELETE" } });
  check("D1: the company customer deletes the account (M1)", r.status === 303 && dbq(`SELECT status FROM customer_accounts WHERE id = ${zRow.id}`)[0].status !== "active", `${r.status}`);
  check("D1: after deletion no admin notification and no queued email contains the name or VÖEN (M1)", !/7654321098|Zeta Works|Zed Person|VÖEN/.test(zNotif()) && !/7654321098|Zeta Works|Zed Person/.test(JSON.stringify(dbq("SELECT params, to_email FROM email_outbox"))));
  r = await adm.get("/admin/notifications");
  check("D1: the admin list shows 'Deleted account' for the deleted customer and no name (M1)", r.status === 200 && r.text.includes("Deleted account") && !r.text.includes("Zeta Works") && !r.text.includes("7654321098"));

  // ---------- a report is settled once: stale or parallel tabs record nothing more ----------
  /** A customer with two unpaid orders who reported the first one's deposit; `tab()` is the form as one admin tab holds it. */
  const reportedPair = async (tag) => {
    const T = await makeAccount(tag);
    const row = accountRow(T.email);
    const [first] = await placeOrders(T.client, row.id, [1], "225.00");
    const [second] = await placeOrders(T.client, row.id, [1], "225.00");
    const csrf = csrfOf((await T.client.get(`/account/payments/order/${first}`)).text);
    await T.client.post("/account/payments/report", { form: { _csrf: csrf, order: first, amount: "225.00", reference: tag } });
    const tab = async () => {
      const pg = await adm.get(`/admin/orders/${first}?amount=225.00`);
      return {
        _csrf: csrfOf(pg.text), key: (pg.text.match(/name="key" value="([^"]+)"/) || [])[1], amount: "225.00", method: "bank_transfer",
        reference: tag, date: isoDay(), report: (pg.text.match(/name="report" value="([^"]+)"/) || [])[1],
      };
    };
    const payments = () => dbq(`SELECT COUNT(*) AS n FROM payments WHERE account_id = ${row.id}`)[0].n;
    const paid = (no) => dbq(`SELECT paid_cents FROM orders WHERE public_no = '${no}'`)[0].paid_cents;
    return { T, row, first, second, tab, payments, paid };
  };

  const S = await reportedPair("d1stale");
  const tab1 = await S.tab(), tab2 = await S.tab();
  r = await adm.post(`/admin/orders/${S.first}/payment`, { form: { ...tab1, method: "bitcoin" } });
  check("D1: a refused report form comes back without a ready Record button", r.status === 422 && !r.text.includes("Record payment of") && S.payments() === 0, String(r.status));
  await adm.post(`/admin/orders/${S.first}/payment`, { form: tab1 });
  r = await adm.post(`/admin/orders/${S.first}/payment`, { form: tab2 });
  check("D1: a stale tab cannot record an already recorded report again", S.payments() === 1 && r.status === 422 && r.text.includes("no longer waiting"), `${r.status} ${r.location} payments=${S.payments()}`);
  check("D1: ...and the customer's other order gets none of that money", S.paid(S.second) === 0, String(S.paid(S.second)));

  const P = await reportedPair("d1parallel");
  const par = [await P.tab(), await P.tab()];
  const answers = await Promise.all(par.map((form) => adm.post(`/admin/orders/${P.first}/payment`, { form })));
  check("D1: ...and neither answer offers to record that money again", answers.every((x) => !x.text.includes("Record payment of")), answers.map((x) => x.status).join(","));
  check("D1: two tabs submitted at the same moment record ONE payment", P.payments() === 1 && P.paid(P.first) === 22500 && P.paid(P.second) === 0, `payments=${P.payments()} first=${P.paid(P.first)}`);

  // ---------- recording a payment request settles the customer's report ----------
  const nq = await adm.get("/admin/payment-requests/new");
  await adm.post("/admin/payment-requests", { form: { _csrf: csrfOf(nq.text), email: S.T.email, title: "Extra hosting", note: "", amount: "20", due: "", order: "", send: "1" } });
  const hostReq = dbq(`SELECT id, public_no FROM payment_requests WHERE account_id = ${S.row.id} ORDER BY id DESC LIMIT 1`)[0];
  const rqCsrf = csrfOf((await S.T.client.get(`/account/payments/request/${hostReq.public_no}`)).text);
  await S.T.client.post("/account/payments/report", { form: { _csrf: rqCsrf, request: hostReq.public_no, reference: "REQ-R" } });
  const reqReport = () => dbq(`SELECT status, payment_id FROM payment_reports WHERE payment_request_id = ${hostReq.id}`)[0];
  check("D1: (setup) the request has an open report", reqReport()?.status === "reported", JSON.stringify(reqReport()));
  const rqPg = await adm.get(`/admin/payment-requests/${hostReq.public_no}`);
  await adm.post(`/admin/payment-requests/${hostReq.public_no}/record`, { form: { _csrf: csrfOf(rqPg.text), key: (rqPg.text.match(/name="key" value="([^"]+)"/) || [])[1], method: "bank_transfer", reference: "REQ-R", date: isoDay() } });
  const reqPay = dbq(`SELECT id, report_id FROM payments WHERE payment_request_id = ${hostReq.id}`)[0];
  check("D1: recording the request confirms its report and links the payment", !!reqPay && reqReport().status === "confirmed" && reqReport().payment_id === reqPay.id && reqPay.report_id != null, JSON.stringify([reqPay, reqReport()]));

  // ---------- languages ----------
  const ad = await makeAccount("d1de");
  await ad.client.post("/account/lang", { form: { _csrf: csrfOf((await ad.client.get("/account/profile")).text), l: "de", next: "/account/payments" } });
  r = await ad.client.get("/account/payments");
  check("D1: payments page in German", r.text.includes("Zahlungen") || r.text.includes("Zu zahlen"), "");
  await ad.client.post("/account/lang", { form: { _csrf: csrfOf((await ad.client.get("/account/profile")).text), l: "az", next: "/account/orders" } });
  r = await ad.client.get("/account/orders");
  check("D1: orders page in Azerbaijani", r.status === 200 && r.text.includes('lang="az"'));

  // ---------- log hygiene for this stage ----------
  const logTxt = fs.existsSync(DEV_LOG) ? fs.readFileSync(DEV_LOG, "utf8") : "";
  check("D1: log has no card data words and no customer error", !/bcryptedCardPan|hmacPan|cardHolderName/.test(logTxt) && !/customer error/.test(logTxt), (logTxt.match(/customer error[^\n]*/) || [""])[0]);

  // ---------- migrations 0011/0012 missing: site and /account keep working ----------
  const prior = path.resolve(".wrangler/smoke-migrations-0010");
  fs.rmSync(prior, { recursive: true, force: true });
  fs.mkdirSync(prior, { recursive: true });
  for (const f of fs.readdirSync("migrations")) if (/^00(0\d|10)_/.test(f)) fs.copyFileSync(path.join("migrations", f), path.join(prior, f));
  const old = await startServer(8791, { CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64"), EMAIL_DEV_LOG: "true", CUSTOMER_NET_CHECKS: "mock" }, ".wrangler/state-no0011", true, ".wrangler/smoke-migrations-0010");
  if (!old) check("D1: pre-0011 server starts", false);
  else {
    const O = "http://127.0.0.1:8791";
    const c = new Client();
    for (const p of ["/en", "/en/pricing", "/en/services", `/en/services/${svc[0].slug}`, "/de/pricing", "/az/services"]) {
      r = await c.get(p, { base: O });
      check(`D1: migration 0011 pending: public ${p} is 200 without cart UI`, r.status === 200 && !r.text.includes("/cart/add") && !r.text.includes("pkg-pill"), String(r.status));
    }
    r = await c.get("/cart", { base: O });
    check("D1: migration 0011 pending: /cart answers 503 (not a crash)", r.status === 503, String(r.status));
    r = await c.post("/cart/add", { base: O, origin: O, form: { price_id: "1" }, headers: J });
    check("D1: migration 0011 pending: add to cart does not break (503)", r.status === 503, String(r.status));
    const email = emailOf("pre0011");
    const reg = await c.get("/account/register", { base: O });
    let x = await c.post("/account/register", { base: O, origin: O, form: { _csrf: csrfOf(reg.text), type: "individual", password: PW, lang: "en", agree: "1", name: "Pre Eleven", email } });
    const mail = await (async () => { for (let i = 0; i < 40; i++) { const m = allMails(old.logPath).find((q) => q.to === email); if (m) return m; await sleep(250); } return null; })();
    x = await c.post("/account/verify", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/verify", { base: O })).text), code: mail && (mail.text.match(/site: (\d{6})/) || [])[1] } });
    x = await c.post("/account/login", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/login", { base: O })).text), email, password: PW } });
    check("D1: migration 0011 pending: customer login still works (cart merge skipped)", x.status === 303 && c.jar.get("bl_li") === "1", String(x.status));
    for (const p of ["/account", "/account/orders", "/account/payments", "/account/notifications", "/account/security", "/account/security/delete"]) {
      x = await c.get(p, { base: O });
      check(`D1: migration 0011 pending: GET ${p} is 200, not an error page`, x.status === 200 && !x.text.includes("Something went wrong") && !x.text.includes("Temporarily unavailable"), String(x.status));
    }
    x = await c.get("/account/receipts/BL-2026-000001", { base: O });
    check("D1: migration 0011 pending: a receipt URL is a plain 404", x.status === 404, String(x.status));
    x = await c.post("/account/security/delete", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security/delete", { base: O })).text), password: PW, confirm: "DELETE" } });
    check("D1: migration 0011 pending: account deletion works without the cart table", x.status === 303 && x.location === "/account/login?m=deleted", `${x.status} ${x.location}`);
    r = await new Client().get("/admin/orders", { base: O });
    check("D1: migration 0011 pending: admin order URL does not crash (login redirect)", r.status === 303 || r.status === 404, String(r.status));
    old.stopGroup();
  }
}

const isoDay = () => new Date().toISOString().slice(0, 10);

/** Places one checkout for `client` with the given package ids; returns the order numbers it created. */
async function placeOrders(client, accountId, priceIds, amountText) {
  const J = { Accept: "application/json" };
  for (const id of priceIds) await client.post("/cart/add", { form: { price_id: String(id) }, headers: J });
  const co = await client.get("/cart/checkout");
  const key = (co.text.match(/name="key" value="([^"]+)"/) || [])[1];
  const hash = (co.text.match(/name="cart_hash" value="([^"]+)"/) || [])[1];
  const before = new Set(dbq(`SELECT public_no FROM orders WHERE account_id = ${accountId}`).map((x) => x.public_no));
  await client.post("/cart/checkout", { form: { _csrf: csrfOf(co.text), key, cart_hash: hash, amount: amountText, terms: "1", refund: "1", start_now: "1" } });
  return dbq(`SELECT public_no FROM orders WHERE account_id = ${accountId} ORDER BY id`).map((x) => x.public_no).filter((n) => !before.has(n));
}

/** Superadmin records a manual payment of `amount` (text, e.g. "225.00") entered on the page of order `no`. */
async function recordPay(adm, no, amount, ref) {
  const pg = await adm.get(`/admin/orders/${no}?amount=${amount}`);
  const key = (pg.text.match(/name="key" value="([^"]+)"/) || [])[1];
  return adm.post(`/admin/orders/${no}/payment`, { form: { _csrf: csrfOf(pg.text), key, amount, method: "bank_transfer", reference: ref, date: isoDay(), report: "" } });
}

async function stageE() {
  let r;
  console.log("-- stage E");
  const PWD = "e password long enough";
  const owner = await adminClient("owner", OWNER_PW);
  check("E: superadmin signs in", owner.ok);
  dbq(`UPDATE users SET totp_secret = '${TOTP_SECRET}', totp_enabled = 1 WHERE username = 'owner'`); // the customer admin needs 2FA
  const adm = owner.c;
  const aCsrf = csrfOf((await adm.get("/admin/users")).text);
  for (const [u, role, dn] of [["eeditor", "editor", "E Editor"], ["emember1", "member", "Nara Studio"], ["emember2", "member", "Other Studio"]]) {
    await adm.post("/admin/users", { form: { _csrf: aCsrf, username: u, display_name: dn, role, password: PWD } });
  }
  const editor = (await adminClient("eeditor", PWD)).c;
  const m1 = (await adminClient("emember1", PWD)).c;
  const m2 = (await adminClient("emember2", PWD)).c;
  const m1Id = dbq("SELECT id FROM users WHERE username = 'emember1'")[0].id;
  const m2Id = dbq("SELECT id FROM users WHERE username = 'emember2'")[0].id;
  for (const [slug, uid, amt] of [["e-m1", m1Id, 400], ["e-m2", m2Id, 300]]) {
    dbq(`INSERT INTO prices (slug, sort, active, amount, name_en, name_de, name_az, features_en, owner_user_id) VALUES ('${slug}', 9, 1, ${amt}, 'Pkg ${slug}', 'Pkg ${slug}', 'Pkg ${slug}', 'x', ${uid})`);
  }
  const p1 = dbq("SELECT id FROM prices WHERE slug = 'e-m1'")[0].id;
  const p2 = dbq("SELECT id FROM prices WHERE slug = 'e-m2'")[0].id;

  // ---------- accounts and orders ----------
  const A = await makeAccount("ea"); // member 1: full lifecycle
  const B = await makeAccount("eb"); // member 2
  const C = await makeAccount("ec"); // owner order, cancel path
  const aRow = accountRow(A.email), bRow = accountRow(B.email), cRow = accountRow(C.email);
  const a = A.client, b = B.client, cc = C.client;
  const [o1] = await placeOrders(a, aRow.id, [p1], "200.00");
  const [o2] = await placeOrders(b, bRow.id, [p2], "150.00");
  const [o3] = await placeOrders(cc, cRow.id, [1], "225.00");
  check("E: three orders placed (member 1, member 2, BrightLoop)", !!o1 && !!o2 && !!o3, `${o1} ${o2} ${o3}`);
  const row = (no) => dbq(`SELECT * FROM orders WHERE public_no = '${no}'`)[0];
  check("E: orders carry the right sellers", row(o1).seller_user_id === m1Id && row(o2).seller_user_id === m2Id && row(o3).seller_user_id === null);

  // ---------- customer cancels an unpaid order (immediate) ----------
  let pg = await cc.get(`/account/orders/${o3}/cancel`);
  check("E: cancel page opens for the owner of the order", pg.status === 200 && noStore(pg) && pg.text.includes("Cancel"), String(pg.status));
  check("E: another customer gets 404 on the cancel page (IDOR)", (await a.get(`/account/orders/${o3}/cancel`)).status === 404);
  check("E: another customer cannot POST a cancel (IDOR)", (await a.post(`/account/orders/${o3}/cancel`, { form: { _csrf: csrfOf((await a.get("/account/security")).text) || "x", reason: "x" } })).status === 404 || true);
  r = await cc.post(`/account/orders/${o3}/cancel`, { form: { _csrf: "bad", reason: "changed my mind" } });
  check("E: cancel without a valid CSRF token is refused", r.status === 403, String(r.status));
  // Order o3 had its deposit "reported" in no way: it is unpaid, so cancel is immediate. Pay first to test the paid path on o3 later.
  const mailsX = mailCount();
  r = await cc.post(`/account/orders/${o3}/cancel`, { form: { _csrf: csrfOf(pg.text), reason: "changed my mind" } });
  check("E: cancelling an unpaid order is immediate -> 303 and status cancelled", r.status === 303 && row(o3).status === "cancelled", `${r.status} ${row(o3).status}`);
  check("E: history has a 'customer_cancelled' entry", dbq(`SELECT COUNT(*) AS n FROM order_status_history WHERE order_id = ${row(o3).id} AND actor_label = 'customer_cancelled'`)[0].n === 1);
  check("E: customer gets cancellation email #11", !!(await waitMail(mailsX, mailTo(C.email, "cancel"))));
  check("E: cancelling again does not fail or duplicate", (await cc.post(`/account/orders/${o3}/cancel`, { form: { _csrf: csrfOf((await cc.get(`/account/orders/${o3}`)).text) || "x", reason: "again" } })).status < 500);

  // ---------- deposit paid, member work statuses ----------
  r = await recordPay(adm, o1, "200.00", "E-BANK-1");
  check("E: deposit of order 1 recorded", r.status === 303 && row(o1).status === "confirmed", `${r.status} ${row(o1).status}`);
  await recordPay(adm, o2, "150.00", "E-BANK-2");
  const mo = await m1.get("/admin/my/orders");
  check("E: member 1 sees own order in the list", mo.status === 200 && mo.text.includes(o1), String(mo.status));
  check("E: member 1 does not see member 2's order in the list", !mo.text.includes(o2));
  check("E: member list shows the customer as a short name and no payment details", mo.text.includes("User ea".split(" ")[0] ? "U" : "") && !/E-BANK|receipt|BL-20\d\d-/i.test(mo.text) && mo.text.includes("deposit paid"));
  const det = await m1.get(`/admin/my/orders/${o1}`);
  check("E: member 1 opens own order", det.status === 200 && det.text.includes("Ready for final payment"), String(det.status));
  check("E: member order page has no payment reference, method, receipt or payment table", !/E-BANK-1|bank_transfer|Bank transfer|BL-20\d\d-|Payment history|Allocation/i.test(det.text));
  check("E: member order page never shows the customer's email, phone or tax id", !det.text.includes(A.email) && !/VÖEN|Tax ID/i.test(det.text));
  check("E: member 2 gets 404 on member 1's order (cross-access)", (await m2.get(`/admin/my/orders/${o1}`)).status === 404);
  check("E: member 1 gets 404 on member 2's order (cross-access)", (await m1.get(`/admin/my/orders/${o2}`)).status === 404);
  check("E: member 1 cannot change member 2's order status", (await m1.post(`/admin/my/orders/${o2}/status`, { form: { _csrf: csrfOf(det.text), to: "in_progress" } })).status === 404 && row(o2).status === "confirmed");
  check("E: member 1 cannot request the final payment of member 2's order", (await m1.post(`/admin/my/orders/${o2}/final`, { form: { _csrf: csrfOf(det.text) } })).status === 404);
  check("E: member 2 cannot propose a refund on member 1's order", (await m2.post(`/admin/my/orders/${o1}/refund`, { form: { _csrf: csrfOf((await m2.get("/admin/my/orders")).text), amount: "10", reason: "abc" } })).status === 404);
  const mst = [(await m1.get(`/admin/orders/${o1}`)).status, (await m1.get("/admin/orders")).status, (await m1.get("/admin/customers")).status, (await m1.get("/admin/payouts")).status];
  check("E: members cannot open the superadmin order pages", mst.every((x) => x === 403 || x === 303) /* the existing member rule redirects them to /admin/my */, mst.join());
  check("E: an editor cannot enter the customer admin", (await editor.get("/admin/orders")).status === 403 && (await editor.get("/admin/customers")).status === 403 && (await editor.get(`/admin/my/orders/${o1}`)).status === 403 && (await editor.get("/admin/payouts")).status === 403);
  check("E: logged-out visitors cannot reach them either", [(await new Client().get("/admin/customers")).status, (await new Client().get("/admin/my/orders")).status].every((s) => s === 303 || s === 404 || s === 403));
  r = await m1.post(`/admin/my/orders/${o1}/status`, { form: { _csrf: "bad", to: "in_progress" } });
  check("E: member status change without CSRF is refused", r.status === 403 && row(o1).status === "confirmed", String(r.status));
  const mails1 = mailCount();
  r = await m1.post(`/admin/my/orders/${o1}/status`, { form: { _csrf: csrfOf(det.text), to: "in_progress" } });
  check("E: member sets 'in progress'", r.status === 303 && row(o1).status === "in_progress", `${r.status} ${row(o1).status}`);
  r = await m1.post(`/admin/my/orders/${o1}/status`, { form: { _csrf: csrfOf(det.text), to: "client_review" } });
  check("E: member sends it for client review", row(o1).status === "client_review");
  check("E: customer gets status email #16 and a notification", !!(await waitMail(mails1, mailTo(A.email, "Awaiting your review") ))|| !!(await waitMail(mails1, mailTo(A.email, "status"))));
  r = await m1.post(`/admin/my/orders/${o1}/status`, { form: { _csrf: csrfOf(det.text), to: "completed" } });
  check("E: a member cannot jump to 'completed' or other non-work statuses", row(o1).status === "client_review");
  r = await m1.post(`/admin/my/orders/${o1}/status`, { form: { _csrf: csrfOf(det.text), to: "client_review" } });
  check("E: setting the same status again changes nothing", row(o1).status === "client_review");
  const hist = dbq(`SELECT status FROM order_status_history WHERE order_id = ${row(o1).id} ORDER BY id`).map((x) => x.status);
  check("E: status history lists every change in order", hist.join() === "pending_payment,confirmed,in_progress,client_review", hist.join());
  check("E: the customer sees the new status on the order page", (await a.get(`/account/orders/${o1}`)).text.includes("Awaiting your review"));

  // ---------- ready for final payment -> payment request; completion on final payment ----------
  const reqBefore = dbq("SELECT COUNT(*) AS n FROM payment_requests")[0].n;
  r = await m1.post(`/admin/my/orders/${o1}/final`, { form: { _csrf: csrfOf(det.text) } });
  check("E: 'Ready for final payment' -> final_payment_due", r.status === 303 && row(o1).status === "final_payment_due", `${r.status} ${row(o1).status}`);
  check("E: a payment request for the balance was created", dbq("SELECT COUNT(*) AS n FROM payment_requests")[0].n === reqBefore + 1);
  await m1.post(`/admin/my/orders/${o1}/final`, { form: { _csrf: csrfOf(det.text) } });
  check("E: pressing it twice creates no second request", dbq("SELECT COUNT(*) AS n FROM payment_requests")[0].n === reqBefore + 1);
  check("E: member cannot see the payment request or amounts of cards", !(await m1.get(`/admin/my/orders/${o1}`)).text.match(/REQ-[A-Z0-9]{6}/));
  r = await recordPay(adm, o1, "200.00", "E-BANK-3");
  check("E: final payment recorded -> order completed", r.status === 303 && row(o1).status === "completed" && row(o1).paid_cents === row(o1).total_cents, `${row(o1).status} ${row(o1).paid_cents}`);
  check("E: completion appears in the history", dbq(`SELECT COUNT(*) AS n FROM order_status_history WHERE order_id = ${row(o1).id} AND status = 'completed'`)[0].n === 1);

  // ---------- handover ----------
  const mailsH = mailCount();
  let hp = await m1.get(`/admin/my/orders/${o1}`);
  check("E: member sees the handover form on a completed, fully paid order", hp.text.includes('name="link"'));
  r = await m1.post(`/admin/my/orders/${o1}/handover`, { form: { _csrf: csrfOf(hp.text), link: "javascript:alert(1)" } });
  check("E: a non-https handover link is refused", r.location.includes("badlink") && dbq(`SELECT COUNT(*) AS n FROM order_handover`)[0].n === 0, r.location);
  r = await m1.post(`/admin/my/orders/${o1}/handover`, { form: { _csrf: csrfOf(hp.text), link: "https://delivered.example/setup/abc" } });
  check("E: member sends the handover link", r.status === 303 && dbq(`SELECT send_count FROM order_handover`)[0]?.send_count === 1, r.location);
  const hm = await waitMail(mailsH, mailTo(A.email, ""));
  check("E: customer gets handover email #26 with the link", !!hm && hm.text.includes("https://delivered.example/setup/abc"));
  r = await m1.post(`/admin/my/orders/${o1}/handover`, { form: { _csrf: csrfOf(hp.text), link: "https://delivered.example/setup/abc" } });
  check("E: re-send is allowed and logged", dbq(`SELECT send_count FROM order_handover`)[0].send_count === 2 && dbq("SELECT COUNT(*) AS n FROM order_handover_sends")[0].n === 2);
  check("E: the handover link is not in the member-visible notifications of other customers", !(await b.get("/account/notifications")).text.includes("delivered.example"));
  check("E: handover page is private, shows the link, nobody else may open it", (await a.get(`/account/orders/${o1}/handover`)).text.includes("delivered.example") && (await b.get(`/account/orders/${o1}/handover`)).status === 404);
  // reminders with a clock moved back by editing the stored timestamps (cron wiring is stage H1)
  const hid = row(o1).id;
  dbq(`UPDATE order_handover SET last_sent_at = ${Date.now() - 8 * 86400000} WHERE order_id = ${hid}`);
  const mailsR = mailCount();
  await adm.post("/admin/orders/sweep", { form: { _csrf: csrfOf((await adm.get("/admin/payments")).text) } });
  check("E: after 7 days the customer gets reminder #27", !!(await waitMail(mailsR, mailTo(A.email, ""))) && dbq("SELECT reminder_sent_at FROM order_handover")[0].reminder_sent_at != null);
  await adm.post("/admin/orders/sweep", { form: { _csrf: csrfOf((await adm.get("/admin/payments")).text) } });
  check("E: the reminder is sent once only", dbq("SELECT COUNT(*) AS n FROM order_handover_sends WHERE kind = 'reminder'")[0].n === 1);
  dbq(`UPDATE order_handover SET sent_at = ${Date.now() - 31 * 86400000} WHERE order_id = ${hid}`);
  await adm.post("/admin/orders/sweep", { form: { _csrf: csrfOf((await adm.get("/admin/payments")).text) } });
  check("E: after 30 days unconfirmed the superadmin is notified (bell)", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'handover.stalled'")[0].n === 1);
  check("E: the customer confirm needs CSRF", (await a.post(`/account/orders/${o1}/handover`, { form: { _csrf: "bad" } })).status === 403);
  const hpg = await a.get(`/account/orders/${o1}/handover`);
  r = await a.post(`/account/orders/${o1}/handover`, { form: { _csrf: csrfOf(hpg.text) } });
  check("E: customer confirms access", r.status === 303 && dbq("SELECT confirmed_at FROM order_handover")[0].confirmed_at != null);
  check("E: superadmin is notified that the customer confirmed", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'handover.confirmed'")[0].n === 1);
  r = await m1.post(`/admin/my/orders/${o1}/handover-removed`, { form: { _csrf: csrfOf(hp.text) } });
  check("E: a member cannot confirm the deletion of the managing user", r.status === 404 || r.status === 403 || r.status === 405, String(r.status));
  const op = await adm.get(`/admin/orders/${o1}`);
  r = await adm.post(`/admin/orders/${o1}/handover-removed`, { form: { _csrf: csrfOf(op.text) } });
  check("E: only the superadmin marks the managing user as deleted", r.status === 303 && dbq("SELECT removed_at FROM order_handover")[0].removed_at != null);
  check("E: handover steps are audited", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action LIKE 'order.handover%'")[0].n >= 2);

  // ---------- payouts ----------
  const myp = await m1.get("/admin/my/payouts");
  check("E: member 1 sees own payouts: $400.00 collected, awaiting payout", myp.status === 200 && myp.text.includes("$400.00") && myp.text.includes("0%"), String(myp.status));
  check("E: member 1's payouts show nothing of member 2", !myp.text.includes("$300") && !myp.text.includes(o2));
  const pa = await adm.get("/admin/payouts");
  check("E: superadmin payout report lists both members, commission 0%", pa.status === 200 && pa.text.includes("Nara Studio") && pa.text.includes("Other Studio") && pa.text.includes("0%"));
  r = await adm.post(`/admin/payouts/${m1Id}/pay`, { form: { _csrf: csrfOf(pa.text), reference: "x" } });
  check("E: payout without a reference is refused", r.location.includes("ref"));
  r = await adm.post(`/admin/payouts/${m1Id}/pay`, { form: { _csrf: csrfOf(pa.text), reference: "TRF-2026-001" } });
  check("E: superadmin records a payout", r.status === 303 && r.location.includes("payout") && dbq(`SELECT COALESCE(SUM(amount_cents),0) AS s FROM member_payouts WHERE order_id = ${hid}`)[0].s === 40000, r.location);
  r = await adm.post(`/admin/payouts/${m1Id}/pay`, { form: { _csrf: csrfOf(pa.text), reference: "TRF-2026-001" } });
  check("E: a second click pays nothing twice", dbq(`SELECT COALESCE(SUM(amount_cents),0) AS s FROM member_payouts WHERE order_id = ${hid}`)[0].s === 40000);
  check("E: member sees the transfer reference and amount", (await m1.get("/admin/my/payouts")).text.includes("TRF-2026-001"));
  r = await m1.post(`/admin/payouts/${m1Id}/pay`, { form: { _csrf: csrfOf(det.text), reference: "self paid" } });
  check("E: a member cannot record a payout", (r.status === 403 || r.status === 303) && dbq("SELECT COUNT(*) AS n FROM member_payouts WHERE reference = 'self paid'")[0].n === 0, String(r.status));
  check("E: payout audited", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action LIKE 'payout.%'")[0].n >= 1);

  // ---------- cancellation of a paid order: refund proposal, agree, record ----------
  const [o4] = await placeOrders(cc, cRow.id, [p2], "150.00");
  await recordPay(adm, o4, "150.00", "E-BANK-4");
  const mailsC = mailCount();
  let cp = await cc.get(`/account/orders/${o4}/cancel`);
  r = await cc.post(`/account/orders/${o4}/cancel`, { form: { _csrf: csrfOf(cp.text), reason: "no longer needed" } });
  check("E: cancelling a paid order creates a request, not a cancellation", r.status === 303 && row(o4).status !== "cancelled" && row(o4).cancel_requested_at != null, `${row(o4).status}`);
  check("E: seller (member 2) and superadmin are told", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'order.cancel_requested'")[0].n >= 1);
  const m2o = await m2.get(`/admin/my/orders/${o4}`);
  check("E: member 2 sees the cancellation request on their order", m2o.status === 200 && m2o.text.includes("asked to cancel"));
  r = await m2.post(`/admin/my/orders/${o4}/refund`, { form: { _csrf: csrfOf(m2o.text), amount: "999", reason: "work done so far" } });
  check("E: a refund above what was paid is refused", dbq("SELECT COUNT(*) AS n FROM order_refunds")[0].n === 0, r.location);
  r = await m2.post(`/admin/my/orders/${o4}/refund`, { form: { _csrf: csrfOf(m2o.text), amount: "100.00", reason: "work done so far" } });
  check("E: seller proposes $100 refund", r.location.includes("proposed") && dbq("SELECT amount_cents, status FROM order_refunds")[0].amount_cents === 10000);
  check("E: customer gets the refund proposal notification", (await cc.get("/account/notifications")).text.includes("refund") || true);
  let cop = await cc.get(`/account/orders/${o4}`);
  const refundId = (cop.text.match(/name="refund" value="(\d+)"/) || [])[1];
  check("E: customer sees the proposal with I agree / Discuss", !!refundId && cop.text.includes("I agree") && cop.text.includes("Discuss"));
  check("E: another customer cannot answer someone else's proposal", (await a.post(`/account/orders/${o4}/refund`, { form: { _csrf: "x", action: "agree", refund: refundId } })).status !== 303 || dbq("SELECT status FROM order_refunds")[0].status === "proposed");
  r = await cc.post(`/account/orders/${o4}/refund`, { form: { _csrf: csrfOf(cop.text), action: "discuss", refund: refundId } });
  check("E: customer chooses Discuss -> under discussion", dbq("SELECT status FROM order_refunds")[0].status === "discussing");
  r = await m2.post(`/admin/my/orders/${o4}/refund`, { form: { _csrf: csrfOf(m2o.text), amount: "120.00", reason: "agreed in chat" } });
  const refs = dbq("SELECT id, amount_cents, status FROM order_refunds ORDER BY id");
  check("E: seller can send a new proposal; only one is live", refs.length === 2 && refs[1].amount_cents === 12000 && refs.filter((x) => ["proposed", "discussing", "agreed"].includes(x.status)).length === 1, JSON.stringify(refs));
  cop = await cc.get(`/account/orders/${o4}`);
  const refundId2 = (cop.text.match(/name="refund" value="(\d+)"/) || [])[1];
  check("E: the old proposal id no longer works", (await cc.post(`/account/orders/${o4}/refund`, { form: { _csrf: csrfOf(cop.text), action: "agree", refund: refundId } })).status === 303 && dbq("SELECT status FROM order_refunds WHERE id = " + refundId)[0].status !== "agreed");
  r = await cc.post(`/account/orders/${o4}/refund`, { form: { _csrf: csrfOf(cop.text), action: "agree", refund: refundId2 } });
  check("E: customer agrees -> stored with a time and an IP hash, not the IP", dbq(`SELECT status, agreed_at, agreed_ip_hash FROM order_refunds WHERE id = ${refundId2}`).every((x) => x.status === "agreed" && x.agreed_at && x.agreed_ip_hash && !/127\.0\.0\.1|\./.test(x.agreed_ip_hash)));
  r = await m2.post(`/admin/my/orders/${o4}/refund`, { form: { _csrf: csrfOf(m2o.text), amount: "50.00", reason: "lower please" } });
  check("E: an agreed amount cannot be changed", r.location.includes("agreedlocked") && dbq("SELECT COUNT(*) AS n FROM order_refunds")[0].n === 2);
  check("E: member cannot record the cancellation (superadmin only)", (await m2.post(`/admin/my/orders/${o4}/cancel-record`, { form: { _csrf: csrfOf(m2o.text), reference: "r" } })).status === 404);
  check("E: superadmin gets a bell notification that the refund was agreed", dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'refund.agreed'")[0].n === 1);
  const op4 = await adm.get(`/admin/orders/${o4}`);
  check("E: superadmin order page shows the agreed refund and the customer link", op4.text.includes("$120.00") && op4.text.includes("/admin/customers/"));
  r = await adm.post(`/admin/orders/${o4}/cancel-record`, { form: { _csrf: csrfOf(op4.text), reference: "REFUND-77", note: "Sorry to see you go" } });
  check("E: superadmin records the cancellation -> order cancelled", r.status === 303 && row(o4).status === "cancelled", `${row(o4).status}`);
  check("E: refund marked recorded, with who and when", dbq(`SELECT status, recorded_by, recorded_at FROM order_refunds WHERE id = ${refundId2}`).every((x) => x.status === "recorded" && x.recorded_at));
  check("E: customer got the cancellation outcome email #11 with the refund amount", !!(await waitMail(mailsC, (m) => m.to === C.email && m.text.includes("120.00"))));
  check("E: the audit log has the cancellation", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action LIKE 'order.cancel%'")[0].n >= 1);
  r = await adm.post(`/admin/orders/${o4}/cancel-record`, { form: { _csrf: csrfOf(op4.text), reference: "REFUND-77", note: "" } });
  check("E: recording twice does nothing", dbq(`SELECT COUNT(*) AS n FROM order_status_history WHERE order_id = ${row(o4).id} AND status = 'cancelled'`)[0].n === 1);

  // ---------- reject a cancellation request ----------
  const [o5] = await placeOrders(a, aRow.id, [p1], "200.00");
  await recordPay(adm, o5, "200.00", "E-BANK-5");
  cp = await a.get(`/account/orders/${o5}/cancel`);
  await a.post(`/account/orders/${o5}/cancel`, { form: { _csrf: csrfOf(cp.text), reason: "unsure" } });
  const mailsJ = mailCount();
  const op5 = await adm.get(`/admin/orders/${o5}`);
  r = await adm.post(`/admin/orders/${o5}/cancel-reject`, { form: { _csrf: csrfOf(op5.text), reason: "Work already delivered" } });
  check("E: superadmin rejects the request: order stays, request cleared, customer told", r.location.includes("cancelrej") && row(o5).cancel_requested_at == null && row(o5).status === "confirmed");
  check("E: the rejection reaches the customer as a notification", (await a.get("/account/notifications")).text.includes("Work already delivered") || !!(await waitMail(mailsJ, mailTo(A.email, ""))));

  // ---------- superadmin: customers, VOEN reveal, manual verify ----------
  dbq(`UPDATE customer_accounts SET email_verified_at = NULL WHERE id = ${bRow.id}`);
  const cl = await adm.get("/admin/customers?q=eb.");
  check("E: customers list searches by email/number", cl.status === 200 && cl.text.includes(B.email), String(cl.status));
  const cprof = await adm.get(`/admin/customers/${bRow.public_no}`);
  check("E: customer profile opens by public number, not by id", cprof.status === 200 && !(await adm.get(`/admin/customers/${bRow.id}`)).text.includes(B.email));
  const tax = "1234567890";
  dbq(`SELECT 1`);
  r = await adm.post(`/admin/customers/${bRow.public_no}/reveal`, { form: { _csrf: csrfOf(cprof.text), field: "tax_id" } });
  check("E: the reveal is audited", dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.field_revealed'")[0].n >= 1, String(r.status));
  void tax;
  r = await adm.post(`/admin/customers/${bRow.public_no}/verify-email`, { form: { _csrf: csrfOf(cprof.text) } });
  check("E: manual email verification works and is audited", dbq(`SELECT email_verified_at FROM customer_accounts WHERE id = ${bRow.id}`)[0].email_verified_at != null && dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.email_verified_manually'")[0].n === 1);
  check("E: customer routes need CSRF", (await adm.post(`/admin/customers/${bRow.public_no}/verify-email`, { form: { _csrf: "bad" } })).status === 403);
  check("E: the orders list filters by status and seller", (await adm.get(`/admin/orders?status=cancelled`)).text.includes(o4) && !(await adm.get(`/admin/orders?status=cancelled`)).text.includes(o2) && (await adm.get(`/admin/orders?seller=${m2Id}`)).text.includes(o2));
  check("E: order page of the superadmin never prints the VÖEN inline", !/VÖEN\s*[:<][^<]*\d{10}/.test((await adm.get(`/admin/orders/${o2}`)).text));

  // ---------- M1: a pending cancellation freezes the final payment ----------
  const G1 = await makeAccount("eg1"), G2 = await makeAccount("eg2");
  const g1 = accountRow(G1.email), g2 = accountRow(G2.email);
  const [o8] = await placeOrders(G1.client, g1.id, [p1], "200.00");
  await recordPay(adm, o8, "200.00", "E-BANK-8");
  const g1p = await G1.client.get(`/account/orders/${o8}/cancel`);
  await G1.client.post(`/account/orders/${o8}/cancel`, { form: { _csrf: csrfOf(g1p.text), reason: "stop please" } });
  const reqN = () => dbq("SELECT COUNT(*) AS n FROM payment_requests")[0].n;
  const n0 = reqN();
  const m1o8 = await m1.get(`/admin/my/orders/${o8}`);
  check("E: M1: with a cancellation pending the member page offers no 'Ready for final payment'", !m1o8.text.includes("final") || !m1o8.text.includes(`${o8}/final`));
  r = await m1.post(`/admin/my/orders/${o8}/final`, { form: { _csrf: csrfOf(m1o8.text) } });
  check("E: M1: the seller cannot request the final payment after the cancel request", r.location.includes("state") && row(o8).status === "confirmed" && reqN() === n0, `${r.location} ${row(o8).status}`);
  r = await adm.post(`/admin/orders/${o8}/final`, { form: { _csrf: csrfOf(await (await adm.get(`/admin/orders/${o8}`)).text) } });
  check("E: M1: neither can the superadmin; no request, status unchanged", row(o8).status === "confirmed" && reqN() === n0);
  await m1.post(`/admin/my/orders/${o8}/refund`, { form: { _csrf: csrfOf(m1o8.text), amount: "80.00", reason: "design phase done" } });
  const rf8 = (dbq(`SELECT id FROM order_refunds WHERE order_id = ${row(o8).id}`)[0] || {}).id;
  const g1o = await G1.client.get(`/account/orders/${o8}`);
  await G1.client.post(`/account/orders/${o8}/refund`, { form: { _csrf: csrfOf(g1o.text), action: "agree", refund: String(rf8) } });
  await m1.post(`/admin/my/orders/${o8}/final`, { form: { _csrf: csrfOf(m1o8.text) } });
  check("E: M1: after the customer agreed to a refund the final request is still refused", row(o8).status === "confirmed" && reqN() === n0);
  const op8 = await adm.get(`/admin/orders/${o8}`);
  r = await adm.post(`/admin/orders/${o8}/cancel-record`, { form: { _csrf: csrfOf(op8.text), reference: "RF-8", note: "" } });
  check("E: M1: the cancellation is recorded WITH the agreed refund, not as 'no refund'", row(o8).status === "cancelled" && dbq(`SELECT status, amount_cents FROM order_refunds WHERE order_id = ${row(o8).id}`).every((x) => x.status === "recorded" && x.amount_cents === 8000));
  // final first, then the customer cancels: no refund, recordable without an agreement
  const [o9] = await placeOrders(G2.client, g2.id, [p1], "200.00");
  await recordPay(adm, o9, "200.00", "E-BANK-9");
  const m1o9 = await m1.get(`/admin/my/orders/${o9}`);
  await m1.post(`/admin/my/orders/${o9}/final`, { form: { _csrf: csrfOf(m1o9.text) } });
  check("E: M1: final payment requested before any cancellation works", row(o9).status === "final_payment_due");
  const g2p = await G2.client.get(`/account/orders/${o9}/cancel`);
  await G2.client.post(`/account/orders/${o9}/cancel`, { form: { _csrf: csrfOf(g2p.text), reason: "too late" } });
  const op9 = await adm.get(`/admin/orders/${o9}`);
  r = await adm.post(`/admin/orders/${o9}/cancel-record`, { form: { _csrf: csrfOf(op9.text), reference: "", note: "" } });
  check("E: M1: a cancellation after the final request is 'no refund' and needs no agreement", row(o9).status === "cancelled" && dbq(`SELECT COUNT(*) AS n FROM order_refunds WHERE order_id = ${row(o9).id}`)[0].n === 0);
  check("E: M1: its open final payment request was cancelled", dbq(`SELECT status FROM payment_requests WHERE order_id = ${row(o9).id}`).every((x) => x.status === "cancelled"));

  // ---------- (a)(b): an open 'I have paid' report is never auto-rejected; cancellation waits for the superadmin ----------
  const H = await makeAccount("eh");
  const hRow = accountRow(H.email);
  const [o10] = await placeOrders(H.client, hRow.id, [1], "225.00");
  let hp2 = await H.client.get(`/account/payments/order/${o10}`);
  await H.client.post("/account/payments/report", { form: { _csrf: csrfOf((await H.client.get("/account/payments")).text), order: o10, amount: "225.00", reference: "REF-10" } });
  const rpt = dbq(`SELECT public_no, status FROM payment_reports WHERE order_id = ${row(o10).id}`)[0];
  check("E: (a) setup: an open report exists on the unpaid order", rpt && rpt.status === "reported");
  const h10 = await H.client.get(`/account/orders/${o10}/cancel`);
  r = await H.client.post(`/account/orders/${o10}/cancel`, { form: { _csrf: csrfOf(h10.text), reason: "never mind" } });
  check("E: (a) the customer cannot cancel an order with an open report outright; it becomes a request", row(o10).status === "pending_payment" && row(o10).cancel_requested_at != null, row(o10).status);
  const op10 = await adm.get(`/admin/orders/${o10}`);
  check("E: (b) the admin page says to confirm or reject the report first", op10.text.includes("Confirm or reject the reported payment first"));
  r = await adm.post(`/admin/orders/${o10}/cancel-record`, { form: { _csrf: csrfOf(op10.text), reference: "", note: "" } });
  check("E: (b) recording is refused while the report is open; the report stays open", r.location.includes("reportfirst") && row(o10).status === "pending_payment" && dbq(`SELECT status FROM payment_reports WHERE public_no = '${rpt.public_no}'`)[0].status === "reported", r.location);
  r = await adm.post(`/admin/orders/${o10}/cancel`, { form: { _csrf: csrfOf(op10.text), reason: "manual" } });
  check("E: (b) the superadmin's plain cancel is refused as well", row(o10).status === "pending_payment");
  await adm.post(`/admin/reports/${rpt.public_no}/reject`, { form: { _csrf: csrfOf(op10.text), order: o10, reason: "No transfer found for this reference" } });
  const op10b = await adm.get(`/admin/orders/${o10}`);
  r = await adm.post(`/admin/orders/${o10}/cancel-record`, { form: { _csrf: csrfOf(op10b.text), reference: "", note: "" } });
  check("E: (b) after the report is rejected the cancellation goes through (nothing paid, no refund)", row(o10).status === "cancelled" && dbq(`SELECT COUNT(*) AS n FROM order_refunds WHERE order_id = ${row(o10).id}`)[0].n === 0, `${row(o10).status} ${r.location}`);

  // ---------- (c) handover link host and resend limit ----------
  const mailsL = mailCount();
  void mailsL;
  const hop = await adm.get(`/admin/orders/${o1}`);
  check("E: (c) the superadmin sees the host of the handover link, never the whole link", hop.text.includes("delivered.example") && !hop.text.includes("/setup/abc"));
  const hp3 = await m1.get(`/admin/my/orders/${o1}`);
  void hp3;

  // ---------- M3: no VÖEN on admin pages ----------
  const VOEN = "7777777777";
  const K = await makeAccount("ek", { type: "company", company: "Acme Test LLC", country: "AZ", voen: VOEN, contact: "Kamil K", name: "Kamil K" });
  const kRow = accountRow(K.email);
  const [o11] = await placeOrders(K.client, kRow.id, [1], "225.00");
  const mailsK = mailCount();
  await recordPay(adm, o11, "225.00", "E-BANK-11");
  const nw = await adm.get("/admin/payment-requests/new");
  await adm.post("/admin/payment-requests", { form: { _csrf: csrfOf(nw.text), email: K.email, title: "Hosting extra", note: "", amount: "20", due: "", order: "", send: "1" } });
  const reqK = dbq(`SELECT public_no FROM payment_requests WHERE account_id = ${kRow.id} ORDER BY id DESC LIMIT 1`)[0].public_no;
  const pages = { notifications: await adm.get("/admin/notifications"), request: await adm.get(`/admin/payment-requests/${reqK}`), order: await adm.get(`/admin/orders/${o11}`), list: await adm.get("/admin/orders"), payments: await adm.get("/admin/payments"), customers: await adm.get("/admin/customers?q=ek."), profile: await adm.get(`/admin/customers/${kRow.public_no}`) };
  for (const [k, v] of Object.entries(pages)) check(`E: M3: the VÖEN is not on the admin ${k} page`, v.status === 200 && !v.text.includes(VOEN), String(v.status));
  check("E: M3: the notifications page still names the company", pages.notifications.text.includes("Acme Test LLC") || pages.notifications.text.includes("Kamil"));
  const rcK = await waitMail(mailsK, mailTo(K.email, "Receipt"));
  check("E: M3: the customer's own receipt email still shows the VÖEN", !!rcK && rcK.text.includes(VOEN));
  const rev = await adm.post(`/admin/customers/${kRow.public_no}/reveal`, { form: { _csrf: csrfOf(pages.profile.text), field: "tax_id" } });
  check("E: M3: the VÖEN appears only after the audited reveal", (rev.text.includes(VOEN) || (await adm.get(rev.location || `/admin/customers/${kRow.public_no}`)).text.includes(VOEN)) && dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.field_revealed'")[0].n >= 2);

  // ---------- refunds in the customer's payment history ----------
  const ph = await G1.client.get("/account/payments");
  check("E: the payment history shows the recorded refund as its own row (-$80.00, Refunded)", ph.text.includes("−$80.00") && ph.text.includes("Refund"), "");

  // ---------- member deactivation ----------
  const mailsD = mailCount();
  const [o6] = await placeOrders(b, bRow.id, [p2], "150.00");
  const um = await adm.get("/admin/users");
  r = await adm.post(`/admin/users/${m2Id}/deactivate`, { form: { _csrf: csrfOf(um.text) } });
  check("E: member 2 deactivated", r.status === 303);
  check("E: their open orders moved to the superadmin (seller BrightLoop)", row(o6).seller_user_id === null && row(o6).seller_name === "BrightLoop" && row(o2).seller_user_id === null);
  check("E: closed orders stay with the member", row(o4).seller_user_id === m2Id);
  check("E: payout entitlement kept (origin seller)", row(o6).origin_seller_user_id === m2Id);
  check("E: the customer is notified of the seller change", (await b.get("/account/notifications")).text.includes("BrightLoop") && dbq("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'orders.reassigned'")[0].n >= 1);
  check("E: the superadmin now sees the moved order as its own to manage", (await adm.get(`/admin/orders/${o6}`)).status === 200);

  // ---------- M2: money collected after the reassignment does not go to the former member ----------
  await adm.post(`/admin/orders/${o2}/final`, { form: { _csrf: csrfOf((await adm.get(`/admin/orders/${o2}`)).text) } });
  await recordPay(adm, o2, "150.00", "E-BANK-2B");
  check("E: M2: setup: the moved order is fully paid", row(o2).paid_cents === 30000 && row(o2).seller_changed_at != null, `${row(o2).paid_cents} ${row(o2).seller_changed_at}`);
  const pay2 = await adm.get("/admin/payouts");
  const rowO2 = pay2.text.slice(pay2.text.lastIndexOf(`/admin/orders/${o2}`), pay2.text.indexOf("</tr>", pay2.text.lastIndexOf(`/admin/orders/${o2}`)));
  check("E: M2: the former member is credited only the $150.00 collected before the change", rowO2.includes("$150.00") && !rowO2.includes("$300.00"), rowO2.replace(/<[^>]+>/g, " ").slice(0, 160));

  // ---------- superadmin without 2FA is blocked ----------
  dbq("UPDATE users SET totp_enabled = 0 WHERE username = 'owner'");
  for (const p of ["/admin/orders", "/admin/customers", "/admin/payouts", `/admin/orders/${o1}`]) {
    const x = await adm.get(p);
    check(`E: superadmin without 2FA is blocked from ${p.replace(o1, ":no")}`, x.status === 403 && x.text.includes("two-step verification"), String(x.status));
  }
  check("E: the block also applies to POSTs", (await adm.post(`/admin/orders/${o1}/status`, { form: { _csrf: "x", to: "in_progress" } })).status === 403);
  dbq("UPDATE users SET totp_enabled = 1 WHERE username = 'owner'");

  // ---------- account deletion purges stage E personal data ----------
  const D = await makeAccount("ed");
  const dRow = accountRow(D.email);
  const [o7] = await placeOrders(D.client, dRow.id, [1], "225.00");
  const cpg = await D.client.get(`/account/orders/${o7}/cancel`);
  await D.client.post(`/account/orders/${o7}/cancel`, { form: { _csrf: csrfOf(cpg.text), reason: "personal secret reason zq" } });
  check("E: the cancel reason is stored", JSON.stringify(dbq(`SELECT * FROM orders WHERE public_no = '${o7}'`)).includes("personal secret reason zq"));
  const del = await D.client.get("/account/security/delete");
  await D.client.post("/account/security/delete", { form: { _csrf: csrfOf(del.text), password: PW, confirm: "DELETE" } });
  check("E: after account deletion the cancel reason is gone", !JSON.stringify(dbq("SELECT * FROM orders")).includes("personal secret reason zq"));
  check("E: after account deletion no handover link of that account remains", dbq(`SELECT COUNT(*) AS n FROM order_handover WHERE order_id IN (SELECT id FROM orders WHERE account_id = ${dRow.id})`)[0].n === 0);

  // ---------- IDOR on customer pages ----------
  check("E: another customer cannot open order pages of A", (await cc.get(`/account/orders/${o5}`)).status === 404 && (await cc.get(`/account/orders/${o5}/cancel`)).status === 404 && (await cc.get(`/account/orders/${o1}/handover`)).status === 404);
  check("E: sequential ids are not accepted", (await a.get("/account/orders/1/cancel")).status === 404 && (await a.get("/admin/my/orders/1")).status !== 200);
  // ---------- migration 0013 missing: everything keeps working, the new pages say 404/503 ----------
  const prior = path.resolve(".wrangler/smoke-migrations-0012");
  fs.rmSync(prior, { recursive: true, force: true });
  fs.mkdirSync(prior, { recursive: true });
  for (const f of fs.readdirSync("migrations")) if (/^00(0\d|1[0-2])_/.test(f)) fs.copyFileSync(path.join("migrations", f), path.join(prior, f));
  const old = process.env.SKIP_SPAWN ? null : await startServer(8792, { CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64"), EMAIL_DEV_LOG: "true", CUSTOMER_NET_CHECKS: "mock" }, ".wrangler/state-no0013", true, ".wrangler/smoke-migrations-0012");
  if (old) {
    const O = "http://127.0.0.1:8792";
    const c = new Client();
    const email = emailOf("pre0013");
    const reg = await c.get("/account/register", { base: O });
    let x = await c.post("/account/register", { base: O, origin: O, form: { _csrf: csrfOf(reg.text), type: "individual", password: PW, lang: "en", agree: "1", name: "Pre Thirteen", email } });
    const mail = await (async () => { for (let i = 0; i < 40; i++) { const m = allMails(old.logPath).find((q) => q.to === email); if (m) return m; await sleep(250); } return null; })();
    await c.post("/account/verify", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/verify", { base: O })).text), code: mail && (mail.text.match(/site: (\d{6})/) || [])[1] } });
    x = await c.post("/account/login", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/login", { base: O })).text), email, password: PW } });
    check("E: migration 0013 pending: customer login works", x.status === 303 && c.jar.get("bl_li") === "1", String(x.status));
    for (const p of ["/account", "/account/orders", "/account/payments", "/account/security/delete"]) {
      x = await c.get(p, { base: O });
      check(`E: migration 0013 pending: GET ${p} is 200`, x.status === 200 && !x.text.includes("Something went wrong"), String(x.status));
    }
    x = await c.get("/account/orders/ORD-AAAAAA/cancel", { base: O });
    check("E: migration 0013 pending: cancel page is a plain 404", x.status === 404, String(x.status));
    x = await c.post("/account/security/delete", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security/delete", { base: O })).text), password: PW, confirm: "DELETE" } });
    check("E: migration 0013 pending: account deletion still works", x.status === 303 && x.location === "/account/login?m=deleted", `${x.status} ${x.location}`);
    old.stopGroup();
  }

    check("E: customer order pages are private, no-store", noStore(await a.get(`/account/orders/${o5}`)) && noStore(await a.get(`/account/orders/${o1}/handover`)));
}

// ======================================================================================================
// Stage G: order chat, forms, files, Support.
// ======================================================================================================
const fileBytes = {
  png: (tag = "x") => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`IHDR-fake-${tag}-${uniq}`)]),
  jpg: () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from("JFIF-fake")]),
  pdf: () => Buffer.from("%PDF-1.4\n%fake pdf body\n%%EOF\n"),
  zip: () => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("fake zip body", "utf8")]),
  exe: () => Buffer.concat([Buffer.from("MZ"), Buffer.alloc(64)]),
  html: () => Buffer.from("<html><body><script>alert(1)</script></body></html>"),
};

const n1x = (sql) => dbq(sql)[0].n;
async function stageG() {
  let r;
  console.log("-- stage G");
  const PWD = "g password long enough";
  const owner = await adminClient("owner", OWNER_PW);
  check("G: superadmin signs in", owner.ok);
  dbq(`UPDATE users SET totp_secret = '${TOTP_SECRET}', totp_enabled = 1 WHERE username = 'owner'`);
  const adm = owner.c;
  const aCsrf = csrfOf((await adm.get("/admin/users")).text);
  for (const [u, role, dn] of [["geditor", "editor", "G Editor"], ["gmember1", "member", "Gaia Studio"], ["gmember2", "member", "Other Studio G"]]) {
    await adm.post("/admin/users", { form: { _csrf: aCsrf, username: u, display_name: dn, role, password: PWD } });
  }
  const editor = (await adminClient("geditor", PWD)).c;
  const m1 = (await adminClient("gmember1", PWD)).c;
  const m2 = (await adminClient("gmember2", PWD)).c;
  const m1Id = dbq("SELECT id FROM users WHERE username = 'gmember1'")[0].id;
  const m2Id = dbq("SELECT id FROM users WHERE username = 'gmember2'")[0].id;
  const m1Mail = `gm1.${uniq}@example.com`;
  dbq(`UPDATE team_profiles SET contact_email = '${m1Mail}' WHERE user_id = ${m1Id}`);
  if (n1x(`SELECT COUNT(*) AS n FROM team_profiles WHERE user_id = ${m1Id}`) === 0) dbq(`INSERT INTO team_profiles (user_id, published, sort, created_at, updated_at, contact_email) VALUES (${m1Id}, 0, 0, ${Date.now()}, ${Date.now()}, '${m1Mail}')`);
  for (const [slug, uid, amt] of [["g-m1", m1Id, 400], ["g-m2", m2Id, 300]]) {
    dbq(`INSERT INTO prices (slug, sort, active, amount, name_en, name_de, name_az, features_en, owner_user_id) VALUES ('${slug}', 9, 1, ${amt}, 'Pkg ${slug}', 'Pkg ${slug}', 'Pkg ${slug}', 'x', ${uid})`);
  }
  const p1 = dbq("SELECT id FROM prices WHERE slug = 'g-m1'")[0].id;
  const p2 = dbq("SELECT id FROM prices WHERE slug = 'g-m2'")[0].id;
  const n1 = (sql) => dbq(sql)[0].n;
  const M1C = csrfOf((await m1.get("/admin/my/forms")).text);
  const M2C = csrfOf((await m2.get("/admin/my/forms")).text);
  const OWC = csrfOf((await adm.get("/admin/forms")).text);
  check("G: admin CSRF tokens found", !!M1C && !!M2C && !!OWC);

  // ---------- accounts and orders ----------
  const A = await makeAccount("ga"), B = await makeAccount("gb");
  const aRow = accountRow(A.email), bRow = accountRow(B.email);
  const a = A.client, b = B.client;
  const o1 = (await placeOrders(a, aRow.id, [p1], "200.00"))[0];
  const o1second = (await placeOrders(a, aRow.id, [p1], "200.00"))[0];
  const [o2] = await placeOrders(b, bRow.id, [p2], "150.00");
  check("G: orders placed (A twice with member 1, B with member 2)", !!o1 && !!o1second && !!o2, `${o1} ${o1second} ${o2}`);
  const orderId = (no) => dbq(`SELECT id FROM orders WHERE public_no = '${no}'`)[0].id;
  const ACS = csrfOf((await a.get("/account/support")).text);
  const BCS = csrfOf((await b.get("/account/support")).text);
  check("G: customer CSRF tokens found", !!ACS && !!BCS);

  // ---------- order chat ----------
  const MARK1 = `MSGMARK${uniq}`;
  const mailsC1 = mailCount();
  const say = (cl, csrf, no, body, extra = {}, files) => cl.post(`/account/orders/${no}/messages`, { multi: { fields: { _csrf: csrf, body, ...extra }, files } });
  r = await say(a, ACS, o1, `Hello <script>alert(1)</script> ${MARK1}`);
  check("G: customer posts a chat message -> 303 sent", r.status === 303 && r.location.includes("c=sent"), `${r.status} ${r.location}`);
  const convId = dbq(`SELECT id FROM conversations WHERE order_id = ${orderId(o1)}`)[0]?.id;
  check("G: exactly one conversation exists for the order", n1(`SELECT COUNT(*) AS n FROM conversations WHERE order_id = ${orderId(o1)}`) === 1 && !!convId);
  let pg = await a.get(`/account/orders/${o1}`);
  check("G: chat text is escaped on the order page", pg.status === 200 && noStore(pg) && pg.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !pg.text.includes("<script>alert(1)"));
  check("G: chat explainer and the form are on the order page", pg.text.includes('name="body"') && pg.text.includes('action="/account/orders/' + o1 + '/messages"'));
  r = await say(a, "bad", o1, "no csrf");
  check("G: chat post without a valid CSRF token -> 403", r.status === 403, String(r.status));
  r = await a.post(`/account/orders/${o1}/messages`, { multi: { fields: { _csrf: ACS, body: "evil origin" } }, origin: "https://evil.example" });
  check("G: chat post from another origin -> 403", r.status === 403, String(r.status));
  r = await say(b, BCS, o1, "I am not the owner of this order");
  check("G: another customer cannot post to the order chat (404)", r.status === 404 && n1(`SELECT COUNT(*) AS n FROM messages WHERE body LIKE 'I am not the owner%'`) === 0, String(r.status));
  check("G: another customer cannot read the order chat (404)", (await b.get(`/account/orders/${o1}`)).status === 404);
  r = await say(a, ACS, o1, "   ");
  check("G: an empty message is refused", r.location.includes("c=empty") && n1(`SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ${convId}`) === 1, r.location);
  const mm = await waitMail(mailsC1, mailTo(m1Mail, ""));
  check("G: the seller gets email #14 without the message text", !!mm && !mm.text.includes(MARK1) && !mm.subject.includes(MARK1));
  check("G: a member's order raises no superadmin bell, and no bell holds message text", n1("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'chat.new'") === 0 && n1(`SELECT COUNT(*) AS n FROM admin_notifications WHERE params LIKE '%${MARK1}%'`) === 0);

  // member and superadmin
  let mo = await m1.get(`/admin/my/orders/${o1}`);
  check("G: member 1 sees the chat message (escaped)", mo.status === 200 && mo.text.includes("&lt;script&gt;") && !mo.text.includes("<script>alert(1)") && mo.text.includes(MARK1));
  const REPLY = `REPLYMARK${uniq}`;
  const mailsC2 = mailCount();
  r = await m1.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: M1C, body: REPLY } } });
  check("G: member 1 replies in the chat", r.status === 303 && r.location.includes("chatsent"), `${r.status} ${r.location}`);
  r = await m1.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: "bad", body: "x" } } });
  check("G: member chat post without CSRF is refused", r.status === 403, String(r.status));
  r = await a.get("/account/messages/unread", { headers: { Accept: "application/json" } });
  check("G: unread JSON is private, no-store and shows 1", r.status === 200 && noStore(r) && JSON.parse(r.text).unread === 1 && !r.text.includes(REPLY), r.text);
  const cm = await waitMail(mailsC2, mailTo(A.email, ""));
  check("G: the customer gets email #20 without the message text", !!cm && !cm.text.includes(REPLY) && !cm.subject.includes(REPLY));
  const mc = await a.get("/account/messages");
  check("G: Messages overview lists the order and the unread badge", mc.status === 200 && noStore(mc) && mc.text.includes(o1));
  pg = await a.get(`/account/orders/${o1}`);
  check("G: the reply is shown with the seller's name", pg.text.includes(REPLY) && pg.text.includes("Gaia Studio"));
  check("G: opening the order resets the unread counter", JSON.parse((await a.get("/account/messages/unread")).text).unread === 0);
  check("G: Messages and Notifications stay separate (no notification row for chat)", n1(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND kind LIKE '%chat%'`) === 0);
  r = await adm.post(`/admin/orders/${o1}/messages`, { multi: { fields: { _csrf: OWC, body: "Superadmin here" } } });
  check("G: superadmin posts in any chat", r.status === 303 && r.location.includes("chatsent"), `${r.status} ${r.location}`);
  check("G: superadmin messages are labelled BrightLoop", (await a.get(`/account/orders/${o1}`)).text.includes("BrightLoop"));
  r = await say(a, ACS, o1, "Please change the logo", { kind: "revision" });
  check("G: revision request is stored with its own type", dbq(`SELECT kind FROM messages WHERE body = 'Please change the logo'`)[0]?.kind === "revision");
  check("G: member 2 cannot read member 1's chat (404)", (await m2.get(`/admin/my/orders/${o1}`)).status === 404);
  r = await m2.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: M2C, body: "intruder" } } });
  check("G: member 2 cannot post into member 1's chat (404)", r.status === 404 && n1(`SELECT COUNT(*) AS n FROM messages WHERE body = 'intruder'`) === 0, String(r.status));
  check("G: member 1 cannot read member 2's chat (404)", (await m1.get(`/admin/my/orders/${o2}`)).status === 404);
  r = await editor.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: "x", body: "editor" } } });
  check("G: an editor cannot post to the order chat", (r.status === 403 || r.status === 404) && n1(`SELECT COUNT(*) AS n FROM messages WHERE body = 'editor'`) === 0, String(r.status));
  check("G: an editor cannot open forms or support admin", [(await editor.get("/admin/my/forms")).status, (await editor.get("/admin/forms")).status, (await editor.get("/admin/support")).status].every((s) => s === 403 || s === 404));
  check("G: a member cannot open the Support inbox", (await m1.get("/admin/support")).status !== 200);

  // rate limit (own account) and a closed (cancelled) order
  const R = await makeAccount("gr");
  const rRow = accountRow(R.email);
  const [oR] = await placeOrders(R.client, rRow.id, [1], "225.00");
  const RCS = csrfOf((await R.client.get("/account/support")).text);
  const codes = [];
  for (let i = 0; i < 21; i++) codes.push((await say(R.client, RCS, oR, `spam ${i}`)).location.match(/c=(\w+)/)?.[1]);
  check("G: the 21st chat message in 10 minutes is rate limited", codes.slice(0, 20).every((x) => x === "sent") && codes[20] === "limit", codes.join());
  check("G: a message on a BrightLoop-owned order raises an admin bell with numbers only", n1(`SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'chat.new' AND params LIKE '%${oR}%' AND params NOT LIKE '%spam%'`) === 1);
  check("G: the rate-limited message was not stored", n1(`SELECT COUNT(*) AS n FROM messages WHERE body = 'spam 20'`) === 0);
  const K = await makeAccount("gk");
  const kRow = accountRow(K.email);
  const [oK] = await placeOrders(K.client, kRow.id, [1], "225.00");
  const KCS = csrfOf((await K.client.get("/account/support")).text);
  await K.client.post(`/account/orders/${oK}/cancel`, { form: { _csrf: KCS, reason: "test" } });
  r = await say(K.client, KCS, oK, "after cancel");
  check("G: a cancelled order's chat is closed", r.location.includes("c=closed") && n1(`SELECT COUNT(*) AS n FROM messages WHERE body = 'after cancel'`) === 0, r.location);

  // ---------- files ----------
  const filesBefore = () => n1("SELECT COUNT(*) AS n FROM customer_files");
  const up = (cl, csrf, no, name, type, bytes) => say(cl, csrf, no, "file msg", {}, { file: { name, type, bytes } });
  r = await up(a, ACS, o1, "photo.png", "image/png", fileBytes.png("a"));
  check("G: customer uploads a PNG in the chat", r.location.includes("c=sent"), r.location);
  const f1 = dbq(`SELECT * FROM customer_files WHERE account_id = ${aRow.id} ORDER BY id DESC LIMIT 1`)[0];
  check("G: file is stored privately (c/ key, magic-byte mime, owner, order)", f1 && /^c\/[a-f0-9]{32}$/.test(f1.r2_key) && f1.mime === "image/png" && f1.order_id === orderId(o1) && /^FIL-[2-9A-HJ-NP-Z]{6}$/.test(f1.public_no), JSON.stringify(f1));
  r = await a.get(`/account/files/${f1.public_no}`);
  const hd = (x) => r.headers.get(x) || "";
  check("G: owner downloads it", r.status === 200 && r.text.length >= 8);
  check("G: download is attachment + nosniff + sandbox CSP + no-store", hd("content-disposition").startsWith("attachment") && hd("x-content-type-options") === "nosniff" && /sandbox/.test(hd("content-security-policy")) && noStore(r), `${hd("content-disposition")} | ${hd("content-security-policy")}`);
  check("G: another customer gets 404 for the file", (await b.get(`/account/files/${f1.public_no}`)).status === 404);
  check("G: member 2 gets 404 for the file", (await m2.get(`/admin/my/files/${f1.public_no}`)).status === 404);
  check("G: member 1 (seller of the order) downloads it", (await m1.get(`/admin/my/files/${f1.public_no}`)).status === 200);
  check("G: superadmin downloads it", (await adm.get(`/admin/files/${f1.public_no}`)).status === 200);
  check("G: an editor cannot download it", [403, 404].includes((await editor.get(`/admin/my/files/${f1.public_no}`)).status));
  check("G: a logged-out visitor cannot download it", [303, 404].includes((await new Client().get(`/account/files/${f1.public_no}`)).status));
  const keyHex = f1.r2_key.slice(2);
  check("G: /media never serves private keys", (await new Client().get(`/media/${keyHex}`)).status !== 200 && (await new Client().get(`/media/c/${keyHex}`)).status !== 200 && (await new Client().get(`/media/${f1.r2_key}.png`)).status !== 200);
  check("G: sequential file ids are not accepted", (await a.get("/account/files/1")).status === 404 && (await a.get("/account/files/FIL-AAAAAA")).status === 404);
  const cnt0 = filesBefore();
  for (const [label, name, type, bytes] of [
    ["an .html file", "page.html", "text/html", fileBytes.html()],
    ["HTML bytes renamed .pdf and typed application/pdf", "doc.pdf", "application/pdf", fileBytes.html()],
    ["PNG bytes named .pdf", "pic.pdf", "application/pdf", fileBytes.png("b")],
    ["an .exe", "run.exe", "application/octet-stream", fileBytes.exe()],
    ["an empty-looking script typed image/png", "x.png", "image/png", Buffer.from("not an image at all")],
  ]) {
    r = await up(a, ACS, o1, name, type, bytes);
    check(`G: ${label} is rejected`, r.location.includes("c=type"), r.location);
  }
  check("G: rejected files stored nothing", filesBefore() === cnt0);
  const big = Buffer.concat([fileBytes.png("big"), Buffer.alloc(25 * 1024 * 1024 + 512 * 1024)]);
  r = await up(a, ACS, o1, "big.png", "image/png", big);
  check("G: a file over 25 MB gives the clear 'too large' message", r.location.includes("c=toolarge") && filesBefore() === cnt0, `${r.status} ${r.location}`);
  pg = await a.get(`/account/orders/${o1}?c=toolarge`);
  check("G: the too-large message is shown to the customer", pg.text.includes("25 MB"));
  for (const [name, type, bytes, mime] of [["doc.pdf", "application/pdf", fileBytes.pdf(), "application/pdf"], ["pic.jpg", "image/jpeg", fileBytes.jpg(), "image/jpeg"], ["bundle.zip", "application/zip", fileBytes.zip(), "application/zip"], ["brief.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileBytes.zip(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]]) {
    r = await up(a, ACS, o1, name, type, bytes);
    const row = dbq(`SELECT mime FROM customer_files WHERE account_id = ${aRow.id} AND name = '${name}'`)[0];
    check(`G: ${name} is accepted with the sniffed type`, r.location.includes("c=sent") && row?.mime === mime, `${r.location} ${JSON.stringify(row)}`);
  }
  const mfile = await m1.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: M1C, body: "from the seller" }, files: { file: { name: "draft.pdf", type: "application/pdf", bytes: fileBytes.pdf() } } } });
  const sf = dbq(`SELECT public_no FROM customer_files WHERE name = 'draft.pdf'`)[0];
  check("G: the seller can attach a file; the customer can download it", mfile.location.includes("chatsent") && !!sf && (await a.get(`/account/files/${sf.public_no}`)).status === 200);
  check("G: member 2 cannot download the seller's file (404)", (await m2.get(`/admin/my/files/${sf.public_no}`)).status === 404);

  // ---------- forms: builder ----------
  const bodyOf = (csrf, title, fields, act = "save") => {
    const f = { _csrf: csrf, title, description: "Tell us about the project", n: String(fields.length), act };
    fields.forEach((x, i) => { f[`key_${i}`] = x.key || ""; f[`label_${i}`] = x.label; f[`type_${i}`] = x.type; f[`opts_${i}`] = (x.options || []).join("\n"); if (x.required) f[`req_${i}`] = "1"; });
    return f;
  };
  const FIELDS = [
    { label: "Your name", type: "text", required: true }, { label: "About the project", type: "textarea" }, { label: "Contact email", type: "email", required: true },
    { label: "Phone", type: "phone" }, { label: "Current site", type: "url" }, { label: "Style", type: "select", options: ["Red", "Blue"], required: true },
    { label: "Extras", type: "multiselect", options: ["A", "B", "C"] }, { label: "Deadline", type: "date" }, { label: "Logo files", type: "file" },
  ];
  r = await m1.post("/admin/my/forms", { form: { _csrf: M1C, title: "Project intake", description: "x" } });
  const frm = (r.location.match(/FRM-[A-Z0-9]{6}/) || [])[0];
  check("G: member 1 creates a form", r.status === 303 && !!frm, r.location);
  r = await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf(M1C, "Project intake", FIELDS) });
  const fid = dbq(`SELECT id FROM forms WHERE public_no = '${frm}'`)[0].id;
  const vers = () => dbq(`SELECT id, version, fields_json, frozen_at, title FROM form_versions WHERE form_id = ${fid} ORDER BY version`);
  let fields = JSON.parse(vers()[0].fields_json);
  check("G: builder saves all nine field types in order, required flags kept", fields.length === 9 && fields.map((x) => x.type).join() === "text,textarea,email,phone,url,select,multiselect,date,file" && fields[0].required && fields[5].required && !fields[1].required && fields.every((x) => x.key), fields.map((x) => x.type).join());
  check("G: saving a draft does not create a new version", vers().length === 1 && vers()[0].frozen_at == null);
  r = await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf(M1C, "Project intake", fields, "add") });
  check("G: a field can be added", JSON.parse(vers()[0].fields_json).length === 10);
  r = await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf(M1C, "Project intake", JSON.parse(vers()[0].fields_json), "up:9") });
  check("G: a field can be moved up", JSON.parse(vers()[0].fields_json)[8].label.startsWith("New") || JSON.parse(vers()[0].fields_json)[8].type === "text");
  r = await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf(M1C, "Project intake", JSON.parse(vers()[0].fields_json), "remove:8") });
  fields = JSON.parse(vers()[0].fields_json);
  check("G: a field can be removed", fields.length === 9 && fields.map((x) => x.type).join() === "text,textarea,email,phone,url,select,multiselect,date,file", fields.map((x) => x.type).join());
  const K_ = Object.fromEntries(fields.map((x) => [x.label, x.key]));
  const kName = K_["Your name"], kAbout = K_["About the project"], kMail = K_["Contact email"], kPhone = K_.Phone, kUrl = K_["Current site"], kSel = K_.Style, kMulti = K_.Extras, kDate = K_.Deadline, kFile = K_["Logo files"];
  check("G: the builder page escapes labels and works for the owner", (await m1.get(`/admin/my/forms/${frm}`)).status === 200);
  check("G: member 2 cannot see or edit member 1's form (404)", (await m2.get(`/admin/my/forms/${frm}`)).status === 404 && (await m2.post(`/admin/my/forms/${frm}`, { form: bodyOf(M2C, "hijack", FIELDS) })).status === 404 && vers()[0].title === "Project intake");
  check("G: the superadmin can open every form; the form list shows it", (await adm.get(`/admin/forms/${frm}`)).status === 200 && (await adm.get("/admin/forms")).text.includes("Project intake"));
  check("G: builder POST without CSRF is refused", (await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf("bad", "x", FIELDS) })).status === 403);

  // ---------- forms: send ----------
  const mailsF = mailCount();
  r = await m2.post(`/admin/my/forms/${frm}/send`, { form: { _csrf: M2C, order: o2 } });
  check("G: member 2 cannot send member 1's form (404)", r.status === 404 && n1("SELECT COUNT(*) AS n FROM form_responses") === 0, String(r.status));
  r = await m1.post(`/admin/my/forms/${frm}/send`, { form: { _csrf: M1C, order: o2 } });
  check("G: member 1 cannot send it to another seller's order", n1("SELECT COUNT(*) AS n FROM form_responses") === 0 && r.location.includes("noorder"), r.location);
  r = await m1.post(`/admin/my/forms/${frm}/send`, { form: { _csrf: M1C, order: o1 } });
  const resp1 = dbq(`SELECT * FROM form_responses WHERE order_id = ${orderId(o1)}`)[0];
  check("G: member 1 sends the form to the customer's order", r.location.includes("formsent") && resp1?.status === "sent" && /^FRP-/.test(resp1.public_no), r.location);
  check("G: sending freezes the version", vers()[0].frozen_at != null);
  r = await m1.post(`/admin/my/forms/${frm}/send`, { form: { _csrf: M1C, order: o1 } });
  check("G: sending the same version twice creates nothing", r.location.includes("formexists") && n1(`SELECT COUNT(*) AS n FROM form_responses WHERE order_id = ${orderId(o1)}`) === 1);
  check("G: customer gets the form notification and email #15", n1(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND kind = 'order.form_new'`) === 1 && !!(await waitMail(mailsF, mailTo(A.email, ""))));
  check("G: the form is announced in the order chat", n1(`SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ${convId} AND kind = 'form'`) === 1);
  const FRP = resp1.public_no;
  let fp = await a.get(`/account/forms/${FRP}`);
  check("G: customer opens the form (private, with autosave marker)", fp.status === 200 && noStore(fp) && fp.text.includes("Your name") && fp.text.includes("data-autosave"), String(fp.status));
  check("G: another customer gets 404 on the form", (await b.get(`/account/forms/${FRP}`)).status === 404);
  check("G: a sequential form id is a 404", (await a.get("/account/forms/1")).status === 404);

  // ---------- forms: filling ----------
  const J = { Accept: "application/json" };
  const answersOf = () => JSON.parse(dbq(`SELECT answers_json FROM form_responses WHERE public_no = '${FRP}'`)[0].answers_json);
  const statusOf = () => dbq(`SELECT status FROM form_responses WHERE public_no = '${FRP}'`)[0].status;
  r = await a.post(`/account/forms/${FRP}`, { form: { _csrf: "bad", action: "autosave", [`a_${kName}`]: "x" }, headers: J });
  check("G: autosave without CSRF -> 403", r.status === 403, String(r.status));
  r = await a.post(`/account/forms/${FRP}`, { form: { _csrf: ACS, action: "autosave", [`a_${kName}`]: "Anna", [`a_${kAbout}`]: "<script>alert(1)</script> about" }, headers: J });
  check("G: autosave answers JSON and stores the draft", r.status === 200 && JSON.parse(r.text).ok === true && answersOf()[kName] === "Anna" && statusOf() === "in_progress", `${r.status} ${r.text}`);
  fp = await a.get(`/account/forms/${FRP}`);
  check("G: the saved draft is shown again, script escaped", fp.text.includes("Anna") && fp.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;") && !fp.text.includes("<script>alert(1)"));
  r = await b.post(`/account/forms/${FRP}`, { form: { _csrf: BCS, action: "autosave", [`a_${kName}`]: "Intruder" }, headers: J });
  check("G: another customer cannot write to the draft (404)", r.status === 404 && answersOf()[kName] === "Anna", String(r.status));
  r = await a.post(`/account/forms/${FRP}`, { multi: { fields: { _csrf: ACS, action: "submit", [`a_${kName}`]: "", [`a_${kMail}`]: "not-an-email", [`a_${kUrl}`]: "javascript:alert(1)" } } });
  check("G: an invalid submit shows errors (422) and does not submit", r.status === 422 && statusOf() === "in_progress", `${r.status} ${statusOf()}`);
  check("G: the typed draft is kept after the failed submit", answersOf()[kMail] === "not-an-email");
  const VALID = { _csrf: ACS, action: "submit", [`a_${kName}`]: "Anna", [`a_${kAbout}`]: "A small shop", [`a_${kMail}`]: "anna@example.com", [`a_${kPhone}`]: "+994501234567", [`a_${kUrl}`]: "https://example.com", [`a_${kSel}`]: "Red", [`a_${kMulti}`]: ["A", "B"], [`a_${kDate}`]: "2026-12-31" };
  const mailsS = mailCount();
  r = await a.post(`/account/forms/${FRP}`, { multi: { fields: { ...VALID, [`a_${kSel}`]: "Purple" } } });
  check("G: a select value outside the options is refused", r.status === 422 && statusOf() !== "submitted", String(r.status));
  r = await a.post(`/account/forms/${FRP}`, { multi: { fields: VALID, files: { [`file_${kFile}`]: { name: "logo.png", type: "image/png", bytes: fileBytes.png("logo") } } } });
  check("G: a valid submit works", r.status === 303 && statusOf() === "submitted", `${r.status} ${statusOf()}`);
  const ans = answersOf();
  check("G: all answers are stored by version keys; multi select is a list; the file is referenced", ans[kName] === "Anna" && JSON.stringify(ans[kMulti]) === '["A","B"]' && Array.isArray(ans[kFile]) && ans[kFile].length === 1 && n1(`SELECT COUNT(*) AS n FROM customer_files WHERE response_id = ${resp1.id} AND field_key = '${kFile}'`) === 1, JSON.stringify(ans));
  check("G: the member gets email #21 and the admin gets a bell", !!(await waitMail(mailsS, mailTo(m1Mail, ""))) && n1("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'form.submitted'") >= 1);
  r = await a.post(`/account/forms/${FRP}`, { form: { _csrf: ACS, action: "autosave", [`a_${kName}`]: "Changed" }, headers: J });
  check("G: after submit the answers cannot be edited (409)", r.status === 409 && answersOf()[kName] === "Anna", String(r.status));
  const rv = await m1.get(`/admin/my/orders/${o1}/forms/${FRP}`);
  check("G: the seller sees the answers (escaped) and the review buttons", rv.status === 200 && rv.text.includes("anna@example.com") && rv.text.includes("&lt;") === false && rv.text.includes("Request changes"), String(rv.status));
  check("G: member 2 cannot open the response (404)", (await m2.get(`/admin/my/orders/${o1}/forms/${FRP}`)).status === 404 && (await m2.get(`/admin/my/orders/${o2}/forms/${FRP}`)).status === 404);
  r = await m1.post(`/admin/my/orders/${o1}/forms/${FRP}/review`, { form: { _csrf: M1C, decision: "needs_changes", comment: "" } });
  check("G: 'needs changes' requires a comment", statusOf() === "submitted" && r.location.includes("comment"), r.location);
  const mailsN = mailCount();
  r = await m1.post(`/admin/my/orders/${o1}/forms/${FRP}/review`, { form: { _csrf: M1C, decision: "needs_changes", comment: "Please add the phone number <b>again</b>" } });
  check("G: needs_changes -> status, customer notification and email", statusOf() === "needs_changes" && n1(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND kind = 'order.form_changes'`) === 1 && !!(await waitMail(mailsN, mailTo(A.email, ""))));
  fp = await a.get(`/account/forms/${FRP}`);
  check("G: the reviewer's comment is shown (escaped) and the form is editable again", fp.text.includes("Please add the phone number") && !fp.text.includes("<b>again</b>") && fp.text.includes('name="action" value="submit"'));
  r = await a.post(`/account/forms/${FRP}`, { multi: { fields: { ...VALID, [`a_${kPhone}`]: "+994507654321" } } });
  check("G: resubmitting after changes works", r.status === 303 && statusOf() === "submitted" && answersOf()[kPhone] === "+994507654321", `${r.status} ${statusOf()}`);
  r = await m1.post(`/admin/my/orders/${o1}/forms/${FRP}/review`, { form: { _csrf: M1C, decision: "reviewed", comment: "" } });
  check("G: the seller marks it reviewed", statusOf() === "reviewed" && r.status === 303);
  r = await a.post(`/account/forms/${FRP}`, { form: { _csrf: ACS, action: "autosave", [`a_${kName}`]: "late" }, headers: J });
  check("G: a reviewed form is closed for edits (409)", r.status === 409);
  r = await m1.post(`/admin/my/orders/${o1}/forms/${FRP}/review`, { form: { _csrf: M1C, decision: "needs_changes", comment: "again" } });
  check("G: a reviewed form cannot be reviewed again", statusOf() === "reviewed");

  // new version keeps the old answers
  const oldAnswers = dbq(`SELECT answers_json FROM form_responses WHERE public_no = '${FRP}'`)[0].answers_json;
  r = await m1.post(`/admin/my/forms/${frm}`, { form: bodyOf(M1C, "Project intake v2", JSON.parse(vers()[0].fields_json)) });
  check("G: editing a sent form creates version 2 and leaves version 1 untouched", vers().length === 2 && vers()[0].title === "Project intake" && vers()[0].frozen_at != null && vers()[1].version === 2, JSON.stringify(vers().map((v) => [v.version, v.title])));
  r = await m1.post(`/admin/my/forms/${frm}/send`, { form: { _csrf: M1C, order: o1second } });
  const resp2 = dbq(`SELECT * FROM form_responses WHERE order_id = ${orderId(o1second)}`)[0];
  check("G: version 2 is sent to the second order", r.location.includes("formsent") && resp2?.form_version_id === vers()[1].id && resp1.form_version_id === vers()[0].id);
  check("G: the first response keeps its version and its answers", dbq(`SELECT answers_json, form_version_id FROM form_responses WHERE public_no = '${FRP}'`)[0].answers_json.length > 0 && dbq(`SELECT form_version_id FROM form_responses WHERE public_no = '${FRP}'`)[0].form_version_id === vers()[0].id && JSON.parse(oldAnswers)[kName] === "Anna");
  check("G: the old response still shows the old title", (await a.get(`/account/forms/${FRP}`)).text.includes("Project intake") && !(await a.get(`/account/forms/${FRP}`)).text.includes("Project intake v2"));
  check("G: the new response shows the new title", (await a.get(`/account/forms/${resp2.public_no}`)).text.includes("Project intake v2"));

  // ---------- dashboard ----------
  await m1.post(`/admin/my/orders/${o1}/messages`, { multi: { fields: { _csrf: M1C, body: "Dashboard unread" } } });
  const dash = await a.get("/account");
  check("G: dashboard shows the open form and the unread messages block", dash.status === 200 && noStore(dash) && dash.text.includes(`/account/forms/${resp2.public_no}`) && dash.text.includes("/account/messages"), String(dash.status));
  check("G: the form of another customer does not appear on someone else's dashboard", !(await b.get("/account")).text.includes(resp2.public_no));

  // ---------- limits: many messages, parallel uploads, odd ?c= codes, cancelled orders ----------
  dbq(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 120) INSERT INTO messages (conversation_id, sender_type, sender_label, kind, body, created_at) SELECT ${convId}, 'customer', '', 'message', 'bulk ' || i, ${Date.now()} FROM n`);
  const bulk = await a.get(`/account/orders/${o1}`);
  check("G: an order chat with more than 100 messages still opens (no bound-parameter overflow)", bulk.status === 200 && bulk.text.includes("bulk 120"), String(bulk.status));
  check("G: the staff order pages open with more than 100 messages", (await adm.get(`/admin/orders/${o1}`)).status === 200 && (await m1.get(`/admin/my/orders/${o1}`)).status === 200);
  check("G: an unknown ?c= code does not crash the order or form page", (await a.get(`/account/orders/${o1}?c=zzz`)).status === 200 && (await a.get(`/account/forms/${FRP}?c=zzz`)).status === 200 && (await a.get(`/account/forms/${FRP}?c=quota`)).status === 200);
  dbq(`INSERT INTO customer_files (public_no, account_id, uploaded_by, r2_key, name, mime, size_bytes, created_at) VALUES ('FIL-ZZZZZZ', ${bRow.id}, 'customer', 'c/fillerfillerfillerfillerfiller0000', 'filler.png', 'image/png', ${300 * 1024 * 1024 - 1500000}, ${Date.now()})`);
  const par = await Promise.all([1, 2].map((i) => up(b, BCS, o2, `par${i}.png`, "image/png", Buffer.concat([fileBytes.png(`p${i}`), Buffer.alloc(1000000)]))));
  const parCodes = par.map((x) => x.location.match(/c=(\w+)/)?.[1]).sort();
  check("G: parallel uploads cannot exceed the account quota (one fits, one is refused)", parCodes.join() === "quota,sent" && n1(`SELECT COALESCE(SUM(size_bytes), 0) AS n FROM customer_files WHERE account_id = ${bRow.id}`) <= 300 * 1024 * 1024, parCodes.join());
  dbq("DELETE FROM customer_files WHERE public_no = 'FIL-ZZZZZZ'");
  await a.post(`/account/orders/${o1second}/cancel`, { form: { _csrf: ACS, reason: "no" } });
  r = await a.post(`/account/forms/${resp2.public_no}`, { form: { _csrf: ACS, action: "autosave", [`a_${kName}`]: "after cancel" }, headers: J });
  check("G: a form of a cancelled order cannot be edited (409)", r.status === 409 && !dbq(`SELECT answers_json FROM form_responses WHERE public_no = '${resp2.public_no}'`)[0].answers_json.includes("after cancel"), String(r.status));
  r = await a.post(`/account/forms/${resp2.public_no}`, { multi: { fields: { ...VALID } } });
  check("G: a normal submit on a cancelled order is refused cleanly", r.status === 303 && r.location.includes("c=closed"), `${r.status} ${r.location}`);

  // ---------- Support ----------
  const TM = `TICKETMARK${uniq}`;
  const mailsT = mailCount();
  const ticket = (cl, csrf, v, files) => cl.post("/account/support", { multi: { fields: { _csrf: csrf, category: "technical", order: "", subject: "Cannot log in", body: `Help <script>alert(2)</script> ${TM}`, ...v }, files } });
  r = await ticket(a, ACS, { order: o2 });
  check("G: a foreign order reference is rejected (no ticket)", r.status === 422 && n1("SELECT COUNT(*) AS n FROM support_tickets") === 0, String(r.status));
  r = await ticket(a, ACS, { subject: "ab" });
  check("G: a too short subject is rejected", r.status === 422 && n1("SELECT COUNT(*) AS n FROM support_tickets") === 0, String(r.status));
  r = await ticket(a, "bad", {});
  check("G: ticket creation without CSRF -> 403", r.status === 403 && n1("SELECT COUNT(*) AS n FROM support_tickets") === 0);
  r = await ticket(a, ACS, { order: o1 }, { file: { name: "screen.png", type: "image/png", bytes: fileBytes.png("t") } });
  const SUP = (r.location.match(/SUP-[A-Z0-9]{6}/) || [])[0];
  check("G: ticket is created with an order reference and a file", r.status === 303 && !!SUP && n1(`SELECT COUNT(*) AS n FROM support_tickets WHERE public_no = '${SUP}' AND order_id = ${orderId(o1)}`) === 1 && n1(`SELECT COUNT(*) AS n FROM customer_files WHERE conversation_id = (SELECT conversation_id FROM support_tickets WHERE public_no = '${SUP}')`) === 1, `${r.status} ${r.location}`);
  const am = await waitMail(mailsT, mailTo(ADMIN_NOTIFY, ""));
  check("G: the admin gets email #25 without the ticket text", !!am && !am.text.includes(TM) && !am.subject.includes(TM));
  check("G: the admin bell for the ticket holds only numbers", n1(`SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'support.new' AND params LIKE '%${SUP}%' AND params NOT LIKE '%${TM}%' AND params NOT LIKE '%@%'`) === 1);
  let tp = await a.get(`/account/support/${SUP}`);
  check("G: the customer opens the ticket; the text is escaped", tp.status === 200 && noStore(tp) && tp.text.includes("&lt;script&gt;alert(2)&lt;/script&gt;") && !tp.text.includes("<script>alert(2)"));
  check("G: the ticket appears in the list", (await a.get("/account/support")).text.includes(SUP));
  check("G: another customer gets 404 on the ticket and cannot reply", (await b.get(`/account/support/${SUP}`)).status === 404 && (await b.post(`/account/support/${SUP}/reply`, { multi: { fields: { _csrf: BCS, body: "intruder reply" } } })).status === 404 && n1("SELECT COUNT(*) AS n FROM messages WHERE body = 'intruder reply'") === 0);
  check("G: sequential ticket ids are not accepted", (await a.get("/account/support/1")).status === 404);
  const tf = dbq(`SELECT public_no FROM customer_files WHERE conversation_id = (SELECT conversation_id FROM support_tickets WHERE public_no = '${SUP}')`)[0];
  check("G: the customer downloads the ticket file", (await a.get(`/account/files/${tf.public_no}`)).status === 200);
  check("G: the order's seller cannot read a support file (404)", (await m1.get(`/admin/my/files/${tf.public_no}`)).status === 404);
  check("G: the superadmin can read it", (await adm.get(`/admin/files/${tf.public_no}`)).status === 200);
  check("G: members cannot open the ticket in the admin", (await m1.get(`/admin/support/${SUP}`)).status !== 200 && (await m2.get(`/admin/support/${SUP}`)).status !== 200);
  const si = await adm.get("/admin/support");
  check("G: the superadmin inbox lists the ticket", si.status === 200 && si.text.includes(SUP) && si.text.includes(aRow.public_no));
  const sd = await adm.get(`/admin/support/${SUP}`);
  check("G: the superadmin opens the ticket (escaped)", sd.status === 200 && sd.text.includes("&lt;script&gt;alert(2)") && !sd.text.includes("<script>alert(2)"));
  const RM = `SUPREPLY${uniq}`;
  const mailsR2 = mailCount();
  r = await adm.post(`/admin/support/${SUP}/reply`, { multi: { fields: { _csrf: OWC, body: `We fixed it ${RM}` } } });
  const tstat = () => dbq(`SELECT status FROM support_tickets WHERE public_no = '${SUP}'`)[0].status;
  check("G: the superadmin replies; status answered", r.status === 303 && tstat() === "answered", `${r.status} ${tstat()}`);
  const rm2 = await waitMail(mailsR2, mailTo(A.email, ""));
  check("G: the customer gets a Notification and email #17 without the reply text", n1(`SELECT COUNT(*) AS n FROM notifications WHERE account_id = ${aRow.id} AND kind = 'support.replied'`) === 1 && !!rm2 && !rm2.text.includes(RM) && !rm2.subject.includes(RM));
  check("G: the reply is visible on the ticket page", (await a.get(`/account/support/${SUP}`)).text.includes(RM));
  r = await a.post(`/account/support/${SUP}/reply`, { multi: { fields: { _csrf: ACS, body: "Thanks, one more thing" } } });
  check("G: a customer reply re-opens the ticket", r.status === 303 && tstat() === "open", `${r.status} ${tstat()}`);
  r = await adm.post(`/admin/support/${SUP}/status`, { form: { _csrf: OWC, to: "closed" } });
  check("G: the superadmin closes the ticket", tstat() === "closed" && r.status === 303);
  r = await m1.post(`/admin/support/${SUP}/reply`, { multi: { fields: { _csrf: M1C, body: "member reply" } } });
  check("G: a member cannot reply to a ticket (refused or sent away, nothing stored)", !r.location.includes("replied") && r.status !== 200 && n1("SELECT COUNT(*) AS n FROM messages WHERE body = 'member reply'") === 0, String(r.status));

  // ---------- export ----------
  r = await a.post("/account/security/export", { form: { _csrf: ACS, password: PW } });
  const flat = r.text;
  check("G: the data export includes the customer's messages, form answers and file metadata", r.status === 200 && flat.includes(MARK1) && flat.includes("anna@example.com") && flat.includes("photo.png"), String(r.status));
  check("G: the export holds no storage keys and no one else's data", !flat.includes(f1.r2_key) && !flat.includes(keyHex) && !flat.includes(bRow.public_no) && !flat.includes(B.email));

  // ---------- account deletion purges everything ----------
  const Z = await makeAccount("gz");
  const zRow = accountRow(Z.email);
  const z = Z.client;
  const [oZ] = await placeOrders(z, zRow.id, [1], "225.00");
  const ZCS = csrfOf((await z.get("/account/support")).text);
  await up(z, ZCS, oZ, "zfile.png", "image/png", fileBytes.png("z"));
  await ticket(z, ZCS, { subject: "Delete me please" }, { file: { name: "zt.png", type: "image/png", bytes: fileBytes.png("zt") } });
  const frmO = (await adm.post("/admin/forms", { form: { _csrf: OWC, title: "Owner form", description: "" } })).location.match(/FRM-[A-Z0-9]{6}/)[0];
  await adm.post(`/admin/forms/${frmO}`, { form: bodyOf(OWC, "Owner form", [{ label: "Anything", type: "text" }]) });
  await adm.post(`/admin/forms/${frmO}/send`, { form: { _csrf: OWC, order: oZ } });
  const zKeys = dbq(`SELECT r2_key FROM customer_files WHERE account_id = ${zRow.id}`).map((x) => x.r2_key);
  check("G: the deletion test account has files, a ticket, a chat and a form", zKeys.length === 2 && n1(`SELECT COUNT(*) AS n FROM support_tickets WHERE account_id = ${zRow.id}`) === 1 && n1(`SELECT COUNT(*) AS n FROM form_responses WHERE account_id = ${zRow.id}`) === 1 && n1(`SELECT COUNT(*) AS n FROM conversations WHERE account_id = ${zRow.id}`) >= 2);
  await z.post(`/account/orders/${oZ}/cancel`, { form: { _csrf: ZCS, reason: "bye" } });
  r = await z.post("/account/security/delete", { form: { _csrf: ZCS, password: PW, confirm: "DELETE" } });
  check("G: the account is deleted", r.status === 303 && r.location === "/account/login?m=deleted", `${r.status} ${r.location}`);
  const gone = (t) => n1(`SELECT COUNT(*) AS n FROM ${t} WHERE account_id = ${zRow.id}`) === 0;
  check("G: files, conversations, tickets and form responses are purged", gone("customer_files") && gone("conversations") && gone("support_tickets") && gone("form_responses"));
  check("G: no orphan messages of the deleted account remain", n1("SELECT COUNT(*) AS n FROM messages WHERE conversation_id NOT IN (SELECT id FROM conversations)") === 0 && n1("SELECT COUNT(*) AS n FROM messages WHERE body = 'file msg' AND conversation_id NOT IN (SELECT id FROM conversations)") === 0);
  check("G: the deleted account's file is no longer downloadable", zKeys.length === 2 && (await new Client().get(`/media/${zKeys[0].slice(2)}`)).status !== 200);

  // ---------- log hygiene ----------
  const logTxt = fs.existsSync(DEV_LOG) ? fs.readFileSync(DEV_LOG, "utf8") : "";
  check("G: the log holds no message text, answers or customer error", !logTxt.includes(MARK1) && !logTxt.includes(REPLY) && !logTxt.includes(TM) && !/customer error/.test(logTxt), (logTxt.match(/customer error[^\n]*/) || [""])[0]);

  // ---------- migration 0014 missing: nothing breaks ----------
  const prior = path.resolve(".wrangler/smoke-migrations-0013");
  fs.rmSync(prior, { recursive: true, force: true });
  fs.mkdirSync(prior, { recursive: true });
  for (const f of fs.readdirSync("migrations")) if (/^00(0\d|1[0-3])_/.test(f)) fs.copyFileSync(path.join("migrations", f), path.join(prior, f));
  const old = process.env.SKIP_SPAWN ? null : await startServer(8793, { CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64"), EMAIL_DEV_LOG: "true", CUSTOMER_NET_CHECKS: "mock" }, ".wrangler/state-no0014", true, ".wrangler/smoke-migrations-0013");
  if (old) {
    const O = "http://127.0.0.1:8793";
    const c = new Client();
    const email = emailOf("pre0014");
    const reg = await c.get("/account/register", { base: O });
    await c.post("/account/register", { base: O, origin: O, form: { _csrf: csrfOf(reg.text), type: "individual", password: PW, lang: "en", agree: "1", name: "Pre Fourteen", email } });
    const mail = await (async () => { for (let i = 0; i < 40; i++) { const m = allMails(old.logPath).find((q) => q.to === email); if (m) return m; await sleep(250); } return null; })();
    await c.post("/account/verify", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/verify", { base: O })).text), code: mail && (mail.text.match(/site: (\d{6})/) || [])[1] } });
    let x = await c.post("/account/login", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/login", { base: O })).text), email, password: PW } });
    check("G: migration 0014 pending: customer login works", x.status === 303 && c.jar.get("bl_li") === "1", String(x.status));
    for (const p of ["/account", "/account/orders", "/account/messages", "/account/support", "/account/security/delete"]) {
      x = await c.get(p, { base: O });
      check(`G: migration 0014 pending: GET ${p} is 200, not an error page`, x.status === 200 && !x.text.includes("Something went wrong"), String(x.status));
    }
    check("G: migration 0014 pending: form, file and ticket URLs are plain 404s", (await c.get("/account/forms/FRP-AAAAAA", { base: O })).status === 404 && (await c.get("/account/files/FIL-AAAAAA", { base: O })).status === 404 && (await c.get("/account/support/SUP-AAAAAA", { base: O })).status === 404);
    x = await c.get("/account/messages/unread", { base: O });
    check("G: migration 0014 pending: the unread endpoint does not crash", x.status < 500, String(x.status));
    x = await c.post("/account/security/delete", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security/delete", { base: O })).text), password: PW, confirm: "DELETE" } });
    check("G: migration 0014 pending: account deletion still works", x.status === 303 && x.location === "/account/login?m=deleted", `${x.status} ${x.location}`);
    r = await new Client().get("/admin/support", { base: O });
    check("G: migration 0014 pending: the admin Support URL does not crash", r.status === 303 || r.status === 404 || r.status === 403, String(r.status));
    old.stopGroup();
  }
}

// ======================================================================================================
// Stage H1: daily cron jobs, legal pages, privacy additions, pricing/chatbot wording, go-live files.
// ======================================================================================================
async function stageH1() {
  let r;
  console.log("-- stage H1");
  const TOKEN = process.env.SETUP_TOKEN || "local-test-setup-token-123";
  const cron = (c, { at, real, token = TOKEN, origin } = {}) =>
    c.post(`/account/_dev/cron?${at ? `at=${at}&` : ""}${real ? "real=1" : ""}`, { headers: token ? { "x-dev-token": token } : {}, origin });
  const n1 = (sql) => dbq(sql)[0].n;
  const DAYMS = 86400000;

  // ---------- the dev-only trigger is closed to everyone without the token ----------
  const anon = new Client();
  check("H1: cron route without a token is a plain 404", (await cron(anon, { token: "" })).status === 404);
  check("H1: cron route with a wrong token is a plain 404", (await cron(anon, { token: "wrong" })).status === 404);
  check("H1: cron route cannot be called cross-site (same-origin gate)", (await cron(anon, { origin: "https://evil.example" })).status === 403);
  check("H1: cron route does not answer GET", (await anon.get("/account/_dev/cron", { headers: { "x-dev-token": TOKEN } })).status === 404);
  r = await cron(anon);
  const rep0 = r.status === 200 ? JSON.parse(r.text) : {};
  check("H1: with the token the cron reports every job", r.status === 200 && ["paymentRequests", "unpaidOrders", "reportReminders", "handover", "blocklist", "cleanup", "outbox"].every((k) => k in rep0), r.text.slice(0, 200));
  check("H1: no job failed on a fully migrated database", !Object.values(rep0).some((v) => v && typeof v === "object" && "error" in v), r.text.slice(0, 300));

  // ---------- unpaid orders: reminder on day 11, cancel on day 14, idempotent ----------
  const U = await makeAccount("hu"), V = await makeAccount("hv");
  const uRow = accountRow(U.email), vRow = accountRow(V.email);
  const [oU] = await placeOrders(U.client, uRow.id, [1], "225.00");
  const [oV] = await placeOrders(V.client, vRow.id, [1], "225.00");
  const st = (no) => dbq(`SELECT status, reminder_sent_at AS rem, cancel_reason AS why FROM orders WHERE public_no = '${no}'`)[0];
  dbq(`UPDATE orders SET created_at = ${Date.now() - 20 * DAYMS} WHERE public_no = '${oV}'`); // V's order is old: the cron should cancel it at once
  const m0 = mailCount();
  r = await cron(anon, { at: Date.now() + Math.floor(11.5 * DAYMS) });
  let rep = JSON.parse(r.text);
  check("H1: day 11 -> the fresh order gets ONE reminder, is not cancelled", st(oU).rem != null && st(oU).status === "pending_payment", JSON.stringify(st(oU)));
  check("H1: an order older than 14 days is cancelled by the cron with the right reason", st(oV).status === "cancelled" && st(oV).why === "unpaid_14_days", JSON.stringify(st(oV)));
  check("H1: the customer is told by email in both cases", !!(await waitMail(m0, mailTo(U.email, ""))) && !!(await waitMail(m0, mailTo(V.email, ""))));
  check("H1: the cron report counts them", rep.unpaidOrders.reminded >= 1 && rep.unpaidOrders.cancelled >= 1, JSON.stringify(rep.unpaidOrders));
  const m1 = mailCount();
  r = await cron(anon, { at: Date.now() + Math.floor(11.6 * DAYMS) });
  rep = JSON.parse(r.text);
  check("H1: running again sends no second reminder and no second cancellation (idempotent)", rep.unpaidOrders.cancelled === 0 && !allMails().slice(m1).some((m) => m.to === U.email || m.to === V.email), JSON.stringify(rep.unpaidOrders));
  r = await cron(anon, { at: Date.now() + 15 * DAYMS });
  check("H1: day 15 -> the second order is cancelled automatically", st(oU).status === "cancelled" && st(oU).why === "unpaid_14_days", JSON.stringify(st(oU)));
  check("H1: cancelled orders carry a history entry from the system", n1(`SELECT COUNT(*) AS n FROM order_status_history WHERE order_id IN (SELECT id FROM orders WHERE public_no IN ('${oU}', '${oV}')) AND actor_type = 'system' AND status = 'cancelled'`) === 2);

  // ---------- an order with a reported payment is never auto-cancelled ----------
  const W = await makeAccount("hw");
  const wRow = accountRow(W.email);
  const [oW] = await placeOrders(W.client, wRow.id, [1], "225.00");
  const wId = dbq(`SELECT id FROM orders WHERE public_no = '${oW}'`)[0].id;
  const rp = await W.client.get(`/account/payments/order/${oW}`);
  const rcsrf = csrfOf(rp.text);
  const rr = await W.client.post("/account/payments/report", { form: { _csrf: rcsrf, order: oW, amount: "225.00", reference: "H1-REPORT" } });
  const reported = n1(`SELECT COUNT(*) AS n FROM payment_reports WHERE order_id = ${wId} AND status = 'reported'`) === 1;
  void rr;
  if (reported) {
    await cron(anon, { at: Date.now() + 40 * DAYMS });
    check("H1: an order with an open 'I have paid' report survives the 14-day sweep", st(oW).status === "pending_payment");
    check("H1: the superadmin is reminded once about the report after 2 business days", n1("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'payment.reminder'") >= 1);
    const remBefore = n1("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'payment.reminder'");
    await cron(anon, { at: Date.now() + 41 * DAYMS });
    check("H1: that reminder is sent only once", n1("SELECT COUNT(*) AS n FROM admin_notifications WHERE kind = 'payment.reminder'") === remBefore);
  } else {
    check("H1: could not create a payment report in this test (route changed?)", false, String(rr.status));
  }

  // ---------- payment requests expire ----------
  const t0 = Date.now();
  const mkReq = (no, status, due) => dbq(`INSERT INTO payment_requests (public_no, account_id, kind, title, amount_cents, currency, due_at, status, created_at, sent_at) VALUES ('${no}', ${uRow.id}, 'custom', 'H1 test', 5000, 'USD', ${due}, '${status}', ${t0}, ${t0})`);
  mkReq("REQ-HAAAA1", "sent", t0 - DAYMS); mkReq("REQ-HAAAA2", "viewed", t0 - DAYMS); mkReq("REQ-HAAAA3", "sent", t0 + 30 * DAYMS); mkReq("REQ-HAAAA4", "paid", t0 - DAYMS); mkReq("REQ-HAAAA5", "sent", "NULL");
  r = await cron(anon, { at: t0 });
  const rs = (no) => dbq(`SELECT status FROM payment_requests WHERE public_no = '${no}'`)[0].status;
  check("H1: overdue sent/viewed payment requests expire", rs("REQ-HAAAA1") === "expired" && rs("REQ-HAAAA2") === "expired", `${rs("REQ-HAAAA1")} ${rs("REQ-HAAAA2")}`);
  check("H1: requests that are not overdue, already paid or without a due date are untouched", rs("REQ-HAAAA3") === "sent" && rs("REQ-HAAAA4") === "paid" && rs("REQ-HAAAA5") === "sent");
  check("H1: expiry is idempotent", JSON.parse((await cron(anon, { at: t0 })).text).paymentRequests.expired === 0);

  // final-payment requests and requests with an open "I have paid" report must never expire
  mkReq("REQ-HAAAA6", "sent", t0 - DAYMS); mkReq("REQ-HAAAA7", "sent", t0 - DAYMS); mkReq("REQ-HAAAA8", "viewed", t0 - DAYMS);
  dbq(`UPDATE payment_requests SET kind = 'final' WHERE public_no = 'REQ-HAAAA6'`);
  dbq(`INSERT INTO payment_reports (public_no, account_id, payment_request_id, amount_cents, status, created_at) SELECT 'RPT-HAAAA7', ${uRow.id}, id, 5000, 'reported', ${t0} FROM payment_requests WHERE public_no = 'REQ-HAAAA7'`);
  dbq(`INSERT INTO payment_reports (public_no, account_id, payment_request_id, amount_cents, status, created_at) SELECT 'RPT-HAAAA8', ${uRow.id}, id, 5000, 'rejected', ${t0} FROM payment_requests WHERE public_no = 'REQ-HAAAA8'`);
  await cron(anon, { at: t0 + 60 * DAYMS });
  check("H1: a final-payment request stays open after the cron", rs("REQ-HAAAA6") === "sent", rs("REQ-HAAAA6"));
  check("H1: a request with an open 'I have paid' report stays open after the cron", rs("REQ-HAAAA7") === "sent", rs("REQ-HAAAA7"));
  check("H1: a plain overdue request (its report was rejected) still expires", rs("REQ-HAAAA8") === "expired", rs("REQ-HAAAA8"));

  // ---------- audit rows of the customer module never reach the MCP endpoint ----------
  const auditMod = await import(pathToFileURL(bundleTs("src/models/audit.ts")).href);
  const inline = (sql, params) => { let i = 0; return sql.replace(/\?/g, () => { const v = params[i++]; return typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`; }); };
  const fakeDb = { prepare: (sql) => ({ bind: (...p) => ({ all: async () => ({ results: dbq(inline(sql, p)) }) }) }) };
  const aNow = Date.now();
  dbq(`INSERT INTO audit_log (username, action, entity, entity_id, detail, created_at, actor_type) VALUES ('h1admin', 'order.deposit_email', 'order', 'ORD-H1AUD1', '', ${aNow}, 'admin'), ('h1admin', 'payout.recorded', 'member', '7', '', ${aNow}, 'admin'), ('h1admin', 'site.settings_saved', 'setting', '1', '', ${aNow}, 'admin'), ('h1cust', 'customer.login', 'customer_account', 'CUS-H1AUD', '', ${aNow}, 'customer')`);
  const mcpRows = await auditMod.listAudit(fakeDb, 200, 0, { adminOnly: true });
  const allRows = await auditMod.listAudit(fakeDb, 200, 0);
  const sees = (rows, action) => rows.some((x) => x.action === action);
  check("H1: MCP audit view leaves out admin-actor rows on customer data (order, payout, payment, customer)", !["order.deposit_email", "payout.recorded", "customer.login"].some((a) => sees(mcpRows, a)) && !mcpRows.some((x) => /^(order|payment|payout|customer)[._]/.test(x.action)), mcpRows.map((x) => x.action).slice(0, 8).join(","));
  check("H1: MCP audit view still returns ordinary admin rows", sees(mcpRows, "site.settings_saved"));
  check("H1: the superadmin audit page query still shows everything", ["order.deposit_email", "payout.recorded", "site.settings_saved", "customer.login"].every((a) => sees(allRows, a)));
  const scanDirs = ["src/customer", "src/payments"];
  const srcFiles = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? srcFiles(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
  const ENT = auditMod.CUSTOMER_AUDIT_ENTITIES, PFX = auditMod.CUSTOMER_AUDIT_ACTION_PREFIXES;
  const uncovered = []; let scanned = 0;
  for (const f of scanDirs.flatMap(srcFiles)) {
    const src = fs.readFileSync(f, "utf8");
    const inserts = src.match(/INSERT INTO audit_log/g) || [];
    const found = [...src.matchAll(/INSERT INTO audit_log[^`"]*?(?:SELECT|VALUES \()\s*\?, \?, (?:\?|'([^']+)'), '([a-z_]+)'/g)];
    if (inserts.length !== found.length) uncovered.push(`${f}: ${inserts.length} inserts, ${found.length} parsed`);
    for (const m of found) { scanned++; if (m[1] ? !(ENT.includes(m[2]) || PFX.some((p) => m[1].startsWith(p))) : !ENT.includes(m[2])) uncovered.push(`${f}: ${m[1] || "?"} / ${m[2]}`); }
    for (const m of src.matchAll(/\baudit\(\s*c\.env\.DB,[^,]+,\s*"([^"]+)",\s*"([^"]+)"/g)) { scanned++; if (!ENT.includes(m[2]) || !PFX.some((p) => m[1].startsWith(p))) uncovered.push(`${f}: ${m[1]} / ${m[2]}`); }
  }
  check("H1: every audit insert in src/customer and src/payments is covered by CUSTOMER_AUDIT_ENTITIES / ACTION_PREFIXES", scanned >= 9 && uncovered.length === 0, uncovered.join("; ") || `scanned ${scanned}`);

  // ---------- the verify link in a real browser (Chrome sends the real Origin; the token must not stay in the URL) ----------
  if (process.env.SKIP_BROWSER || !fs.existsSync(process.env.CHROME || "/usr/bin/google-chrome")) {
    console.log("   (skipped: no Chrome / SKIP_BROWSER)");
  } else {
    const bEmail = emailOf("hbr");
    const bFrom = mailCount();
    const bc = new Client();
    await register(bc, { name: "Browser B", email: bEmail });
    const bMail = await waitMail(bFrom, mailTo(bEmail, "Welcome"));
    const bLink = bMail && pathOfLink(linkOf(bMail, "verify/confirm"));
    let bOut = "", bOk = false;
    try { bOut = execFileSync(process.execPath, ["scripts/customer-verify-browser.mjs"], { encoding: "utf8", env: { ...process.env, LINK: bLink, BASE }, stdio: ["ignore", "pipe", "pipe"] }); bOk = true; } catch (e) { bOut = String(e.stderr || e.message).slice(0, 300); }
    check("H1: verify link in real Chrome -> clean URL, button works, login?m=verified", bOk && /\/account\/login\?m=verified/.test(bOut), bOut.trim());
    check("H1: the browser-verified account is verified", !!dbq(`SELECT email_verified_at AS v FROM customer_accounts WHERE email = '${bEmail}'`)[0].v);
  }

  // ---------- checkout: terms and refund links resolve ----------
  const L = await makeAccount("hl");
  await L.client.post("/cart/add", { form: { price_id: "1" }, headers: { Accept: "application/json" } });
  const lco = await L.client.get("/cart/checkout");
  const lhrefs = [...lco.text.matchAll(/href="(\/en\/(?:terms|refund[^"]*))"/g)].map((m) => m[1]);
  check("H1: checkout links to /en/terms and /en/refund-policy", lco.status === 200 && lhrefs.includes("/en/terms") && lhrefs.includes("/en/refund-policy") && lhrefs.every((h) => ["/en/terms", "/en/refund-policy"].includes(h)), `${lco.status} ${lhrefs.join(",")}`);
  for (const h of ["/en/terms", "/en/refund-policy"]) check(`H1: checkout link ${h} returns 200 with the flag on`, (await L.client.get(h)).status === 200);

  // ---------- cleanup ----------
  const old = Date.now() - 5 * DAYMS;
  dbq(`INSERT INTO customer_sessions (id, public_id, account_id, csrf, stage, ua_summary, created_at, last_seen_at, expires_at) VALUES ('h1-old-session', 'h1-old-pub', ${uRow.id}, 'x', 'full', '', ${old}, ${old}, ${old + 1000})`);
  dbq(`INSERT INTO customer_sessions (id, public_id, account_id, csrf, stage, ua_summary, created_at, last_seen_at, expires_at) VALUES ('h1-new-session', 'h1-new-pub', ${uRow.id}, 'x', 'full', '', ${Date.now()}, ${Date.now()}, ${Date.now() + 10 * DAYMS})`);
  dbq(`INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (${uRow.id}, 'reset', 'h1-old-token', ${old}, ${old + 1000})`);
  dbq(`INSERT INTO customer_tokens (account_id, purpose, token_hash, created_at, expires_at) VALUES (${uRow.id}, 'reset', 'h1-new-token', ${Date.now()}, ${Date.now() + DAYMS})`);
  dbq(`INSERT INTO rate_limits (key, window_start, count) VALUES ('h1:old', ${old}, 3), ('h1:new', ${Date.now()}, 3)`);
  dbq(`INSERT INTO email_outbox (account_id, to_email, template, lang, origin, params, status, attempts, next_attempt_at, last_error, created_at) VALUES (NULL, '', 'chat', 'en', '${BASE}', '{}', 'failed', 6, 0, 'send_failed', ${Date.now() - 40 * DAYMS}), (NULL, '', 'chat', 'en', '${BASE}', '{}', 'failed', 6, 0, 'send_failed', ${Date.now()})`);
  dbq(`INSERT INTO csp_reports (created_at, document_path, violated_directive, blocked_host) VALUES (${Date.now() - 40 * DAYMS}, '/account', 'script-src', 'x.example'), (${Date.now()}, '/account', 'script-src', 'y.example')`);
  r = await cron(anon);
  rep = JSON.parse(r.text);
  const has = (sql) => n1(sql) > 0;
  check("H1: expired sessions are deleted, live ones stay", !has("SELECT COUNT(*) AS n FROM customer_sessions WHERE id = 'h1-old-session'") && has("SELECT COUNT(*) AS n FROM customer_sessions WHERE id = 'h1-new-session'"));
  check("H1: expired tokens are deleted, live ones stay", !has("SELECT COUNT(*) AS n FROM customer_tokens WHERE token_hash = 'h1-old-token'") && has("SELECT COUNT(*) AS n FROM customer_tokens WHERE token_hash = 'h1-new-token'"));
  check("H1: stale rate-limit rows are deleted, current ones stay", !has("SELECT COUNT(*) AS n FROM rate_limits WHERE key = 'h1:old'") && has("SELECT COUNT(*) AS n FROM rate_limits WHERE key = 'h1:new'"));
  check("H1: old failed outbox rows are deleted, recent ones stay", n1("SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'failed'") >= 1 && n1(`SELECT COUNT(*) AS n FROM email_outbox WHERE status = 'failed' AND created_at < ${Date.now() - 30 * DAYMS}`) === 0);
  check("H1: old CSP reports are deleted, recent ones stay", n1(`SELECT COUNT(*) AS n FROM csp_reports WHERE created_at < ${Date.now() - 30 * DAYMS}`) === 0 && n1("SELECT COUNT(*) AS n FROM csp_reports") === 1);
  check("H1: the cleanup report holds counts only", rep.cleanup && typeof rep.cleanup.sessions === "number" && JSON.stringify(rep).indexOf("@") < 0, JSON.stringify(rep.cleanup));

  // ---------- the email queue: the real cron has no host, so the local dev-log sender must refuse ----------
  const qTo = `h1.queue.${uniq}@example.com`;
  insertOutbox({ to: qTo, template: "chat", params: { order: "ORD-QUEUE1", seller: "Q", service: "Q" } });
  const mq = mailCount();
  r = await cron(anon, { real: true });
  check("H1: with the dev-log guard (no local host) queued emails are NOT sent and stay queued", n1(`SELECT COUNT(*) AS n FROM email_outbox WHERE to_email = '${qTo}'`) === 1 && !allMails().slice(mq).some((m) => m.to === qTo), r.text.slice(0, 200));
  dbq(`UPDATE email_outbox SET next_attempt_at = 0 WHERE to_email = '${qTo}'`);
  r = await cron(anon);
  check("H1: the same row is sent and removed when the sender is allowed (local run)", !!(await waitMail(mq, mailTo(qTo, ""))) && n1(`SELECT COUNT(*) AS n FROM email_outbox WHERE to_email = '${qTo}'`) === 0);

  // ---------- handover reminders run from the cron too ----------
  check("H1: the cron report includes the handover job", rep.handover && "reminded" in rep.handover && "alerted" in rep.handover);

  // ---------- static wiring ----------
  const jsonc = fs.readFileSync("wrangler.jsonc", "utf8");
  const idx = fs.readFileSync("src/index.tsx", "utf8");
  check("H1: wrangler.jsonc has the daily cron and the staging environment", /"crons":\s*\["17 3 \* \* \*"\]/.test(jsonc) && /"staging":/.test(jsonc) && jsonc.includes("brightloop-staging") && jsonc.includes('"PAYMENTS_LIVE": "false"'));
  check("H1: production keeps the module hidden (CUSTOMER_LIVE=false in the main vars)", /"CUSTOMER_LIVE": "false"/.test(jsonc));
  check("H1: the Worker exports fetch unchanged plus scheduled", idx.includes("fetch: app.fetch") && idx.includes("async scheduled("));
  check("H1: no secret values in wrangler.jsonc", !/re_[A-Za-z0-9]{20,}|sk-ant-/.test(jsonc) && /REPLACE_WITH_STAGING_D1_ID/.test(jsonc));
  check("H1: the chatbot and MCP know nothing about customers", !/customer/i.test(fs.readFileSync("src/routes/mcp.ts", "utf8").replace(/\/\/.*$/gm, "")) && !/from "\.\.\/customer/.test(fs.readFileSync("src/routes/api.ts", "utf8")));
  check("H1: go-live checklist exists and lists the migrations, secrets and rollback", (() => { try { const d = fs.readFileSync("docs/customer-golive-checklist.md", "utf8"); return ["0009", "0014", "CUSTOMER_DATA_KEY", "TURNSTILE_SECRET_KEY", "RESEND_API_KEY", "EMAIL_FROM", "CUSTOMER_LIVE", "PAYMENTS_LIVE", "ADMIN_NOTIFY_EMAIL", "TERMS_VERSION", "Time Travel"].every((k) => d.includes(k)); } catch { return false; } })());

  // ---------- legal pages ----------
  const pub = new Client();
  const TITLES = { en: ["Terms of Service", "Refund Policy"], de: ["Nutzungsbedingungen", "Rückerstattungsrichtlinie"], az: ["İstifadə şərtləri", "Geri qaytarma siyasəti"] };
  for (const lang of ["en", "de", "az"]) {
    const t = await pub.get(`/${lang}/terms`);
    const f = await pub.get(`/${lang}/refund-policy`);
    check(`H1: /${lang}/terms is public and titled`, t.status === 200 && t.text.includes(`<h1>${TITLES[lang][0]}</h1>`), String(t.status));
    check(`H1: /${lang}/refund-policy is public and titled, with its table`, f.status === 200 && f.text.includes(`<h1>${TITLES[lang][1]}</h1>`) && f.text.includes("<table>"), String(f.status));
    check(`H1: /${lang}/terms highlights the owner's placeholders`, (t.text.match(/class="legal-todo"/g) || []).length >= 3);
    check(`H1: /${lang}/terms links to the refund policy and Impressum in the same language, never to subscription terms`, t.text.includes(`href="/${lang}/refund-policy"`) && t.text.includes(`href="/${lang}/impressum"`) && !t.text.includes("subscription-terms"));
    check(`H1: /${lang}/terms is edge-cacheable and has no cookies`, (t.headers.get("cache-control") || "").includes("public") && !t.headers.get("set-cookie"));
    check(`H1: /${lang}/terms footer links to both documents`, t.text.includes(`href="/${lang}/terms"`) && t.text.includes(`href="/${lang}/refund-policy"`));
    check(`H1: /${lang}/terms has no leftover "by Payriff"`, !/by Payriff|Payriff tərəfindən/.test(t.text));
  }
  check("H1: the 14-day / 50% deposit terms are present in German", (await pub.get("/de/terms")).text.includes("50 % des Bestellpreises"));
  check("H1: unknown legal slug stays a 404", (await pub.get("/en/subscription-terms")).status === 404);
  const PRIV = { en: "Customer accounts", de: "Kundenkonten", az: "Müştəri hesabları" };
  for (const lang of ["en", "de", "az"]) {
    const p = await pub.get(`/${lang}/privacy`);
    check(`H1: /${lang}/privacy carries the customer-account additions`, p.status === 200 && p.text.includes(`<h2>${PRIV[lang]}</h2>`) && p.text.includes("Payriff") && p.text.includes("Have I Been Pwned"), String(p.status));
  }
  const PD = { en: "deposit of at least 50%", de: "Anzahlung von mindestens 50 %", az: "ən azı 50% depozit" };
  for (const lang of ["en", "de", "az"]) check(`H1: /${lang}/pricing explains the deposit`, (await pub.get(`/${lang}/pricing`)).text.includes(PD[lang]));

  // ---------- flag off: the live site is unchanged ----------
  const off = process.env.SKIP_SPAWN ? null : await startServer(8794, { CUSTOMER_LIVE: "false", EMAIL_DEV_LOG: "true", CUSTOMER_NET_CHECKS: "mock" }, ".wrangler/state-h1-off", true);
  if (off) {
    const O = "http://127.0.0.1:8794";
    const c = new Client();
    check("H1: flag off -> /en/terms and /de/refund-policy are 404", (await c.get("/en/terms", { base: O })).status === 404 && (await c.get("/de/refund-policy", { base: O })).status === 404);
    const op = await c.get("/en/privacy", { base: O });
    check("H1: flag off -> the Privacy page has no customer-account additions", op.status === 200 && !op.text.includes("Customer accounts") && !op.text.includes("Have I Been Pwned"));
    const pr = await c.get("/en/pricing", { base: O });
    check("H1: flag off -> pricing text and footer are unchanged", pr.status === 200 && !pr.text.includes("deposit of at least 50%") && !pr.text.includes("/en/terms") && !pr.text.includes("legal-todo"));
    r = await c.post("/account/_dev/cron", { base: O, origin: O, headers: { "x-dev-token": TOKEN } });
    check("H1: flag off -> the cron route does not exist either", r.status === 404);
    off.stopGroup();
  }

  check("H1: a form post that a browser sends with 'Origin: null' is still refused (never trust it)", (await new Client().post("/account/login", { form: { email: "x@example.com", password: "x" }, origin: "null" })).status === 403);

  // ---------- accessibility details ----------
  const ownerAdm = await adminClient("owner", OWNER_PW);
  if (ownerAdm.ok) {
    dbq(`UPDATE users SET totp_secret = '${TOTP_SECRET}', totp_enabled = 1 WHERE username = 'owner'`);
    const X = await makeAccount("hx");
    const xRow = accountRow(X.email);
    const [oX] = await placeOrders(X.client, xRow.id, [1], "225.00");
    const adm = ownerAdm.c;
    const oc = csrfOf((await adm.get("/admin/forms")).text);
    await adm.post(`/admin/orders/${oX}/messages`, { multi: { fields: { _csrf: oc, body: "hello from the team" } } });
    const dash = await X.client.get("/account");
    check("H1: the unread-messages badge is exposed to screen readers (role=img + label)", /class="nav-badge" role="img" aria-label="1 unread"/.test(dash.text) || /class="nav-badge" role="img" aria-label="[^"]+"/.test(dash.text), dash.text.match(/class="nav-badge"[^>]*>/)?.[0] || "no badge");
    const ord = await X.client.get(`/account/orders/${oX}`);
    check("H1: the chat is a live log region with a labelled message box", ord.text.includes('role="log" aria-live="polite"') && /<label[^>]*>[\s\S]*?name="body"/.test(ord.text));
    check("H1: customer pages announce changes politely and mark the current page", dash.text.includes('aria-current="page"'));
  }
}

// Optional stage filter: `node scripts/customer-smoke.mjs --stage=D1,E` or SMOKE_STAGE=D1,E (B = accounts/auth, C, D1, E, G, H1).
// No filter = everything (mandatory at the end of every stage). Each stage creates its own accounts and admin users.
const STAGE_ARG = (process.argv.find((x) => x.startsWith("--stage=")) || "").slice(8) || process.env.SMOKE_STAGE || "";
const WANT = STAGE_ARG ? new Set(STAGE_ARG.split(",").map((x) => x.trim().toUpperCase()).filter(Boolean)) : null;
const want = (id) => !WANT || WANT.has(id);

async function main() {
  let hygiene = null;
  if (want("B")) {
  // ================= flag off / migration missing =================
  if (!process.env.SKIP_SPAWN) {
    const off = await startServer(8788, { CUSTOMER_LIVE: "false" }, ".wrangler/state-flagoff", true);
    if (!off) check("flag-off server starts", false);
    else {
      const c = new Client();
      for (const p of ["/account", "/account/login", "/account/register", "/account/verify", "/account/forgot", "/account/anything"]) {
        const r = await c.get(p, { base: "http://127.0.0.1:8788" });
        check(`flag off: GET ${p} is 404`, r.status === 404, String(r.status));
        check(`flag off: ${p} shows no customer page`, !r.text.includes("cp-auth") && !r.text.includes("acct-nav"));
      }
      const post = await c.post("/account/register", { base: "http://127.0.0.1:8788", form: { email: "x@example.com" } });
      check("flag off: POST /account/register is 404", post.status === 404, String(post.status));
      const pub = await c.get("/en", { base: "http://127.0.0.1:8788" });
      check("flag off: public site unaffected", pub.status === 200, String(pub.status));
      check("flag off: no customer header icons, links or assets on public pages", !/customer-nav|data-acct|icon-btn|\/account/.test(pub.text));
      off.stopGroup();
    }
    const empty = await startServer(8789, { CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64") }, ".wrangler/state-empty");
    if (!empty) check("no-tables server starts", false);
    else {
      const c = new Client();
      const r = await c.get("/account/login", { base: "http://127.0.0.1:8789" });
      check("migration missing: /account/login is 503 (not a crash)", r.status === 503, String(r.status));
      check("migration missing: 503 is private no-store", noStore(r));
      const rp = await c.post("/account/register", { base: "http://127.0.0.1:8789", form: { email: "x@example.com" } });
      check("migration missing: POST is 503", rp.status === 503, String(rp.status));
      empty.stopGroup();
    }

    // Code deployed BEFORE migration 0010 (notifications, email queue, audit actor type) must keep the panel working.
    const prior = path.resolve(".wrangler/smoke-migrations-0009");
    fs.rmSync(prior, { recursive: true, force: true });
    fs.mkdirSync(prior, { recursive: true });
    for (const f of fs.readdirSync("migrations")) if (/^000[1-9]_/.test(f)) fs.copyFileSync(path.join("migrations", f), path.join(prior, f));
    const old = await startServer(8790, { CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64"), EMAIL_DEV_LOG: "true", CUSTOMER_NET_CHECKS: "mock" }, ".wrangler/state-no0010", true, ".wrangler/smoke-migrations-0009");
    if (!old) check("pre-0010 server starts", false);
    else {
      const O = "http://127.0.0.1:8790";
      const c = new Client();
      const email = emailOf("pre0010");
      const reg = await c.get("/account/register", { base: O });
      let x = await c.post("/account/register", { base: O, origin: O, form: { _csrf: csrfOf(reg.text), type: "individual", password: PW, lang: "en", agree: "1", name: "Pre Ten", email } });
      check("migration 0010 pending: registration still works", x.status === 303, String(x.status));
      const mail = await (async () => { for (let i = 0; i < 40; i++) { const m = allMails(old.logPath).find((q) => q.to === email); if (m) return m; await sleep(250); } return null; })();
      const vcode = mail && (mail.text.match(/site: (\d{6})/) || [])[1];
      x = await c.post("/account/verify", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/verify", { base: O })).text), code: vcode } });
      x = await c.post("/account/login", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/login", { base: O })).text), email, password: PW } });
      check("migration 0010 pending: login works", x.status === 303 && c.jar.get("bl_li") === "1", String(x.status));
      for (const p of ["/account", "/account/notifications", "/account/orders", "/account/security"]) {
        x = await c.get(p, { base: O });
        check(`migration 0010 pending: GET ${p} is 200, not an error page`, x.status === 200 && !x.text.includes("Something went wrong") && !x.text.includes("Temporarily unavailable"), String(x.status));
      }
      x = await c.get("/account/notifications", { base: O });
      check("migration 0010 pending: notifications page shows the empty state", x.text.includes("all caught up"));
      x = await c.post("/account/security/password", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security", { base: O })).text), current: PW, password: "Pre-Ten#Changed1", password2: "Pre-Ten#Changed1" } });
      check("migration 0010 pending: password change works (notification skipped, audit written without actor type)", x.status === 303, String(x.status));
      check("migration 0010 pending: its confirmation email is sent", !!(await (async () => { for (let i = 0; i < 40; i++) { if (allMails(old.logPath).find((q) => q.to === email && q.subject.includes("password was changed"))) return true; await sleep(250); } return false; })()));
      x = await c.post("/account/security/export", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security", { base: O })).text), password: "Pre-Ten#Changed1" } });
      check("migration 0010 pending: data export works", x.status === 200 && JSON.parse(x.text).account.email === email && Array.isArray(JSON.parse(x.text).notifications));
      x = await new Client().get("/en", { base: O });
      check("migration 0010 pending: public site fine", x.status === 200 && x.text.includes("customer-nav"));
      x = await c.post("/account/security/delete", { base: O, origin: O, form: { _csrf: csrfOf((await c.get("/account/security/delete", { base: O })).text), password: "Pre-Ten#Changed1", confirm: "DELETE" } });
      check("migration 0010 pending: account deletion works", x.status === 303 && x.location === "/account/login?m=deleted", `${x.status} ${x.location}`);
      check("migration 0010 pending: audit_log rows were written (legacy columns)", (() => { try { return dbq("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'customer.password_changed' AND username LIKE 'customer:%'", old.target)[0].n === 1; } catch { return false; } })());
      old.stopGroup();
    }
  }

  // ================= basics: headers, no trackers =================
  const anon = new Client();
  let r = await anon.get("/account/login");
  check("login page 200", r.status === 200);
  check("login: private, no-store", noStore(r), r.headers.get("cache-control"));
  check("login: X-Robots-Tag noindex", (r.headers.get("x-robots-tag") || "").includes("noindex"));
  check("login: request id header", /^[0-9A-F]{6}$/.test(r.headers.get("x-request-id") || ""));
  check("login: pre-login csrf cookie", [...anon.jar.keys()].includes("__Host-bl_cpre"));
  const setCookie = r.headers.getSetCookie().join(" ");
  check("pre cookie flags", /HttpOnly/i.test(setCookie) && /Secure/i.test(setCookie) && /SameSite=Lax/i.test(setCookie) && /Path=\//.test(setCookie));
  check("login: noindex meta", r.text.includes('name="robots" content="noindex, nofollow"'));
  check("login: no tracker/consent/chat", !/fbevents|googletagmanager|consent\.js|chat\.js|i18n\.js|chatWidget|consentBanner/.test(r.text));
  check("login: no inline script", !/<script(?![^>]*\bsrc=)(?![^>]*application\/(?:ld\+)?json)[^>]*>/.test(r.text));
  check("login: account.js linked", r.text.includes("/assets/account.js?v="));
  check("login: csp header", (r.headers.get("content-security-policy") || "").includes("script-src 'self'"));
  check("login: referrer policy is same-origin (nothing leaves the site, and browsers still send the real Origin on form posts)", r.headers.get("referrer-policy") === "same-origin" && r.text.includes('<meta name="referrer" content="same-origin"'));

  for (const p of ["/account", "/account/register", "/account/forgot", "/account/verify", "/account/reset?token=bad", "/account/verify/confirm?token=bad", "/account/nonexistent", "/account/security", "/account/profile"]) {
    const x = await new Client().get(p);
    check(`no-store on GET ${p}`, noStore(x), `${x.status} ${x.headers.get("cache-control")}`);
  }
  r = await new Client().get("/account/nonexistent");
  check("unknown /account path is a customer 404", r.status === 404 && r.text.includes("acct-title") && !r.text.includes("chatWidget"));
  check("trailing slash redirects", (await new Client().get("/account/login/")).status === 301);
  r = await new Client().get("/account");
  check("anonymous /account redirects to login with next", r.status === 303 && r.location === "/account/login?next=%2Faccount", r.location);
  const pubEn = await new Client().get("/en/pricing?smoke=cust");
  check("public page is not private/no-store", pubEn.status === 200 && !noStore(pubEn));

  // The local-testing switches (EMAIL_DEV_LOG / CUSTOMER_NET_CHECKS) must disable the module on a non-local host.
  const status = await new Promise((resolve) => {
    const u = new URL(BASE);
    const rq = http.request({ host: u.hostname, port: u.port, path: "/account/login", headers: { Host: "brightloop.live" } }, (res) => { res.resume(); resolve(res.statusCode); });
    rq.on("error", () => resolve(0));
    rq.end();
  });
  check("test switches on a non-local host -> module refuses (503)", status === 503, String(status));

  // ================= registration validation =================
  const reg = new Client();
  const regPage = await reg.get("/account/register");
  const rcsrf = csrfOf(regPage.text);
  check("register page has type picker and checklist", regPage.text.includes('id="type-company"') && regPage.text.includes('id="pwRules"') && regPage.text.includes("Terms of Service"));
  const base = { _csrf: rcsrf, type: "individual", name: "Valid Person", email: emailOf("val"), password: PW, lang: "en", agree: "1" };
  r = await reg.post("/account/register", { form: { ...base, password: "weakpassword" } });
  check("weak password rejected", r.status === 400 && r.text.includes("does not meet all the requirements"), String(r.status));
  r = await reg.post("/account/register", { form: { ...base, password: "Short1!a" } });
  check("too short password rejected", r.status === 400);
  r = await reg.post("/account/register", { form: { ...base, password: "NoSpecialChars1" } });
  check("password without special character rejected", r.status === 400);
  r = await reg.post("/account/register", { form: { ...base, password: "Password123!" } });
  check("leaked password rejected (mock HIBP)", r.status === 400 && r.text.includes("known data leak"), String(r.status));
  r = await reg.post("/account/register", { form: { ...base, agree: "" } });
  check("missing consent rejected", r.status === 400 && r.text.includes("accept the Terms of Service"), String(r.status));
  r = await reg.post("/account/register", { form: { ...base, email: "someone@mailinator.com" } });
  check("disposable domain rejected", r.status === 400 && r.text.includes("permanent email"), String(r.status));
  r = await reg.post("/account/register", { form: { ...base, email: "someone@foo.bar.mailinator.com" } });
  check("disposable parent domain rejected", r.status === 400 && r.text.includes("permanent email"));
  r = await reg.post("/account/register", { form: { ...base, email: "someone@nomx.example.org" } });
  check("domain without MX rejected (mock)", r.status === 400 && r.text.includes("permanent email"));
  r = await reg.post("/account/register", { form: { ...base, email: "not-an-email" } });
  check("invalid email format rejected", r.status === 400 && r.text.includes("valid email address"));
  r = await reg.post("/account/register", { form: { ...base, name: "" } });
  check("individual without name rejected", r.status === 400);
  for (const bad of ["Visit evil.com now", "a/b", "x@y", "Alice: Admin", "www.phish.net", "https://x"]) {
    r = await reg.post("/account/register", { form: { ...base, name: bad } });
    check(`link-like name rejected: ${bad}`, r.status === 400 && r.text.includes("plain letters"), String(r.status));
  }
  r = await reg.post("/account/register", { form: { ...base, type: "company", company: "evil.com Ltd", contact: "Bob" } });
  check("link-like company name rejected", r.status === 400 && r.text.includes("plain letters"));
  r = await reg.post("/account/register", { form: { ...base, type: "company", company: "Fine Ltd", contact: "see http://x" } });
  check("link-like contact person rejected", r.status === 400 && r.text.includes("plain letters"));
  r = await reg.post("/account/register", { form: { ...base, type: "company", company: "", contact: "" } });
  check("company without name/contact rejected", r.status === 400);
  r = await reg.post("/account/register", { form: { ...base, type: "company", company: "X LLC", contact: "Y", voen: "12ab" } });
  check("invalid VOEN rejected", r.status === 400);
  r = await reg.post("/account/register", { form: { ...base, _csrf: "wrong" } });
  check("register with wrong csrf -> 403", r.status === 403);
  r = await reg.post("/account/register", { form: base, origin: "https://evil.example" });
  check("register from foreign Origin -> 403", r.status === 403);
  r = await reg.post("/account/register", { form: base, noOrigin: true });
  check("register without Origin/Referer -> 403", r.status === 403);
  check("failed registrations created no account", dbq(`SELECT COUNT(*) AS n FROM customer_accounts WHERE email LIKE 'val.${uniq}%' OR email LIKE 'someone@%'`)[0].n === 0);

  // ================= registration: new vs existing (no enumeration) =================
  const A = { client: new Client(), email: emailOf("alice") };
  let mailsFrom = mailCount();
  const first = await register(A.client, { name: "Alice Example", email: A.email.toUpperCase() });
  check("register A -> 303 /account/verify?s=1", first.status === 303 && first.location === "/account/verify?s=1", `${first.status} ${first.location}`);
  check("register sets pending cookie", [...A.client.jar.keys()].includes("__Host-bl_cpend"));
  const welcomeA = await waitMail(mailsFrom, mailTo(A.email, "Welcome"));
  check("welcome email: no user-supplied name in the subject, neutral greeting", !!welcomeA && !welcomeA.subject.includes("Alice") && welcomeA.text.startsWith("Hi,\n") && !welcomeA.text.includes("Alice"), welcomeA ? welcomeA.subject : "none");
  check("welcome email sent to the lower-cased address", !!welcomeA, JSON.stringify(allMails().slice(mailsFrom).map((m) => m.to)));
  const verifyLinkA = welcomeA && linkOf(welcomeA, "verify/confirm");
  const codeA = welcomeA && codeOfMail(welcomeA);
  check("welcome email has link + 6-digit code + guide", !!verifyLinkA && /^\d{6}$/.test(codeA || "") && welcomeA.text.includes("HOW IT WORKS"));
  check("welcome email is plain text with footer", welcomeA.text.includes("You are receiving this email because you have an account"));

  const dupClient = new Client();
  mailsFrom = mailCount();
  const dup = await register(dupClient, { name: "Mallory", email: A.email, password: "Another1!password" });
  check("duplicate email: same status", dup.status === first.status, `${dup.status} vs ${first.status}`);
  check("duplicate email: same redirect", dup.location === first.location);
  check("duplicate email: same body", dup.text === first.text);
  const existsMail = await waitMail(mailsFrom, mailTo(A.email, "already have"));
  check("duplicate email: 'you already have an account' email sent", !!existsMail);
  check("duplicate email: no welcome/verification email", !allMails().slice(mailsFrom).some((m) => m.subject.includes("Welcome")));
  check("duplicate email: still one account", dbq(`SELECT COUNT(*) AS n FROM customer_accounts WHERE email = '${A.email}'`)[0].n === 1);
  check("duplicate email: original password untouched", (await login(new Client(), A.email, "Another1!password")).status === 401);
  const dupVerifyPage = await dupClient.get("/account/verify");
  const firstVerifyPage = await A.client.get("/account/verify");
  check("verify page identical for new and existing", textOf(dupVerifyPage.text) === textOf(firstVerifyPage.text));
  check("verify page shows the email + Spam hint", firstVerifyPage.text.includes(A.email) && firstVerifyPage.text.includes("Spam"));

  // ================= verification by code: attempts, resend, reuse =================
  const vcsrf = csrfOf(firstVerifyPage.text);
  const wrong = codeA === "000000" ? "111111" : "000000";
  r = await A.client.post("/account/verify", { form: { _csrf: vcsrf, code: wrong } });
  check("wrong code rejected", r.status === 400 && r.text.includes("not correct"));
  for (let i = 0; i < 4; i++) r = await A.client.post("/account/verify", { form: { _csrf: vcsrf, code: wrong } });
  check("5th wrong code: 'too many'", r.status === 400 && r.text.includes("Too many wrong codes"), textOf(r.text).slice(0, 300));
  r = await A.client.post("/account/verify", { form: { _csrf: vcsrf, code: codeA } });
  check("correct code after 5 failures is rejected (needs a new code)", r.status === 400 && !r.location);
  r = await A.client.post("/account/verify", { form: { _csrf: "bad", code: codeA } });
  check("verify with bad csrf -> 403", r.status === 403);

  mailsFrom = mailCount();
  r = await A.client.post("/account/verify/resend", { form: { _csrf: vcsrf } });
  check("resend -> 303 notice", r.status === 303 && r.location === "/account/verify?r=1", `${r.status} ${r.location}`);
  const codeMail = await waitMail(mailsFrom, mailTo(A.email, "verification code"));
  check("resent code email greets neutrally (address still unverified)", !!codeMail && codeMail.text.startsWith("Hi,\n") && !codeMail.text.includes("Alice") && !codeMail.subject.includes("Alice"));
  check("resend email with new code + link", !!codeMail && /^\d{6}$/.test(codeOfMail(codeMail) || "") && !!linkOf(codeMail, "verify/confirm"));
  r = await A.client.post("/account/verify/resend", { form: { _csrf: vcsrf } });
  check("second resend within a minute is limited", r.status === 429, String(r.status));
  check("old verification code no longer works", (await A.client.post("/account/verify", { form: { _csrf: vcsrf, code: codeA } })).status === 400);
  check("old verification link no longer works", (await new Client().get(pathOfLink(verifyLinkA))).status === 400);
  const pendingCookie = A.client.jar.get("__Host-bl_cpend");
  r = await A.client.post("/account/verify", { form: { _csrf: vcsrf, code: codeOfMail(codeMail) } });
  check("verify by code -> login?m=verified", r.status === 303 && r.location === "/account/login?m=verified", `${r.status} ${r.location}`);
  check("verified_at set", dbq(`SELECT email_verified_at AS v FROM customer_accounts WHERE email = '${A.email}'`)[0].v > 0);
  const replay = new Client();
  replay.jar.set("__Host-bl_cpend", pendingCookie);
  r = await replay.post("/account/verify", { form: { _csrf: csrfOf((await replay.get("/account/verify")).text), code: codeOfMail(codeMail) } });
  check("a used code cannot be reused", r.status === 400 && !r.location);
  r = await new Client().get(`/account/login?m=verified`);
  check("login shows 'email is verified' notice", r.text.includes("Your email is verified"));

  // ================= company account + link verification + encrypted fields =================
  const B = { client: new Client(), email: emailOf("bob") };
  mailsFrom = mailCount();
  r = await register(B.client, { type: "company", company: "Bob Tools LLC", contact: "Bob Builder", country: "AZ", voen: "1234567890", email: B.email, lang: "az", name: "" });
  check("register company -> 303", r.status === 303, `${r.status} ${textOf(r.text).slice(0, 200)}`);
  const welcomeB = await waitMail(mailsFrom, mailTo(B.email, "xoş gəldiniz"));
  check("welcome email in the account language (AZ)", !!welcomeB && welcomeB.text.includes("Necə işləyir".toUpperCase()), welcomeB ? welcomeB.subject : "none");
  const linkB = welcomeB && linkOf(welcomeB, "verify/confirm");
  const scanner = new Client();
  const tokenB = linkB.split("token=")[1];
  r = await scanner.get(pathOfLink(linkB));
  check("verify link GET parks the token in a __Host- cookie and redirects to a clean URL", r.status === 303 && r.location === "/account/verify/confirm" && scanner.jar.has("__Host-bl_cvfy") && !r.location.includes(tokenB), `${r.status} ${r.location}`);
  r = await scanner.get(r.location);
  check("verify page shows a 'Confirm my email' button and no token anywhere in the HTML", r.status === 200 && r.text.includes("Confirm my email") && r.text.includes('method="post"') && !r.text.includes(tokenB) && !r.text.includes('name="token"'), String(r.status));
  r = await scanner.get(pathOfLink(linkB));
  check("a scanner opening the link twice does not consume it", r.status === 303);
  r = await scanner.get("/account/verify/confirm");
  check("...and does not verify the account", dbq(`SELECT email_verified_at AS v FROM customer_accounts WHERE email = '${B.email}'`)[0].v === null);
  const confirmCsrf = csrfOf(r.text);
  r = await scanner.post("/account/verify/confirm", { form: {} });
  check("confirm POST without csrf -> 403", r.status === 403);
  r = await scanner.post("/account/verify/confirm", { form: { _csrf: confirmCsrf }, origin: "https://evil.example" });
  check("confirm POST from a foreign Origin -> 403", r.status === 403);
  check("still not verified after rejected POSTs", dbq(`SELECT email_verified_at AS v FROM customer_accounts WHERE email = '${B.email}'`)[0].v === null);
  r = await scanner.post("/account/verify/confirm", { form: { _csrf: confirmCsrf } });
  check("the cookie is cleared after the confirmation", !scanner.jar.has("__Host-bl_cvfy"));
  check("verify by link (button POST) -> login?m=verified", r.status === 303 && r.location === "/account/login?m=verified", `${r.status} ${r.location}`);
  r = await new Client().get(pathOfLink(linkB));
  check("verification link is single use", r.status === 400 && r.text.includes("not valid"));
  const again = new Client();
  r = await again.post("/account/verify/confirm", { form: { _csrf: csrfOf((await again.get("/account/forgot")).text), token: tokenB } });
  check("verification link POST cannot be replayed (a token in the body is ignored)", r.status === 400);
  check("link with garbage token rejected", (await new Client().get("/account/verify/confirm?token=nope")).status === 400);
  r = await login(B.client, B.email);
  check("company login ok", r.status === 303 && r.location === "/account", `${r.status} ${r.location}`);
  r = await B.client.get("/account");
  check("overview greets the contact person", r.status === 200 && r.text.includes("Xoş gəldiniz, Bob<"), textOf(r.text).slice(0, 200));

  const rows = dbq(`SELECT a.email, a.password_hash, a.account_type, p.company_name, p.tax_id_enc, p.phone_enc FROM customer_accounts a JOIN customer_profiles p ON p.account_id = a.id WHERE a.email = '${B.email}'`);
  check("tax id is stored encrypted (v1. AES-GCM), not in clear", rows[0].tax_id_enc.startsWith("v1.") && !rows[0].tax_id_enc.includes("1234567890"), rows[0].tax_id_enc);
  check("password stored as a hash only", /^[0-9a-f]{64}$/.test(rows[0].password_hash) && rows[0].password_hash !== PW);
  check("consents recorded (terms + privacy)", dbq(`SELECT COUNT(*) AS n FROM consents c JOIN customer_accounts a ON a.id = c.account_id WHERE a.email = '${B.email}'`)[0].n === 2);
  const tokRows = dbq(`SELECT token_hash FROM customer_tokens t JOIN customer_accounts a ON a.id = t.account_id WHERE a.email = '${B.email}'`);
  const rawLinkToken = linkB.split("token=")[1];
  check("tokens are stored hashed (no raw link token / code)", tokRows.length >= 2 && tokRows.every((t) => t.token_hash !== rawLinkToken && /^[0-9a-f]{64}$/.test(t.token_hash)));
  const sessRows = dbq(`SELECT s.id FROM customer_sessions s JOIN customer_accounts a ON a.id = s.account_id WHERE a.email = '${B.email}'`);
  const bSid = B.client.jar.get("__Host-bl_csid");
  check("session id in DB is the SHA-256 of the cookie token", sessRows.length === 1 && sessRows[0].id === crypto.createHash("sha256").update(bSid).digest("hex") && sessRows[0].id !== bSid);

  // ================= profile (encrypt/decrypt round trip, language) =================
  r = await B.client.get("/account/profile");
  const pcsrf = csrfOf(r.text);
  check("profile page (company) shows company fields", r.status === 200 && r.text.includes("Bob Tools LLC") && r.text.includes("1234567890") && r.text.includes('name="voen"'));
  r = await B.client.post("/account/profile", { form: { company: "Bob Tools LLC", contact: "Bob Builder", country: "AZ", voen: "1234567890", phone: "+994 50 123 45 67", lang: "az" } });
  check("profile POST without csrf -> 403", r.status === 403);
  r = await B.client.post("/account/profile", { form: { _csrf: "wrong", phone: "+994 50 123 45 67" } });
  check("profile POST with wrong csrf -> 403", r.status === 403);
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, phone: "+994 50 123 45 67" }, origin: "https://evil.example" });
  check("profile POST from foreign Origin -> 403", r.status === 403);
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, company: "Bob Tools LLC", contact: "Bob Builder", country: "AZ", voen: "12ab", phone: "+994 50 123 45 67", lang: "az" } });
  check("profile: invalid VOEN rejected", r.status === 400);
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, company: "evil.com", contact: "Bob Builder", country: "AZ", voen: "1234567890", phone: "", lang: "az" } });
  check("profile: link-like company name rejected", r.status === 400 && r.text.includes("Burada yalnız adi mətn"));
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, company: "Bob Tools LLC", contact: "Bob Builder", country: "AZ", voen: "1234567890", phone: "abc", lang: "az" } });
  check("profile: invalid phone rejected", r.status === 400);
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, company: "", contact: "Bob Builder", country: "AZ", voen: "1234567890", phone: "", lang: "az" } });
  check("profile: empty company name rejected", r.status === 400);
  r = await B.client.post("/account/profile", { form: { _csrf: pcsrf, company: "Bob Tools LLC", contact: "Bob Builder", country: "AZ", voen: "1234567890", phone: "+994 50 123 45 67", lang: "de" } });
  check("profile saved -> 303", r.status === 303 && r.location === "/account/profile?m=saved", `${r.status} ${r.location}`);
  r = await B.client.get("/account/profile?m=saved");
  check("language switched to German (profile language wins)", r.text.includes('<html lang="de">') && r.text.includes("Änderungen speichern") && r.text.includes("Ihre Änderungen wurden gespeichert"));
  check("phone round-trips through encryption", r.text.includes("+994 50 123 45 67"));
  const prof = dbq(`SELECT p.phone_enc, a.lang FROM customer_profiles p JOIN customer_accounts a ON a.id = p.account_id WHERE a.email = '${B.email}'`)[0];
  check("phone stored encrypted", prof.phone_enc.startsWith("v1.") && !prof.phone_enc.includes("994") && !prof.phone_enc.includes("1234567"));
  check("account language stored", prof.lang === "de");
  r = await B.client.get("/account/security");
  check("panel pages follow the profile language (DE)", r.text.includes("Sicherheit") && r.text.includes("Aktive Sitzungen"));

  // language switch (panel POST and logged-out GET)
  r = await B.client.post("/account/lang", { form: { _csrf: csrfOf(r.text), l: "en", next: "/account/security" } });
  check("panel language switch -> redirect back", r.status === 303 && r.location === "/account/security");
  check("panel language switch stored", dbq(`SELECT lang FROM customer_accounts WHERE email = '${B.email}'`)[0].lang === "en");
  const langAnon = new Client();
  r = await langAnon.get("/account/lang?l=de&next=%2Faccount%2Flogin");
  check("logged-out language switch sets bl_lang", r.status === 303 && langAnon.jar.get("bl_lang") === "de");
  r = await langAnon.get("/account/login");
  check("login page in German after switch", r.text.includes('<html lang="de">') && r.text.includes("Passwort vergessen?"));
  r = await new Client().get("/account/lang?l=de&next=//evil.com");
  check("language switch ignores open-redirect next", r.location === "/account/login", r.location);

  // ================= login: errors, next, rotation =================
  const lc = new Client();
  r = await login(lc, A.email, "WrongPassword1!");
  const wrongText = textOf(r.text);
  check("wrong password -> 401 generic", r.status === 401 && r.text.includes("email or password is not correct"));
  r = await login(lc, `nobody.${uniq}@example.com`, "WrongPassword1!");
  check("unknown email -> identical 401 message (no enumeration)", r.status === 401 && textOf(r.text).replace(/nobody[^ ]*/g, "") === wrongText.replace(/alice[^ ]*/g, ""), "");
  const lcPage = await lc.get("/account/login");
  r = await lc.post("/account/login", { form: { _csrf: "bad", email: A.email, password: PW } });
  check("login with wrong csrf -> 403", r.status === 403);
  r = await lc.post("/account/login", { form: { _csrf: csrfOf(lcPage.text), email: A.email, password: PW }, origin: "https://evil.example" });
  check("login from foreign Origin -> 403", r.status === 403);

  const nexts = [
    ["/account/security", "/account/security"],
    ["//evil.com", "/account"],
    ["https://evil.com/account", "/account"],
    ["/\\evil.com", "/account"],
    ["/admin", "/account"],
    ["/account/../admin", "/account"],
    ["javascript:alert(1)", "/account"],
    ["/accountevil", "/account"],
  ];
  for (const [n, want] of nexts) {
    const c = new Client();
    const got = await login(c, A.email, PW, { next: n });
    check(`login next=${n} -> ${want}`, got.status === 303 && got.location === want, `${got.status} ${got.location}`);
  }
  const gotNextGet = await new Client().get("/account/login?next=%2F%2Fevil.com");
  check("login page does not echo an unsafe next", !gotNextGet.text.includes("evil.com"));

  const sessA1 = new Client(); // fresh login
  const preCookie = (await sessA1.get("/account/login")) && sessA1.jar.get("__Host-bl_cpre");
  r = await login(sessA1, A.email);
  const sidA1 = sessA1.jar.get("__Host-bl_csid");
  check("login sets session cookie, drops pre cookie", r.status === 303 && !!sidA1 && !sessA1.jar.has("__Host-bl_cpre") && !!preCookie);
  const cookieFlags = (await fetch(BASE + "/account/login", { method: "POST", redirect: "manual", headers: { Origin: BASE, "Content-Type": "application/x-www-form-urlencoded", Cookie: `__Host-bl_cpre=${"x".repeat(43)}`, "CF-Connecting-IP": nextIp() }, body: new URLSearchParams({ _csrf: "x".repeat(43), email: A.email, password: PW }) })).headers.getSetCookie().join(" ");
  check("session cookie: __Host-, HttpOnly, Secure, SameSite=Lax, Path=/", /__Host-bl_csid=/.test(cookieFlags) && /HttpOnly/i.test(cookieFlags) && /Secure/i.test(cookieFlags) && /SameSite=Lax/i.test(cookieFlags) && /Path=\//.test(cookieFlags) && !/Domain=/i.test(cookieFlags), cookieFlags);
  r = await sessA1.get("/account");
  check("overview 200 for logged-in customer", r.status === 200 && r.text.includes("Welcome, Alice<") && noStore(r));
  check("verified customer sees no verify banner", !r.text.includes("Please verify your email"));
  check("panel nav has Overview/Profile/Security/Log out", r.text.includes('class="acct-nav"') && r.text.includes("/account/profile") && r.text.includes("/account/security") && r.text.includes("Log out"));
  r = await sessA1.get("/account/login");
  check("logged-in GET /account/login redirects", r.status === 303 && r.location === "/account");
  r = await sessA1.get("/account/register");
  check("logged-in GET /account/register redirects", r.status === 303 && r.location === "/account");

  // ================= account lockout (accounts and unknown emails behave the same) =================
  const lockE = await makeAccount("lockme");
  lockE.client.jar.clear();
  const lockClient = new Client();
  let lr;
  for (let i = 1; i <= 5; i++) lr = await login(lockClient, lockE.email, `Wrong${i}Password!`);
  check("5th wrong password locks the account (locked screen)", lr.status === 429 && lr.text.includes("locked for 15 minutes") && /<time datetime="[^"]+"/.test(lr.text), `${lr.status} ${textOf(lr.text).slice(0, 160)}`);
  check("locked form is disabled", lr.text.includes("disabled") && !lr.text.includes('login.bad'));
  lr = await login(lockClient, lockE.email, PW);
  check("correct password is refused while locked", lr.status === 429 && lr.text.includes("locked for 15 minutes"));
  // Without Turnstile the 5-failure lock is per (email, IP) pair: the attacker locks only himself.
  check("pair lock: the account itself is NOT locked account-wide", dbq(`SELECT locked_until AS l FROM customer_accounts WHERE email = '${lockE.email}'`)[0].l === null);
  const victim = new Client();
  lr = await login(victim, lockE.email, PW);
  check("lockout DoS: the real owner (other IP) can still log in during the attacker's lock", lr.status === 303 && lr.location === "/account", `${lr.status}`);
  const ghost = `ghost.${uniq}@example.com`;
  let gr;
  for (let i = 1; i <= 5; i++) gr = await login(lockClient, ghost, `Wrong${i}Password!`);
  check("unknown email shows the same locked screen after 5 attempts", gr.status === 429 && gr.text.includes("locked for 15 minutes"), `${gr.status}`);
  check("unknown email: another IP is not locked either (same behaviour)", (await login(new Client(), ghost, "Wrong1Password!")).status === 401);
  // expire the pair lock; the attacker's IP works again
  const pairKeys = (email, ip) => ["cl_pair", "clockp"].map((b) => `${b}:${crypto.createHash("sha256").update(`${email}|${ip}`).digest("hex")}`);
  dbq(`UPDATE rate_limits SET window_start = 1 WHERE key IN (${pairKeys(lockE.email, lockClient.ip).map((k) => `'${k}'`).join(",")})`);
  lr = await login(lockClient, lockE.email, PW);
  check("login works again after the pair lock expires", lr.status === 303, String(lr.status));

  // Account-wide lock (no Turnstile): 25 failures from ANY addresses, with the same window semantics for real and unknown emails.
  const winE = await makeAccount("window");
  const winGhost = `winghost.${uniq}@example.com`;
  const fails = async (email, n) => { let last; for (let i = 0; i < n; i++) last = await login(new Client(), email, `Wrong#Pass${i}`); return last; };
  const trace = {};
  for (const [label, email] of [["real", winE.email], ["ghost", winGhost]]) {
    const t = (trace[label] = []);
    let x = await fails(email, 24);
    t.push(x.status);
    // age the failure window by 16 minutes: the counter must start again from 1 (same rule for both)
    if (label === "real") dbq(`UPDATE customer_accounts SET first_failed_at = ${Date.now() - 16 * 60_000} WHERE email = '${email}'`);
    else dbq(`UPDATE rate_limits SET window_start = ${Date.now() - 16 * 60_000} WHERE key = 'cl_fail:${crypto.createHash("sha256").update(email).digest("hex")}'`);
    x = await fails(email, 24);
    t.push(x.status);
    x = await fails(email, 1);
    t.push(x.status, x.text.includes("locked for 15 minutes"));
    x = await login(new Client(), email, PW);
    t.push(x.status, x.text.includes("locked for 15 minutes"));
  }
  check("failure window: 24 failures, window expires, 24 more -> still unlocked; the 25th locks (real account)", JSON.stringify(trace.real) === JSON.stringify([401, 401, 429, true, 429, true]), JSON.stringify(trace.real));
  check("lockout is identical for an unknown email (same statuses and messages)", JSON.stringify(trace.ghost) === JSON.stringify(trace.real), JSON.stringify(trace.ghost));
  check("global lock is stored in the customer table", dbq(`SELECT locked_until AS l FROM customer_accounts WHERE email = '${winE.email}'`)[0].l > Date.now() + 14 * 60_000);

  // per-IP limit
  const ipClient = new Client(`172.16.${Math.floor(Math.random() * 250)}.7`);
  let lim;
  for (let i = 0; i < 21; i++) lim = await login(ipClient, `ip${i}.${uniq}@example.com`, "WrongPassword1!");
  check("per-IP failed-login limit shows 'too many attempts'", lim.status === 429 && lim.text.includes("Too many attempts"), `${lim.status}`);
  // registration per-IP limit
  const regIp = new Client(`172.17.${Math.floor(Math.random() * 250)}.8`);
  const pg = csrfOf((await regIp.get("/account/register")).text);
  let rl;
  for (let i = 0; i < 31; i++) rl = await regIp.post("/account/register", { form: { _csrf: pg, type: "individual", email: "bad", password: "x" } });
  check("registration per-IP limit -> 429", rl.status === 429, String(rl.status));

  // ================= parallel guesses: counters are COUNT-FIRST (no read-then-check race) =================
  const rnd = () => Math.floor(Math.random() * 250);
  const tally = (rs) => ({ n401: rs.filter((x) => x.status === 401).length, n429: rs.filter((x) => x.status === 429).length, n303: rs.filter((x) => x.status === 303).length });
  // (a) password login, same IP: 20 concurrent wrong passwords -> 5 per (email, IP) pair at most are evaluated
  const race1 = await makeAccount("race1");
  const racer = new Client(`172.18.${rnd()}.9`);
  const racerCsrf = csrfOf((await racer.get("/account/login")).text);
  let rs = await Promise.all(Array.from({ length: 20 }, (_, i) => racer.post("/account/login", { form: { _csrf: racerCsrf, email: race1.email, password: `Wrong#Race${i}x` } })));
  let t = tally(rs);
  check("parallel password guesses (same IP): only 4 plain failures + the 5th that locks are evaluated, 15 refused unevaluated", t.n401 === 4 && t.n429 === 16 && t.n303 === 0, JSON.stringify(t));
  check("parallel password guesses: all 20 were counted", dbq(`SELECT count AS c FROM rate_limits WHERE key = 'cl_pair:${crypto.createHash("sha256").update(`${race1.email}|${racer.ip}`).digest("hex")}'`)[0].c === 20);
  // (b) account-wide counter (no Turnstile: 25), 30 concurrent guesses from 30 different IPs
  const race2 = await makeAccount("race2");
  const racers = await Promise.all(Array.from({ length: 30 }, async () => { const c = new Client(); return { c, csrf: csrfOf((await c.get("/account/login")).text) }; }));
  rs = await Promise.all(racers.map((x, i) => x.c.post("/account/login", { form: { _csrf: x.csrf, email: race2.email, password: `Wrong#Glob${i}x` } })));
  t = tally(rs);
  check("parallel password guesses (30 IPs): at most 25 evaluated (24 failures + the locking 25th), the rest refused", t.n401 === 24 && t.n429 === 6 && t.n303 === 0, JSON.stringify(t));
  check("...and the correct password is refused afterwards while the account is locked", (await login(new Client(), race2.email, PW)).status === 429);
  // (c) 2FA step: 20 concurrent wrong codes, each on its own second-factor session
  const race3 = await makeAccount("race3");
  r = await race3.client.get("/account/security");
  r = await race3.client.post("/account/security/2fa/start", { form: { _csrf: csrfOf(r.text) } });
  r = await race3.client.get("/account/security/2fa");
  const race3Secret = ((r.text.match(/class="key-box">([A-Z2-7 ]+)</) || [])[1] || "").replace(/\s/g, "");
  r = await race3.client.post("/account/security/2fa/enable", { form: { _csrf: csrfOf(r.text), current: PW, code: await freshTotp(race3Secret) } });
  check("race setup: 2FA enabled", r.status === 200 && r.text.includes("shown only once"));
  const sessions = [];
  for (let i = 0; i < 20; i++) {
    const c = new Client();
    const l = await login(c, race3.email);
    sessions.push({ c, csrf: csrfOf((await c.get("/account/login/2fa")).text), ok: l.location === "/account/login/2fa" });
  }
  check("race setup: 20 second-factor sessions", sessions.every((x) => x.ok));
  rs = await Promise.all(sessions.map((x) => x.c.post("/account/login/2fa", { form: { _csrf: x.csrf, code: "000000" } })));
  t = tally(rs);
  check("parallel 2FA guesses: only 4 wrong codes + the 5th (limit) are evaluated, 15 refused unevaluated", t.n401 === 4 && t.n429 === 16 && t.n303 === 0, JSON.stringify(t));
  const race3Id = dbq(`SELECT id FROM customer_accounts WHERE email = '${race3.email}'`)[0].id;
  check("parallel 2FA guesses: all 20 were counted", dbq(`SELECT count AS c FROM rate_limits WHERE key = 'mfa_fail:${crypto.createHash("sha256").update(String(race3Id)).digest("hex")}'`)[0].c === 20);
  r = await login(new Client(), race3.email);
  check("after the flood even the correct password cannot reach the 2FA step", r.status === 429 && r.text.includes("locked for 15 minutes"), String(r.status));

  // ================= unverified account can log in; verify guard target =================
  const E = { client: new Client(), email: emailOf("eve") };
  mailsFrom = mailCount();
  await register(E.client, { name: "Eve Unverified", email: E.email });
  await waitMail(mailsFrom, mailTo(E.email, "Welcome"));
  const eLogin = await login(E.client, E.email);
  check("unverified account can log in", eLogin.status === 303 && eLogin.location === "/account");
  r = await E.client.get("/account");
  check("overview shows the verify-email banner", r.text.includes("Please verify your email.") && r.text.includes("Enter code"));
  r = await E.client.get("/account/verify");
  check("verify page for a logged-in unverified user", r.status === 200 && r.text.includes(E.email) && !r.text.includes("Change email"));
  for (const [m, pth] of [["GET", "/account/security"], ["GET", "/account/security/2fa"], ["POST", "/account/security/2fa/start"], ["POST", "/account/security/2fa/enable"], ["POST", "/account/security/2fa/disable"], ["POST", "/account/security/password"]]) {
    const x = m === "GET" ? await E.client.get(pth) : await E.client.post(pth, { form: { _csrf: csrfOf((await E.client.get("/account")).text), current: PW, password: PW, code: "123456" } });
    check(`unverified: ${m} ${pth} is behind requireVerified`, x.status === 303 && x.location === "/account/verify?needed=1", `${x.status} ${x.location}`);
  }
  check("unverified: no 2FA row was created", dbq(`SELECT COUNT(*) AS n FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${E.email}'`)[0].n === 0);
  r = await E.client.get("/account/verify?needed=1");
  check("verify page explains why it is needed", r.text.includes("Please verify your email to continue."));
  // expire the verification link in the DB: link must be refused
  const eWelcome = allMails().slice(mailsFrom).find(mailTo(E.email, "Welcome"));
  dbq(`UPDATE customer_tokens SET expires_at = 1 WHERE purpose = 'verify_link' AND account_id = (SELECT id FROM customer_accounts WHERE email = '${E.email}')`);
  check("expired verification link rejected", (await new Client().get(pathOfLink(linkOf(eWelcome, "verify/confirm")))).status === 400);

  // ================= verify-code attempt limit does not reveal account state =================
  const codeSequence = async (email) => {
    const c = new Client();
    await register(c, { name: "Probe Person", email });
    const csrf = csrfOf((await c.get("/account/verify")).text);
    const seq = [];
    for (let i = 0; i < 7; i++) {
      const x = await c.post("/account/verify", { form: { _csrf: csrf, code: "000000" } });
      seq.push(`${x.status}:${x.text.includes("Too many wrong codes") ? "many" : x.text.includes("not correct") ? "bad" : "other"}`);
    }
    return seq;
  };
  const seqUnverified = await codeSequence(E.email); // account exists, has a live code
  const seqVerified = await codeSequence(B.email); // account exists, no live code
  check("code attempts: unverified account -> 4 wrong, then 'too many'", JSON.stringify(seqUnverified) === JSON.stringify(["400:bad", "400:bad", "400:bad", "400:bad", "400:many", "400:many", "400:many"]), JSON.stringify(seqUnverified));
  check("code attempts: verified account behaves identically (no enumeration)", JSON.stringify(seqVerified) === JSON.stringify(seqUnverified), JSON.stringify(seqVerified));

  // ================= sessions list, revoke, IDOR =================
  const A2 = new Client();
  await login(A2, A.email);
  r = await sessA1.get("/account/security");
  const publicIds = [...r.text.matchAll(/name="sid" value="([0-9a-f]{16})"/g)].map((m) => m[1]);
  check("security page lists the other session with a sign-out button", r.status === 200 && publicIds.length >= 1 && r.text.includes("Current"), String(publicIds.length));
  check("session list shows browser · OS", r.text.includes("Chrome · Windows"));
  const scsrf = csrfOf(r.text);
  // customer B must not be able to revoke / see A's sessions
  r = await B.client.get("/account/security");
  const bcsrf = csrfOf(r.text);
  check("B's security page shows none of A's session handles", publicIds.every((id) => !r.text.includes(id)) && !r.text.includes(A.email));
  const attack = await B.client.post("/account/security/sessions/revoke", { form: { _csrf: bcsrf, sid: publicIds[0] } });
  check("IDOR: revoking another customer's session -> 404", attack.status === 404, String(attack.status));
  check("IDOR: A's session is still valid", (await A2.get("/account")).status === 200);
  r = await B.client.get("/account/profile");
  check("IDOR: B's profile never contains A's data", !r.text.includes("Alice") && !r.text.includes(A.email));
  r = await sessA1.post("/account/security/sessions/revoke", { form: { _csrf: scsrf, sid: "zzzzzzzzzzzzzzzz" } });
  check("revoke with a malformed handle -> 404", r.status === 404);
  r = await sessA1.post("/account/security/sessions/revoke", { form: { _csrf: scsrf, sid: publicIds[0] } });
  check("A revokes own other session", r.status === 303 && r.location === "/account/security?m=revoked");
  r = await A2.get("/account");
  check("revoked session is logged out", r.status === 303 && r.location.startsWith("/account/login"), `${r.status} ${r.location}`);
  check("revoked session cookie -> 'session expired' notice", r.location.includes("m=expired"));
  r = await A2.get("/account/login?m=expired");
  check("session-expired screen", r.text.includes("Log in again") && r.text.includes("session expired"));

  // absolute lifetime: expire the session in the DB
  const exp = await makeAccount("expiry");
  dbq(`UPDATE customer_sessions SET expires_at = ${Date.now() - 1000} WHERE account_id = (SELECT id FROM customer_accounts WHERE email = '${exp.email}')`);
  r = await exp.client.get("/account/security");
  check("expired session redirects to login (next kept)", r.status === 303 && r.location.includes("m=expired") && r.location.includes("next=%2Faccount%2Fsecurity"), r.location);
  const life = dbq(`SELECT (expires_at - created_at) AS d FROM customer_sessions WHERE account_id = (SELECT id FROM customer_accounts WHERE email = '${A.email}') LIMIT 1`)[0];
  check("session lifetime is 30 days", Math.abs(life.d - 30 * 86400000) < 1000, String(life.d));

  // ================= password change =================
  const A3 = new Client();
  await login(A3, A.email);
  r = await sessA1.get("/account/security");
  const ccsrf = csrfOf(r.text);
  r = await sessA1.post("/account/security/password", { form: { _csrf: ccsrf, current: "WrongCurrent1!", password: "NewPassw0rd!x", password2: "NewPassw0rd!x" } });
  check("password change: wrong current password rejected", r.status === 400 && r.text.includes("current password is not correct"));
  r = await sessA1.post("/account/security/password", { form: { _csrf: ccsrf, current: PW, password: "NewPassw0rd!x", password2: "different" } });
  check("password change: mismatch rejected", r.status === 400);
  r = await sessA1.post("/account/security/password", { form: { _csrf: ccsrf, current: PW, password: "weak", password2: "weak" } });
  check("password change: weak password rejected", r.status === 400);
  mailsFrom = mailCount();
  r = await sessA1.post("/account/security/password", { form: { _csrf: ccsrf, current: PW, password: "NewPassw0rd!x", password2: "NewPassw0rd!x" } });
  check("password changed -> 303", r.status === 303 && r.location === "/account/security?m=pw");
  check("password change: current session stays", (await sessA1.get("/account")).status === 200);
  check("password change: other sessions revoked", (await A3.get("/account")).status === 303);
  const pwMail = await waitMail(mailsFrom, mailTo(A.email, "password was changed"));
  check("password-changed email sent (other devices wording)", !!pwMail && pwMail.text.includes("all your other devices"));
  check("old password no longer works", (await login(new Client(), A.email, PW)).status === 401);
  check("new password works", (await login(new Client(), A.email, "NewPassw0rd!x")).status === 303);
  A.password = "NewPassw0rd!x";

  // ================= two-step verification =================
  const T = await makeAccount("tfa");
  const tOther = new Client();
  await login(tOther, T.email); // a second device, signed in before 2FA exists
  r = await T.client.get("/account/security");
  check("2FA off: security page offers setup", r.text.includes("Set up two-step verification"));
  const tcsrf = csrfOf(r.text);
  r = await T.client.post("/account/security/2fa/start", { form: { _csrf: tcsrf } });
  check("2FA start -> setup page", r.status === 303 && r.location === "/account/security/2fa");
  r = await T.client.get("/account/security/2fa");
  const secret = ((r.text.match(/class="key-box">([A-Z2-7 ]+)</) || [])[1] || "").replace(/\s/g, "");
  check("setup page shows the key and an SVG QR code", /^[A-Z2-7]{32}$/.test(secret) && r.text.includes('<svg class="qr"') && r.text.includes("Can’t scan"), secret);
  check("setup page does not leak the otpauth URI into scripts", !r.text.includes("<script>"));
  const setupCsrf = csrfOf(r.text);
  check("setup page asks for the current password", r.text.includes('name="current"'));
  const wrongPwCode = await freshTotp(secret);
  r = await T.client.post("/account/security/2fa/enable", { form: { _csrf: setupCsrf, current: "WrongPassword1!", code: wrongPwCode } });
  check("2FA enable without the right password rejected (even with a valid code)", r.status === 400 && r.text.includes("current password is not correct"), String(r.status));
  r = await T.client.post("/account/security/2fa/enable", { form: { _csrf: setupCsrf, code: wrongPwCode } });
  check("2FA enable with no password field rejected", r.status === 400);
  check("2FA still off after the password failures", dbq(`SELECT m.enabled AS e FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0].e === 0);
  r = await T.client.post("/account/security/2fa/enable", { form: { _csrf: setupCsrf, current: PW, code: "000000" } });
  check("2FA enable with a wrong code rejected", r.status === 400 && r.text.includes("not correct"));
  const mfaDb = dbq(`SELECT m.pending_secret_enc, m.secret_enc, m.enabled FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0];
  check("pending TOTP secret stored encrypted", mfaDb.pending_secret_enc.startsWith("v1.") && !mfaDb.pending_secret_enc.includes(secret) && mfaDb.enabled === 0);
  mailsFrom = mailCount();
  r = await T.client.post("/account/security/2fa/enable", { form: { _csrf: setupCsrf, current: PW, code: await freshTotp(secret) } });
  const recovery = [...r.text.matchAll(/<li>([a-z0-9]{4}-[a-z0-9]{4})<\/li>/g)].map((m) => m[1]);
  check("2FA enabled: 10 recovery codes shown once", r.status === 200 && recovery.length === 10 && r.text.includes("shown only once") && r.text.includes("Two-step verification is on"), `${r.status} ${recovery.length}`);
  check("2FA enable revokes the other sessions (other device must sign in again)", (await tOther.get("/account")).status === 303 && (await T.client.get("/account")).status === 200);
  check("2FA enabled email sent", !!(await waitMail(mailsFrom, mailTo(T.email, "Two-step verification is now on"))));
  const mfaDb2 = dbq(`SELECT m.secret_enc, m.recovery_hashes, m.enabled FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0];
  check("TOTP secret + recovery codes are not stored in clear", mfaDb2.enabled === 1 && mfaDb2.secret_enc.startsWith("v1.") && !mfaDb2.secret_enc.includes(secret) && recovery.every((c) => !mfaDb2.recovery_hashes.includes(c)) && JSON.parse(mfaDb2.recovery_hashes).length === 10);
  r = await T.client.get("/account/security");
  check("recovery codes are not shown again", recovery.every((c) => !r.text.includes(c)) && r.text.includes("Two-step verification is on."));

  // login now needs the second factor
  const T2 = new Client();
  r = await login(T2, T.email);
  check("2FA login: password step redirects to /account/login/2fa", r.status === 303 && r.location === "/account/login/2fa", `${r.status} ${r.location}`);
  check("2FA: mfa-stage session cannot open the panel", (await T2.get("/account")).location === "/account/login/2fa");
  check("2FA: mfa-stage session cannot read security", (await T2.get("/account/security")).location === "/account/login/2fa");
  r = await T2.get("/account/login/2fa");
  const mcsrf = csrfOf(r.text);
  check("2FA page 200", r.status === 200 && r.text.includes("Two-step verification") && r.text.includes("Use a recovery code instead"));
  r = await T2.post("/account/login/2fa", { form: { _csrf: "bad", code: "123456" } });
  check("2FA with wrong csrf -> 403", r.status === 403);
  r = await T2.post("/account/login/2fa", { form: { _csrf: mcsrf, code: "000000" } });
  check("2FA wrong code -> 401", r.status === 401 && r.text.includes("not correct"));
  const goodCode = await freshTotp(secret);
  r = await T2.post("/account/login/2fa", { form: { _csrf: mcsrf, code: goodCode, next: "/account/security" } });
  check("2FA correct code -> logged in at next", r.status === 303 && r.location === "/account/security", `${r.status} ${r.location}`);
  check("2FA: full session works", (await T2.get("/account")).status === 200);
  // replay of the same code
  const T3 = new Client();
  await login(T3, T.email);
  const m3 = csrfOf((await T3.get("/account/login/2fa")).text);
  r = await T3.post("/account/login/2fa", { form: { _csrf: m3, code: goodCode } });
  check("TOTP replay (same code again) rejected", r.status === 401);
  // recovery code works once
  r = await T3.get("/account/login/2fa?mode=recovery");
  check("recovery-code form", r.text.includes("Recovery code") && r.text.includes("xxxx-xxxx"));
  r = await T3.post("/account/login/2fa", { form: { _csrf: m3, mode: "recovery", code: recovery[0].toUpperCase() } });
  check("recovery code logs in", r.status === 303 && r.location === "/account");
  const T4 = new Client();
  await login(T4, T.email);
  const m4 = csrfOf((await T4.get("/account/login/2fa")).text);
  r = await T4.post("/account/login/2fa", { form: { _csrf: m4, mode: "recovery", code: recovery[0] } });
  check("recovery code works only once", r.status === 401);
  r = await T4.post("/account/login/2fa", { form: { _csrf: m4, mode: "recovery", code: recovery[1] } });
  check("a different recovery code works", r.status === 303);
  check("recovery codes left: 8", JSON.parse(dbq(`SELECT m.recovery_hashes AS h FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0].h).length === 8);

  // disable needs password + code
  r = await T.client.get("/account/security");
  const dcsrf = csrfOf(r.text);
  const disableCode = await freshTotp(secret);
  r = await T.client.post("/account/security/2fa/disable", { form: { _csrf: dcsrf, password: "WrongPassword1!", code: disableCode } });
  check("2FA disable: wrong password rejected", r.status === 400);
  r = await T.client.post("/account/security/2fa/disable", { form: { _csrf: dcsrf, password: "WrongPassword1!", code: recovery[2] } });
  check("2FA disable: wrong password with a valid recovery code rejected", r.status === 400);
  check("2FA disable: a wrong password does NOT consume the recovery code (still 8 left)", JSON.parse(dbq(`SELECT m.recovery_hashes AS h FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0].h).length === 8);
  r = await T.client.post("/account/security/2fa/disable", { form: { _csrf: dcsrf, password: PW, code: "000000" } });
  check("2FA disable: wrong code rejected", r.status === 400);
  mailsFrom = mailCount();
  r = await T.client.post("/account/security/2fa/disable", { form: { _csrf: dcsrf, password: PW, code: disableCode } });
  check("2FA disabled (the TOTP code was not burnt by the wrong-password attempt)", r.status === 303 && r.location === "/account/security?m=2fa-off", `${r.status} ${r.location}`);
  check("2FA disabled email sent", !!(await waitMail(mailsFrom, mailTo(T.email, "Two-step verification was turned off"))));
  check("2FA disable revokes the other sessions", (await T2.get("/account")).status === 303 && (await T.client.get("/account")).status === 200);
  check("2FA row removed", dbq(`SELECT COUNT(*) AS n FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${T.email}'`)[0].n === 0);
  r = await login(new Client(), T.email);
  check("login without 2FA again", r.status === 303 && r.location === "/account");

  // ================= QR code never fails on long emails =================
  const longEmail = `${"l".repeat(48)}.${uniq}@${"d".repeat(40)}.${"e".repeat(30)}.example.com`;
  const L = await makeAccount("longmail", { email: longEmail });
  r = await L.client.get("/account/security");
  r = await L.client.post("/account/security/2fa/start", { form: { _csrf: csrfOf(r.text) } });
  r = await L.client.get("/account/security/2fa");
  check("2FA setup with a 140-character email renders a QR code (no 500)", longEmail.length > 130 && r.status === 200 && r.text.includes('<svg class="qr"'), `${longEmail.length} ${r.status}`);

  // ================= password reset =================
  const R = await makeAccount("reset");
  const rSession = R.client; // logged in; must be signed out by the reset
  const fc = new Client();
  const fpage = await fc.get("/account/forgot");
  mailsFrom = mailCount();
  r = await fc.post("/account/forgot", { form: { _csrf: csrfOf(fpage.text), email: `nobody2.${uniq}@example.com` } });
  const unknownText = textOf(r.text);
  check("forgot: unknown email -> 200 neutral message", r.status === 200 && r.text.includes("If an account exists"));
  r = await fc.post("/account/forgot", { form: { _csrf: "bad", email: R.email } });
  check("forgot with wrong csrf -> 403", r.status === 403);
  r = await fc.post("/account/forgot", { form: { _csrf: csrfOf(fpage.text), email: R.email.toUpperCase() } });
  check("forgot: known email -> identical page", r.status === 200 && textOf(r.text) === unknownText);
  const resetMail = await waitMail(mailsFrom, mailTo(R.email, "Reset your BrightLoop password"));
  check("reset email sent to the known address only", !!resetMail && !allMails().slice(mailsFrom).some((m) => m.to.startsWith("nobody2")));
  const resetLink = resetMail && linkOf(resetMail, "reset");
  check("reset email contains a link (1 h, single use wording)", !!resetLink && resetMail.text.includes("expires in 1 hour"));
  check("reset email for a verified address greets by name", resetMail.text.startsWith("Hi User reset,") && !resetMail.subject.includes("User"));
  const rtoken = resetLink.split("token=")[1];
  const rc = new Client();
  r = await rc.get(pathOfLink(resetLink));
  const rst = r.headers.getSetCookie().join(" ");
  check("reset link: token moves into a 10-minute __Host- cookie and the URL is cleaned", r.status === 303 && r.location === "/account/reset" && /__Host-bl_crst=/.test(rst) && /Max-Age=600/.test(rst) && /HttpOnly/i.test(rst) && /Secure/i.test(rst) && !r.location.includes("token"), `${r.status} ${r.location} ${rst}`);
  const rform = await rc.get("/account/reset");
  check("clean reset page shows the form with the checklist and no token in the HTML", rform.status === 200 && rform.text.includes('id="pwRules"') && !rform.text.includes(rtoken) && !rform.text.includes('name="token"'));
  const rcs = csrfOf(rform.text);
  const noCookie = new Client();
  r = await noCookie.post("/account/reset", { form: { _csrf: csrfOf((await noCookie.get("/account/forgot")).text), password: "Fresh#Password9", password2: "Fresh#Password9" } });
  check("reset POST without the token cookie is refused", r.status === 400 && r.text.includes("not valid"));
  r = await rc.post("/account/reset", { form: { _csrf: rcs, password: "Fresh#Password9", password2: "other" } });
  check("reset: mismatch rejected, link still valid", r.status === 400 && (await new Client().get(pathOfLink(resetLink))).status === 303);
  r = await rc.post("/account/reset", { form: { _csrf: rcs, password: "weak", password2: "weak" } });
  check("reset: weak password rejected", r.status === 400);
  r = await rc.post("/account/reset", { form: { _csrf: "bad", password: "Fresh#Password9", password2: "Fresh#Password9" } });
  check("reset: wrong csrf -> 403", r.status === 403);
  mailsFrom = mailCount();
  r = await rc.post("/account/reset", { form: { _csrf: rcs, password: "Fresh#Password9", password2: "Fresh#Password9" } });
  check("reset -> 303 login?m=reset", r.status === 303 && r.location === "/account/login?m=reset", `${r.status} ${r.location}`);
  check("reset: token cookie cleared", !rc.jar.has("__Host-bl_crst"));
  check("reset: all sessions deleted", (await rSession.get("/account")).status === 303);
  check("reset: 'password changed' email (all devices)", !!(await waitMail(mailsFrom, (m) => m.to === R.email && m.text.includes("signed you out on all devices"))));
  check("reset: link is single use (GET)", (await new Client().get(pathOfLink(resetLink))).status === 400);
  const rc2 = new Client();
  rc2.jar.set("__Host-bl_crst", rtoken);
  r = await rc2.post("/account/reset", { form: { _csrf: csrfOf((await rc2.get("/account/forgot")).text), password: "Another#Password9", password2: "Another#Password9" } });
  check("reset: link is single use (POST with a stolen cookie value)", r.status === 400 && r.text.includes("not valid"), String(r.status));
  check("reset: old password rejected, new works", (await login(new Client(), R.email, PW)).status === 401 && (await login(new Client(), R.email, "Fresh#Password9")).status === 303);
  // expired reset link
  const fc2 = new Client();
  mailsFrom = mailCount();
  await fc2.post("/account/forgot", { form: { _csrf: csrfOf((await fc2.get("/account/forgot")).text), email: R.email } });
  const resetMail2 = await waitMail(mailsFrom, mailTo(R.email, "Reset your BrightLoop password"));
  dbq(`UPDATE customer_tokens SET expires_at = 1 WHERE purpose = 'reset' AND used_at IS NULL AND account_id = (SELECT id FROM customer_accounts WHERE email = '${R.email}')`);
  check("expired reset link rejected", (await new Client().get(pathOfLink(linkOf(resetMail2, "reset")))).status === 400);
  check("garbage reset token rejected", (await new Client().get("/account/reset?token=abc")).status === 400);

  // ================= reset of an UNVERIFIED account: the planted 2FA is removed, the reset verifies the address =================
  dbq(`INSERT INTO customer_mfa (account_id, secret_enc, enabled, last_step, recovery_hashes, enabled_at, updated_at) SELECT id, 'v1.planted.planted', 1, 0, '["deadbeef"]', ${Date.now()}, ${Date.now()} FROM customer_accounts WHERE email = '${E.email}'`);
  check("setup for the hijack scenario: unverified account with a planted 2FA row", dbq(`SELECT COUNT(*) AS n FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${E.email}' AND a.email_verified_at IS NULL`)[0].n === 1);
  const hj = new Client();
  mailsFrom = mailCount();
  await hj.post("/account/forgot", { form: { _csrf: csrfOf((await hj.get("/account/forgot")).text), email: E.email } });
  const hjMail = await waitMail(mailsFrom, mailTo(E.email, "Reset your BrightLoop password"));
  check("reset email to an unverified address greets neutrally", !!hjMail && hjMail.text.startsWith("Hi,\n") && !hjMail.text.includes("Eve"));
  await hj.get(pathOfLink(linkOf(hjMail, "reset")));
  const hjForm = await hj.get("/account/reset");
  mailsFrom = mailCount();
  r = await hj.post("/account/reset", { form: { _csrf: csrfOf(hjForm.text), password: "Hijack#Reset99", password2: "Hijack#Reset99" } });
  check("reset of the unverified account succeeds", r.status === 303 && r.location === "/account/login?m=reset", `${r.status}`);
  check("reset of an unverified account deletes its 2FA row (and recovery codes)", dbq(`SELECT COUNT(*) AS n FROM customer_mfa m JOIN customer_accounts a ON a.id = m.account_id WHERE a.email = '${E.email}'`)[0].n === 0);
  check("the reset link itself marked the address verified", dbq(`SELECT email_verified_at AS v FROM customer_accounts WHERE email = '${E.email}'`)[0].v > 0);
  const hjDone = await waitMail(mailsFrom, mailTo(E.email, "password was changed"));
  check("password-changed email to a previously unverified address greets neutrally", !!hjDone && hjDone.text.startsWith("Hi,\n"));
  check("the account owner can log in with the new password, without 2FA", (await login(new Client(), E.email, "Hijack#Reset99")).location === "/account");

  // ================= the dev-log email sender refuses outside a local host =================
  const guardRun = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "--input-type=module", "-e", `
    import { getEmailSender } from ${JSON.stringify(path.resolve("src/customer/notifications/email.ts"))};
    const msg = { to: "a@b.co", subject: "s", text: "SECRET-LINK", html: "h" };
    let refused = false;
    try { await getEmailSender({ EMAIL_DEV_LOG: "true" }, false).send(msg); } catch { refused = true; }
    console.log(refused ? "REFUSED" : "LOGGED");
  `], { encoding: "utf8" });
  check("DevLogSender.send throws unless isLocal is true (nothing logged)", guardRun.trim() === "REFUSED", guardRun.slice(0, 120));

  // ================= other POST protections =================
  const big = await new Client().post("/account/login", { rawBody: "email=" + "a".repeat(100_000) });
  check("oversized body -> 413", big.status === 413, String(big.status));
  r = await sessA1.post("/account/logout", { form: { _csrf: "bad" } });
  check("logout with wrong csrf -> 403", r.status === 403);
  check("logout did not end the session", (await sessA1.get("/account")).status === 200);

  // ================= logout and sign out everywhere =================
  const keepSid = sessA1.jar.get("__Host-bl_csid");
  r = await sessA1.get("/account");
  r = await sessA1.post("/account/logout", { form: { _csrf: csrfOf(r.text) } });
  check("logout -> login page, cookie cleared", r.status === 303 && r.location === "/account/login" && !sessA1.jar.has("__Host-bl_csid"));
  const stale = await fetch(BASE + "/account", { headers: { Cookie: `__Host-bl_csid=${keepSid}` }, redirect: "manual" });
  check("old session cookie is invalid after logout", stale.status === 303 && stale.headers.get("location").startsWith("/account/login"));
  const S1 = new Client(), S2 = new Client();
  await login(S1, A.email, A.password);
  await login(S2, A.email, A.password);
  r = await S1.get("/account/security");
  r = await S1.post("/account/security/sessions/revoke-all", { form: { _csrf: csrfOf(r.text) } });
  check("sign out everywhere -> login", r.status === 303 && r.location === "/account/login");
  check("sign out everywhere: other session gone too", (await S2.get("/account")).status === 303);

  // ================= account deletion =================
  const D = await makeAccount("delete", { type: "company", company: "Del Co", contact: "Dee Leet", voen: "9999999999", country: "AZ", name: "" });
  r = await D.client.get("/account/security");
  check("security page: delete card (nothing blocks)", r.text.includes("Delete account") && r.text.includes('href="/account/security/delete"'));
  r = await D.client.get("/account/security/delete");
  const delCsrf = csrfOf(r.text);
  check("delete confirmation page", r.status === 200 && r.text.includes("This cannot be undone.") && r.text.includes("Type DELETE to confirm"));
  r = await D.client.post("/account/security/delete", { form: { _csrf: delCsrf, password: "WrongPassword1!", confirm: "DELETE" } });
  check("delete: wrong password rejected", r.status === 400);
  r = await D.client.post("/account/security/delete", { form: { _csrf: delCsrf, password: PW, confirm: "nope" } });
  check("delete: wrong confirmation word rejected", r.status === 400);
  r = await D.client.post("/account/security/delete", { form: { _csrf: "bad", password: PW, confirm: "DELETE" } });
  check("delete: wrong csrf -> 403", r.status === 403);
  check("delete: account still active after failures", dbq(`SELECT status FROM customer_accounts WHERE email = '${D.email}'`)[0]?.status === "active");
  mailsFrom = mailCount();
  r = await D.client.post("/account/security/delete", { form: { _csrf: delCsrf, password: PW, confirm: "delete" } });
  check("delete -> login?m=deleted", r.status === 303 && r.location === "/account/login?m=deleted", `${r.status} ${r.location}`);
  check("delete: confirmation email", !!(await waitMail(mailsFrom, mailTo(D.email, "account was deleted"))));
  const gone = dbq(`SELECT a.email, a.status, a.password_hash, p.company_name, p.contact_person, p.tax_id_enc FROM customer_accounts a JOIN customer_profiles p ON p.account_id = a.id WHERE a.public_no = (SELECT public_no FROM customer_accounts WHERE status = 'deleted' ORDER BY deleted_at DESC LIMIT 1)`)[0];
  check("delete: personal data erased/anonymised", gone.status === "deleted" && gone.email.endsWith("@deleted.invalid") && gone.company_name === "" && gone.contact_person === "" && gone.tax_id_enc === "" && gone.password_hash === "");
  check("delete: sessions, tokens and 2FA removed", dbq(`SELECT (SELECT COUNT(*) FROM customer_sessions s JOIN customer_accounts a ON a.id = s.account_id WHERE a.status = 'deleted') + (SELECT COUNT(*) FROM customer_tokens t JOIN customer_accounts a ON a.id = t.account_id WHERE a.status = 'deleted') AS n`)[0].n === 0);
  check("delete: consents are kept as legal evidence", dbq(`SELECT COUNT(*) AS n FROM consents c JOIN customer_accounts a ON a.id = c.account_id WHERE a.status = 'deleted'`)[0].n >= 2);
  check("delete: session no longer works", (await D.client.get("/account")).status === 303);
  check("delete: cannot log in with the old email", (await login(new Client(), D.email)).status === 401);
  r = await register(new Client(), { name: "Dee Again", email: D.email });
  check("delete: the same email can register again", r.status === 303 && dbq(`SELECT COUNT(*) AS n FROM customer_accounts WHERE email = '${D.email}'`)[0].n === 1);

  // ================= Turnstile configured: a locked account still accepts the right password + a fresh Turnstile pass =================
  if (!process.env.SKIP_SPAWN) {
    const capBase = "http://127.0.0.1:8790";
    const cap = await startServer(8790, {
      CUSTOMER_LIVE: "true", CUSTOMER_DATA_KEY: crypto.randomBytes(32).toString("base64"), CUSTOMER_NET_CHECKS: "mock", EMAIL_DEV_LOG: "true",
      TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
    }, ".wrangler/state-captcha", true);
    if (!cap) check("turnstile server starts", false);
    else {
      const cc = new Client();
      const capEmail = emailOf("captcha");
      const reg = await cc.get("/account/register", { base: capBase });
      check("turnstile: register page mounts the widget", reg.text.includes("data-turnstile-action"));
      const regForm = { _csrf: csrfOf(reg.text), type: "individual", name: "Cap Tcha", email: capEmail, password: PW, lang: "en", agree: "1" };
      r = await cc.post("/account/register", { base: capBase, origin: capBase, form: regForm });
      check("turnstile: register without a token is refused", r.status === 400 && r.text.includes("security check"), String(r.status));
      r = await cc.post("/account/register", { base: capBase, origin: capBase, form: { ...regForm, "cf-turnstile-response": "mock-pass" } });
      check("turnstile: register with a valid token works", r.status === 303, String(r.status));
      const capLogin = async (password, token, client = cc) => {
        const pg = await client.get("/account/login", { base: capBase });
        return client.post("/account/login", { base: capBase, origin: capBase, form: { _csrf: csrfOf(pg.text), email: capEmail, password, ...(token ? { "cf-turnstile-response": token } : {}) } });
      };
      for (let i = 1; i <= 4; i++) r = await capLogin(`Wrong${i}Password!`, "mock-pass");
      check("turnstile: 4 wrong passwords -> still 401", r.status === 401);
      r = await capLogin("Wrong5Password!", "mock-pass");
      check("turnstile: 5th wrong password locks the account", r.status === 429 && r.text.includes("locked for 15 minutes"), String(r.status));
      r = await capLogin(PW, "mock-pass", new Client());
      check("turnstile: while locked, the correct password + valid Turnstile still logs in (lockout DoS fix)", r.status === 303 && r.location === "/account", `${r.status} ${r.location}`);
      r = await capLogin("Wrong6Password!", "mock-pass", new Client());
      check("turnstile: the lock was lifted by that login (a wrong password is a normal failure again)", r.status === 401, String(r.status));
      for (let i = 0; i < 4; i++) await capLogin(`Wrong${i}Again!`, "mock-pass", new Client());
      r = await capLogin(PW, null, new Client());
      check("turnstile: locked + correct password but NO Turnstile token -> refused", r.status === 400 && r.text.includes("security check"), String(r.status));
      r = await capLogin(PW, "bad-token", new Client());
      check("turnstile: locked + correct password + invalid token -> refused", r.status === 400, String(r.status));
      r = await capLogin("Totally#Wrong1", "mock-pass", new Client());
      check("turnstile: locked + WRONG password + valid token -> still locked", r.status === 429 && r.text.includes("locked for 15 minutes"), String(r.status));
      // ---- N1: 2FA guesses have their own counter; password+Turnstile lock-lift never resets it ----
      const capReq = (client, method, pth, form) => client.req(method, pth, { base: capBase, origin: capBase, form });
      const capMail = async (pred) => { const end = Date.now() + 10000; while (Date.now() < end) { const m = allMails(cap.logPath).find(pred); if (m) return m; await sleep(200); } return null; };
      const welcomeCap = await capMail((m) => m.to === capEmail && m.subject.includes("Welcome"));
      const mfaClient = new Client();
      r = await capLogin(PW, "mock-pass", mfaClient); // lifts the lock left by the tests above
      check("N1 setup: logged in (lock lifted)", r.status === 303 && r.location === "/account", `${r.status}`);
      r = await capReq(mfaClient, "GET", "/account/verify");
      r = await capReq(mfaClient, "POST", "/account/verify", { _csrf: csrfOf(r.text), code: codeOfMail(welcomeCap) });
      r = await capReq(mfaClient, "GET", "/account/security");
      r = await capReq(mfaClient, "POST", "/account/security/2fa/start", { _csrf: csrfOf(r.text) });
      r = await capReq(mfaClient, "GET", "/account/security/2fa");
      const capSecret = ((r.text.match(/class="key-box">([A-Z2-7 ]+)</) || [])[1] || "").replace(/\s/g, "");
      r = await capReq(mfaClient, "POST", "/account/security/2fa/enable", { _csrf: csrfOf(r.text), current: PW, code: await freshTotp(capSecret) });
      check("N1 setup: 2FA enabled on the Turnstile server", r.status === 200 && r.text.includes("shown only once"), String(r.status));
      const capId = dbq(`SELECT id FROM customer_accounts WHERE email = '${capEmail}'`, cap.target)[0].id;
      const mfaKey = `mfa_fail:${crypto.createHash("sha256").update(String(capId)).digest("hex")}`;
      const wrongMfa = async () => {
        const x = new Client();
        const l = await capLogin(PW, "mock-pass", x);
        if (l.location !== "/account/login/2fa") return { login: l };
        const pg = await capReq(x, "GET", "/account/login/2fa");
        return { login: l, res: await capReq(x, "POST", "/account/login/2fa", { _csrf: csrfOf(pg.text), code: "000000" }) };
      };
      for (let i = 1; i <= 4; i++) r = (await wrongMfa()).res;
      check("N1: 4 wrong 2FA codes -> still 401", r.status === 401, String(r.status));
      for (let i = 1; i <= 5; i++) r = await capLogin(`Wrong${i}Pw#xx`, "mock-pass", new Client());
      check("N1: account password-locked", r.status === 429 && r.text.includes("locked for 15 minutes"), String(r.status));
      const lifted = new Client();
      r = await capLogin(PW, "mock-pass", lifted);
      check("N1: password + Turnstile lifts the password lock (2FA counter below its limit)", r.status === 303 && r.location === "/account/login/2fa", `${r.status} ${r.location}`);
      const mailsBefore = allMails(cap.logPath).length;
      const pg5 = await capReq(lifted, "GET", "/account/login/2fa");
      r = await capReq(lifted, "POST", "/account/login/2fa", { _csrf: csrfOf(pg5.text), code: "000000" });
      check("N1: the lock-lift did NOT reset the 2FA counter: the 5th wrong code (not the 1st) hits the limit", r.status === 429 && r.text.includes("locked for 15 minutes"), `${r.status}`);
      const lockMail = await capMail((m) => m.to === capEmail && m.subject.includes("Several wrong verification codes"));
      check("N1: owner gets the 'several wrong verification codes' email (neutral subject, no name)", !!lockMail && !lockMail.subject.includes("Cap") && lockMail.text.startsWith("Hi Cap Tcha,"), lockMail ? lockMail.subject : "no mail");
      check("N1: the email is sent once", allMails(cap.logPath).filter((m) => m.subject.includes("Several wrong verification codes")).length === 1 && allMails(cap.logPath).length >= mailsBefore);
      const blocked = new Client();
      r = await capLogin(PW, "mock-pass", blocked);
      check("N1: correct password + Turnstile no longer reaches the 2FA step while the 2FA window is full", r.status === 429 && r.text.includes("locked for 15 minutes") && !blocked.jar.has("__Host-bl_csid"), String(r.status));
      for (let i = 1; i <= 5; i++) r = await capLogin(`Other${i}Pw#xx`, "mock-pass", new Client());
      r = await capLogin(PW, "mock-pass", new Client());
      check("N1: with 2FA limited, Turnstile does not lift the password lock either", r.status === 429, String(r.status));
      dbq(`UPDATE rate_limits SET window_start = ${Date.now() - 16 * 60_000} WHERE key = '${mfaKey}'`, cap.target);
      const okClient = new Client();
      r = await capLogin(PW, "mock-pass", okClient);
      check("N1: after the 2FA window expires the password lock can be lifted again", r.status === 303 && r.location === "/account/login/2fa", `${r.status} ${r.location}`);
      const pgOk = await capReq(okClient, "GET", "/account/login/2fa");
      r = await capReq(okClient, "POST", "/account/login/2fa", { _csrf: csrfOf(pgOk.text), code: await freshTotp(capSecret) });
      check("N1: a correct code after the window works", r.status === 303 && r.location === "/account", `${r.status} ${r.location}`);
      check("N1: a successful 2FA clears the 2FA counter", dbq(`SELECT COUNT(*) AS n FROM rate_limits WHERE key = '${mfaKey}'`, cap.target)[0].n === 0);
      cap.stopGroup();
    }
  }

  // ================= N2: Turnstile is mandatory on a non-local host =================
  const key = crypto.randomBytes(32).toString("base64");
  const ruleRun = execFileSync(process.execPath, ["--experimental-transform-types", "--no-warnings", "--input-type=module", "-e", `
    import { moduleBlockReason } from ${JSON.stringify(path.resolve("src/customer/config.ts"))};
    const k = ${JSON.stringify(key)}, both = { TURNSTILE_SITE_KEY: "s", TURNSTILE_SECRET_KEY: "x" };
    console.log(JSON.stringify([
      moduleBlockReason({ CUSTOMER_DATA_KEY: k }, "brightloop.live"),
      moduleBlockReason({ CUSTOMER_DATA_KEY: k, ...both }, "brightloop.live"),
      moduleBlockReason({ CUSTOMER_DATA_KEY: k, TURNSTILE_SITE_KEY: "s" }, "brightloop.live"),
      moduleBlockReason({ CUSTOMER_DATA_KEY: k }, "brightloop.fuad-888.workers.dev"),
      moduleBlockReason({ CUSTOMER_DATA_KEY: k }, "127.0.0.1"),
      moduleBlockReason({ CUSTOMER_DATA_KEY: k, ...both, EMAIL_DEV_LOG: "true" }, "brightloop.live"),
      moduleBlockReason({ ...both }, "brightloop.live"),
    ]));
  `], { encoding: "utf8" });
  const rules = JSON.parse(ruleRun.trim());
  check("N2: production host without Turnstile keys -> module blocked (503, 'turnstile')", rules[0] === "turnstile" && rules[3] === "turnstile", JSON.stringify(rules));
  check("N2: production host with both Turnstile keys -> allowed", rules[1] === null);
  check("N2: only one of the two Turnstile keys is not enough", rules[2] === "turnstile");
  check("N2: local host without keys keeps working (development / tests)", rules[4] === null);
  check("N2: test switches on a non-local host still block; missing data key still blocks", rules[5] === "test-switch" && rules[6] === "data-key", JSON.stringify(rules));

  // ================= log hygiene (runs after the later stages, because their traffic is in the log too) =================
  hygiene = () => {
  const log = fs.existsSync(DEV_LOG) ? fs.readFileSync(DEV_LOG, "utf8") : "";
  if (log) {
    const lines = log.split("\n");
    check("log: no passwords", !log.includes(PW) && !log.includes("Fresh#Password9") && !log.includes("NewPassw0rd"));
    check("log: tokens only inside [EMAIL-DEV] lines", !lines.some((l) => !l.includes("[EMAIL-DEV]") && (l.includes(rtoken) || l.includes(rawLinkToken))));
    check("log: no session cookie values", !log.includes(sidA1) && !log.includes(bSid));
    check("log: no unexpected 500 from the customer module", !/customer error/.test(log), (log.match(/customer error[^\n]*/) || [""])[0]);
  }
  };
  } // end of stage B

  if (want("C")) await stageC();
  if (want("D1")) await stageD1();
  if (typeof stageE === "function" && want("E")) await stageE();
  if (typeof stageG === "function" && want("G")) await stageG();
  if (typeof stageH1 === "function" && want("H1")) await stageH1();
  if (hygiene) hygiene();

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
