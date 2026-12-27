/** @jsxImportSource hono/jsx */
// Customer-facing commerce routes: /cart (public cart, checkout) and /account/{orders,payments,receipts}.
// Every query is scoped by the session's account id; a foreign or unknown number is a 404. Nothing here marks money as paid:
// "I have paid" only creates a report for the superadmin.
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import { randomToken } from "../../lib/crypto";
import { clientIp } from "../../lib/security";
import { hit } from "../../models/ratelimit";
import { isOnlinePaymentEnabled, startCheckout } from "../../payments/api";
import { HOUR_MS, page } from "../common";
import { gate } from "../gate";
import { ct } from "../i18n";
import { loadSession } from "../model/sessions";
import { panelState } from "../panel";
import { SID, getBody, keyedHash, preCsrfOk, preToken, requireCustomer, requireVerified, safeNext, sessionCsrfOk, type CCtx, type CEnv } from "../security";
import { errorPage } from "../views/errors";
import { CartPage, CheckoutDonePage, CheckoutPage, CheckoutUnverifiedPage, OrdersPage, OrderPage, PayPage, PayReportedPage, PayRequestPage, PaymentsPage, ReceiptPage, SubscriptionPage, type OrderCollab, type ToPayRow } from "../views/commerce";
import { addLine, loadCartView, lineCount, removeLine, resolveCart, setCountCookie, type CartLine } from "./cart";
import { loadPackages, pick } from "./catalog";
import { addCode, checkoutGifts, dropServiceUse, giftsOfOrders, linkGifts, listGifts, reserveService, setServiceTicket, type CheckoutGifts } from "./gifts";
import { GIFT_NOTICES, GiftsPage, type GiftNotice } from "../views/gifts";
import { collabReady, commerceReady, giftsReady, ordersExtReady, subscriptionsReady } from "./ready";
import { getSubscriptionByAccount, pauseSubscription } from "./subscriptions";
import { ensureConversation, loadMessages, markRead } from "../collab/chat";
import { responsesOfOrder } from "../collab/forms";
import { getHandover } from "./handover";
import { currentRefund, refundHistory } from "./workflow";
import { createTicket } from "../collab/support";
import { cartHash, checkoutBounds, getOrder, listOrders, loadPerson, mailAdmin, afterCheckout, orderHistory, orderTitle, ordersOfCheckout, placeOrder, unpaidDeadline } from "./orders";
import { dueNow, isPublicNo, parseMoney } from "./money";
import { createReport, getReceipt, getReport, getRequest, listOpenRequests, listReports, loadHistory, lastRejected, markRequestViewed, openReportOf } from "./payments";

const TERMS_VERSION = "2026-12-28";
const pathOf = (c: CCtx) => new URL(c.req.url).pathname;
const unavailable = (c: CCtx) => errorPage(c, 503, "unavailable");

/** Where "Add to cart" may send a browser without JavaScript back to: a public language page, nothing else. */
function publicNext(raw: unknown): string {
  if (typeof raw === "string" && raw.length <= 200 && /^\/(?:en|de|az)(?:\/[a-z0-9-]+)*(?:\?(?:plan|sent)=[a-z0-9_-]{1,40})?$/.test(raw)) return raw;
  return "/cart";
}

/** Fills the context from a fully logged-in session when there is one (the cart is also open to guests). */
async function softLogin(c: CCtx): Promise<boolean> {
  const found = await loadSession(c.env.DB, getCookie(c, SID, "host"));
  if (!found || found.session.stage !== "full") return false;
  c.set("cs", found.session);
  c.set("acct", found.account);
  c.set("lang", found.account.lang);
  return true;
}

// ---------- /cart ----------

export const cartApp = new Hono<CEnv>();
cartApp.use("*", gate);
cartApp.use("*", bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.text("Payload too large", 413) }));
cartApp.use("*", async (c, next) => ((await commerceReady(c.env.DB)) ? next() : unavailable(c)));

