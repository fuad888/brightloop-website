/** @jsxImportSource hono/jsx */
// Superadmin: /admin/payouts. BrightLoop receives the customers' money and transfers each member's share by hand; this page
// shows what is due per member and records every transfer with a reference (audited). Commission defaults to 0%.
import { back, formOf } from "../../routes/admin/auth";
import { Csrf } from "../../views/admin";
import { adminPage } from "../../routes/admin/auth";
import { markPaid, payoutOrders, summarize } from "../commerce/payouts";
import { actorOf, guardExt, Msg, usd, when } from "./shared";
import { customerAdmin } from "./routes";

customerAdmin.get("/payouts", guardExt, async (c) => {
  const rows = await payoutOrders(c.env.DB, null);
  const members = summarize(rows);
  const names = new Map<number, string>();
  if (members.length) {
    const { results } = await c.env.DB.prepare(`SELECT id, display_name FROM users WHERE id IN (${members.map(() => "?").join(",")})`).bind(...members.map((m) => m.sellerUserId)).all<{ id: number; display_name: string }>();
    for (const u of results) names.set(u.id, u.display_name);
  }
  const csrf = c.get("session").csrf;
  const due = members.reduce((s, m) => s + m.pendingCents, 0);
  const paid = members.reduce((s, m) => s + m.paidCents, 0);
  const bps = new Set(members.map((m) => m.basisPoints));
  return adminPage(c, "Member payouts", "/admin/payouts", (
    <>
      <Msg msg={c.req.query("msg")} />
      <p class="admin-hint">BrightLoop commission: {bps.size === 1 ? `${[...bps][0] / 100}%` : "per member"}. The money arrives in BrightLoop’s account; you transfer each member’s share and record it here.</p>
      <dl class="kv"><dt>Total due to members</dt><dd>{usd(due)}</dd><dt>Paid out</dt><dd>{usd(paid)}</dd></dl>
      {members.length === 0 ? <p class="admin-hint">No member orders with payments yet.</p> : (
        <table class="admin-table">
          <thead><tr><th>Member</th><th>Paid orders</th><th class="num">Collected (net)</th><th class="num">Amount due</th><th>Mark as paid</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr>
                <td>{names.get(m.sellerUserId) ?? `#${m.sellerUserId}`}</td><td>{m.orders}</td><td class="num">{usd(m.collectedCents)}</td><td class="num">{usd(m.pendingCents)}</td>
                <td>
                  {m.pendingCents > 0 ? (
                    <form method="post" action={`/admin/payouts/${m.sellerUserId}/pay`} class="inline-form" data-confirm="Record this payout as transferred?">
                      <Csrf token={csrf} />
                      <input type="text" name="reference" placeholder="Reference" required minlength={3} maxlength={80} />
                      <button type="submit" class="btn btn-primary btn-sm">Mark as paid</button>
                    </form>
                  ) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length ? (
        <>
          <h2>Orders</h2>
          <table class="admin-table">
            <thead><tr><th>Order</th><th>Member</th><th class="num">Collected</th><th class="num">Refunded</th><th class="num">Share</th><th class="num">Paid out</th><th>Transfers</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr>
                  <td><a href={`/admin/orders/${r.orderNo}`}>{r.orderNo}</a></td><td>{names.get(r.sellerUserId) ?? `#${r.sellerUserId}`}</td>
                  <td class="num">{usd(r.collectedCents)}</td><td class="num">{usd(r.refundedCents)}</td><td class="num">{usd(r.shareCents)}</td><td class="num">{usd(r.paidCents)}</td>
                  <td>{r.payouts.map((p) => `${when(p.at)} ${usd(p.amountCents)} ${p.reference}`).join("; ") || "pending"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </>
  ));
});

customerAdmin.post("/payouts/:id{[0-9]+}/pay", guardExt, async (c) => {
  const id = Number(c.req.param("id"));
  const reference = String((await formOf(c)).get("reference") ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 80);
  if (reference.length < 3) return back(c, "/admin/payouts", "ref");
  const n = await markPaid(c.env, actorOf(c), id, reference);
  return back(c, "/admin/payouts", n > 0 ? "payout" : "nothing");
});
