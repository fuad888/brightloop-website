/** @jsxImportSource hono/jsx */
// Customer order actions of stage E: cancel, refund proposal answer ("I agree" / "Discuss"), handover. Mounted before the
// stage-D1 order routes; every query is scoped by the session's account id and a foreign or unknown number is a 404.
import { Hono } from "hono";
import { clientIp } from "../../lib/security";
import { hit } from "../../models/ratelimit";
import { HOUR_MS, page } from "../common";
import { ct } from "../i18n";
import { safeHandoverLink } from "../notifications/templates";
import { panelState } from "../panel";
import { getBody, keyedHash, requireCustomer, type CCtx, type CEnv } from "../security";
import { errorPage } from "../views/errors";
import { CancelBlockedPage, CancelPage, HandoverPage } from "../views/orders-extra";
import { confirmAccess, getHandover, handoverEligible } from "./handover";
import { isPublicNo } from "./money";
import { getOrder, loadPerson } from "./orders";
import { commerceReady, ordersExtReady } from "./ready";
import { currentRefund, customerCancel, respondRefund } from "./workflow";

export const commerceOrderRoutes = new Hono<CEnv>();

/** Order of THIS account by its public number, or null (-> 404). */
async function mine(c: CCtx) {
  const a = c.get("acct");
  const no = c.req.param("no") ?? "";
  return isPublicNo("ORD", no) ? await getOrder(c.env.DB, a.id, no) : null;
}

/** Count-first limit for the state-changing order actions of one account. */
async function tooMany(c: CCtx): Promise<boolean> {
  return (await hit(c.env.DB, "c_order_act", String(c.get("acct").id), HOUR_MS)) > 30;
}

commerceOrderRoutes.get("/orders/:no/cancel", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return next();
  const a = c.get("acct");
  const order = await mine(c);
  if (!order) return errorPage(c, 404, "notfound");
  const panel = await panelState(c);
  const base = { lang: a.lang, csrf: c.get("cs").csrf, path: `/account/orders/${order.publicNo}/cancel`, panel, order };
  if (order.cancelRequestedAt != null) return page(c, <CancelBlockedPage {...base} already />);
  if (order.status === "completed" || order.status === "cancelled") return page(c, <CancelBlockedPage {...base} already={false} />);
  return page(c, <CancelPage {...base} paid={order.paidCents > 0 || order.status !== "pending_payment"} />);
});

commerceOrderRoutes.post("/orders/:no/cancel", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return next();
  const a = c.get("acct");
  if (await tooMany(c)) return errorPage(c, 403, "form");
  const order = await mine(c);
  if (!order) return errorPage(c, 404, "notfound");
  const body = await getBody(c);
  const reason = (body.reason ?? "").replace(/[\u0000-\u0008\u000b-\u001f<>]/g, " ").trim().slice(0, 300);
  const r = await customerCancel(c, c.env, order, reason);
  if (!r.ok) {
    const panel = await panelState(c);
    return page(c, <CancelBlockedPage lang={a.lang} csrf={c.get("cs").csrf} path={`/account/orders/${order.publicNo}/cancel`} panel={panel} order={order} already={r.error === "already"} />, 409);
  }
  return c.redirect(`/account/orders/${order.publicNo}?n=${r.mode === "cancelled" ? "cancelled" : "requested"}`, 303);
});

// "I agree" / "Discuss" on the seller's refund proposal.
commerceOrderRoutes.post("/orders/:no/refund", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return next();
  const a = c.get("acct");
  if (await tooMany(c)) return errorPage(c, 403, "form");
  const order = await mine(c);
  if (!order) return errorPage(c, 404, "notfound");
  const body = await getBody(c);
  const action = body.action === "agree" ? "agree" : body.action === "discuss" ? "discuss" : null;
  const id = /^\d{1,9}$/.test(body.refund ?? "") ? Number(body.refund) : 0;
  const cur = await currentRefund(c.env.DB, order.id);
  // The id must be the order's own current proposal (a number from another order never matches).
  if (!action || !cur || cur.id !== id || order.cancelRequestedAt == null) return c.redirect(`/account/orders/${order.publicNo}`, 303);
  const r = await respondRefund(c.env, order, id, action, await keyedHash(c.env, "ip", clientIp(c.req.raw)));
  void a;
  return c.redirect(`/account/orders/${order.publicNo}${r.ok ? `?n=${action === "agree" ? "agreed" : "discussing"}#refund` : ""}`, 303);
});

commerceOrderRoutes.get("/orders/:no/handover", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return next();
  const a = c.get("acct");
  const order = await mine(c);
  if (!order || !handoverEligible(order)) return errorPage(c, 404, "notfound");
  const handover = await getHandover(c.env.DB, order.id);
  if (!handover) return errorPage(c, 404, "notfound");
  const person = await loadPerson(c.env.DB, c.env, a.id);
  return page(c, (
    <HandoverPage
      lang={a.lang} csrf={c.get("cs").csrf} path={`/account/orders/${order.publicNo}/handover`} panel={await panelState(c)} order={order} handover={handover}
      email={person?.email ?? a.email} link={safeHandoverLink(handover.link)} notice={c.req.query("n") === "confirmed"}
    />
  ));
});

commerceOrderRoutes.post("/orders/:no/handover", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB)) || !(await ordersExtReady(c.env.DB))) return next();
  if (await tooMany(c)) return errorPage(c, 403, "form");
  const order = await mine(c);
  if (!order || !handoverEligible(order)) return errorPage(c, 404, "notfound");
  const done = await confirmAccess(c.env, order, await keyedHash(c.env, "ip", clientIp(c.req.raw)));
  void ct;
  return c.redirect(`/account/orders/${order.publicNo}/handover${done ? "?n=confirmed" : ""}`, 303);
});