cartApp.get("/", async (c) => {
  const logged = await softLogin(c);
  const { cart } = await resolveCart(c, false);
  const view = cart ? await loadCartView(c.env.DB, cart.id) : { lines: [], stale: [] };
  if (cart) setCountCookie(c, view.lines.length);
  const lang = c.get("lang");
  const csrf = logged ? c.get("cs").csrf : preToken(c);
  return page(c, <CartPage lang={lang} csrf={csrf} path="/cart" panel={logged ? await panelState(c) : null} loggedIn={logged} view={view} />);
});

// Add to cart. Pages that carry the button are edge-cached, so there is no per-visitor token: the request is protected by the
// same-origin check of the gate, and the only thing it carries is a package id (the price is read from the catalogue here).
cartApp.post("/add", async (c) => {
  const wantsJson = (c.req.header("Accept") ?? "").includes("application/json");
  const body = await getBody(c);
  const next = publicNext(body.next);
  const reply = (status: 200 | 400 | 429, payload: { ok: boolean; result: string; count?: number }) =>
    wantsJson ? c.json(payload, status) : c.redirect(next, 303);
  if ((await hit(c.env.DB, "c_cart_add", clientIp(c.req.raw), 60_000)) > 40) return reply(429, { ok: false, result: "busy" });
  const id = /^\d{1,9}$/.test(body.price_id ?? "") ? Number(body.price_id) : 0;
  if (!id) return reply(400, { ok: false, result: "unavailable" });
  await softLogin(c);
  const { cart } = await resolveCart(c, true);
  if (!cart) return reply(400, { ok: false, result: "unavailable" });
  const result = await addLine(c.env.DB, cart.id, id);
  const count = await lineCount(c.env.DB, cart.id);
  setCountCookie(c, count);
  return reply(200, { ok: result === "added" || result === "already", result, count });
});

cartApp.post("/remove", async (c) => {
  const logged = await softLogin(c);
  const okCsrf = logged ? await sessionCsrfOk(c, c.get("cs").csrf) : await preCsrfOk(c);
  if (!okCsrf) return errorPage(c, 403, "form");
  const body = await getBody(c);
  const id = /^\d{1,9}$/.test(body.price_id ?? "") ? Number(body.price_id) : 0;
  const { cart } = await resolveCart(c, false);
  if (cart && id) {
    await removeLine(c.env.DB, cart.id, id);
    setCountCookie(c, await lineCount(c.env.DB, cart.id));
  }
  return c.redirect("/cart", 303);
});

const termsUrl = (lang: string) => `/${lang}/terms`;
const refundUrl = (lang: string) => `/${lang}/refund-policy`;

/** The account's unused gifts against this cart. `choice`: a code, "none" or "" (apply the first that fits). */
async function giftsFor(c: CCtx, lines: CartLine[], choice: string): Promise<CheckoutGifts> {
  if (!(await giftsReady(c.env.DB))) return { usable: [], waiting: [], applied: null };
  const a = c.get("acct");
  await linkGifts(c.env, a);
  return checkoutGifts(await listGifts(c.env.DB, a.id), lines, choice);
}

/** Display names of the packages with these slugs, in the customer's language. */
async function packageNamesFor(c: CCtx, slugs: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (slugs.length) for (const p of (await loadPackages(c.env.DB)).values()) if (slugs.includes(p.slug)) out[p.slug] = pick(p.names, c.get("acct").lang);
  return out;
}

