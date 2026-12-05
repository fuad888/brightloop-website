// Screenshots + a small accessibility audit of the customer pages (3 languages x desktop/mobile, device scale factor 2).
// Run against a LOCAL dev server whose database already holds the demo data of the stage G smoke test:
//   rm -rf .wrangler/state && npx wrangler d1 migrations apply brightloop --local
//   npx wrangler dev --port 8787 > .wrangler/dev.log 2>&1 &
//   node scripts/smoke.mjs && SKIP_SPAWN=1 node scripts/customer-smoke.mjs --stage=G
//   node scripts/customer-screens.mjs            (OUT=docs/screenshots/customer, CHROME=/usr/bin/google-chrome)
// Output goes to docs/screenshots/ (git-ignored). The audit prints rule violations per page (labels, names, ids, headings).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Playwright is not a project dependency: use a local install or the global one (`npm i -g playwright`).
let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  const root = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
  ({ chromium } = (await import(path.join(root, "playwright", "index.mjs"))).default ?? (await import(path.join(root, "playwright", "index.mjs"))));
}

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const OUT = process.env.OUT || "docs/screenshots/customer";
const PW = "Abcdefgh1!xyz"; // password the smoke tests give their accounts
const LANGS = ["en", "de", "az"];
const VIEWS = { desktop: { width: 1360, height: 900 }, mobile: { width: 390, height: 844 } };

