/** @jsxImportSource hono/jsx */
// Superadmin pages of the customer module (English only): orders, payments, payment requests, notifications.
// Mounted from src/routes/admin/index.ts AFTER the existing admin auth, so the admin session, CSRF token and the "member goes to
// /admin/my" rule all apply first. Every route here additionally needs: CUSTOMER_LIVE, role superadmin, 2FA turned on.
// Members and editors never get further than a 403; there is no customer-facing path to any of this.
import { Hono } from "hono";
import type { AppEnv } from "../../env";
import { randomToken } from "../../lib/crypto";
import { MANUAL_METHODS, isManualMethod, paymentKeyUsed, recordManualPayment } from "../../payments/api";
import { Csrf } from "../../views/admin";
import { adminPage, back, formOf } from "../../routes/admin/auth";
import { adminUnreadCount, listAdminNotifs, markAdminRead } from "../commerce/admin-notify";
import { allocateOldestFirst, dueNow, isPublicNo, parseMoney, plainAmount, type OpenOrder } from "../commerce/money";
import { fmtDate, getOrderAdmin, loadPerson, mailCustomer, personLabelByNo, orderHistory, orderNames, orderTitle, requestFinalPayment, runUnpaidSweep, type OrderView } from "../commerce/orders";
import { announceRequest, createCustomRequest, getReportAdmin, getRequestAdmin, listOpenReportsAdmin, listRequestsAdmin, openReportOf, openReportsOfAccountAdmin, rejectReport, runReportReminders } from "../commerce/payments";
import { guard, guardCollab, guardExt, Msg, STATUS_BADGE, usd, when } from "./shared";
import { CancellationBlock, HandoverBlock, WorkStatusBlock } from "./order-manage";
import { collabBlocks, registerCollabActions, registerFileDownload, registerFormBuilder, registerSupportAdmin } from "./collab";
import { registerOrderActions } from "./order-actions";
import { getHandover, runHandoverReminders } from "../commerce/handover";
import { currentRefund } from "../commerce/workflow";
import { giftsReady, ordersExtReady, subscriptionsReady } from "../commerce/ready";
import { giftsOfOrders } from "../commerce/gifts";
import { registerGiftAdmin } from "./gifts";
import { createSubscription } from "../commerce/subscriptions";
import { money } from "../views/ui";
import { now } from "../../models/db";

export const customerAdmin = new Hono<AppEnv>();

// ---------- orders ----------

interface AdminOrderRow { public_no: string; status: string; total_cents: number; deposit_cents: number; paid_cents: number; seller_name: string; created_at: number; acct_no: string; name: string; reported: number; item: string }