async function checkoutView(c: CCtx, error?: string, chosen?: string, status: 200 | 422 = 200) {
  // A re-render after a failed submit keeps what the form said, so a removed gift never comes back by itself.
  const choice = c.req.method === "POST" ? (await getBody(c)).gift || "none" : c.req.query("gift") ?? "";
  const a = c.get("acct");
  const { cart } = await resolveCart(c, false);
  const view = cart ? await loadCartView(c.env.DB, cart.id) : { lines: [], stale: [] };
  if (view.lines.length === 0) return c.redirect("/cart", 303);
  const gifts = await giftsFor(c, view.lines, choice);
  const { min, max, groups } = checkoutBounds(view.lines, gifts.applied);
  const panel = await panelState(c);
  if (!a.verified) {
    return page(c, <CheckoutUnverifiedPage lang={a.lang} csrf={c.get("cs").csrf} path="/cart/checkout" panel={panel} email={a.email} count={view.lines.length} total={max} deposit={min} />);
  }
  const packageNames = await packageNamesFor(c, gifts.waiting.flatMap((w) => w.missing));
  const person = await loadPerson(c.env.DB, c.env, a.id);
  if (!person) return errorPage(c, 404, "notfound");
  return page(c, (
    <CheckoutPage
      lang={a.lang} csrf={c.get("cs").csrf} path="/cart/checkout" panel={panel} groups={groups} gifts={gifts} packageNames={packageNames} person={person} min={min} max={max}
      idemKey={randomToken(16)} cartHash={await cartHash(view.lines, gifts.applied)} error={error} chosen={chosen} termsUrl={termsUrl(a.lang)} refundUrl={refundUrl(a.lang)}
    />
  ), status);
}

cartApp.get("/checkout", requireCustomer, (c) => checkoutView(c));

cartApp.post("/checkout", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const lang = a.lang;
  if ((await hit(c.env.DB, "c_checkout", String(a.id), HOUR_MS)) > 20) return checkoutView(c, ct(lang, "form.rate"), undefined, 422);
  const body = await getBody(c);
  const { cart } = await resolveCart(c, false);
  if (!cart) return c.redirect("/cart", 303);
  const view = await loadCartView(c.env.DB, cart.id);
  const amount = parseMoney(body.amount);
  const gifts = await giftsFor(c, view.lines, body.gift || "none");
  const outcome = await placeOrder(c.env, a.id, cart.id, view.lines, {
    key: body.key ?? "", amountCents: amount ?? -1, terms: body.terms === "1", refund: body.refund === "1", startNow: body.start_now === "1",
    ipHash: await keyedHash(c.env, "ip", clientIp(c.req.raw)), termsVersion: TERMS_VERSION, cartHash: body.cart_hash ?? "", gift: gifts.applied,
  });
  if (!outcome.ok) {
    if (outcome.error === "empty") return c.redirect("/cart", 303);
    // Prices or the cart changed since the page was shown: show the checkout again (new prices, new hash), order nothing.
    if (outcome.error === "changed") return checkoutView(c, ct(lang, "co.changed"), undefined, 422);
    const b = checkoutBounds(view.lines, gifts.applied);
    const f = (n: number) => (n / 100).toFixed(2);
    const msg = outcome.error === "consent" ? ct(lang, "co.consentMissing") : outcome.error === "amount" ? ct(lang, "co.amountBad", { min: f(b.min), max: f(b.max) }) : ct(lang, "form.invalid");
    return checkoutView(c, msg, body.amount, 422);
  }
  setCountCookie(c, 0);
  if (!outcome.duplicate) {
    c.executionCtx.waitUntil(afterCheckout(c, c.env, a.id, outcome.ref, outcome.orders));
    if (isOnlinePaymentEnabled(c.env)) {
      const r = await startCheckout(c.env, { accountId: a.id, orderIds: outcome.orders.map((o) => o.id), lang, checkoutRef: outcome.ref });
      if ("redirectUrl" in r) return c.redirect(r.redirectUrl, 303);
    }
  }
  return c.redirect(`/cart/done?ref=${outcome.ref}`, 303);
});

cartApp.get("/done", requireCustomer, async (c) => {
  const a = c.get("acct");
  const ref = c.req.query("ref") ?? "";
  const orders = /^[0-9a-f]{20}$/.test(ref) ? await ordersOfCheckout(c.env.DB, a.id, ref) : [];
  if (orders.length === 0) return errorPage(c, 404, "notfound");
  return page(c, <CheckoutDonePage lang={a.lang} csrf={c.get("cs").csrf} path="/cart/done" panel={await panelState(c)} email={a.email} orders={orders} minTotal={orders.reduce((s, o) => s + o.depositCents, 0)} />);
});

