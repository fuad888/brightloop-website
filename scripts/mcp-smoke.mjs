// Tests the /mcp endpoint against a local `wrangler dev`.
// Needs MCP_TOKEN in .dev.vars (any local test value) and passes it as MCP_TOKEN env var:
//   MCP_TOKEN=<same local test value> node scripts/mcp-smoke.mjs
// Run scripts/smoke.mjs first on a fresh database so users and leads exist.
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const TOKEN = process.env.MCP_TOKEN;
if (!TOKEN) {
  console.error("Set MCP_TOKEN to the local test token from .dev.vars");
  process.exit(2);
}
let passes = 0, failures = 0;
const check = (name, cond, extra = "") => (cond ? passes++ : (failures++, console.log(`FAIL ${name} ${extra}`)));

let nextId = 1;
async function rpc(method, params, { token = TOKEN, origin, raw } = {}) {
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const res = await fetch(`${BASE}/mcp`, { method: "POST", headers, body: raw ?? JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }) });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body, headers: res.headers };
}
async function call(name, args = {}) {
  const r = await rpc("tools/call", { name, arguments: args });
  const res = r.body?.result;
  const text = res?.content?.[0]?.text ?? "";
  let data = null;
  try { data = JSON.parse(text); } catch { /* error text */ }
  return { isError: res?.isError === true, text, data, rpcError: r.body?.error };
}

// 1x1 PNG
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgAAIAAAUAAQ0KLbQAAAAASUVORK5CYII=";

