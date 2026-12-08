/** @jsxImportSource hono/jsx */
// Superadmin: /admin/customers. Sensitive profile fields (VÖEN, phone, address) stay masked until the superadmin presses "Show";
// every reveal is written to the audit log with their name. Marking an email as verified is audited too. 2FA reset is NOT here:
// it goes through a Support ticket after identity checks (stage G).
import type { Context } from "hono";
import type { AppEnv } from "../../env";
import { audit } from "../../models/audit";
import { now } from "../../models/db";
import { Csrf } from "../../views/admin";
import { adminPage, back } from "../../routes/admin/auth";
import { getMfa, mfaEnabled } from "../model/mfa";
import { decryptField } from "../security";
import { subscriptionsReady } from "../commerce/ready";
import { getSubscriptionByAccount, pauseSubscription, resumeSubscription } from "../commerce/subscriptions";
import { money } from "../views/ui";
import { guard, Msg, STATUS_BADGE, usd, when } from "./shared";
import { customerAdmin } from "./routes";

type C = Context<AppEnv>;
const NO = /^[A-Z0-9-]{3,20}$/;
const FIELDS = { tax_id: { col: "tax_id_enc", label: "VÖEN" }, phone: { col: "phone_enc", label: "Phone" }, address: { col: "address_enc", label: "Address" } } as const;
type Field = keyof typeof FIELDS;
const isField = (f: unknown): f is Field => typeof f === "string" && Object.prototype.hasOwnProperty.call(FIELDS, f);
const likeOf = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