function dbq(sql) {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "brightloop", "--local", "--json", "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return JSON.parse(out.slice(out.indexOf("[")))[0].results;
}

const acct = dbq("SELECT a.id, a.email FROM customer_accounts a WHERE a.email LIKE 'ga.%' ORDER BY a.id DESC LIMIT 1")[0];
if (!acct) throw new Error("no demo account (run the stage G smoke test first)");
const order = dbq(`SELECT public_no FROM orders WHERE account_id = ${acct.id} AND status <> 'cancelled' ORDER BY id LIMIT 1`)[0]?.public_no;
const form = dbq(`SELECT public_no FROM form_responses WHERE account_id = ${acct.id} ORDER BY id LIMIT 1`)[0]?.public_no;
const ticket = dbq(`SELECT public_no FROM support_tickets WHERE account_id = ${acct.id} ORDER BY id LIMIT 1`)[0]?.public_no;

const PAGES = [
  ["login", "/account/login", false], ["register", "/account/register", false],
  ["dashboard", "/account", true], ["orders", "/account/orders", true], ["order-chat", `/account/orders/${order}`, true],
  ["messages", "/account/messages", true], ["form", `/account/forms/${form}`, true], ["support", "/account/support", true],
  ["ticket", `/account/support/${ticket}`, true], ["payments", "/account/payments", true], ["notifications", "/account/notifications", true],
  ["security", "/account/security", true], ["cart", "/cart", false],
  ["pricing", "/{lang}/pricing", false], ["terms", "/{lang}/terms", false], ["refund-policy", "/{lang}/refund-policy", false], ["privacy", "/{lang}/privacy", false],
];

/** Basic accessibility rules evaluated inside the page. */
function audit() {
  const issues = [];
  const name = (el) => {
    if (el.getAttribute("aria-label")?.trim()) return true;
    const lb = el.getAttribute("aria-labelledby");
    if (lb && lb.split(/\s+/).some((id) => document.getElementById(id)?.textContent.trim())) return true;
    if (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return true;
    if (el.closest("label")?.textContent.trim()) return true;
    if (el.getAttribute("title")?.trim()) return true;
    return false;
  };
  const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  for (const el of document.querySelectorAll("input, select, textarea")) {
    if (el.type === "hidden" || el.type === "submit" || el.type === "button" || !visible(el)) continue;
    if (!name(el)) issues.push(`field without a label: <${el.tagName.toLowerCase()} name="${el.name}" type="${el.type}">`);
  }
  for (const el of document.querySelectorAll("button, a[href], [role=button]")) {
    if (!visible(el)) continue;
    if (!el.textContent.trim() && !name(el) && !el.querySelector("img[alt]:not([alt=''])")) issues.push(`control without a name: <${el.tagName.toLowerCase()} class="${el.className}" href="${el.getAttribute("href") || ""}">`);
  }
  for (const el of document.querySelectorAll("img")) if (!el.hasAttribute("alt")) issues.push(`img without alt: ${el.getAttribute("src")}`);
  const ids = new Map();
  for (const el of document.querySelectorAll("[id]")) ids.set(el.id, (ids.get(el.id) || 0) + 1);
  for (const [id, n] of ids) if (n > 1) issues.push(`duplicate id: ${id} (${n})`);
  if (!document.documentElement.lang) issues.push("html has no lang");
  if (document.querySelectorAll("h1").length !== 1) issues.push(`expected one h1, found ${document.querySelectorAll("h1").length}`);
  if (!document.querySelector("main, [role=main]")) issues.push("no main landmark");
  for (const el of document.querySelectorAll("[aria-label]")) {
    if (["SPAN", "DIV", "P", "B", "I"].includes(el.tagName) && !el.getAttribute("role")) issues.push(`aria-label on a ${el.tagName.toLowerCase()} without a role (ignored by screen readers): ${el.className}`);
  }
  const tiny = [...document.querySelectorAll("a[href], button")].filter((el) => visible(el)).filter((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.height < 24 && !el.closest("p, li, .legal, footer"); });
  if (tiny.length) issues.push(`${tiny.length} controls smaller than 24px high, e.g. "${tiny[0].textContent.trim().slice(0, 30)}"`);
  return issues;
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let problems = 0;
fs.mkdirSync(OUT, { recursive: true });

for (const lang of LANGS) {
  dbq(`UPDATE customer_accounts SET lang = '${lang}' WHERE id = ${acct.id}`);
  for (const [vName, size] of Object.entries(VIEWS)) {
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, locale: lang, isMobile: vName === "mobile" });
    await ctx.addCookies([{ name: "bl_consent", value: "declined", url: BASE }, { name: "bl_lang", value: lang, url: BASE }]);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/account/login`);
    await page.fill('input[name="email"]', acct.email);
    await page.fill('input[name="password"]', PW);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/account/login"), { timeout: 15000 }), page.click('form[action="/account/login"] button[type="submit"]')]);
    for (const [name, p, needsLogin] of PAGES) {
      if (name === "login" || name === "register") continue;
      void needsLogin;
      const url = BASE + p.replace("{lang}", lang);
      const res = await page.goto(url, { waitUntil: "networkidle" });
      if (!res || res.status() >= 400) { console.log(`WARN ${lang}/${vName}/${name}: HTTP ${res?.status()}`); problems++; continue; }
      await page.screenshot({ path: path.join(OUT, `${lang}-${vName}-${name}.png`), fullPage: true });
      const issues = await page.evaluate(audit);
      for (const i of issues) { console.log(`A11Y ${lang}/${vName}/${name}: ${i}`); problems++; }
    }
    await ctx.close();
    // Logged-out pages in a fresh context.
    const anon = await browser.newContext({ viewport: size, deviceScaleFactor: 2, locale: lang, isMobile: vName === "mobile" });
    await anon.addCookies([{ name: "bl_consent", value: "declined", url: BASE }, { name: "bl_lang", value: lang, url: BASE }]);
    const ap = await anon.newPage();
    for (const [name, p] of [["login", "/account/login"], ["register", "/account/register"]]) {
      await ap.goto(BASE + p, { waitUntil: "networkidle" });
      await ap.screenshot({ path: path.join(OUT, `${lang}-${vName}-${name}.png`), fullPage: true });
      for (const i of await ap.evaluate(audit)) { console.log(`A11Y ${lang}/${vName}/${name}: ${i}`); problems++; }
    }
    await anon.close();
  }
}
await browser.close();
console.log(`done: screenshots in ${OUT}, ${problems} audit findings`);
