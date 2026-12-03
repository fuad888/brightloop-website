/** @jsxImportSource hono/jsx */
// Member panel of the customer module: /admin/my/orders, /admin/my/payouts. A member sees ONLY orders whose seller_user_id is
// their own id (anything else is a 404), the customer's short name, the work status and "paid / pending" words: never an
// amount paid by card or bank, a receipt, a payment method or another order of the customer. Payouts: own data only.
import { Hono } from "hono";
import type { AppEnv } from "../../env";
import { adminPage } from "../../routes/admin/auth";
import { getHandover } from "../commerce/handover";
import { isPublicNo } from "../commerce/money";
import { displayNameOf, getProfile } from "../model/accounts";
import { findById } from "../model/accounts";
import { getOrderAdmin, orderHistory, orderTitle, type OrderView } from "../commerce/orders";
import { payoutOrders, summarize } from "../commerce/payouts";
import { currentRefund } from "../commerce/workflow";
import { CancellationBlock, HandoverBlock, WorkStatusBlock } from "./order-manage";
import { registerOrderActions } from "./order-actions";
import { collabBlocks, registerCollabActions, registerFileDownload, registerFormBuilder } from "./collab";
import { staffUnread } from "../collab/chat";
import { collabReady } from "../commerce/ready";
import { memberCollabGuard, memberGuard, Msg, STATUS_BADGE, STATUS_LABEL, usd, when } from "./shared";

export const memberOrders = new Hono<AppEnv>();

/** "Aysel M." for individuals, the contact person's short name for companies. */
async function shortName(db: D1Database, accountId: number): Promise<{ name: string; company: boolean }> {
  const a = await findById(db, accountId);
  if (!a) return { name: "Deleted account", company: false };
  const p = await getProfile(db, accountId);
  const parts = displayNameOf(a, p).trim().split(/\s+/);
  const name = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  return { name, company: a.account_type === "company" };
}

const depositWord = (o: OrderView) => (o.paidCents >= o.depositCents ? "paid" : "pending");
const finalWord = (o: OrderView) => (o.paidCents >= o.totalCents ? "paid" : o.status === "final_payment_due" ? "requested" : "not requested");