customerAdmin.get("/customers", guard, async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 60);
  const type = c.req.query("type") === "company" ? "company" : c.req.query("type") === "individual" ? "individual" : "";
  const where: string[] = ["a.status = 'active'"];
  const args: (string | number)[] = [];
  if (q) {
    where.push("(a.email LIKE ? ESCAPE '\\' OR a.public_no LIKE ? ESCAPE '\\' OR p.full_name LIKE ? ESCAPE '\\' OR p.company_name LIKE ? ESCAPE '\\' OR p.contact_person LIKE ? ESCAPE '\\')");
    args.push(...Array(5).fill(likeOf(q)));
  }
  if (type) { where.push("a.account_type = ?"); args.push(type); }
  const { results } = await c.env.DB
    .prepare(
      `SELECT a.public_no, a.email, a.account_type, a.email_verified_at, a.created_at, p.full_name, p.company_name, p.contact_person
         FROM customer_accounts a LEFT JOIN customer_profiles p ON p.account_id = a.id WHERE ${where.join(" AND ")} ORDER BY a.created_at DESC, a.id DESC LIMIT 100`,
    )
    .bind(...args)
    .all<{ public_no: string; email: string; account_type: string; email_verified_at: number | null; created_at: number; full_name: string; company_name: string; contact_person: string }>();
  return adminPage(c, "Customers", "/admin/customers", (
    <>
      <Msg msg={c.req.query("msg")} />
      <form method="get" action="/admin/customers" class="glass-card admin-form">
        <label class="field"><span>Search</span><input type="search" name="q" value={q} placeholder="Search name, company or email" maxlength={60} /></label>
        <label class="field"><span>Account type</span>
          <select name="type"><option value="">All types</option><option value="individual" selected={type === "individual"}>Individual</option><option value="company" selected={type === "company"}>Company</option></select>
        </label>
        <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Search</button></div>
      </form>
      {results.length === 0 ? <p class="admin-hint">No customers found.</p> : (
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Name</th><th>Email</th><th>Type</th><th>Email verified</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {results.map((r) => (
                <tr>
                  <td>{r.account_type === "company" ? <>{r.company_name} <small>{r.contact_person}</small></> : r.full_name || "—"}</td>
                  <td>{r.email}</td>
                  <td>{r.account_type === "company" ? "Company" : "Individual"}</td>
                  <td>{r.email_verified_at ? "✓ yes" : "✗ no"}</td>
                  <td>{when(r.created_at)}</td>
                  <td><a href={`/admin/customers/${r.public_no}`}>Open</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  ));
});

async function detail(c: C, no: string, opts: { msg?: string; shown?: { field: Field; value: string } } = {}) {
  const db = c.env.DB;
  const a = await db.prepare("SELECT * FROM customer_accounts WHERE public_no = ? AND status = 'active'").bind(no).first<{ id: number; public_no: string; email: string; account_type: string; email_verified_at: number | null; last_login_at: number | null; created_at: number; lang: string }>();
  if (!a) return c.text("Customer not found.", 404);
  const [p, mfa, orders, subReady] = await Promise.all([
    db.prepare("SELECT full_name, company_name, contact_person, country, phone_enc, address_enc, tax_id_enc FROM customer_profiles WHERE account_id = ?").bind(a.id).first<{ full_name: string; company_name: string; contact_person: string; country: string; phone_enc: string; address_enc: string; tax_id_enc: string }>(),
    getMfa(db, a.id),
    db.prepare("SELECT public_no, status, total_cents, paid_cents, seller_name, created_at FROM orders WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT 50").bind(a.id).all<{ public_no: string; status: string; total_cents: number; paid_cents: number; seller_name: string; created_at: number }>(),
    subscriptionsReady(db),
  ]);
  const sub = subReady ? await getSubscriptionByAccount(db, a.id) : null;
  const csrf = c.get("session").csrf;
  const row = (f: Field) => {
    const has = !!(p && p[FIELDS[f].col]);
    const shown = opts.shown?.field === f ? opts.shown.value : null;
    return (
      <>
        <dt>{FIELDS[f].label}</dt>
        <dd>
          {shown != null ? <strong>{shown || "—"}</strong> : has ? "••••••••••" : "—"}
          {has && shown == null ? (
            <form method="post" action={`/admin/customers/${a.public_no}/reveal`} class="inline-form">
              <Csrf token={csrf} /><input type="hidden" name="field" value={f} />
              <button type="submit" class="btn btn-glass btn-sm">Show (audited)</button>
            </form>
          ) : null}
        </dd>
      </>
    );
  };
  const name = a.account_type === "company" ? p?.company_name || a.email : p?.full_name || a.email;
  return adminPage(c, `Customer: ${name}`, "/admin/customers", (
    <>
      <Msg msg={opts.msg} />
      <p><a href="/admin/customers">← All customers</a></p>
      <p class="admin-hint">Sensitive fields are hidden. Pressing “Show” is recorded in the audit log with your name and the time.</p>
      <section class="glass-card admin-form">
        <h2>Profile</h2>
        <dl class="kv">
          <dt>Account</dt><dd>{a.public_no}</dd>
          <dt>Type</dt><dd>{a.account_type === "company" ? "Company" : "Individual"}</dd>
          {a.account_type === "company" ? <><dt>Company</dt><dd>{p?.company_name || "—"}</dd><dt>Contact</dt><dd>{p?.contact_person || "—"}</dd></> : <><dt>Name</dt><dd>{p?.full_name || "—"}</dd></>}
          <dt>Email</dt><dd>{a.email} · {a.email_verified_at ? "✓ verified" : "✗ not verified"}</dd>
          <dt>Country</dt><dd>{p?.country || "—"}</dd>
          {a.account_type === "company" ? row("tax_id") : null}
          {row("phone")}
          {row("address")}
          <dt>Created</dt><dd>{when(a.created_at)}</dd>
        </dl>
        {!a.email_verified_at ? (
          <form method="post" action={`/admin/customers/${a.public_no}/verify-email`} class="inline-form" data-confirm="Mark this email as verified? Use only after checking the person's identity.">
            <Csrf token={csrf} />
            <button type="submit" class="btn btn-glass btn-sm">Mark email as verified</button>
            <small> Use only after checking the person’s identity. Audited.</small>
          </form>
        ) : null}
      </section>
      <section class="glass-card admin-form">
        <h2>Security</h2>
        <dl class="kv">
          <dt>2FA</dt><dd>{mfaEnabled(mfa) ? "on" : "off"}</dd>
          <dt>Last login</dt><dd>{a.last_login_at ? when(a.last_login_at) : "—"}</dd>
        </dl>
        <p class="admin-hint">2FA can be reset only from a Support ticket after identity checks.</p>
      </section>
      {subReady ? (
        <section class="glass-card admin-form">
          <h2>Subscription</h2>
          {sub ? (
            <>
              <dl class="kv">
                <dt>Subscription</dt><dd>{sub.publicNo} · {sub.title}</dd>
                <dt>Amount</dt><dd>{money("en", sub.amountCents, sub.currency)}/month</dd>
                <dt>Status</dt><dd>{sub.status}</dd>
                {sub.status === "active" ? <><dt>Next invoice</dt><dd>{when(sub.nextDueAt)}</dd></> : <><dt>Paused</dt><dd>{sub.pausedAt ? when(sub.pausedAt) : "—"}</dd></>}
              </dl>
              <div class="row-actions">
                {sub.status === "active" ? (
                  <form method="post" action={`/admin/customers/${a.public_no}/subscription/pause`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-glass btn-sm">Pause subscription</button></form>
                ) : (
                  <form method="post" action={`/admin/customers/${a.public_no}/subscription/resume`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-primary btn-sm">Resume subscription</button></form>
                )}
              </div>
            </>
          ) : <p class="admin-hint">No subscription. Start one from "New payment request" with Kind = Monthly.</p>}
        </section>
      ) : null}
      <section class="glass-card admin-form">
        <h2>Orders</h2>
        {orders.results.length === 0 ? <p class="admin-hint">No orders yet.</p> : (
          <table class="admin-table"><thead><tr><th>Order</th><th>Seller</th><th>Status</th><th class="num">Total</th><th class="num">Paid</th><th>Created</th></tr></thead><tbody>
            {orders.results.map((o) => <tr><td><a href={`/admin/orders/${o.public_no}`}>{o.public_no}</a></td><td>{o.seller_name}</td><td>{STATUS_BADGE(o.status)}</td><td class="num">{usd(o.total_cents)}</td><td class="num">{usd(o.paid_cents)}</td><td>{when(o.created_at)}</td></tr>)}
          </tbody></table>
        )}
      </section>
    </>
  ));
}

customerAdmin.get("/customers/:no", guard, async (c) => {
  const no = c.req.param("no");
  if (!NO.test(no)) return c.text("Customer not found.", 404);
  return detail(c, no, { msg: c.req.query("msg") });
});

// Reveal: a POST (never a link), audited BEFORE anything is shown, answered with the page itself (no redirect, no-store).
customerAdmin.post("/customers/:no/reveal", guard, async (c) => {
  const no = c.req.param("no");
  if (!NO.test(no)) return c.text("Customer not found.", 404);
  const form = await c.req.formData();
  const field = form.get("field");
  if (!isField(field)) return back(c, `/admin/customers/${no}`);
  const a = await c.env.DB.prepare("SELECT id, public_no FROM customer_accounts WHERE public_no = ? AND status = 'active'").bind(no).first<{ id: number; public_no: string }>();
  if (!a) return c.text("Customer not found.", 404);
  const p = await c.env.DB.prepare(`SELECT ${FIELDS[field].col} AS v FROM customer_profiles WHERE account_id = ?`).bind(a.id).first<{ v: string }>();
  let value = "";
  if (p?.v) {
    try {
      value = await decryptField(c.env, field, a.public_no, p.v);
    } catch {
      value = "";
    }
  }
  await audit(c.env.DB, c.get("user"), "customer.field_revealed", "customer_account", a.public_no, field);
  return detail(c, no, { msg: "revealed", shown: { field, value } });
});

customerAdmin.post("/customers/:no/subscription/pause", guard, async (c) => {
  const no = c.req.param("no");
  if (!NO.test(no)) return c.text("Customer not found.", 404);
  const a = await c.env.DB.prepare("SELECT id FROM customer_accounts WHERE public_no = ? AND status = 'active'").bind(no).first<{ id: number }>();
  const sub = a && (await subscriptionsReady(c.env.DB)) ? await getSubscriptionByAccount(c.env.DB, a.id) : null;
  if (sub && sub.status === "active") {
    const u = c.get("user");
    await pauseSubscription(c.env, sub, { type: "admin", adminUserId: u.id, adminUsername: u.username });
  }
  return back(c, `/admin/customers/${no}`, "subpaused");
});

customerAdmin.post("/customers/:no/subscription/resume", guard, async (c) => {
  const no = c.req.param("no");
  if (!NO.test(no)) return c.text("Customer not found.", 404);
  const a = await c.env.DB.prepare("SELECT id FROM customer_accounts WHERE public_no = ? AND status = 'active'").bind(no).first<{ id: number }>();
  const sub = a && (await subscriptionsReady(c.env.DB)) ? await getSubscriptionByAccount(c.env.DB, a.id) : null;
  if (sub && sub.status === "paused") {
    const u = c.get("user");
    await resumeSubscription(c.env, sub, u.id, u.username);
  }
  return back(c, `/admin/customers/${no}`, "subresumed");
});

customerAdmin.post("/customers/:no/verify-email", guard, async (c) => {
  const no = c.req.param("no");
  if (!NO.test(no)) return c.text("Customer not found.", 404);
  const u = c.get("user");
  const t = now();
  const res = await c.env.DB.batch([
    c.env.DB.prepare("UPDATE customer_accounts SET email_verified_at = ?1, updated_at = ?1 WHERE public_no = ?2 AND status = 'active' AND email_verified_at IS NULL").bind(t, no),
    c.env.DB
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) SELECT ?, ?, 'customer.email_verified_manually', 'customer_account', ?, '', ?, 'admin' WHERE EXISTS (SELECT 1 FROM customer_accounts WHERE public_no = ? AND email_verified_at = ?)")
      .bind(u.id, u.username, no, t, no, t),
  ]);
  return back(c, `/admin/customers/${no}`, (res[0].meta.changes ?? 0) > 0 ? "verified" : "state");
});
