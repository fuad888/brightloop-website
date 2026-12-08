/** @jsxImportSource hono/jsx */
// Pieces shared by the customer-module admin pages (superadmin) and the member order pages.
import type { Context, MiddlewareHandler } from "hono";
import type { AppEnv } from "../../env";
import { adminPage } from "../../routes/admin/auth";
import { collabReady, commerceReady, ordersExtReady } from "../commerce/ready";
import type { Actor } from "../commerce/workflow";
import { money } from "../views/ui";

export const usd = (c: number) => money("en", c, "USD");
export const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";
export const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Deposit due", information_required: "Input needed", confirmed: "Confirmed (in progress)", in_progress: "In progress", revision: "Revision",
  client_review: "Awaiting customer review", final_payment_due: "Final payment due", completed: "Completed", cancelled: "Cancelled",
};
export const MSG: Record<string, string> = {
  paid: "Payment recorded. The receipt was emailed to the customer.", duplicate: "That payment was already recorded.", rejected: "Report rejected. The customer was notified.",
  final: "Final payment requested. The customer was notified.", mailed: "Deposit email sent.", sent: "Payment request sent.", saved: "Saved.", cancelled: "Cancelled.", swept: "Sweep finished.",
  status: "Status updated.", state: "That change is not possible in the order's current state.", proposed: "Refund proposal sent to the customer.", agreedlocked: "An agreed refund amount cannot be changed.",
  cancelrec: "Cancellation recorded. The customer was emailed the outcome.", noagree: "The customer has not agreed to a refund yet.", cancelrej: "Cancellation request rejected. The customer was notified.",
  cancelstart: "Cancellation started on behalf of the customer.", handover: "Handover link sent to the customer.", resent: "Handover link sent again.", badlink: "The link must be a plain https address.",
  removed: "BrightLoop's managing user marked as deleted.", verified: "Email marked as verified.", revealed: "Shown below. The view was recorded in the audit log.", payout: "Payout recorded.", amount: "That amount is not valid.",
  reportfirst: "Confirm or reject the reported payment first.", resendlimit: "Handover link was already sent 5 times today.", nothing: "Nothing to pay out.", ref: "Enter a reference (3 to 80 characters).", reason: "Enter a reason of at least 3 characters.",
  submonthly: "Monthly invoice sent. The subscription was started.", subpaused: "Subscription paused.", subresumed: "Subscription resumed. A new invoice will be sent on the next cycle.",
};

export function Msg({ msg, error }: { msg?: string; error?: string }) {
  return (
    <>
      {msg && MSG[msg] ? <p class="admin-notice admin-notice--ok" role="status">{MSG[msg]}</p> : null}
      {error ? <div class="admin-notice admin-notice--error" role="alert"><p>{error}</p></div> : null}
    </>
  );
}

export const STATUS_BADGE = (s: string) => <span class="status-badge">{STATUS_LABEL[s] ?? s}</span>;

/** Customer admin gate: flag on, superadmin, 2FA on, tables present. Applied per route (never as a global admin middleware). */
export const guard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.CUSTOMER_LIVE !== "true") return c.notFound();
  const u = c.get("user");
  if (u.role !== "superadmin") return c.text("Only the superadmin can do this.", 403);
  if (!u.totp_enabled) {
    return adminPage(c, "Two-step verification required", "/admin/orders", (
      <div class="glass-card admin-form">
        <h2>Customers, orders and payments are locked</h2>
        <p>These sections hold customer data, so two-step verification is required for the superadmin.</p>
        <ol>
          <li>Install an authenticator app.</li>
          <li>Scan the QR code.</li>
          <li>Enter the 6-digit code and save your recovery codes.</li>
        </ol>
        <p><a class="btn btn-primary btn-sm" href="/admin/account">Set up 2FA</a></p>
      </div>
    ), 403);
  }
  if (!(await commerceReady(c.env.DB))) return c.text("The customer module is not set up yet (migration 0011 is missing).", 503);
  await next();
};

/** Superadmin gate that also needs migration 0013 (cancellation, handover, payouts per order). */
export const guardExt: MiddlewareHandler<AppEnv> = async (c, next) => {
  return guard(c, async () => {
    if (!(await ordersExtReady(c.env.DB))) return void (c.res = c.text("The order management tables are not set up yet (migration 0013 is missing).", 503));
    await next();
  });
};

/** Superadmin gate that also needs migration 0014 (chat, forms, files, Support). */
export const guardCollab: MiddlewareHandler<AppEnv> = async (c, next) => {
  return guardExt(c, async () => {
    if (!(await collabReady(c.env.DB))) return void (c.res = c.text("Chat, forms and Support are not set up yet (migration 0014 is missing).", 503));
    await next();
  });
};

/** Member gate: flag on, role member, tables present. A member never reaches anything of the superadmin pages. */
export const memberGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.env.CUSTOMER_LIVE !== "true") return c.notFound();
  if (c.get("user").role !== "member") return c.text("Not available for this account.", 403);
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return c.text("Orders are not available yet.", 503);
  await next();
};

/** Member gate that also needs migration 0014. */
export const memberCollabGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  return memberGuard(c, async () => {
    if (!(await collabReady(c.env.DB))) return void (c.res = c.text("Chat and forms are not available yet.", 503));
    await next();
  });
};

export const actorOf = (c: Context<AppEnv>): Actor => {
  const u = c.get("user");
  return { userId: u.id, username: u.username, type: u.role === "member" ? "seller" : "admin" };
};
