/** @jsxImportSource hono/jsx */
// Order management blocks shared by the superadmin order page (/admin/orders/:no) and the member order page
// (/admin/my/orders/:no): work status, refund proposal, handover. `base` is the page's own path; the POST routes live under it.
// A member never gets the blocks that need the superadmin (cancel, record refund, mark user removed) or any payment detail.
import { plainAmount } from "../commerce/money";
import { ALERT_AFTER_DAYS, REMIND_AFTER_DAYS, handoverEligible, type HandoverView } from "../commerce/handover";
import type { OrderView } from "../commerce/orders";
import { WORKABLE, WORK_STATUSES, type RefundView } from "../commerce/workflow";
import { Csrf } from "../../views/admin";
import { STATUS_LABEL, usd, when } from "./shared";

interface Common { order: OrderView; csrf: string; base: string; role: "admin" | "seller" }

export function WorkStatusBlock({ order, csrf, base, canFinal }: Common & { canFinal: boolean }) {
  if (!WORKABLE.includes(order.status)) return null;
  return (
    <section class="glass-card admin-form">
      <h2>Work status</h2>
      <p class="admin-hint">The customer sees one simple status and gets a notification on each change.</p>
      <form method="post" action={`${base}/status`} class="inline-form">
        <Csrf token={csrf} />
        {WORK_STATUSES.filter((s) => s !== order.status).map((s) => (
          <button type="submit" name="to" value={s} class="btn btn-glass btn-sm">{s === "client_review" ? "Send for client review" : STATUS_LABEL[s]}</button>
        ))}
      </form>
      {canFinal && order.status !== "information_required" ? (
        <form method="post" action={`${base}/final`} class="inline-form" data-confirm="Ask the customer for the remaining payment? Final delivery happens after it is paid.">
          <Csrf token={csrf} />
          <button type="submit" class="btn btn-primary btn-sm">Ready for final payment</button>
          <small> asks the customer for the remaining {usd(order.totalCents - order.paidCents)}.</small>
        </form>
      ) : null}
    </section>
  );
}

/** Cancellation: the customer's request, the refund proposal (seller or superadmin) and, for the superadmin, the decision. */
export function CancellationBlock({ order, csrf, base, role, refund, openReport = false }: Common & { refund: RefundView | null; openReport?: boolean }) {
  const closed = order.status === "cancelled" || order.status === "completed";
  const asked = order.cancelRequestedAt != null;
  if (!asked && (role === "seller" || closed)) return null;
  if (closed && !refund) return null;
  return (
    <section class="glass-card admin-form" id="cancellation">
      <h2>Cancellation</h2>
      {asked && !closed ? (
        <>
          <p>The customer asked to cancel on {when(order.cancelRequestedAt!)}. {order.cancelRequestReason ? <>Reason: “{order.cancelRequestReason}”. </> : null}Work counts as started once the deposit is paid.</p>
          <dl class="kv"><dt>Total / paid</dt><dd>{usd(order.totalCents)} / {usd(order.paidCents)} (the most that can be refunded)</dd></dl>
          {order.status === "final_payment_due" ? (
            <p class="admin-hint">The work was ready for final payment: the deposit is not refunded and the final payment is not charged.</p>
          ) : refund ? (
            <p>
              Refund proposal <strong>{usd(refund.amountCents)}</strong> · {refund.status}{refund.agreedAt ? ` · agreed by the customer on ${when(refund.agreedAt)}` : ""}.
              {refund.reason ? <> “{refund.reason}”</> : null}
            </p>
          ) : <p class="admin-hint">No refund proposal yet.</p>}
          {openReport ? <p class="admin-hint"><strong>Confirm or reject the reported payment first.</strong> The cancellation can be recorded only after that (see the payment report on the order page).</p> : null}
          {order.status !== "final_payment_due" && order.paidCents > 0 && refund?.status !== "agreed" ? (
            <form method="post" action={`${base}/refund`} class="admin-form">
              <Csrf token={csrf} />
              <label class="field"><span>Refund amount (USD, at most {usd(order.paidCents)})</span><input type="text" name="amount" inputmode="decimal" required value={refund ? plainAmount(refund.amountCents) : ""} /></label>
              <label class="field"><span>Short reason for the customer (the work done)</span><textarea name="reason" rows={2} maxlength={300} required minlength={3} /></label>
              <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">{refund ? "Send a new proposal" : "Send refund proposal"}</button></div>
            </form>
          ) : null}
          {role === "admin" ? (
            <>
              {openReport ? null : refund?.status === "agreed" || order.paidCents === 0 || order.status === "final_payment_due" ? (
                <form method="post" action={`${base}/cancel-record`} class="admin-form">
                  <Csrf token={csrf} />
                  {refund?.status === "agreed" ? <p>Agreed refund amount: <strong>{usd(refund.amountCents)}</strong> (stored as evidence; it cannot be changed, a different amount needs a new proposal).</p> : null}
                  <label class="field"><span>Reference of the transfer back (optional)</span><input type="text" name="reference" maxlength={80} /></label>
                  <label class="field"><span>Note for the customer (optional)</span><textarea name="note" rows={2} maxlength={300} /></label>
                  <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">{refund?.status === "agreed" ? "Record refund and cancel order" : "Cancel order (no refund)"}</button></div>
                </form>
              ) : <p class="admin-hint">You can record the refund once the customer has pressed “I agree”.</p>}
              <form method="post" action={`${base}/cancel-reject`} class="inline-form">
                <Csrf token={csrf} />
                <input type="text" name="reason" placeholder="Reason (shown to the customer)" required minlength={3} maxlength={300} />
                <button type="submit" class="btn btn-glass btn-sm">Reject cancellation</button>
              </form>
            </>
          ) : null}
        </>
      ) : null}
      {role === "admin" && !asked && !closed ? (
        order.paidCents === 0 ? (
          <form method="post" action={`${base}/cancel`} class="inline-form" data-confirm="Cancel this unpaid order?">
            <Csrf token={csrf} />
            <input type="text" name="reason" placeholder="Reason (audit)" required minlength={3} maxlength={200} />
            <button type="submit" class="btn btn-danger btn-sm">Cancel order</button>
          </form>
        ) : (
          <form method="post" action={`${base}/cancel-start`} class="inline-form" data-confirm="Start the cancellation on behalf of the customer?">
            <Csrf token={csrf} />
            <button type="submit" class="btn btn-glass btn-sm">Start cancellation (the customer asked outside the site)</button>
          </form>
        )
      ) : null}
      {closed && refund?.status === "recorded" ? <p>Refund of {usd(refund.amountCents)} recorded on {refund.recordedAt ? when(refund.recordedAt) : ""}{refund.reference ? ` · ref ${refund.reference}` : ""}.</p> : null}
    </section>
  );
}