// Customer-facing status groups of the filter (several database states can show as one status).
const STATUS_GROUPS: Record<string, string[]> = {
  deposit: ["pending_payment"], input: ["information_required"], in_progress: ["confirmed", "in_progress", "revision"], review: ["client_review"],
  final: ["final_payment_due"], done: ["completed"], cancelled: ["cancelled"],
};
const GROUP_LABEL: [string, string][] = [["deposit", "Deposit due"], ["input", "Your input needed"], ["in_progress", "In progress"], ["review", "Awaiting your review"], ["final", "Final payment due"], ["done", "Completed"], ["cancelled", "Cancelled"]];
const PAY_FILTERS: [string, string][] = [["deposit_unpaid", "Deposit unpaid"], ["deposit_paid", "Deposit paid"], ["final_unpaid", "Final unpaid"], ["full", "Fully paid"], ["reported", "Payment reported"]];
const dayStart = (v: string | undefined, end = false): number | null => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const ms = Date.parse(`${v}T${end ? "23:59:59" : "00:00:00"}Z`);
  return Number.isFinite(ms) ? ms : null;
};
const likeOf = (q: string) => `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

customerAdmin.get("/orders", guard, async (c) => {
  const f = c.req.query("f");
  const q = (c.req.query("q") ?? "").trim().slice(0, 60);
  const st = c.req.query("status") ?? "";
  const seller = c.req.query("seller") ?? "";
  const pay = c.req.query("pay") ?? "";
  const from = dayStart(c.req.query("from"));
  const to = dayStart(c.req.query("to"), true);
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f === "deposit") where.push("o.status = 'pending_payment'");
  else if (f === "open") where.push("o.status NOT IN ('completed', 'cancelled')");
  else if (f === "done") where.push("o.status IN ('completed', 'cancelled')");
  else if (f === "reported") where.push("EXISTS (SELECT 1 FROM payment_reports r WHERE r.order_id = o.id AND r.status = 'reported')");
  if (q) {
    where.push("(o.public_no LIKE ? ESCAPE '\\' OR a.email LIKE ? ESCAPE '\\' OR p.full_name LIKE ? ESCAPE '\\' OR p.company_name LIKE ? ESCAPE '\\' OR p.contact_person LIKE ? ESCAPE '\\')");
    args.push(...Array(5).fill(likeOf(q)));
  }
  if (STATUS_GROUPS[st]) { where.push(`o.status IN (${STATUS_GROUPS[st].map(() => "?").join(",")})`); args.push(...STATUS_GROUPS[st]); }
  if (seller === "0") where.push("o.seller_user_id IS NULL");
  else if (/^\d{1,9}$/.test(seller)) { where.push("o.seller_user_id = ?"); args.push(Number(seller)); }
  if (pay === "deposit_unpaid") where.push("o.status = 'pending_payment' AND o.paid_cents < o.deposit_cents");
  else if (pay === "deposit_paid") where.push("o.paid_cents >= o.deposit_cents");
  else if (pay === "final_unpaid") where.push("o.status = 'final_payment_due'");
  else if (pay === "full") where.push("o.paid_cents >= o.total_cents");
  else if (pay === "reported") where.push("EXISTS (SELECT 1 FROM payment_reports r WHERE r.order_id = o.id AND r.status = 'reported')");
  if (from != null) { where.push("o.created_at >= ?"); args.push(from); }
  if (to != null) { where.push("o.created_at <= ?"); args.push(to); }
  const [rows, sellers] = await Promise.all([
    c.env.DB
      .prepare(
        `SELECT o.public_no, o.status, o.total_cents, o.deposit_cents, o.paid_cents, o.seller_name, o.created_at, a.public_no AS acct_no,
                COALESCE(NULLIF(p.company_name, ''), NULLIF(p.full_name, ''), a.email) AS name,
                (SELECT COUNT(*) FROM payment_reports r WHERE r.order_id = o.id AND r.status = 'reported') AS reported,
                COALESCE((SELECT json_extract(i.pkg_names, '$.en') FROM order_items i WHERE i.order_id = o.id ORDER BY i.id LIMIT 1), '') AS item
           FROM orders o JOIN customer_accounts a ON a.id = o.account_id LEFT JOIN customer_profiles p ON p.account_id = a.id
          ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY o.created_at DESC, o.id DESC LIMIT 100`,
      )
      .bind(...args)
      .all<AdminOrderRow>(),
    c.env.DB.prepare("SELECT DISTINCT seller_user_id AS id, seller_name AS name FROM orders WHERE seller_user_id IS NOT NULL ORDER BY seller_name").all<{ id: number; name: string }>(),
  ]);
  const results = rows.results;
  const sel = (name: string, cur: string, opts: [string, string][], all: string) => (
    <label class="field"><span>{all}</span>
      <select name={name}><option value="">All</option>{opts.map(([v, l]) => <option value={v} selected={cur === v}>{l}</option>)}</select>
    </label>
  );
  const depositCell = (o: AdminOrderRow) => (o.paid_cents >= o.deposit_cents ? "paid" : `unpaid · ${usd(o.deposit_cents)}`);
  const finalCell = (o: AdminOrderRow) => (o.paid_cents >= o.total_cents ? "paid" : o.status === "final_payment_due" ? `requested · ${usd(o.total_cents - o.paid_cents)}` : "not requested");
  return adminPage(c, "Customer orders", "/admin/orders", (
    <>
      <Msg msg={c.req.query("msg")} />
      <form method="get" action="/admin/orders" class="glass-card admin-form">
        <label class="field"><span>Search</span><input type="search" name="q" value={q} placeholder="Search order no. or customer" maxlength={60} /></label>
        {sel("status", st, GROUP_LABEL, "Status")}
        {sel("seller", seller, [["0", "BrightLoop (owner)"], ...sellers.results.map((s) => [String(s.id), s.name] as [string, string])], "Seller")}
        {sel("pay", pay, PAY_FILTERS, "Payment status")}
        <label class="field"><span>Created from</span><input type="date" name="from" value={c.req.query("from") ?? ""} /></label>
        <label class="field"><span>Created to</span><input type="date" name="to" value={c.req.query("to") ?? ""} /></label>
        <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Filter</button> <a class="btn btn-glass btn-sm" href="/admin/orders">Reset</a></div>
      </form>
      {results.length === 0 ? <p class="admin-hint">No orders here.</p> : (
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Seller</th><th>Status</th><th>Deposit</th><th>Final payment</th><th>Created</th></tr></thead>
            <tbody>
              {results.map((o) => (
                <tr>
                  <td><a href={`/admin/orders/${o.public_no}`}>{o.public_no}</a><br /><small>{o.item} · {usd(o.total_cents)}</small></td>
                  <td>{o.name} <small>{o.acct_no}</small></td>
                  <td>{o.seller_name}</td>
                  <td>{STATUS_BADGE(o.status)}{o.reported ? <> <strong>Payment reported</strong></> : null}</td>
                  <td>{depositCell(o)}</td>
                  <td>{finalCell(o)}</td>
                  <td>{when(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  ));
});

async function openOrdersOf(db: D1Database, accountId: number): Promise<(OpenOrder & { publicNo: string; title: string })[]> {
  const { results } = await db
    .prepare("SELECT id, public_no, created_at, status, total_cents, deposit_cents, paid_cents FROM orders WHERE account_id = ? AND status IN ('pending_payment', 'final_payment_due') ORDER BY created_at, id")
    .bind(accountId)
    .all<{ id: number; public_no: string; created_at: number; status: string; total_cents: number; deposit_cents: number; paid_cents: number }>();
  return results.map((r) => ({ id: r.id, publicNo: r.public_no, title: r.public_no, createdAt: r.created_at, status: r.status, totalCents: r.total_cents, depositCents: r.deposit_cents, paidCents: r.paid_cents }));
}

function parseDay(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const ms = Date.parse(`${raw}T12:00:00Z`);
  if (!Number.isFinite(ms) || ms > now() + 86_400_000 || ms < now() - 5 * 365 * 86_400_000) return null;
  return ms;
}

async function orderPage(c: Parameters<typeof adminPage>[0], order: OrderView, opts: { msg?: string; error?: string; previewRaw?: string } = {}) {
  const db = c.env.DB;
  const csrf = c.get("session").csrf;
  const ext = await ordersExtReady(db);
  const [refund, handover] = ext ? await Promise.all([currentRefund(db, order.id), getHandover(db, order.id)]) : [null, null];
  const [person, history, reports, open, pays] = await Promise.all([
    loadPerson(db, c.env, order.accountId), orderHistory(db, order.id), openReportsOfAccountAdmin(db, order.accountId), openOrdersOf(db, order.accountId),
    db
      .prepare("SELECT p.public_no, p.method, p.amount_cents, p.reference, p.received_at, p.receipt_no, pa.amount_cents AS part, pa.kind FROM payment_allocations pa JOIN payments p ON p.id = pa.payment_id WHERE pa.order_id = ? ORDER BY p.received_at")
      .bind(order.id)
      .all<{ public_no: string; method: string; amount_cents: number; reference: string; received_at: number; receipt_no: string; part: number; kind: string }>(),
  ]);
  const orderReports = reports.filter((r) => r.orderId === order.id);
  // A pending report tied to THIS order (the final/50%-balance flow) must be reconciled onto this order only, never
  // pooled FIFO across the customer's other open orders — mirrors the same restriction in the POST handler below
  // (2026-12 misallocation incident: an unrelated older order silently absorbed a customer's final payment).
  const scopedOpen = orderReports.length > 0 ? open.filter((o) => o.id === order.id) : open;
  const preview = opts.previewRaw != null ? parseMoney(opts.previewRaw) : null;
  const plan = preview != null ? allocateOldestFirst(scopedOpen, preview) : null;
  const due = dueNow(order);
  const key = randomToken(16);
  const collab = await collabBlocks(c, order, { base: `/admin/orders/${order.publicNo}`, filesBase: "/admin/files", role: "admin", csrf });
  const gift = (await giftsReady(db)) ? (await giftsOfOrders(db, [order.id])).get(order.id) ?? null : null;
  const canFinal = ["confirmed", "in_progress", "revision", "client_review"].includes(order.status) && order.cancelRequestedAt == null;
  return adminPage(c, `Order ${order.publicNo}`, "/admin/orders", (
    <>
      <Msg msg={opts.msg} error={opts.error} />
      <p><a href="/admin/orders">← All orders</a></p>
      <section class="glass-card admin-form">
        <h2>{orderTitle(order, "en")} · {STATUS_BADGE(order.status)}</h2>
        <dl class="kv">
          <dt>Customer</dt><dd>{person ? `${person.customer}${person.companyLine}` : "?"} · {person?.email} · {person ? <a href={`/admin/customers/${person.publicNo}`}>{person.publicNo}</a> : null}</dd>
          <dt>Seller</dt><dd>{order.sellerName}{order.sellerUserId ? ` (member #${order.sellerUserId})` : ""}</dd>
          <dt>Items</dt><dd>{orderNames(order, "en")}</dd>
          <dt>Total / deposit / paid</dt><dd>{usd(order.totalCents)} / {usd(order.depositCents)} / {usd(order.paidCents)}</dd>
          <dt>Customer chose to pay up front</dt><dd>{usd(order.intendedCents)}</dd>
          {gift ? <><dt>Gift</dt><dd>{gift.gift.name.en} · {gift.code}{gift.discountCents ? ` · −${usd(gift.discountCents)} already taken off the total` : " · apply the benefit by hand"}</dd></> : null}
          <dt>Ordered</dt><dd>{when(order.createdAt)}{order.startNow ? " · asked to start immediately" : ""}</dd>
        </dl>
      </section>

      {orderReports.length ? (
        <section class="glass-card admin-form">
          <h2>Reported payments (not paid until you record them)</h2>
          {orderReports.map((r) => (
            <div class="row-actions">
              <span><strong>{r.publicNo}</strong> · {usd(r.amountCents)} · {when(r.createdAt)} · ref {r.reference || "—"}</span>
              <form method="post" action={`/admin/reports/${r.publicNo}/reject`} class="inline-form">
                <Csrf token={csrf} />
                <input type="hidden" name="order" value={order.publicNo} />
                <input type="text" name="reason" placeholder="Reason (shown to the customer)" required minlength={3} maxlength={300} />
                <button type="submit" class="btn btn-glass btn-sm">Reject</button>
              </form>
            </div>
          ))}
        </section>
      ) : null}

      {open.length ? (
        <section class="glass-card admin-form">
          <h2>Record a manual payment</h2>
          <p class="admin-hint">{orderReports.length ? "This reconciles the reported payment above — the amount goes to this order only, not the customer's other open orders." : "One payment is split over this customer's open orders, oldest first, each in full."} {due ? `This order now owes ${usd(due.cents)}.` : ""}</p>
          <form method="get" action={`/admin/orders/${order.publicNo}`} class="inline-form">
            <label class="field"><span>Amount (USD)</span><input type="text" name="amount" inputmode="decimal" value={opts.previewRaw ?? (due ? plainAmount(due.cents) : "")} required /></label>
            <button type="submit" class="btn btn-glass btn-sm">Preview allocation</button>
          </form>
          {opts.previewRaw != null ? (
            plan ? (
              <>
                <table class="admin-table"><thead><tr><th>Order</th><th>Kind</th><th class="num">Amount</th></tr></thead><tbody>
                  {plan.map((p) => <tr><td>{open.find((o) => o.id === p.orderId)?.publicNo}</td><td>{p.kind}</td><td class="num">{usd(p.amountCents)}</td></tr>)}
                </tbody></table>
                <form method="post" action={`/admin/orders/${order.publicNo}/payment`} class="admin-form">
                  <Csrf token={csrf} />
                  <input type="hidden" name="key" value={key} />
                  <input type="hidden" name="amount" value={plainAmount(preview!)} />
                  {orderReports[0] ? <input type="hidden" name="report" value={orderReports[0].publicNo} /> : null}
                  <label class="field"><span>Method</span><select name="method">{MANUAL_METHODS.map((m) => <option value={m}>{m.replace("_", " ")}</option>)}</select></label>
                  <label class="field"><span>Reference</span><input type="text" name="reference" maxlength={80} /></label>
                  <label class="field"><span>Date received</span><input type="date" name="date" value={new Date().toISOString().slice(0, 10)} required /></label>
                  <div class="form-actions"><button type="submit" class="btn btn-primary">Record payment of {usd(preview!)}</button></div>
                </form>
              </>
            ) : <p class="admin-notice admin-notice--error" role="alert">That amount cannot be allocated: it is more than the open orders can take.</p>
          ) : null}
        </section>
      ) : null}

      <section class="glass-card admin-form">
        <h2>Actions</h2>
        <div class="row-actions">
          {order.status === "pending_payment" ? (
            <form method="post" action={`/admin/orders/${order.publicNo}/deposit-email`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-glass btn-sm">Email deposit details to customer</button></form>
          ) : null}
          {canFinal ? (
            <form method="post" action={`/admin/orders/${order.publicNo}/final`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-primary btn-sm">Work is ready: request final payment</button></form>
          ) : null}
        </div>
      </section>

      {ext ? (
        <>
          <WorkStatusBlock order={order} csrf={csrf} base={`/admin/orders/${order.publicNo}`} role="admin" canFinal={false} />
          <CancellationBlock order={order} csrf={csrf} base={`/admin/orders/${order.publicNo}`} role="admin" refund={refund} openReport={orderReports.length > 0} />
          <HandoverBlock order={order} csrf={csrf} base={`/admin/orders/${order.publicNo}`} role="admin" handover={handover} />
        </>
      ) : null}

      {collab}

      <section class="glass-card admin-form">
        <h2>Payments on this order</h2>
        {pays.results.length === 0 ? <p class="admin-hint">None yet.</p> : (
          <table class="admin-table"><thead><tr><th>Payment</th><th>Date</th><th>Method</th><th>Kind</th><th class="num">Applied</th><th>Receipt</th></tr></thead><tbody>
            {pays.results.map((p) => <tr><td>{p.public_no}</td><td>{when(p.received_at)}</td><td>{p.method}</td><td>{p.kind}</td><td class="num">{usd(p.part)}</td><td>{p.receipt_no}</td></tr>)}
          </tbody></table>
        )}
      </section>
      <section class="glass-card admin-form">
        <h2>Status history</h2>
        <ul>{history.map((h) => <li>{when(h.createdAt)} · {h.status} · {h.actorType} {h.actorLabel}</li>)}</ul>
      </section>
    </>
  ), opts.error ? 422 : 200);
}