memberOrders.get("/my/orders", memberGuard, async (c) => {
  const me = c.get("user").id;
  const st = c.req.query("status") ?? "";
  const { results } = await c.env.DB
    .prepare("SELECT public_no, account_id, status, total_cents, paid_cents, deposit_cents, created_at FROM orders WHERE seller_user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100")
    .bind(me)
    .all<{ public_no: string; account_id: number; status: string; total_cents: number; paid_cents: number; deposit_cents: number; created_at: number }>();
  const shown = results.filter((r) => !st || r.status === st);
  const names = new Map<number, string>();
  for (const id of new Set(shown.map((r) => r.account_id))) names.set(id, (await shortName(c.env.DB, id)).name);
  const unread = (await collabReady(c.env.DB)) ? await staffUnread(c.env.DB, me) : new Map<string, number>();
  const titles = new Map<string, string>();
  for (const r of shown) {
    const o = await getOrderAdmin(c.env.DB, r.public_no);
    if (o) titles.set(r.public_no, orderTitle(o, "en"));
  }
  return adminPage(c, "My orders", "/admin/my/orders", (
    <>
      <p class="admin-hint">You see only orders for your own services.</p>
      <form method="get" action="/admin/my/orders" class="inline-form">
        <label class="field"><span>Status</span>
          <select name="status"><option value="">All statuses</option>{Object.entries(STATUS_LABEL).map(([k, l]) => <option value={k} selected={st === k}>{l}</option>)}</select>
        </label>
        <button type="submit" class="btn btn-primary btn-sm">Filter</button>
      </form>
      {shown.length === 0 ? <p class="admin-hint">No orders yet.</p> : (
        <div class="table-scroll">
          <table class="admin-table">
            <thead><tr><th>Order</th><th>Customer</th><th class="num">Amount</th><th>Payment</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr>
                  <td>{r.public_no}{unread.get(r.public_no) ? <span class="nav-badge" title="Unread customer messages">{unread.get(r.public_no)}</span> : null}<br /><small>{titles.get(r.public_no)}</small></td><td>{names.get(r.account_id)}</td><td class="num">{usd(r.total_cents)}</td>
                  <td>{r.paid_cents >= r.deposit_cents ? "deposit paid" : "pending"}</td><td>{STATUS_BADGE(r.status)}</td>
                  <td><a href={`/admin/my/orders/${r.public_no}`}>Open</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  ));
});

memberOrders.get("/my/orders/:no", memberGuard, async (c) => {
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
  // Another member's order, an owner order, an unknown number: all the same plain 404.
  if (!order || order.sellerUserId !== c.get("user").id) return c.text("Order not found.", 404);
  const db = c.env.DB;
  const csrf = c.get("session").csrf;
  const base = `/admin/my/orders/${order.publicNo}`;
  const [who, history, refund, handover] = await Promise.all([shortName(db, order.accountId), orderHistory(db, order.id), currentRefund(db, order.id), getHandover(db, order.id)]);
  const mine = (await payoutOrders(db, c.get("user").id)).find((r) => r.orderId === order.id);
  const collab = await collabBlocks(c, order, { base, filesBase: "/admin/my/files", role: "seller", csrf });
  return adminPage(c, `My order ${order.publicNo}`, "/admin/my/orders", (
    <>
      <Msg msg={c.req.query("msg")} />
      <p><a href="/admin/my/orders">← My orders</a></p>
      <p class="admin-hint">You can see only your own orders. Payment and card details are not shown to members.</p>
      <section class="glass-card admin-form">
        <h2>{orderTitle(order, "en")} · {STATUS_BADGE(order.status)}</h2>
        <dl class="kv">
          <dt>Customer</dt><dd>{who.name} · {who.company ? "Company account" : "Individual account"}</dd>
          <dt>Order amount</dt><dd>{usd(order.totalCents)} · Deposit: {depositWord(order)} · Final: {finalWord(order)}</dd>
          <dt>Ordered</dt><dd>{when(order.createdAt)}</dd>
        </dl>
        {order.cancelRequestedAt != null && order.status !== "cancelled" ? <p><strong>The customer asked to cancel this order.</strong> Propose a refund below, based on the work done.</p> : null}
      </section>
      <WorkStatusBlock order={order} csrf={csrf} base={base} role="seller" canFinal={order.cancelRequestedAt == null} />
      <CancellationBlock order={order} csrf={csrf} base={base} role="seller" refund={refund} />
      <HandoverBlock order={order} csrf={csrf} base={base} role="seller" handover={handover} />
      {collab}
      {mine ? (
        <section class="glass-card admin-form">
          <h2>Your share of this order</h2>
          <dl class="kv"><dt>Collected from the customer</dt><dd>{usd(mine.netCents)}</dd><dt>Your share ({100 - mine.basisPoints / 100}%)</dt><dd>{usd(mine.shareCents)}</dd><dt>Paid out to you</dt><dd>{usd(mine.paidCents)}</dd></dl>
        </section>
      ) : null}
      <section class="glass-card admin-form">
        <h2>Status history</h2>
        <ul>{history.map((h) => <li>{when(h.createdAt)} · {STATUS_LABEL[h.status] ?? h.status}</li>)}</ul>
      </section>
    </>
  ));
});

registerOrderActions(memberOrders, { prefix: "/my/orders/:no", guard: memberGuard, role: "seller", page: (no) => `/admin/my/orders/${no}` });
// Stage G: chat, form review, forms and files of the member's own orders (migration 0014).
registerCollabActions(memberOrders, { prefix: "/my/orders/:no", guard: memberCollabGuard, role: "seller", page: (no) => `/admin/my/orders/${no}`, filesBase: "/admin/my/files" });
registerFileDownload(memberOrders, { path: "/my/files", guard: memberCollabGuard, role: "seller" });
registerFormBuilder(memberOrders, { prefix: "/my/forms", guard: memberCollabGuard, role: "seller", base: "/admin/my/forms" });

memberOrders.get("/my/payouts", memberGuard, async (c) => {
  const rows = await payoutOrders(c.env.DB, c.get("user").id);
  const [s] = summarize(rows);
  return adminPage(c, "My payouts", "/admin/my/payouts", (
    <>
      <p class="admin-hint">BrightLoop commission: {(s?.basisPoints ?? 0) / 100}% — we are a team. You see only your own share.</p>
      <dl class="kv">
        <dt>Collected from customers</dt><dd>{usd(s?.collectedCents ?? 0)}</dd>
        <dt>Paid out to you</dt><dd>{usd(s?.paidCents ?? 0)}</dd>
        <dt>Awaiting payout</dt><dd>{usd(s?.pendingCents ?? 0)}</dd>
      </dl>
      {rows.length === 0 ? <p class="admin-hint">Nothing collected yet.</p> : (
        <table class="admin-table">
          <thead><tr><th>Date</th><th>Order</th><th class="num">Amount</th><th>Reference</th></tr></thead>
          <tbody>
            {rows.flatMap((r) => [
              ...r.payouts.map((p) => <tr><td>{when(p.at)}</td><td>{r.orderNo}</td><td class="num">{usd(p.amountCents)}</td><td>{p.reference}</td></tr>),
              ...(r.pendingCents > 0 ? [<tr><td>—</td><td>{r.orderNo}</td><td class="num">{usd(r.pendingCents)}</td><td>pending</td></tr>] : []),
            ])}
          </tbody>
        </table>
      )}
    </>
  ));
});
