// End-to-end smoke test against a local `wrangler dev` with a FRESH local database.
// Usage:
//   npx wrangler d1 migrations apply brightloop --local
//   echo 'SETUP_TOKEN=local-test-setup-token-123' > .dev.vars
//   npx wrangler dev --port 8787
//   node scripts/smoke.mjs            (BASE=http://127.0.0.1:8787 by default)
// It creates users, content and leads in the local database only.
import crypto from "node:crypto";

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const SETUP_TOKEN = process.env.SETUP_TOKEN || "local-test-setup-token-123";
let failures = 0;
let passes = 0;

function check(name, cond, extra = "") {
  if (cond) passes++;
  else {
    failures++;
    console.log(`FAIL ${name} ${extra}`);
  }
}

class Client {
  constructor() { this.jar = new Map(); }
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
  async req(method, path, { form, json, origin = BASE, headers = {}, multipart } = {}) {
    const h = { ...headers };
    if (this.jar.size) h.Cookie = this.cookieHeader();
    if (method !== "GET" && origin) h.Origin = origin;
    let body;
    if (form) { body = new URLSearchParams(form).toString(); h["Content-Type"] = "application/x-www-form-urlencoded"; }
    if (json) { body = JSON.stringify(json); h["Content-Type"] = "application/json"; }
    if (multipart) body = multipart;
    const res = await fetch(BASE + path, { method, headers: h, body, redirect: "manual" });
    this.store(res);
    const text = await res.text();
    return { status: res.status, location: res.headers.get("location") || "", text, headers: res.headers };
  }
  get(p, o) { return this.req("GET", p, o); }
  post(p, o) { return this.req("POST", p, o); }
}

const csrfOf = (html) => (html.match(/name="_csrf" value="([^"]+)"/) || [])[1];

function totp(secretB32, offset = 0) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secretB32.replace(/\s/g, "")) bits += alphabet.indexOf(ch).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Math.floor(Date.now() / 30000) + offset;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac("sha1", key).update(msg).digest();
  const o = mac[mac.length - 1] & 15;
  return String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

// A valid 1x1 PNG.
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000000500010d0a2db40000000049454e44ae426082", "hex");

function upload(csrf, bytes, name = "a.png", type = "image/png") {
  const fd = new FormData();
  fd.set("_csrf", csrf);
  fd.set("alt_en", "Test image");
  fd.set("file", new Blob([bytes], { type }), name);
  return fd;
}