cartApp.all("*", (c) => errorPage(c, 404, "notfound"));

// ---------- /account/orders, /payments, /receipts ----------

export const commerceAccountRoutes = new Hono<CEnv>();

commerceAccountRoutes.get("/orders", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const [orders, panel] = await Promise.all([listOrders(c.env.DB, a.id), panelState(c)]);
  return page(c, <OrdersPage lang={a.lang} csrf={c.get("cs").csrf} path="/account/orders" panel={panel} orders={orders} />);
});

commerceAccountRoutes.get("/orders/:no", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrder(c.env.DB, a.id, no) : null;
  if (!order) return errorPage(c, 404, "notfound");
  const extReady = await ordersExtReady(c.env.DB);
  const [history, receipts, report, rejected, panel, refund, handover] = await Promise.all([
    orderHistory(c.env.DB, order.id),
    c.env.DB
      .prepare("SELECT DISTINCT p.receipt_no AS r FROM payments p JOIN payment_allocations pa ON pa.payment_id = p.id WHERE pa.order_id = ? AND p.account_id = ? AND p.receipt_no IS NOT NULL ORDER BY p.received_at")
      .bind(order.id, a.id)
      .all<{ r: string }>(),
    openReportOf(c.env.DB, a.id, { orderId: order.id }),
    lastRejected(c.env.DB, a.id, { orderId: order.id }),
    panelState(c),
    extReady ? currentRefund(c.env.DB, order.id) : Promise.resolve(null),
    extReady ? getHandover(c.env.DB, order.id) : Promise.resolve(null),
  ]);
  let collab: OrderCollab | null = null;
  if (await collabReady(c.env.DB)) {
    const db = c.env.DB;
    const convId = await ensureConversation(db, order);
    const [messages, forms, files, refunds] = await Promise.all([
      loadMessages(db, convId, 300),
      responsesOfOrder(db, order.id),
      db.prepare("SELECT public_no, name, size_bytes FROM customer_files WHERE order_id = ? AND account_id = ? ORDER BY id DESC LIMIT 100").bind(order.id, a.id).all<{ public_no: string; name: string; size_bytes: number }>(),
      extReady ? refundHistory(db, order.id) : Promise.resolve([]),
    ]);
    await markRead(db, convId, "c"); // opening the order shows everything: the unread count of this chat resets
    collab = {
      messages, refunds, forms: forms.filter((f) => f.status !== "draft"), files: files.results.map((f) => ({ publicNo: f.public_no, name: f.name, sizeBytes: f.size_bytes })),
      canPost: order.status !== "cancelled", code: ["sent", "empty", "limit", "closed", "toolarge", "type", "quota", "failed"].includes(c.req.query("c") ?? "") ? (c.req.query("c") as string) : null,
    };
  }
  const n = c.req.query("n");
  const notice = n === "cancelled" || n === "requested" || n === "agreed" || n === "discussing" || n === "confirmed" ? n : null;
  const gift = (await giftsReady(c.env.DB)) ? (await giftsOfOrders(c.env.DB, [order.id])).get(order.id) ?? null : null;
  return page(c, <OrderPage gift={gift} lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={panel} order={order} history={history} receipts={receipts.results.map((r) => r.r)} reported={!!report} rejected={order.status === "pending_payment" ? rejected : null} refund={refund} handover={handover} notice={notice} collab={collab} />);
});

// ---------- gifts ----------

commerceAccountRoutes.get("/gifts", requireCustomer, async (c) => {
  const a = c.get("acct");
  let gifts: Awaited<ReturnType<typeof listGifts>> = [];
  // Before migration 0019 the page is simply empty: a link from an email must never end in a 404.
  if (await giftsReady(c.env.DB)) {
    await linkGifts(c.env, a);
    gifts = await listGifts(c.env.DB, a.id);
  }
  const names = await packageNamesFor(c, gifts.flatMap((g) => (g.gift.rule.kind === "service" ? [] : g.gift.rule.requires)));
  const m = c.req.query("m") as GiftNotice;
  return page(c, <GiftsPage lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={await panelState(c)} gifts={gifts} packageNames={names} verified={a.verified} notice={GIFT_NOTICES.includes(m) ? m : null} />);
});