/** Host name of the stored link only (the link itself can carry a secret and is never printed). */
function linkHost(link: string): string {
  try {
    return new URL(link).host;
  } catch {
    return "unknown";
  }
}

export function HandoverBlock({ order, csrf, base, role, handover }: Common & { handover: HandoverView | null }) {
  if (!handoverEligible(order)) return null;
  const sent = handover?.sentAt;
  const step = (n: number, label: string, desc: string, at: number | null | undefined) => (
    <tr><td>{n}</td><td><strong>{label}</strong><br /><small>{desc}</small></td><td>{at ? "Done" : "Pending"}</td><td>{at ? when(at) : "—"}</td></tr>
  );
  return (
    <section class="glass-card admin-form" id="handover">
      <h2>Handover of the delivered work</h2>
      <p class="admin-hint">The customer owns the work. You create the handover link yourself (for example the site admin login or the chatbot panel) and add it here; the system only tracks the steps.</p>
      {handover?.confirmedAt == null ? (
        <form method="post" action={`${base}/handover`} class="admin-form">
          <Csrf token={csrf} />
          <label class="field"><span>Handover link</span><input type="url" name="link" placeholder="https://…" required maxlength={300} /></label>
          <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">{handover ? "Resend link to customer" : "Send link to customer"}</button></div>
        </form>
      ) : null}
      <table class="admin-table">
        <thead><tr><th>#</th><th>Step</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          {step(1, "Handover link sent to the customer", "The customer gets the email “Your project is ready — create your admin account”.", sent)}
          {step(2, "Customer confirmed access", "The customer pressed “Confirm I have access”.", handover?.confirmedAt)}
          {step(3, "BrightLoop’s managing user deleted", "Only the superadmin deletes our user, and only after step 2. Recorded with their name.", handover?.removedAt)}
        </tbody>
      </table>
      {handover ? (
        <p class="admin-hint">
          Link sent {handover.sendCount} time(s), last on {when(handover.lastSentAt)}{role === "admin" ? <> · link host: <strong>{linkHost(handover.link)}</strong></> : null}.
          Reminder to the customer {handover.reminderSentAt ? `sent ${when(handover.reminderSentAt)}` : `after ${REMIND_AFTER_DAYS} days without confirmation`};
          notification to the superadmin {handover.alertedAt ? `raised ${when(handover.alertedAt)}` : `after ${ALERT_AFTER_DAYS} days without confirmation`}.
        </p>
      ) : null}
      {role === "admin" && handover?.confirmedAt != null && handover.removedAt == null ? (
        <form method="post" action={`${base}/handover-removed`} class="inline-form" data-confirm="Confirm that BrightLoop's managing user was deleted from the project?">
          <Csrf token={csrf} />
          <button type="submit" class="btn btn-primary btn-sm">Mark our user as deleted</button>
        </form>
      ) : <p class="admin-hint">Only the superadmin deletes BrightLoop’s user, after the customer confirms.</p>}
    </section>
  );
}