async function main() {
  const anon = new Client();

  // ---------- Public pages ----------
  for (const l of ["en", "de", "az"]) {
    for (const p of ["", "/services", "/services/web-development", "/services/ai-chatbots", "/services/automation", "/process", "/pricing", "/projects", "/faq", "/contact", "/privacy", "/impressum"]) {
      const r = await anon.get(`/${l}${p}?smoke=1`);
      check(`GET /${l}${p}`, r.status === 200, `status ${r.status}`);
      check(`lang attr /${l}${p}`, r.text.includes(`<html lang="${l}">`));
      check(`hreflang /${l}${p}`, r.text.includes('hreflang="x-default"'));
      check(`csp /${l}${p}`, (r.headers.get("content-security-policy") || "").includes("script-src 'self'"));
      check(`no inline script /${l}${p}`, !/<script(?![^>]*\bsrc=)(?![^>]*application\/(?:ld\+)?json)[^>]*>/.test(r.text));
    }
  }
  const home = await anon.get("/en");
  check("home prices from DB", home.text.includes("$450") && home.text.includes("$1,350"));
  check("home keeps hero", home.text.includes("rod rod--5") && home.text.includes("float-card--3") && home.text.includes("cta-rays"));
  check("privacy EN exact text", (await anon.get("/en/privacy")).text.includes("Your message is stored in our database on Cloudflare (Cloudflare D1), where only our team can read it."));
  check("404 status", (await anon.get("/en/does-not-exist")).status === 404);
  check("root redirect by Accept-Language", (await anon.get("/", { headers: { "Accept-Language": "az,en;q=0.5" } })).location.endsWith("/az"));
  check("root redirect DE", (await anon.get("/", { headers: { "Accept-Language": "de-AT,de;q=0.9" } })).location.endsWith("/de"));
  check("root redirect default", (await anon.get("/", { headers: { "Accept-Language": "fr" } })).location.endsWith("/en"));
  check("root redirect without a language", (await anon.get("/")).location.endsWith("/en"));
  check("root redirect keeps the query", (await anon.get("/?utm_source=x", { headers: { "Accept-Language": "az" } })).location.endsWith("/az?utm_source=x"));
  check("legacy /privacy redirect", (await anon.get("/privacy")).status === 301);
  check("sitemap", (await anon.get("/sitemap.xml")).text.includes("/de/services/ai-chatbots"));
  check("robots", (await anon.get("/robots.txt")).text.includes("User-agent"));
  check("media bad key 404", (await anon.get("/media/..%2f..%2fetc")).status === 404);

  // ---------- Contact form ----------
  const lead = await anon.post("/api/contact", { json: { name: "Test Person", email: "test@example.com", service: "service:web-development", plan: "growth", message: "Hello <b>there</b>", language: "de" } });
  check("lead saved", lead.status === 200 && JSON.parse(lead.text).ok === true, lead.text);
  check("lead bad email", (await anon.post("/api/contact", { json: { name: "x", email: "nope", message: "m", language: "en" } })).status === 400);
  check("lead cross-origin blocked", (await anon.post("/api/contact", { json: { name: "x", email: "a@b.co", message: "m" }, origin: "https://evil.example" })).status === 403);
  check("lead honeypot", JSON.parse((await anon.post("/api/contact", { json: { name: "Bot", email: "b@b.co", message: "spam", _honey: "x" } })).text).ok === true);
  const fb = await anon.post("/api/contact", { form: { name: "Form User", email: "form@example.com", service: "service:automation", message: "No JS", language: "az" } });
  check("lead form fallback redirect", fb.status === 303 && fb.location.includes("/az/contact?sent=1"), `${fb.status} ${fb.location}`);

  // ---------- Chat API ----------
  check("chat GET", (await anon.get("/api/chat")).status === 200);
  const chat = await anon.post("/api/chat", { json: { messages: [{ role: "user", content: "hi" }] } });
  check("chat without key -> 503 or works", chat.status === 503 || chat.status === 200 || chat.status === 502, String(chat.status));

  // ---------- Admin: setup ----------
  const admin = new Client();
  let r = await admin.get("/admin/login");
  check("login redirects to setup when no users", r.status === 303 && r.location.endsWith("/admin/setup"));
  r = await admin.get("/admin/setup");
  let csrf = csrfOf(r.text);
  check("setup page", r.status === 200 && !!csrf);
  r = await admin.post("/admin/setup", { form: { _csrf: csrf, token: "wrong", username: "owner", display_name: "Owner", password: "correct horse battery", password2: "correct horse battery" } });
  check("setup wrong token rejected", r.status === 403);
  r = await admin.post("/admin/setup", { form: { _csrf: "bad", token: SETUP_TOKEN, username: "owner", display_name: "Owner", password: "correct horse battery", password2: "correct horse battery" } });
  check("setup bad csrf rejected", r.status === 403);
  r = await admin.post("/admin/setup", { form: { _csrf: csrf, token: SETUP_TOKEN, username: "owner", display_name: "Owner", password: "correct horse battery", password2: "correct horse battery" } });
  check("setup creates superadmin", r.status === 200 && r.text.includes("setup is now disabled"), r.text.slice(0, 200));
  check("setup disabled afterwards", (await admin.get("/admin/setup")).status === 404);
  check("setup POST disabled afterwards", (await admin.post("/admin/setup", { form: { _csrf: csrf, token: SETUP_TOKEN } })).status === 404);

  // ---------- Login ----------
  r = await admin.get("/admin/login");
  csrf = csrfOf(r.text);
  check("login sets __Host- pre cookie", [...admin.jar.keys()].includes("__Host-bl_pre"));
  r = await admin.post("/admin/login", { form: { _csrf: csrf, username: "owner", password: "wrong password!!" } });
  check("wrong password", r.status === 401);
  r = await admin.post("/admin/login", { form: { _csrf: csrf, username: "owner", password: "correct horse battery" }, origin: "https://evil.example" });
  check("cross-origin login blocked", r.status === 403);
  r = await admin.post("/admin/login", { form: { _csrf: csrf, username: "owner", password: "correct horse battery" } });
  check("login ok", r.status === 303 && r.location.endsWith("/admin"), `${r.status} ${r.location}`);
  const sid1 = admin.jar.get("__Host-bl_sid");
  check("session cookie", !!sid1);
  r = await admin.get("/admin");
  check("dashboard", r.status === 200 && r.text.includes("Dashboard"));
  check("admin no-store", r.headers.get("cache-control") === "no-store");
  check("admin noindex", (r.headers.get("x-robots-tag") || "").includes("noindex") && r.text.includes('content="noindex, nofollow"'));
  csrf = csrfOf(r.text);

  // CSRF on authenticated POST
  r = await admin.post("/admin/faq", { form: { _csrf: "nope", question_en: "Q?", answer_en: "A." } });
  check("csrf required", r.status === 403);

  // ---------- Content CRUD ----------
  r = await admin.get("/admin/prices");
  const growthId = (r.text.match(/href="\/admin\/prices\/(\d+)">Growth/) || [])[1];
  check("prices list", !!growthId);
  r = await admin.get(`/admin/prices/${growthId}`);
  const priceForm = {};
  for (const m of r.text.matchAll(/<input\b[^>]*>/g)) {
    const name = (m[0].match(/name="([^"]+)"/) || [])[1];
    const value = (m[0].match(/value="([^"]*)"/) || [])[1] ?? "";
    if (name) priceForm[name] = value.replace(/&amp;/g, "&");
  }
  for (const m of r.text.matchAll(/<textarea\b[^>]*name="([^"]+)"[^>]*>([^<]*)<\/textarea>/g)) priceForm[m[1]] = m[2].replace(/&amp;/g, "&");
  priceForm.amount = "1400";
  priceForm.featured = "1";
  priceForm.active = "1";
  priceForm._csrf = csrf;
  r = await admin.post(`/admin/prices/${growthId}`, { form: priceForm });
  check("price saved", r.status === 303, `${r.status} ${(r.text.match(/admin-notice--error[^]*?<\/div>/) || [""])[0]}`);
  r = await anon.get("/en/pricing?smoke=2");
  check("price change visible (no edge cache in query mode)", r.text.includes("$1,400"));
  check("quick answer uses new price", r.text.includes("Growth $1,400"));

  r = await admin.post("/admin/faq", { form: { _csrf: csrf, sort: "10", active: "1", question_en: "Smoke <script>alert(1)</script>?", answer_en: "Answer", question_de: "", answer_de: "", question_az: "", answer_az: "" } });
  check("faq created", r.status === 303);
  r = await anon.get("/en/faq?smoke=3");
  check("faq escaped", r.text.includes("Smoke &lt;script&gt;alert(1)&lt;/script&gt;?") && !r.text.includes("<script>alert(1)"));
  r = await admin.post("/admin/services", { form: { _csrf: csrf, slug: "Bad Slug", title_en: "x" } });
  check("invalid slug rejected", r.status === 400);
  r = await admin.post("/admin/services", { form: { _csrf: csrf, slug: "automation", title_en: "dup" } });
  check("duplicate slug rejected", r.status === 400 && r.text.includes("already used"));

  // ---------- Projects ----------
  r = await admin.post("/admin/projects", { form: { _csrf: csrf, slug: "cafe-site", status: "in_progress", progress: "40", sort: "1", published: "1", title_en: "Café website", title_de: "Café-Website", title_az: "Kafe saytı", summary_en: "Summary", body_en: "Para 1\n\nPara 2" } });
  check("project created", r.status === 303 && /\/admin\/projects\/\d+/.test(r.location));
  const pid = r.location.match(/projects\/(\d+)/)[1];
  r = await admin.post(`/admin/projects/${pid}/cover`, { multipart: upload(csrf, PNG) });
  check("cover upload", r.status === 303 && r.location.includes("msg=uploaded"), `${r.status} ${r.location}`);
  r = await admin.post(`/admin/projects/${pid}/gallery`, { multipart: upload(csrf, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"), "x.png", "image/png") });
  check("svg disguised as png rejected", r.location.includes("err=upload"));
  r = await admin.post(`/admin/projects/${pid}/gallery`, { multipart: upload(csrf, Buffer.alloc(6 * 1024 * 1024, 0xff)) });
  check("oversize upload rejected", r.status === 413 || r.location.includes("err=upload"), String(r.status));
  r = await admin.post(`/admin/projects/${pid}/gallery`, { multipart: upload(csrf, PNG) });
  check("gallery upload", r.location.includes("msg=uploaded"));
  r = await admin.post(`/admin/projects/${pid}/updates`, { form: { _csrf: csrf, published_on: "2026-11-10", published: "1", title_en: "Design approved", body_en: "We finished the design." } });
  check("update created", r.status === 303);
  const uid = r.location.match(/updates\/(\d+)/)[1];
  r = await admin.post(`/admin/projects/${pid}/updates/${uid}/images`, { multipart: upload(csrf, PNG) });
  check("update image", r.location.includes("msg=uploaded"));
  r = await anon.get("/de/projects/cafe-site");
  check("project page", r.status === 200 && r.text.includes("Café-Website") && r.text.includes("In Arbeit") && r.text.includes('value="40"'));
  const img = r.text.match(/\/media\/([a-f0-9]{32}\.png)/);
  check("project images rendered", !!img && (r.text.match(/\/media\//g) || []).length >= 3);
  r = await anon.get(`/media/${img[1]}`);
  check("media served", r.status === 200 && r.headers.get("content-type") === "image/png" && (r.headers.get("cache-control") || "").includes("immutable"));
  check("media sandbox csp", (r.headers.get("content-security-policy") || "").includes("sandbox"));
  check("projects list", (await anon.get("/en/projects?smoke=4")).text.includes("Café website"));

  // ---------- Leads ----------
  r = await admin.get("/admin/leads");
  check("lead visible", r.text.includes("Test Person") && r.text.includes("Growth plan") && r.text.includes("Hello &lt;b&gt;there&lt;/b&gt;"));
  check("honeypot lead not saved", !r.text.includes("spam"));
  const leadId = (r.text.match(/\/admin\/leads\/(\d+)\/handled/) || [])[1];
  r = await admin.post(`/admin/leads/${leadId}/handled`, { form: { _csrf: csrf, handled: "1", f: "open" } });
  check("lead handled", r.status === 303);
  r = await admin.get("/admin/leads.csv");
  check("csv export", r.status === 200 && r.headers.get("content-type").startsWith("text/csv") && r.text.includes("test@example.com"));

  // ---------- Users and roles ----------
  r = await admin.post("/admin/users", { form: { _csrf: csrf, username: "editor1", display_name: "Editor", role: "editor", password: "editor password 1" } });
  check("editor created", r.status === 303);
  const ed = new Client();
  r = await ed.get("/admin/login");
  r = await ed.post("/admin/login", { form: { _csrf: csrfOf(r.text), username: "editor1", password: "editor password 1" } });
  check("editor login", r.status === 303);
  r = await ed.get("/admin/projects");
  check("editor can manage content", r.status === 200);
  check("editor cannot see leads", (await ed.get("/admin/leads")).status === 403);
  check("editor cannot see users", (await ed.get("/admin/users")).status === 403);
  check("editor cannot export", (await ed.get("/admin/leads.csv")).status === 403);
  const edCsrf = csrfOf(r.text);
  check("editor cannot create users", (await ed.post("/admin/users", { form: { _csrf: edCsrf, username: "x1x", display_name: "x", role: "superadmin", password: "aaaaaaaaaaaaaaaa" } })).status === 403);

  // Deactivate editor -> editor session dies
  r = await admin.get("/admin/users");
  const edId = (r.text.match(/<td>editor1<\/td>[\s\S]*?\/admin\/users\/(\d+)/) || [])[1];
  r = await admin.post(`/admin/users/${edId}/deactivate`, { form: { _csrf: csrf } });
  check("editor deactivated", r.status === 303);
  check("deactivated session rejected", (await ed.get("/admin/projects")).status === 303);
  r = await admin.post(`/admin/users/${edId}/activate`, { form: { _csrf: csrf } });
  r = await admin.post(`/admin/users/${edId}/password`, { form: { _csrf: csrf, password: "new editor password" } });
  check("password reset", r.status === 303);

  // Lockout after 5 failures
  const lk = new Client();
  r = await lk.get("/admin/login");
  const lkCsrf = csrfOf(r.text);
  for (let i = 0; i < 5; i++) await lk.post("/admin/login", { form: { _csrf: lkCsrf, username: "editor1", password: "wrong wrong wrong" } });
  r = await lk.post("/admin/login", { form: { _csrf: lkCsrf, username: "editor1", password: "new editor password" } });
  check("account locked after 5 failures", r.status === 401);

  // ---------- 2FA ----------
  r = await admin.post("/admin/account/2fa/start", { form: { _csrf: csrf } });
  r = await admin.get("/admin/account");
  const secret = (r.text.match(/<p class="totp-key"><code>([A-Z2-7 ]+)<\/code>/) || [])[1];
  check("totp secret shown", !!secret);
  r = await admin.post("/admin/account/2fa/confirm", { form: { _csrf: csrf, code: "000000" } });
  check("wrong totp rejected", r.status === 400);
  r = await admin.post("/admin/account/2fa/confirm", { form: { _csrf: csrf, code: totp(secret) } });
  check("2fa enabled", r.status === 303 && r.location.includes("2fa-on"));

  const two = new Client();
  r = await two.get("/admin/login");
  r = await two.post("/admin/login", { form: { _csrf: csrfOf(r.text), username: "owner", password: "correct horse battery" } });
  check("login asks for 2fa", r.location.endsWith("/admin/2fa"));
  check("mfa session cannot open admin", (await two.get("/admin")).status === 303);
  r = await two.get("/admin/2fa");
  const mfaCsrf = csrfOf(r.text);
  const mfaSid = two.jar.get("__Host-bl_sid");
  r = await two.post("/admin/2fa", { form: { _csrf: mfaCsrf, code: totp(secret) === "123456" ? "654321" : "123456" } });
  check("wrong 2fa code", r.status === 401);
  r = await two.post("/admin/2fa", { form: { _csrf: mfaCsrf, code: totp(secret, 1) } });
  check("2fa login ok", r.status === 303 && r.location.endsWith("/admin"), `${r.status}`);
  check("session rotated after 2fa", two.jar.get("__Host-bl_sid") !== mfaSid);
  check("2fa session works", (await two.get("/admin")).status === 200);

  // ---------- Audit + logout ----------
  r = await admin.get("/admin/audit");
  check("audit log", r.text.includes("setup.superadmin_created") && r.text.includes("user.deactivate") && r.text.includes("upload.cover"));
  r = await admin.post("/admin/logout", { form: { _csrf: csrf } });
  check("logout", r.status === 303);
  check("old session invalid after logout", (await fetch(BASE + "/admin", { headers: { Cookie: `__Host-bl_sid=${sid1}` }, redirect: "manual" })).status === 303);

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