commerceAccountRoutes.post("/gifts/add", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const back = (m: GiftNotice) => c.redirect(`/account/gifts?m=${m}`, 303);
  if (!(await giftsReady(c.env.DB))) return back("failed");
  // Codes are typed by hand here, so guessing is limited hard.
  if ((await hit(c.env.DB, "c_gift_add", String(a.id), HOUR_MS)) > 10) return back("limit");
  return back(await addCode(c.env.DB, a.id, (await getBody(c)).code));
});

commerceAccountRoutes.post("/gifts/:code/use", requireCustomer, requireVerified, async (c) => {
  const a = c.get("acct");
  const db = c.env.DB;
  const back = (m: GiftNotice) => c.redirect(`/account/gifts?m=${m}`, 303);
  if (!(await giftsReady(db)) || !(await collabReady(db))) return back("failed");
  if ((await hit(db, "c_gift_use", String(a.id), HOUR_MS)) > 10) return back("limit");
  const gift = (await listGifts(db, a.id)).find((g) => g.code === c.req.param("code"));
  if (!gift || gift.state !== "active" || gift.gift.rule.kind !== "service") return back("failed");
  // Reserve first: two clicks must not open two requests.
  const useId = await reserveService(db, gift.id, a.id);
  if (useId == null) return back("failed");
  const details = ((await getBody(c)).details ?? "").slice(0, 1000).trim();
  let ticket: Awaited<ReturnType<typeof createTicket>> | null = null;
  try {
    ticket = await createTicket(c, c.env, a.id, a.publicNo, {
      category: "other", orderNo: "", subject: `${gift.code}: ${gift.gift.name[a.lang]}`,
      body: `${gift.gift.name[a.lang]} (${gift.code})${details ? `\n\n${details}` : ""}`,
    }, null);
  } finally {
    if (!ticket?.ok) await dropServiceUse(db, useId);
  }
  if (!ticket.ok) return back(ticket.error === "limit" ? "limit" : "failed");
  await setServiceTicket(db, useId, ticket.no);
  const person = await loadPerson(db, c.env, a.id);
  mailAdmin(c, c.env, "adminGiftUsed", {
    customer: person?.customer ?? "A customer", title: gift.gift.name.en, giftCode: gift.code,
    note: `Support request ${ticket.no} (free service, no order)`, link: `/admin/support/${ticket.no}`,
  }, `gift-ticket-${ticket.no}`, a.id);
  return back("sent");
});

commerceAccountRoutes.get("/payments", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const db = c.env.DB;
  const [orders, requests, reports, history, panel] = await Promise.all([listOrders(db, a.id, 200), listOpenRequests(db, a.id), listReports(db, a.id), loadHistory(db, a.id, a.lang), panelState(c)]);
  const reportedOrders = new Set(reports.filter((r) => r.status === "reported" && r.orderId != null && r.requestId == null).map((r) => r.orderId));
  const reportedReqs = new Set(reports.filter((r) => r.status === "reported" && r.requestId != null).map((r) => r.requestId));
  const byId = new Map(orders.map((o) => [o.id, o]));
  const rows: ToPayRow[] = [];
  for (const o of orders) {
    const due = dueNow(o);
    if (o.status === "pending_payment" && due) {
      rows.push({ title: orderTitle(o, a.lang), kind: "deposit", orderNo: o.publicNo, amountCents: due.cents, dueAt: unpaidDeadline(o), href: `/account/payments/order/${o.publicNo}`, reported: reportedOrders.has(o.id), minimum: true });
    }
  }
  for (const r of requests) {
    const o = r.orderId != null ? byId.get(r.orderId) : undefined;
    rows.push({ title: r.kind === "final" && o ? orderTitle(o, a.lang) : r.title, kind: r.kind === "final" ? "final" : "request", orderNo: o?.publicNo ?? "", amountCents: r.amountCents, dueAt: r.dueAt, href: `/account/payments/request/${r.publicNo}`, reported: reportedReqs.has(r.id), minimum: false });
  }
  return page(c, <PaymentsPage lang={a.lang} csrf={c.get("cs").csrf} path="/account/payments" panel={panel} toPay={rows} history={history} />);
});

