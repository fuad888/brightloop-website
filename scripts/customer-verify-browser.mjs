// Real-browser check of the e-mail verification link (used by customer-smoke H1; needs Playwright + Chrome).
//   LINK=<path of the verify link> BASE=http://127.0.0.1:8787 CHROME=/usr/bin/google-chrome node scripts/customer-verify-browser.mjs
// Exit 0 = the link lands on a clean URL (no token), the button works with a real Origin header, and the login page follows.
import { execFileSync } from "node:child_process";
import path from "node:path";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  const root = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
  const m = await import(path.join(root, "playwright", "index.mjs"));
  chromium = m.chromium ?? m.default.chromium;
}
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const LINK = process.env.LINK;
if (!LINK) throw new Error("LINK is required");
const token = new URL(LINK, BASE).searchParams.get("token") || "";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let ok = false;
try {
  const page = await browser.newPage();
  await page.goto(BASE + LINK);
  const url = page.url();
  if (token && url.includes(token)) throw new Error(`token still in the URL: ${url}`);
  if (new URL(url).pathname !== "/account/verify/confirm" || new URL(url).search) throw new Error(`unexpected URL ${url}`);
  const html = await page.content();
  if (token && html.includes(token)) throw new Error("token present in the page HTML");
  await page.getByRole("button", { name: /confirm my email/i }).click();
  await page.waitForURL(/\/account\/login\?m=verified/, { timeout: 8000 });
  ok = true;
  console.log("browser verify ok:", page.url());
} finally {
  await browser.close();
}
process.exit(ok ? 0 : 1);