async function main() {
  // Auth and transport
  check("no token -> 401", (await rpc("ping", {}, { token: null })).status === 401);
  check("wrong token -> 401", (await rpc("ping", {}, { token: "wrong" })).status === 401);
  check("foreign origin -> 403", (await rpc("ping", {}, { origin: "https://evil.example" })).status === 403);
  check("GET -> 405", (await fetch(`${BASE}/mcp`, { headers: { Authorization: `Bearer ${TOKEN}` } })).status === 405);
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  check("initialize", init.status === 200 && init.body.result.protocolVersion === "2025-06-18" && !!init.body.result.capabilities.tools);
  check("no-store", init.headers.get("cache-control") === "no-store");
  check("no CORS header", !init.headers.get("access-control-allow-origin"));
  const note = await fetch(`${BASE}/mcp`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) });
  check("notification -> 202", note.status === 202);
  check("parse error", (await rpc("x", {}, { raw: "{nope" })).body.error.code === -32700);
  check("batch rejected", (await rpc("x", {}, { raw: "[]" })).body.error.code === -32600);
  check("unknown method", (await rpc("resources/list", {})).body.error.code === -32601);

  const list = await rpc("tools/list", {});
  const names = list.body.result.tools.map((t) => t.name);
  check("tools listed", names.includes("create_project") && names.includes("update_price") && names.includes("list_users"), names.join(","));
  check("no delete tools", !names.some((n) => /delete|remove|destroy|password|role|create_user|update_user|sql/i.test(n)), names.join(","));
  check("unknown tool", (await rpc("tools/call", { name: "delete_project", arguments: { id: 1 } })).body.error.code === -32602);

  // Projects
  let r = await call("create_project", { slug: "mcp-test", title_en: "MCP test", title_az: "MCP test AZ", status: "in_progress", progress: 25 });
  check("create_project", !r.isError && r.data.id && r.data.progress === 25 && r.data.published === false, r.text);
  const pid = r.data.id;
  check("duplicate slug", (await call("create_project", { slug: "mcp-test", title_en: "x" })).isError);
  check("bad slug", (await call("create_project", { slug: "Bad Slug", title_en: "x" })).isError);
  check("unknown arg rejected", (await call("create_project", { slug: "x1", title_en: "x", owner: "me" })).isError);
  check("wrong type rejected", (await call("update_project", { id: pid, progress: "50" })).isError);
  check("bad enum rejected", (await call("update_project", { id: pid, status: "cancelled" })).isError);
  r = await call("update_project", { id: pid, progress: 60, published: true });
  check("update_project keeps other fields", !r.isError && r.data.progress === 60 && r.data.published === true && r.data.title_az === "MCP test AZ", r.text);
  r = await call("add_project_update", { project_id: pid, published_on: "2026-11-12", title_en: "Kickoff", body_en: "Started." });
  check("add_project_update", !r.isError && r.data.updates.length === 1, r.text);
  const uid = r.data.updates[0].id;
  check("bad date", (await call("add_project_update", { project_id: pid, published_on: "2026-13-40", title_en: "x" })).isError);
  r = await call("update_project_update", { project_id: pid, update_id: uid, title_de: "Start" });
  check("update_project_update", !r.isError && r.data.updates[0].title_de === "Start" && r.data.updates[0].title_en === "Kickoff", r.text);
  r = await call("upload_project_image", { project_id: pid, target: "gallery", base64: PNG, alt_en: "Pixel" });
  check("upload gallery", !r.isError && /^\/media\/[a-f0-9]{32}\.png$/.test(r.data.url), r.text);
  check("uploaded image served", (await fetch(BASE + r.data.url)).headers.get("content-type") === "image/png");
  check("svg rejected", (await call("upload_project_image", { project_id: pid, target: "gallery", base64: btoa("<svg xmlns='http://www.w3.org/2000/svg'/>") })).isError);
  check("cover upload", !(await call("upload_project_image", { project_id: pid, target: "cover", base64: PNG })).isError);
  check("cover replace refused", (await call("upload_project_image", { project_id: pid, target: "cover", base64: PNG })).isError);
  check("update image", !(await call("upload_project_image", { project_id: pid, target: "update", update_id: uid, base64: PNG })).isError);
  r = await call("get_project", { id: pid });
  check("get_project", !r.isError && r.data.gallery.length === 1 && r.data.cover && r.data.updates[0].images.length === 1, r.text);
  check("public page shows project", (await (await fetch(`${BASE}/en/projects/mcp-test?t=1`)).text()).includes("MCP test"));

  // Prices / content
  r = await call("list_prices");
  const growth = r.data.find((p) => p.slug === "growth");
  r = await call("update_price", { id: growth.id, amount: 1500 });
  check("update_price", !r.isError && r.data.amount === 1500 && r.data.name_en === "Growth" && r.data.featured === 1, r.text);
  check("price on site", (await (await fetch(`${BASE}/en/pricing?t=2`)).text()).includes("$1,500"));
  check("custom price via null", !(await call("update_price", { id: growth.id, amount: null, price_label_en: "Ask us" })).isError);
  await call("update_price", { id: growth.id, amount: 1350 });
  r = await call("create_faq", { question_en: "MCP?", answer_en: "Yes." });
  check("create_faq", !r.isError && r.data.active === 1, r.text);
  check("create_faq requires answer", (await call("create_faq", { question_en: "Q only" })).isError);
  check("update_quick_answer", !(await call("update_quick_answer", { id: 1, question_de: "Preise!" })).isError);
  check("update_service", !(await call("update_service", { id: 1, body_en: "Detail text." })).isError);

  // Leads, users, audit
  r = await call("list_leads", { status: "all" });
  check("list_leads", !r.isError && Array.isArray(r.data), r.text);
  if (r.data.length) check("mark_lead_handled", !(await call("mark_lead_handled", { id: r.data[0].id })).isError);
  r = await call("list_users");
  check("list_users safe", !r.isError && !/password|salt|totp_secret|totp_pending|hash/i.test(r.text), r.text);
  r = await call("read_audit_log", { limit: 100 });
  check("audit has mcp", !r.isError && r.data.some((e) => e.username === "mcp" && e.action === "create"), r.text.slice(0, 200));

  // Rate limit (60/min per IP)
  let limited = false;
  for (let i = 0; i < 70 && !limited; i++) limited = (await rpc("ping", {})).status === 429;
  check("rate limited", limited);

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