commerceAccountRoutes.get("/payments/order/:no", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const no = c.req.param("no");
  const order = isPublicNo("ORD", no) ? await getOrder(c.env.DB, a.id, no) : null;
  if (!order) return errorPage(c, 404, "notfound");
  const open = await openReportOf(c.env.DB, a.id, { orderId: order.id });
  if (open) return c.redirect(`/account/payments/reported/${open.publicNo}`, 303);
  const due = dueNow(order);
  if (order.status !== "pending_payment" || !due) return c.redirect("/account/payments", 303);
  const [rejected, panel] = await Promise.all([lastRejected(c.env.DB, a.id, { orderId: order.id }), panelState(c)]);
  return page(c, (
    <PayPage
      lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={panel} title={orderTitle(order, a.lang)} orderNo={order.publicNo} amountCents={due.cents} minCents={due.cents}
      maxCents={order.totalCents - order.paidCents} dueAt={unpaidDeadline(order)} kind="deposit" target={{ order: order.publicNo }} rejected={rejected}
    />
  ));
});

commerceAccountRoutes.get("/payments/request/:no", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const no = c.req.param("no");
  const req = isPublicNo("REQ", no) ? await getRequest(c.env.DB, a.id, no) : null;
  if (!req) return errorPage(c, 404, "notfound");
  await markRequestViewed(c.env.DB, a.id, req.id);
  const open = await openReportOf(c.env.DB, a.id, { requestId: req.id });
  if (open) return c.redirect(`/account/payments/reported/${open.publicNo}`, 303);
  const order = req.orderId != null ? (await listOrders(c.env.DB, a.id, 200)).find((o) => o.id === req.orderId) : undefined;
  const [rejected, panel] = await Promise.all([lastRejected(c.env.DB, a.id, { requestId: req.id }), panelState(c)]);
  return page(c, <PayRequestPage lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={panel} request={{ ...req, title: req.kind === "final" && order ? orderTitle(order, a.lang) : req.title }} orderNo={order?.publicNo ?? ""} reported={false} rejected={rejected} />);
});

