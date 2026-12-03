/** @jsxImportSource hono/jsx */
// POST actions on an order, registered twice: for the superadmin under /orders/:no and for the member under /my/orders/:no.
// The member variant only ever loads an order whose seller_user_id is the signed-in member (everything else is a 404), and it
// has no cancel/record/removed routes at all. CSRF and same-origin are checked by the admin middleware before these run.
import type { Context, Hono, MiddlewareHandler } from "hono";
import type { AppEnv } from "../../env";
import { back, formOf } from "../../routes/admin/auth";
import { sendHandover, markUserRemoved } from "../commerce/handover";
import { isPublicNo, parseMoney } from "../commerce/money";
import { getOrderAdmin, requestFinalPayment, type OrderView } from "../commerce/orders";
import { adminCancelUnpaid, isWorkStatus, proposeRefund, recordCancellation, rejectCancellation, setWorkStatus, startCancellationFor } from "../commerce/workflow";
import { actorOf } from "./shared";

type C = Context<AppEnv>;
const oneLine = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function registerOrderActions(app: Hono<AppEnv>, o: { prefix: string; guard: MiddlewareHandler<AppEnv>; role: "admin" | "seller"; page: (no: string) => string }): void {
  const p = o.prefix;
  async function load(c: C): Promise<OrderView | null> {
    const no = c.req.param("no") ?? "";
    const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
    if (!order) return null;
    // A member's own orders only. Someone else's order is "not found", never "forbidden".
    if (o.role === "seller" && order.sellerUserId !== c.get("user").id) return null;
    return order;
  }
  const notFound = (c: C) => c.text("Order not found.", 404);

  app.post(`${p}/status`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const to = String((await formOf(c)).get("to") ?? "");
    const r = isWorkStatus(to) ? await setWorkStatus(c, c.env, order, to, actorOf(c)) : "state";
    return back(c, o.page(order.publicNo), r === "ok" ? "status" : "state");
  });

  if (o.role === "seller") {
    // Admin has this route from stage D1 (/orders/:no/final); a member's version marks the history entry as the seller's.
    app.post(`${p}/final`, o.guard, async (c) => {
      const order = await load(c);
      if (!order) return notFound(c);
      const u = c.get("user");
      const res = await requestFinalPayment(c, c.env, order, u.id, u.username, "seller");
      return back(c, o.page(order.publicNo), res.ok ? "final" : "state");
    });
  }

  app.post(`${p}/refund`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const form = await formOf(c);
    const amount = parseMoney(String(form.get("amount") ?? ""));
    const reason = oneLine(form.get("reason"), 300);
    if (amount == null || reason.length < 3) return back(c, o.page(order.publicNo), "amount");
    const r = await proposeRefund(c, c.env, order, actorOf(c), amount, reason);
    return back(c, o.page(order.publicNo), r.ok ? "proposed" : r.error === "agreed" ? "agreedlocked" : r.error === "amount" ? "amount" : "state");
  });

  app.post(`${p}/handover`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const link = String((await formOf(c)).get("link") ?? "");
    const r = await sendHandover(c, c.env, order, link, actorOf(c));
    return back(c, o.page(order.publicNo), r.ok ? (r.resend ? "resent" : "handover") : r.error === "link" ? "badlink" : r.error === "limit" ? "resendlimit" : "state");
  });

  if (o.role !== "admin") return;

  app.post(`${p}/cancel`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const reason = oneLine((await formOf(c)).get("reason"), 200);
    if (reason.length < 3) return back(c, o.page(order.publicNo), "reason");
    return back(c, o.page(order.publicNo), (await adminCancelUnpaid(c, c.env, order, actorOf(c), reason)) === "ok" ? "cancelled" : "state");
  });

  app.post(`${p}/cancel-start`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    return back(c, o.page(order.publicNo), (await startCancellationFor(c.env, order, actorOf(c))) === "ok" ? "cancelstart" : "state");
  });

  app.post(`${p}/cancel-record`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const form = await formOf(c);
    const r = await recordCancellation(c, c.env, order, actorOf(c), { reference: oneLine(form.get("reference"), 80), note: oneLine(form.get("note"), 300) });
    return back(c, o.page(order.publicNo), r.ok ? "cancelrec" : r.error === "no_agreement" ? "noagree" : r.error === "report" ? "reportfirst" : "state");
  });

  app.post(`${p}/cancel-reject`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const reason = oneLine((await formOf(c)).get("reason"), 300);
    if (reason.length < 3) return back(c, o.page(order.publicNo), "reason");
    return back(c, o.page(order.publicNo), (await rejectCancellation(c.env, order, actorOf(c), reason)) === "ok" ? "cancelrej" : "state");
  });

  app.post(`${p}/handover-removed`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    return back(c, o.page(order.publicNo), (await markUserRemoved(c.env, order, actorOf(c))) ? "removed" : "state");
  });
}