customerAdmin.get("/orders/:no", guard, async (c) => {
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
  if (!order) return c.text("Order not found.", 404);
  return orderPage(c, order, { msg: c.req.query("msg"), previewRaw: c.req.query("amount") });
});

customerAdmin.post("/orders/:no/payment", guard, async (c) => {
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
  if (!order) return c.text("Order not found.", 404);
  const form = await formOf(c);
  const method = String(form.get("method") ?? "");
  const amount = parseMoney(String(form.get("amount") ?? ""));
  const received = parseDay(form.get("date"));
  const key = String(form.get("key") ?? "");
  const reference = String(form.get("reference") ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
  const reportNo = String(form.get("report") ?? "");
  // A form for a reported payment never comes back with a ready "Record" button: if the report was settled meanwhile, a
  // fresh preview is no longer limited to that order, and one click would record money that never arrived.
  const fail = (error: string) => orderPage(c, order, { error, previewRaw: reportNo ? undefined : String(form.get("amount") ?? "") });
  if (!isManualMethod(method) || amount == null || received == null) return fail("Check the method, amount and date.");
  // A repeated submit: the first one already settled the orders, so they no longer take an allocation. Answer "duplicate".
  if (await paymentKeyUsed(c.env.DB, order.accountId, key)) return back(c, `/admin/orders/${order.publicNo}`, "duplicate");
  let open = await openOrdersOf(c.env.DB, order.accountId);
  let reportId: number | null = null;
  let requestId: number | null = null;
  if (reportNo) {
    const r = await getReportAdmin(c.env.DB, reportNo);
    // The form was opened while this report was waiting. If it has been recorded or rejected since (another tab), stop:
    // carrying on would split the money over the customer's other open orders as a payment that never happened.
    if (!r || r.accountId !== order.accountId || r.status !== "reported") {
      // A double click: the first of the two identical submits may have recorded it a moment ago.
      if (await paymentKeyUsed(c.env.DB, order.accountId, key)) return back(c, `/admin/orders/${order.publicNo}`, "duplicate");
      return fail("That reported payment is no longer waiting: it was already recorded or rejected. Nothing was recorded now.");
    }
    reportId = r.id;
    requestId = r.requestId;
    // A report tied to a specific order (the final/50%-balance flow) must land on THAT order, never pooled FIFO
    // across the customer's other open orders (2026-12 misallocation incident: the report looked resolved while
    // an unrelated older order silently absorbed the actual payment).
    if (r.orderId != null) open = open.filter((o) => o.id === r.orderId);
  }
  const plan = allocateOldestFirst(open, amount);
  if (!plan) return fail("That amount cannot be allocated to the customer's open orders.");
  const u = c.get("user");
  const res = await recordManualPayment(c.env, {
    accountId: order.accountId, adminUserId: u.id, adminUsername: u.username, method, amountCents: amount, currency: "USD", reference, receivedAt: received, allocations: plan, reportId, requestId, idempotencyKey: key,
  }, c);
  if (!res.ok) return fail(res.error === "conflict" ? "The order changed in the meantime. Reload and try again." : "The payment could not be recorded.");
  return back(c, `/admin/orders/${order.publicNo}`, res.duplicate ? "duplicate" : "paid");
});

customerAdmin.post("/reports/:no/reject", guard, async (c) => {
  const form = await formOf(c);
  const report = await getReportAdmin(c.env.DB, c.req.param("no"));
  const orderNo = String(form.get("order") ?? "");
  const dest = isPublicNo("ORD", orderNo) ? `/admin/orders/${orderNo}` : "/admin/orders";
  if (!report || report.status !== "reported") return back(c, dest);
  const reason = String(form.get("reason") ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim();
  if (reason.length < 3 || reason.length > 300) return back(c, dest);
  const u = c.get("user");
  await rejectReport(c.env, report, reason, u.id, u.username);
  return back(c, dest, "rejected");
});

customerAdmin.post("/orders/:no/final", guard, async (c) => {
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
  if (!order) return c.text("Order not found.", 404);
  const u = c.get("user");
  const res = await requestFinalPayment(c, c.env, order, u.id, u.username);
  return back(c, `/admin/orders/${order.publicNo}`, res.ok ? "final" : undefined); // a repeated click changes nothing
});

customerAdmin.post("/orders/:no/deposit-email", guard, async (c) => {
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
  if (!order) return c.text("Order not found.", 404);
  const person = await loadPerson(c.env.DB, c.env, order.accountId);
  const due = dueNow(order);
  if (person && due && order.status === "pending_payment") {
    mailCustomer(c, c.env, person, "depositDue", { order: order.publicNo, service: orderNames(order, person.lang), deposit: money(person.lang, due.cents, order.currency), link: `/account/payments/order/${order.publicNo}` });
    const u = c.get("user");
    await c.env.DB.prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'order.deposit_email', 'order', ?, '', ?, 'admin')").bind(u.id, u.username, order.publicNo, now()).run();
  }
  return back(c, `/admin/orders/${order.publicNo}`, "mailed");
});

customerAdmin.post("/orders/sweep", guard, async (c) => {
  await runUnpaidSweep(c.env, c);
  await runReportReminders(c.env, c);
  await runHandoverReminders(c.env, c);
  return back(c, "/admin/payments", "swept");
});

// ---------- payments ----------

customerAdmin.get("/payments", guard, async (c) => {
  const db = c.env.DB;
  const csrf = c.get("session").csrf;
  const [reports, rows] = await Promise.all([
    listOpenReportsAdmin(db),
    db
      .prepare("SELECT p.public_no, p.provider, p.method, p.amount_cents, p.received_at, p.receipt_no, p.reference, a.public_no AS acct FROM payments p JOIN customer_accounts a ON a.id = p.account_id ORDER BY p.received_at DESC, p.id DESC LIMIT 100")
      .all<{ public_no: string; provider: string; method: string; amount_cents: number; received_at: number; receipt_no: string; reference: string; acct: string }>(),
  ]);
  return adminPage(c, "Payments", "/admin/payments", (
    <>
      <Msg msg={c.req.query("msg")} />
      <section class="glass-card admin-form">
        <h2>Reported by customers, waiting for you</h2>
        {reports.length === 0 ? <p class="admin-hint">Nothing waiting.</p> : (
          <table class="admin-table"><thead><tr><th>Report</th><th>Customer</th><th>For</th><th class="num">Amount</th><th>Reference</th><th>Reported</th></tr></thead><tbody>
            {reports.map((r) => (
              <tr>
                <td>{r.publicNo}</td><td>{r.customer}</td>
                <td>{r.orderNo ? <a href={`/admin/orders/${r.orderNo}`}>{r.orderNo}</a> : r.requestNo ? <a href={`/admin/payment-requests/${r.requestNo}`}>{r.requestNo}</a> : ""}</td>
                <td class="num">{usd(r.amountCents)}</td><td>{r.reference || "—"}</td><td>{when(r.createdAt)}</td>
              </tr>
            ))}
          </tbody></table>
        )}
        <form method="post" action="/admin/orders/sweep" class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-glass btn-sm">Run unpaid-order sweep now</button></form>
      </section>
      <section class="glass-card admin-form">
        <h2>Recorded payments</h2>
        {rows.results.length === 0 ? <p class="admin-hint">None yet.</p> : (
          <table class="admin-table"><thead><tr><th>Payment</th><th>Customer</th><th>Date</th><th>Provider</th><th>Method</th><th class="num">Amount</th><th>Receipt</th><th>Reference</th></tr></thead><tbody>
            {rows.results.map((p) => <tr><td>{p.public_no}</td><td>{p.acct}</td><td>{when(p.received_at)}</td><td>{p.provider}</td><td>{p.method}</td><td class="num">{usd(p.amount_cents)}</td><td>{p.receipt_no}</td><td>{p.reference || "—"}</td></tr>)}
          </tbody></table>
        )}
      </section>
    </>
  ));
});

// ---------- payment requests ----------

customerAdmin.get("/payment-requests", guard, async (c) => {
  const rows = await listRequestsAdmin(c.env.DB);
  return adminPage(c, "Payment requests", "/admin/payment-requests", (
    <>
      <Msg msg={c.req.query("msg")} />
      <p><a class="btn btn-primary btn-sm" href="/admin/payment-requests/new">New payment request</a></p>
      {rows.length === 0 ? <p class="admin-hint">No payment requests yet.</p> : (
        <table class="admin-table"><thead><tr><th>Request</th><th>Customer</th><th>Title</th><th class="num">Amount</th><th>Status</th><th>Due</th></tr></thead><tbody>
          {rows.map((r) => <tr><td><a href={`/admin/payment-requests/${r.publicNo}`}>{r.publicNo}</a></td><td>{r.customer}</td><td>{r.title}</td><td class="num">{usd(r.amountCents)}</td><td>{r.status}</td><td>{r.dueAt ? when(r.dueAt) : "—"}</td></tr>)}
        </tbody></table>
      )}
    </>
  ));
});

function RequestForm({ csrf, error, v, subReady }: { csrf: string; error?: string; v?: Record<string, string>; subReady: boolean }) {
  const kind = v?.kind === "monthly" ? "monthly" : "custom";
  return (
    <form method="post" action="/admin/payment-requests" class="glass-card admin-form">
      <Msg error={error} />
      <Csrf token={csrf} />
      <label class="field"><span>Customer email</span><input type="email" name="email" value={v?.email ?? ""} required maxlength={200} /></label>
      {subReady ? (
        <label class="field">
          <span>Kind</span>
          <select name="kind">
            <option value="custom" selected={kind === "custom"}>Custom (one-off)</option>
            <option value="monthly" selected={kind === "monthly"}>Monthly (starts a recurring subscription)</option>
          </select>
        </label>
      ) : null}
      <label class="field"><span>Title (the customer sees it)</span><input type="text" name="title" value={v?.title ?? ""} required maxlength={160} /></label>
      <label class="field"><span>Note (optional)</span><textarea name="note" rows={3} maxlength={600}>{v?.note ?? ""}</textarea></label>
      <label class="field"><span>Amount (USD, VAT included)</span><input type="text" name="amount" inputmode="decimal" value={v?.amount ?? ""} required /></label>
      <label class="field"><span>Due date (optional, ignored for Monthly)</span><input type="date" name="due" value={v?.due ?? ""} /></label>
      <label class="field"><span>Order number (optional, ignored for Monthly)</span><input type="text" name="order" value={v?.order ?? ""} maxlength={12} placeholder="ORD-XXXXXX" /></label>
      <div class="form-actions">
        <button type="submit" name="send" value="1" class="btn btn-primary">Create and send</button>
        <button type="submit" name="send" value="0" class="btn btn-glass">Save as draft (Custom only)</button>
      </div>
    </form>
  );
}

customerAdmin.get("/payment-requests/new", guard, async (c) => adminPage(c, "New payment request", "/admin/payment-requests", <RequestForm csrf={c.get("session").csrf} subReady={await subscriptionsReady(c.env.DB)} />));

customerAdmin.post("/payment-requests", guard, async (c) => {
  const form = await formOf(c);
  const f = (k: string, max: number) => String(form.get(k) ?? "").replace(/[\u0000-\u0008\u000b-\u001f<>]/g, "").trim().slice(0, max);
  const subReady = await subscriptionsReady(c.env.DB);
  const kind = subReady && form.get("kind") === "monthly" ? "monthly" : "custom";
  const v = { email: f("email", 200), title: f("title", 160), note: f("note", 600), amount: f("amount", 20), due: f("due", 10), order: f("order", 12), kind };
  const csrf = c.get("session").csrf;
  const bad = (error: string) => adminPage(c, "New payment request", "/admin/payment-requests", <RequestForm csrf={csrf} error={error} v={v} subReady={subReady} />, 422);
  const acct = await c.env.DB.prepare("SELECT id FROM customer_accounts WHERE email = ? AND status = 'active'").bind(v.email).first<{ id: number }>();
  const amount = parseMoney(v.amount);
  if (!acct) return bad("No active customer account has that email.");
  if (v.title.length < 3 || amount == null) return bad("Enter a title and a valid amount.");
  const u = c.get("user");
  if (kind === "monthly") {
    await createSubscription(c, c.env, { accountId: acct.id, title: v.title, note: v.note, amountCents: amount, adminUserId: u.id, adminUsername: u.username });
    const acctNo = await c.env.DB.prepare("SELECT public_no FROM customer_accounts WHERE id = ?").bind(acct.id).first<{ public_no: string }>();
    return back(c, `/admin/customers/${acctNo?.public_no ?? ""}`, "submonthly");
  }
  let dueAt: number | null = null;
  if (v.due) {
    dueAt = Date.parse(`${v.due}T23:59:00Z`);
    if (!Number.isFinite(dueAt) || dueAt < now() - 86_400_000) return bad("The due date is not valid.");
  }
  let orderId: number | null = null;
  if (v.order) {
    const o = isPublicNo("ORD", v.order) ? await getOrderAdmin(c.env.DB, v.order) : null;
    if (!o || o.accountId !== acct.id) return bad("That order does not belong to this customer.");
    orderId = o.id;
  }
  const no = await createCustomRequest(c, c.env, { accountId: acct.id, title: v.title, note: v.note, amountCents: amount, dueAt, orderId, send: String(form.get("send")) === "1", adminUserId: u.id, adminUsername: u.username });
  return back(c, `/admin/payment-requests/${no}`, "saved");
});

customerAdmin.get("/payment-requests/:no", guard, async (c) => {
  const no = c.req.param("no");
  const r = isPublicNo("REQ", no) ? await getRequestAdmin(c.env.DB, no) : null;
  if (!r) return c.text("Request not found.", 404);
  const csrf = c.get("session").csrf;
  const person = await loadPerson(c.env.DB, c.env, r.accountId);
  const open = r.status === "sent" || r.status === "viewed";
  return adminPage(c, `Payment request ${r.publicNo}`, "/admin/payment-requests", (
    <>
      <Msg msg={c.req.query("msg")} error={c.req.query("err") ? "The payment could not be recorded." : undefined} />
      <p><a href="/admin/payment-requests">← All requests</a></p>
      <section class="glass-card admin-form">
        <h2>{r.title}</h2>
        <dl class="kv">
          <dt>Customer</dt><dd>{person ? `${person.customer}${person.companyLine}` : "?"} · {person?.email}</dd>
          <dt>Amount</dt><dd>{usd(r.amountCents)}</dd><dt>Status</dt><dd>{r.status}</dd><dt>Kind</dt><dd>{r.kind}</dd>
          <dt>Due</dt><dd>{r.dueAt ? fmtDate("en", r.dueAt) : "—"}</dd>
          {r.note ? <><dt>Note</dt><dd>{r.note}</dd></> : null}
        </dl>
        <div class="row-actions">
          {r.status === "draft" ? <form method="post" action={`/admin/payment-requests/${r.publicNo}/send`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-primary btn-sm">Send to customer</button></form> : null}
          {r.status === "draft" || open ? <form method="post" action={`/admin/payment-requests/${r.publicNo}/cancel`} class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-glass btn-sm">Cancel request</button></form> : null}
        </div>
      </section>
      {open && (r.kind === "custom" || r.kind === "monthly") ? (
        <form method="post" action={`/admin/payment-requests/${r.publicNo}/record`} class="glass-card admin-form">
          <h2>Record the payment for this request</h2>
          <Csrf token={csrf} />
          <input type="hidden" name="key" value={randomToken(16)} />
          <label class="field"><span>Method</span><select name="method">{MANUAL_METHODS.map((m) => <option value={m}>{m.replace("_", " ")}</option>)}</select></label>
          <label class="field"><span>Reference</span><input type="text" name="reference" maxlength={80} /></label>
          <label class="field"><span>Date received</span><input type="date" name="date" value={new Date().toISOString().slice(0, 10)} required /></label>
          <div class="form-actions"><button type="submit" class="btn btn-primary">Record payment of {usd(r.amountCents)}</button></div>
        </form>
      ) : open ? <p class="admin-hint">A final-payment request is paid by recording the payment on its order.</p> : null}
    </>
  ));
});

customerAdmin.post("/payment-requests/:no/send", guard, async (c) => {
  const r = isPublicNo("REQ", c.req.param("no")) ? await getRequestAdmin(c.env.DB, c.req.param("no")) : null;
  if (!r) return c.text("Request not found.", 404);
  const res = await c.env.DB.prepare("UPDATE payment_requests SET status = 'sent', sent_at = ? WHERE id = ? AND status = 'draft'").bind(now(), r.id).run();
  if ((res.meta.changes ?? 0) > 0) await announceRequest(c, c.env, r.accountId, r.publicNo);
  return back(c, `/admin/payment-requests/${r.publicNo}`, "sent");
});

customerAdmin.post("/payment-requests/:no/cancel", guard, async (c) => {
  const r = isPublicNo("REQ", c.req.param("no")) ? await getRequestAdmin(c.env.DB, c.req.param("no")) : null;
  if (!r) return c.text("Request not found.", 404);
  await c.env.DB.prepare("UPDATE payment_requests SET status = 'cancelled' WHERE id = ? AND status IN ('draft', 'sent', 'viewed') AND kind = 'custom'").bind(r.id).run();
  return back(c, `/admin/payment-requests/${r.publicNo}`, "cancelled");
});

customerAdmin.post("/payment-requests/:no/record", guard, async (c) => {
  const r = isPublicNo("REQ", c.req.param("no")) ? await getRequestAdmin(c.env.DB, c.req.param("no")) : null;
  if (!r) return c.text("Request not found.", 404);
  const form = await formOf(c);
  const method = String(form.get("method") ?? "");
  const received = parseDay(form.get("date"));
  const dest = `/admin/payment-requests/${r.publicNo}`;
  if (!isManualMethod(method) || received == null || !["sent", "viewed"].includes(r.status) || (r.kind !== "custom" && r.kind !== "monthly")) return back(c, dest, undefined);
  const u = c.get("user");
  // If the customer reported this payment, recording it settles that report too; otherwise it stays "waiting".
  const report = await openReportOf(c.env.DB, r.accountId, { requestId: r.id });
  const res = await recordManualPayment(c.env, {
    accountId: r.accountId, adminUserId: u.id, adminUsername: u.username, method, amountCents: r.amountCents, currency: r.currency,
    reference: String(form.get("reference") ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80), receivedAt: received, allocations: [], requestId: r.id, reportId: report?.id ?? null, idempotencyKey: String(form.get("key") ?? ""),
  }, c);
  if (!res.ok) return c.redirect(`${dest}?err=1`, 303);
  return back(c, dest, res.duplicate ? "duplicate" : "paid");
});

// ---------- notifications ----------

function describe(kind: string, p: Record<string, string | number>, names: Map<string, string>): string {
  const who = names.get(String(p.acct ?? "")) || "Deleted account";
  const amt = typeof p.amountCents === "number" ? usd(p.amountCents) : "";
  const at = typeof p.when === "number" ? when(p.when) : "";
  switch (kind) {
    case "order.new": return `New order from ${who}: ${p.orders}`;
    case "chat.new": return `New chat message from ${who} on ${p.orders}`;
    case "form.submitted": return `${who} submitted a form on ${p.orders}`;
    case "support.new": return `New support ticket ${p.ticket} from ${who}`;
    case "support.reply": return `${who} replied on support ticket ${p.ticket}`;
    case "payment.reported": return `Payment reported by ${who} on ${at}: ${amt} for ${p.orders} · ${p.method} · ref ${p.reference} · awaiting your confirmation`;
    case "payment.reminder": return `Reminder: payment reported by ${who} on ${at} is still unconfirmed (${amt} for ${p.orders}, ref ${p.reference})`;
    case "order.cancel_requested": return `${who} asked to cancel ${p.orders}: propose a refund or reject`;
    case "refund.agreed": return `${who} agreed to a refund of ${amt} for ${p.orders} on ${at}: record it`;
    case "handover.confirmed": return `${who} confirmed access for ${p.orders} on ${at}: you can delete BrightLoop's managing user`;
    case "handover.stalled": return `Handover of ${p.orders} (${who}) is still not confirmed 30 days after the link`;
    case "orders.reassigned": return `A member was deactivated: ${p.orders} moved to you`;
    case "payment.confirmed": return `Payment recorded: ${who} paid ${amt} for ${p.orders} on ${at} · receipt ${p.reference}`;
    case "subscription.auto_paused": return `${who}'s monthly subscription was paused after 3 unpaid reminders`;
    default: return kind;
  }
}

customerAdmin.get("/notifications", guard, async (c) => {
  const items = await listAdminNotifs(c.env.DB, false, 100);
  // Names are looked up now (never stored in the notification); a deleted account shows as "Deleted account".
  const names = new Map<string, string>();
  for (const a of new Set(items.map((n) => String(n.params.acct ?? "")).filter(Boolean))) names.set(a, await personLabelByNo(c.env.DB, c.env, a));
  const csrf = c.get("session").csrf;
  return adminPage(c, "Notifications", "/admin/notifications", (
    <>
      <form method="post" action="/admin/notifications/read" class="inline-form"><Csrf token={csrf} /><button type="submit" class="btn btn-glass btn-sm">Mark all as read</button></form>
      {items.length === 0 ? <p class="admin-hint">Nothing yet.</p> : (
        <ul>
          {items.map((n) => (
            <li>{n.read ? null : <strong>● </strong>}
              <span>{describe(n.kind, n.params, names)}<small> · {when(n.createdAt)}</small></span>
              <span class="row-actions">
                {n.link ? <a class="btn btn-glass btn-sm" href={n.link}>Open</a> : null}
                {n.read ? null : <form method="post" action="/admin/notifications/read" class="inline-form"><Csrf token={csrf} /><input type="hidden" name="id" value={n.id} /><button type="submit" class="btn btn-glass btn-sm">Mark read</button></form>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  ));
});

customerAdmin.post("/notifications/read", guard, async (c) => {
  const form = await formOf(c);
  const id = String(form.get("id") ?? "");
  await markAdminRead(c.env.DB, /^\d{1,9}$/.test(id) ? Number(id) : null);
  return back(c, "/admin/notifications");
});

registerOrderActions(customerAdmin, { prefix: "/orders/:no", guard: guardExt, role: "admin", page: (no) => `/admin/orders/${no}` });

export { adminUnreadCount, orderTitle };

registerGiftAdmin(customerAdmin, guard);

// Stage G: chat posting, form review, file downloads, form builder and Support (all need migration 0014).
registerCollabActions(customerAdmin, { prefix: "/orders/:no", guard: guardCollab, role: "admin", page: (no) => `/admin/orders/${no}`, filesBase: "/admin/files" });
registerFileDownload(customerAdmin, { path: "/files", guard: guardCollab, role: "admin" });
registerFormBuilder(customerAdmin, { prefix: "/forms", guard: guardCollab, role: "admin", base: "/admin/forms" });
registerSupportAdmin(customerAdmin, guardCollab);