commerceAccountRoutes.post("/payments/report", requireCustomer, async (c) => {
  const a = c.get("acct");
  const db = c.env.DB;
  if (!(await commerceReady(db))) return unavailable(c);
  if ((await hit(db, "c_report", String(a.id), HOUR_MS)) > 15) return errorPage(c, 403, "form");
  const body = await getBody(c);
  const reference = (body.reference ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
  const rt = c;
  if (body.request) {
    const req = isPublicNo("REQ", body.request) ? await getRequest(db, a.id, body.request) : null;
    if (!req) return errorPage(c, 404, "notfound");
    const r = await createReport(rt, c.env, { accountId: a.id, request: req, amountCents: req.amountCents, reference });
    if (!r.ok) {
      const open = await openReportOf(db, a.id, { requestId: req.id });
      return c.redirect(open ? `/account/payments/reported/${open.publicNo}?n=already` : "/account/payments", 303);
    }
    return c.redirect(`/account/payments/reported/${r.report.publicNo}?n=thanks`, 303);
  }
  const order = isPublicNo("ORD", body.order) ? await getOrder(db, a.id, body.order) : null;
  if (!order) return errorPage(c, 404, "notfound");
  const due = dueNow(order);
  const amount = parseMoney(body.amount);
  const r = await createReport(rt, c.env, { accountId: a.id, order, amountCents: amount ?? -1, reference });
  if (r.ok) return c.redirect(`/account/payments/reported/${r.report.publicNo}?n=thanks`, 303);
  if (r.error === "already") {
    const open = await openReportOf(db, a.id, { orderId: order.id });
    return c.redirect(open ? `/account/payments/reported/${open.publicNo}?n=already` : "/account/payments", 303);
  }
  if (r.error === "amount" && due) {
    const fmt = (n: number) => (n / 100).toFixed(2);
    return page(c, (
      <PayPage
        lang={a.lang} csrf={c.get("cs").csrf} path={`/account/payments/order/${order.publicNo}`} panel={await panelState(c)} title={orderTitle(order, a.lang)} orderNo={order.publicNo}
        amountCents={due.cents} minCents={due.cents} maxCents={order.totalCents - order.paidCents} dueAt={unpaidDeadline(order)} kind="deposit" target={{ order: order.publicNo }} rejected={null}
        error={ct(a.lang, "pay.amountBad", { min: fmt(due.cents), max: fmt(order.totalCents - order.paidCents) })}
      />
    ), 422);
  }
  return c.redirect("/account/payments", 303);
});

commerceAccountRoutes.get("/subscription", requireCustomer, async (c, next) => {
  if (!(await subscriptionsReady(c.env.DB))) return next();
  const a = c.get("acct");
  const [sub, panel] = await Promise.all([getSubscriptionByAccount(c.env.DB, a.id), panelState(c)]);
  return page(c, (
    <SubscriptionPage
      lang={a.lang} csrf={c.get("cs").csrf} path="/account/subscription" panel={panel}
      sub={sub ? { publicNo: sub.publicNo, title: sub.title, amountCents: sub.amountCents, currency: sub.currency, status: sub.status, nextDueAt: sub.nextDueAt, pausedAt: sub.pausedAt } : null}
    />
  ));
});

commerceAccountRoutes.post("/subscription/pause", requireCustomer, async (c) => {
  const a = c.get("acct");
  if (!(await subscriptionsReady(c.env.DB))) return unavailable(c);
  const sub = await getSubscriptionByAccount(c.env.DB, a.id);
  if (sub && sub.status === "active") await pauseSubscription(c.env, sub, { type: "customer" });
  return c.redirect("/account/subscription", 303);
});

commerceAccountRoutes.get("/payments/reported/:no", requireCustomer, async (c, next) => {
  if (!(await commerceReady(c.env.DB))) return next();
  const a = c.get("acct");
  const no = c.req.param("no");
  const report = /^RPT-[2-9A-HJ-NP-Z]{6}$/.test(no) ? await getReport(c.env.DB, a.id, no) : null;
  if (!report) return errorPage(c, 404, "notfound");
  const orders = await listOrders(c.env.DB, a.id, 200);
  const order = orders.find((o) => o.id === report.orderId);
  let title = "";
  if (report.requestId != null) {
    const r = await c.env.DB.prepare("SELECT title, kind FROM payment_requests WHERE id = ? AND account_id = ?").bind(report.requestId, a.id).first<{ title: string; kind: string }>();
    title = r?.kind === "final" && order ? ct(a.lang, "pay.final", { name: orderTitle(order, a.lang) }) : r?.title ?? "";
  } else if (order) {
    title = ct(a.lang, "pay.deposit", { name: orderTitle(order, a.lang) });
  }
  const n = c.req.query("n");
  return page(c, <PayReportedPage lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={await panelState(c)} title={title} orderNo={order?.publicNo ?? ""} report={report} notice={n === "thanks" || n === "already" ? n : null} />);
});

commerceAccountRoutes.get("/receipts/:no", requireCustomer, async (c, next) => {
  if (!(await financeReadyOf(c))) return next();
  const a = c.get("acct");
  const no = c.req.param("no");
  const receipt = /^BL-\d{4}-\d{6}$/.test(no) ? await getReceipt(c.env, a.id, no, a.lang) : null;
  if (!receipt) return errorPage(c, 404, "notfound");
  return page(c, <ReceiptPage lang={a.lang} csrf={c.get("cs").csrf} path={pathOf(c)} panel={await panelState(c)} receipt={receipt} />);
});

async function financeReadyOf(c: CCtx): Promise<boolean> {
  return commerceReady(c.env.DB);
}

export { safeNext };
