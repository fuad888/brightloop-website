// Orders: loading (always scoped by account_id), the customer status, checkout (cart -> one order per seller), the
// 14-day unpaid sweep and the final-payment request. Payment writes live in src/payments/api.ts; this file never marks
// anything as paid.
import { azDate } from "../../lib/az-date";
import type { Env } from "../../env";
import type { Lang } from "../../i18n/strings";
import { now } from "../../models/db";
import { startCheckout } from "../../payments/api";
import { decryptField } from "../security";
import { displayNameOf, findById, getProfile } from "../model/accounts";
import type { OrderStatus } from "../dashboard";
import type { MailCtx } from "../notifications/email";
import { sendMail } from "../notifications/outbox";
import { notify } from "../notifications/store";
import { money } from "../views/ui";
import { adminNotify } from "./admin-notify";
import { giftsOfOrders, insertOrderUse, isGiftClash, releaseDeadUse, type Applied } from "./gifts";
import { giftsReady, ordersExtReady } from "./ready";
import { groupBySeller, type CartLine } from "./cart";
import { pick, type Tri } from "./catalog";
import { CURRENCY, DAY_MS, FINAL_DUE_DAYS, REMINDER_BEFORE_DAYS, UNPAID_CANCEL_DAYS, newPublicNo, splitDeposit } from "./money";

// ---------- types ----------

export type DbStatus = "pending_payment" | "information_required" | "confirmed" | "in_progress" | "revision" | "client_review" | "final_payment_due" | "completed" | "cancelled";

export interface ItemView {
  priceId: number | null;
  svc: Tri;
  pkg: Tri;
  desc: Tri;
  amountCents: number;
  currency: string;
}

export interface OrderView {
  id: number;
  publicNo: string;
  accountId: number;
  sellerUserId: number | null;
  sellerName: string;
  status: DbStatus;
  currency: string;
  totalCents: number;
  depositCents: number;
  balanceCents: number;
  paidCents: number;
  intendedCents: number;
  startNow: boolean;
  checkoutRef: string;
  depositPaidAt: number | null;
  finalRequestedAt: number | null;
  finalDueAt: number | null;
  completedAt: number | null;
  cancelledAt: number | null;
  cancelReason: string;
  /** Stage E (migration 0013): the customer asked to cancel after paying the deposit (null otherwise / before the migration). */
  cancelRequestedAt: number | null;
  /** What the customer typed when cancelling. Admin and the customer only; cleared when the account is deleted. */
  cancelRequestReason: string;
  createdAt: number;
  updatedAt: number;
  items: ItemView[];
}

interface RawOrder {
  id: number; public_no: string; account_id: number; seller_user_id: number | null; seller_name: string; status: DbStatus; currency: string;
  total_cents: number; deposit_cents: number; balance_cents: number; paid_cents: number; intended_cents: number; start_now: number; checkout_ref: string;
  deposit_paid_at: number | null; final_requested_at: number | null; final_due_at: number | null; completed_at: number | null; cancelled_at: number | null;
  cancel_reason: string; created_at: number; updated_at: number;
  cancel_requested_at?: number | null; cancel_request_reason?: string;
}
const ORDER_COLS_BASE =
  "id, public_no, account_id, seller_user_id, seller_name, status, currency, total_cents, deposit_cents, balance_cents, paid_cents, intended_cents, start_now, checkout_ref, deposit_paid_at, final_requested_at, final_due_at, completed_at, cancelled_at, cancel_reason, created_at, updated_at";
/** Column list; includes the stage-E columns only once migration 0013 exists, so older databases keep working. */
async function orderCols(db: D1Database): Promise<string> {
  return (await ordersExtReady(db)) ? `${ORDER_COLS_BASE}, cancel_requested_at, cancel_request_reason` : ORDER_COLS_BASE;
}

const noTri = (): Tri => ({ en: "", de: "", az: "" });
function parseTri(s: string): Tri {
  try {
    const o = JSON.parse(s) as Partial<Tri>;
    return { en: typeof o.en === "string" ? o.en : "", de: typeof o.de === "string" ? o.de : "", az: typeof o.az === "string" ? o.az : "" };
  } catch {
    return noTri();
  }
}

function toOrder(r: RawOrder, items: ItemView[]): OrderView {
  return {
    id: r.id, publicNo: r.public_no, accountId: r.account_id, sellerUserId: r.seller_user_id, sellerName: r.seller_name, status: r.status, currency: r.currency,
    totalCents: r.total_cents, depositCents: r.deposit_cents, balanceCents: r.balance_cents, paidCents: r.paid_cents, intendedCents: r.intended_cents,
    startNow: r.start_now === 1, checkoutRef: r.checkout_ref, depositPaidAt: r.deposit_paid_at, finalRequestedAt: r.final_requested_at, finalDueAt: r.final_due_at,
    completedAt: r.completed_at, cancelledAt: r.cancelled_at, cancelReason: r.cancel_reason, cancelRequestedAt: r.cancel_requested_at ?? null, cancelRequestReason: r.cancel_request_reason ?? "", createdAt: r.created_at, updatedAt: r.updated_at, items,
  };
}

/** Items of the given orders. The caller has already scoped `orderIds` to one account (or is an admin). */
export async function loadItems(db: D1Database, orderIds: number[]): Promise<Map<number, ItemView[]>> {
  const out = new Map<number, ItemView[]>();
  if (orderIds.length === 0) return out;
  const results: { order_id: number; price_id: number | null; svc_names: string; pkg_names: string; descs: string; amount_cents: number; currency: string }[] = [];
  // D1 allows at most 100 bound parameters per statement: read in chunks.
  for (let i = 0; i < orderIds.length; i += 90) {
    const part = orderIds.slice(i, i + 90);
    const { results: rows } = await db
      .prepare(`SELECT order_id, price_id, svc_names, pkg_names, descs, amount_cents, currency FROM order_items WHERE order_id IN (${part.map(() => "?").join(",")}) ORDER BY id`)
      .bind(...part)
      .all<(typeof results)[number]>();
    results.push(...rows);
  }
  for (const r of results) {
    const list = out.get(r.order_id) ?? [];
    list.push({ priceId: r.price_id, svc: parseTri(r.svc_names), pkg: parseTri(r.pkg_names), desc: parseTri(r.descs), amountCents: r.amount_cents, currency: r.currency });
    out.set(r.order_id, list);
  }
  return out;
}

async function withItems(db: D1Database, rows: RawOrder[]): Promise<OrderView[]> {
  const items = await loadItems(db, rows.map((r) => r.id));
  return rows.map((r) => toOrder(r, items.get(r.id) ?? []));
}

/** All orders of one account, newest first. */
export async function listOrders(db: D1Database, accountId: number, limit = 100): Promise<OrderView[]> {
  const { results } = await db.prepare(`SELECT ${await orderCols(db)} FROM orders WHERE account_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`).bind(accountId, limit).all<RawOrder>();
  return withItems(db, results);
}

/** One order of THIS account, by its public number. Someone else's order is simply "not found". */
export async function getOrder(db: D1Database, accountId: number, publicNo: string): Promise<OrderView | null> {
  const r = await db.prepare(`SELECT ${await orderCols(db)} FROM orders WHERE account_id = ? AND public_no = ?`).bind(accountId, publicNo).first<RawOrder>();
  return r ? (await withItems(db, [r]))[0] : null;
}

/** Orders of one checkout (account-scoped). */
export async function ordersOfCheckout(db: D1Database, accountId: number, ref: string): Promise<OrderView[]> {
  const { results } = await db.prepare(`SELECT ${await orderCols(db)} FROM orders WHERE account_id = ? AND checkout_ref = ? ORDER BY id`).bind(accountId, ref).all<RawOrder>();
  return withItems(db, results);
}

/** Admin only (no account scope): one order by public number. */
export async function getOrderAdmin(db: D1Database, publicNo: string): Promise<OrderView | null> {
  const r = await db.prepare(`SELECT ${await orderCols(db)} FROM orders WHERE public_no = ?`).bind(publicNo).first<RawOrder>();
  return r ? (await withItems(db, [r]))[0] : null;
}

export interface HistoryRow { status: string; actorType: string; actorLabel: string; createdAt: number }
/** History of an order the caller already proved access to. */
export async function orderHistory(db: D1Database, orderId: number): Promise<HistoryRow[]> {
  const { results } = await db
    .prepare("SELECT status, actor_type, actor_label, created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at, id")
    .bind(orderId)
    .all<{ status: string; actor_type: string; actor_label: string; created_at: number }>();
  return results.map((r) => ({ status: r.status, actorType: r.actor_type, actorLabel: r.actor_label, createdAt: r.created_at }));
}

// ---------- display helpers ----------

/** The one status the customer sees (plan section 5.5). */
export function customerStatus(s: DbStatus): OrderStatus {
  switch (s) {
    case "pending_payment": return "deposit";
    case "information_required": return "input";
    case "confirmed": case "in_progress": case "revision": return "in_progress";
    case "client_review": return "review";
    case "final_payment_due": return "final";
    case "completed": return "done";
    case "cancelled": return "cancelled";
  }
}

/** "Starter website", or "Starter website +1" for an order with several packages. */
export function orderTitle(o: Pick<OrderView, "items">, lang: Lang): string {
  const first = o.items[0] ? pick(o.items[0].pkg, lang) : "";
  return o.items.length > 1 ? `${first} +${o.items.length - 1}` : first;
}
/** All package names, comma separated (emails). */
export const orderNames = (o: Pick<OrderView, "items">, lang: Lang): string => o.items.map((i) => pick(i.pkg, lang)).join(", ");

/** Deposit deadline: the order is cancelled automatically at this moment if nothing was paid. */
export const unpaidDeadline = (o: Pick<OrderView, "createdAt">): number => o.createdAt + UNPAID_CANCEL_DAYS * DAY_MS;

export const fmtDate = (lang: Lang, ms: number): string =>
  lang === "az"
    ? azDate(new Date(ms), true)
    : new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(ms));

// ---------- people (emails) ----------

export interface Person {
  accountId: number;
  email: string;
  lang: Lang;
  /** Greeting name (the account is verified when this is used). */
  name: string;
  /** Receipt/admin label: full name or contact person. */
  customer: string;
  /** "" or " — Company, VÖEN 123" (company accounts). */
  companyLine: string;
  companyName: string;
  voen: string;
  accountType: "individual" | "company";
  verified: boolean;
  publicNo: string;
}

export async function loadPerson(db: D1Database, env: Env, accountId: number): Promise<Person | null> {
  const a = await findById(db, accountId);
  if (!a || a.status !== "active") return null;
  const p = await getProfile(db, accountId);
  const name = displayNameOf(a, p);
  let voen = "";
  if (p?.tax_id_enc) {
    try {
      voen = await decryptField(env, "tax_id", a.public_no, p.tax_id_enc);
    } catch {
      voen = "";
    }
  }
  const companyName = a.account_type === "company" ? p?.company_name ?? "" : "";
  const companyLine = a.account_type === "company" && companyName ? ` — ${companyName}` : ""; // never the VÖEN: this line also reaches admin pages (the receipt adds it for the customer itself)
  return { accountId, email: a.email, lang: a.lang, name, customer: name, companyLine, companyName, voen, accountType: a.account_type, verified: a.email_verified_at != null, publicNo: a.public_no };
}

/** Admin-side display name of an account by its public number ("" when the account is gone). Resolved at render time, never stored. */
export async function personLabelByNo(db: D1Database, env: Env, publicNo: string): Promise<string> {
  if (!/^[A-Z0-9-]{3,20}$/.test(publicNo)) return "";
  const r = await db.prepare("SELECT id FROM customer_accounts WHERE public_no = ?").bind(publicNo).first<{ id: number }>();
  const p = r ? await loadPerson(db, env, r.id) : null;
  return p ? p.customer + p.companyLine : "";
}

/** Sends a customer email (retry-queued on failure) from anywhere that has a MailCtx. */
export function mailCustomer(rt: MailCtx, env: Env, p: Person, kind: Parameters<typeof sendMail>[2], vars: Omit<Parameters<typeof sendMail>[4], "lang" | "origin" | "name">, dedupeKey?: string): void {
  sendMail(rt, env, kind, p.email, { ...vars, lang: p.lang, origin: originOf(rt, env), name: p.name }, { accountId: p.accountId, dedupeKey });
}

export function originOf(rt: MailCtx, env: Env): string {
  const u = new URL(rt.req.url);
  const canon = new URL(env.SITE_URL);
  const known = u.host === canon.host || (env.PREVIEW_HOST || "").trim() === u.host || u.hostname === "localhost" || u.hostname === "127.0.0.1";
  return known ? u.origin : canon.origin;
}

/** Superadmin address for emails ("" = admin is told only through the bell). */
const adminAddress = (env: Env) => (env.ADMIN_NOTIFY_EMAIL || "").trim();

export function mailAdmin(rt: MailCtx, env: Env, kind: Parameters<typeof sendMail>[2], vars: Omit<Parameters<typeof sendMail>[4], "lang" | "origin">, dedupeKey?: string, accountId?: number): void {
  const to = adminAddress(env);
  if (!to) return;
  // accountId ties a queued (retry) copy to the customer, so deleting the account also removes it. Never pass a VÖEN in `vars`.
  sendMail(rt, env, kind, to, { ...vars, lang: "en", origin: originOf(rt, env) }, { dedupeKey, accountId });
}

/** A member seller's address: the contact email of their team profile (empty = no email, they see the order in their panel). */
export async function memberAddress(db: D1Database, userId: number): Promise<{ email: string; name: string } | null> {
  try {
    const r = await db
      .prepare("SELECT t.contact_email AS email, u.display_name AS name FROM team_profiles t JOIN users u ON u.id = t.user_id WHERE t.user_id = ? AND u.active = 1")
      .bind(userId)
      .first<{ email: string; name: string }>();
    return r && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email || "") ? r : null;
  } catch {
    return null;
  }
}

// ---------- checkout ----------

export interface CheckoutInput {
  /** Hidden form value that identifies this checkout page: submitting twice creates ONE set of orders. */
  key: string;
  /** What the customer chose to pay now (cents), already parsed. */
  amountCents: number;
  terms: boolean;
  refund: boolean;
  startNow: boolean;
  ipHash: string;
  termsVersion: string;
  /** Hash of the (package, price) pairs the customer saw on the checkout page (see cartHash). */
  cartHash: string;
  /** The gift the customer saw applied (server-computed, see checkoutGifts); null or absent = none. */
  gift?: Applied | null;
}

export type CheckoutOutcome =
  | { ok: true; ref: string; orders: OrderView[]; duplicate: boolean }
  | { ok: false; error: "empty" | "amount" | "consent" | "conflict" | "changed" };

async function sha256Short(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Fingerprint of what the customer is looking at: the (package id, price in cents) pairs and the applied gift. */
export function cartHash(lines: CartLine[], gift: Applied | null = null): Promise<string> {
  const items = lines.map((l) => `${l.priceId}:${l.pkg.amountCents}`).sort().join(",");
  return sha256Short(gift ? `${items}|${gift.code}:${gift.discountCents}` : items);
}

/** The smallest and largest amount a customer may enter at checkout: the sum of the deposits, up to the total (after a gift). */
export function checkoutBounds(lines: CartLine[], gift: Applied | null = null): { min: number; max: number; groups: ReturnType<typeof groupBySeller> } {
  const groups = groupBySeller(lines, splitDeposit).map((g) => {
    if (!gift?.discountCents || g.key !== gift.groupKey) return g;
    const totalCents = g.totalCents - gift.discountCents;
    return { ...g, totalCents, depositCents: splitDeposit(totalCents).deposit };
  });
  return { min: groups.reduce((s, g) => s + g.depositCents, 0), max: groups.reduce((s, g) => s + g.totalCents, 0), groups };
}

/**
 * Turns the (re-priced) cart lines into one order per seller. Prices come from `lines`, which the caller loaded from the
 * CURRENT catalogue; nothing the browser sent is used for money except the up-front amount, which is range-checked here.
 * Everything is written in ONE batch: orders, snapshots, status history, consents and the emptied cart.
 */
export async function placeOrder(env: Env, accountId: number, cartId: number, lines: CartLine[], input: CheckoutInput): Promise<CheckoutOutcome> {
  const db = env.DB;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(input.key)) return { ok: false, error: "conflict" };
  const ref = await sha256Short(`${accountId}:${input.key}`);
  // A repeated submit: the orders already exist, answer with the same set.
  const existing = await ordersOfCheckout(db, accountId, ref);
  if (existing.length) return { ok: true, ref, orders: existing, duplicate: true };
  if (lines.length === 0) return { ok: false, error: "empty" };
  // The page the customer confirmed must still match the current catalogue and cart; otherwise nothing is ordered.
  const gift = input.gift ?? null;
  if (input.cartHash !== (await cartHash(lines, gift))) return { ok: false, error: "changed" };
  if (!input.terms || !input.refund) return { ok: false, error: "consent" };
  const { min, max, groups } = checkoutBounds(lines, gift);
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents < min || input.amountCents > max) return { ok: false, error: "amount" };

  // Informational split of the chosen amount: every order gets its minimum deposit, extra goes to the oldest order first.
  let extra = input.amountCents - min;
  const intended = new Map<string, number>();
  for (const g of groups) {
    const add = Math.min(extra, g.totalCents - g.depositCents);
    extra -= add;
    intended.set(g.key, g.depositCents + add);
  }

  const t = now();
  const stmts: D1PreparedStatement[] = [];
  const nos: string[] = [];
  for (const g of groups) {
    const no = newPublicNo("ORD");
    nos.push(no);
    const { deposit, balance } = splitDeposit(g.totalCents);
    stmts.push(
      db
        .prepare(
          `INSERT INTO orders (public_no, account_id, seller_user_id, seller_name, status, currency, total_cents, deposit_cents, balance_cents, paid_cents,
                               intended_cents, start_now, checkout_ref, idempotency_key, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'pending_payment', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(no, accountId, g.sellerUserId, g.sellerName.slice(0, 120), CURRENCY, g.totalCents, deposit, balance, intended.get(g.key) ?? deposit, input.startNow ? 1 : 0, ref, `${ref}:${g.key}`, t, t),
    );
    // Order items keep the list price; the gift explains why the total is lower.
    if (gift && g.key === gift.groupKey) stmts.push(releaseDeadUse(db, gift.codeId, t), insertOrderUse(db, gift.codeId, accountId, no, gift.discountCents, t));
    for (const l of g.lines) {
      stmts.push(
        db
          .prepare(
            `INSERT INTO order_items (order_id, price_id, service_id, svc_names, pkg_names, descs, amount_cents, currency, snapshot_at)
             VALUES ((SELECT id FROM orders WHERE public_no = ?), ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(no, l.pkg.id, l.pkg.serviceId, JSON.stringify(l.pkg.serviceNames), JSON.stringify(l.pkg.names), JSON.stringify(l.pkg.descs), l.pkg.amountCents, CURRENCY, t),
      );
    }
    stmts.push(
      db
        .prepare("INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) VALUES ((SELECT id FROM orders WHERE public_no = ?), 'pending_payment', 'customer', 'checkout', ?)")
        .bind(no, t),
    );
  }
  const consent = (doc: string) =>
    db.prepare("INSERT INTO consents (account_id, document, version, context, ip_hash, created_at) VALUES (?, ?, ?, 'checkout', ?, ?)").bind(accountId, doc, input.termsVersion, input.ipHash, t);
  stmts.push(consent("terms"), consent("refund"));
  if (input.startNow) stmts.push(consent("immediate_start"));
  stmts.push(db.prepare("DELETE FROM cart_items WHERE cart_id = ?").bind(cartId), db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").bind(t, cartId));

  try {
    await db.batch(stmts);
  } catch (e) {
    // The code was used or revoked between the page and the button: nothing was written.
    if (isGiftClash(e)) return { ok: false, error: "changed" };
    if (e instanceof Error && /UNIQUE constraint failed: orders\.(idempotency_key|public_no)/i.test(e.message)) {
      // Two submits raced (or a public number collided): if the set exists now, it is the answer.
      const again = await ordersOfCheckout(db, accountId, ref);
      if (again.length) return { ok: true, ref, orders: again, duplicate: true };
      return { ok: false, error: "conflict" };
    }
    throw e;
  }
  const orders = await ordersOfCheckout(db, accountId, ref);
  return { ok: true, ref, orders, duplicate: false };
}

/** What happens after the orders exist (release 1: nothing online, the owner is told). Never throws. */
export async function afterCheckout(rt: MailCtx, env: Env, accountId: number, ref: string, orders: OrderView[]): Promise<void> {
  try {
    const db = env.DB;
    // Races the synchronous startCheckout() call in routes.tsx (this runs via waitUntil, started just before it). The
    // idempotency key both calls share (checkoutRef) means at most one Paddle transaction / pending payment is ever
    // kept; this call's own result is unused either way. Online disabled: still a no-op, { manual: true }.
    await startCheckout(env, { accountId, orderIds: orders.map((o) => o.id), lang: "en", checkoutRef: ref });
    const person = await loadPerson(db, env, accountId);
    if (!person) return;
    for (const o of orders) {
      const L = person.lang;
      await notify(env, accountId, "payment.deposit_due", { order: o.publicNo, amountCents: o.depositCents, currency: o.currency }, `order-new-${o.publicNo}`, `/account/payments/order/${o.publicNo}`);
      mailCustomer(rt, env, person, "orderReceived", {
        order: o.publicNo, service: orderNames(o, L), seller: o.sellerName, amount: money(L, o.totalCents, o.currency), deposit: money(L, o.depositCents, o.currency), link: `/account/orders/${o.publicNo}`,
      }, `order-received-${o.publicNo}`);
      mailAdmin(rt, env, "adminNewOrder", {
        order: o.publicNo, customer: person.customer + (person.companyName ? ` — ${person.companyName}` : ""), service: orderNames(o, "en"), seller: o.sellerName,
        amount: money("en", o.totalCents, o.currency), deposit: money("en", o.depositCents, o.currency),
      }, `admin-order-${o.publicNo}`, accountId);
      if (o.sellerUserId != null) {
        const m = await memberAddress(db, o.sellerUserId);
        if (m) sendMail(rt, env, "memberNewOrder", m.email, { lang: "en", origin: originOf(rt, env), name: m.name, order: o.publicNo, service: orderNames(o, "en"), customer: person.customer }, { dedupeKey: `member-order-${o.publicNo}` });
      }
    }
    if (await giftsReady(db)) {
      for (const [orderId, g] of await giftsOfOrders(db, orders.map((o) => o.id))) {
        const o = orders.find((x) => x.id === orderId)!;
        mailAdmin(rt, env, "adminGiftUsed", {
          customer: person.customer + (person.companyName ? ` — ${person.companyName}` : ""), title: g.gift.name.en, giftCode: g.code,
          note: `Order ${o.publicNo}: ${g.discountCents ? `discount ${money("en", g.discountCents, o.currency)}` : "no price change, apply the benefit by hand"}, order total ${money("en", o.totalCents, o.currency)}`,
          link: `/admin/orders/${o.publicNo}`,
        }, `gift-order-${o.publicNo}`, accountId);
      }
    }
    const list = orders.map((o) => `${o.publicNo} (${orderNames(o, "en")}, ${money("en", o.totalCents, o.currency)})`).join(" and ");
    await adminNotify(db, "order.new", { acct: person.publicNo, orders: list }, orders.length === 1 ? `/admin/orders/${orders[0].publicNo}` : "/admin/orders", `order-new-${ref}`);
  } catch (e) {
    console.error("afterCheckout failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
}

// ---------- final payment request (superadmin) ----------

export type FinalResult = { ok: true; requestNo: string } | { ok: false; error: "state" | "nothing_due" };

/**
 * The seller marks the work ready: the order moves to "Final payment due" and a payment request for the rest (total - paid)
 * is created and sent. If nothing remains (the customer prepaid in full) the order completes at once.
 */
export async function requestFinalPayment(rt: MailCtx, env: Env, order: OrderView, adminUserId: number, adminUsername: string, actorType: "admin" | "seller" = "admin"): Promise<FinalResult> {
  const db = env.DB;
  if (!["confirmed", "in_progress", "revision", "client_review"].includes(order.status)) return { ok: false, error: "state" };
  // A pending cancellation request freezes the order: the final payment cannot be asked for while a refund is being settled.
  if (order.cancelRequestedAt != null) return { ok: false, error: "state" };
  const t = now();
  const rest = order.totalCents - order.paidCents;
  // Every later statement writes only if the order UPDATE above it really changed the row (double click, cancellation in between).
  const done = (status: string) => ({ sql: `EXISTS (SELECT 1 FROM orders WHERE id = ? AND status = '${status}' AND updated_at = ?)`, args: [order.id, t] as unknown[] });
  const audit = (cond: { sql: string; args: unknown[] }) =>
    db
      .prepare(`INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) SELECT ?, ?, 'order.final_requested', 'order', ?, ?, ?, 'admin' WHERE ${cond.sql}`)
      .bind(adminUserId, adminUsername, order.publicNo, `rest ${rest}`, t, ...cond.args);
  if (rest <= 0) {
    const cond = done("completed");
    const res = await db.batch([
      db.prepare("UPDATE orders SET status = 'completed', completed_at = ?1, updated_at = ?1 WHERE id = ?2 AND status = ?3 AND cancel_requested_at IS NULL").bind(t, order.id, order.status),
      db.prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) SELECT ?, 'completed', ?, 'already paid in full', ? WHERE ${cond.sql}`).bind(order.id, actorType, t, ...cond.args),
      audit(cond),
    ]);
    return { ok: false, error: (res[0].meta.changes ?? 0) > 0 ? "nothing_due" : "state" };
  }
  const due = t + FINAL_DUE_DAYS * DAY_MS;
  const no = newPublicNo("REQ");
  const title = `${orderTitle(order, "en")} — final payment`;
  const cond = done("final_payment_due");
  try {
    const res = await db.batch([
      db.prepare("UPDATE orders SET status = 'final_payment_due', final_requested_at = ?1, final_due_at = ?2, updated_at = ?1 WHERE id = ?3 AND status = ?4 AND cancel_requested_at IS NULL").bind(t, due, order.id, order.status),
      db.prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) SELECT ?, 'final_payment_due', ?, 'final_requested', ? WHERE ${cond.sql}`).bind(order.id, actorType, t, ...cond.args),
      db
        .prepare(
          `INSERT INTO payment_requests (public_no, account_id, order_id, kind, title, note, amount_cents, currency, due_at, status, created_by, created_at, sent_at)
           SELECT ?, ?, ?, 'final', ?, '', ?, ?, ?, 'sent', ?, ?, ? WHERE ${cond.sql}`,
        )
        .bind(no, order.accountId, order.id, title.slice(0, 160), rest, order.currency, due, adminUserId, t, t, ...cond.args),
      audit(cond),
    ]);
    if ((res[0].meta.changes ?? 0) === 0) return { ok: false, error: "state" };
  } catch (e) {
    if (e instanceof Error && /constraint/i.test(e.message)) return { ok: false, error: "state" };
    throw e;
  }
  const person = await loadPerson(db, env, order.accountId);
  if (person) {
    await notify(env, order.accountId, "payment.final_requested", { order: order.publicNo, amountCents: rest, currency: order.currency, dueAt: due }, `final-${order.publicNo}`, `/account/payments/request/${no}`);
    mailCustomer(rt, env, person, "finalPayment", {
      order: order.publicNo, service: orderNames(order, person.lang), amount: money(person.lang, rest, order.currency), dueDate: fmtDate(person.lang, due), link: `/account/payments/request/${no}`,
    }, `final-${order.publicNo}`);
  }
  return { ok: true, requestNo: no };
}

// ---------- 14-day sweep ----------

interface SweepRow { id: number; account_id: number; public_no: string; created_at: number }

/**
 * Unpaid-deposit housekeeping. `at` is the clock (tests pass a different one; the cron job of stage H1 passes now):
 *  - an order with NOTHING paid whose deposit is 11+ days old gets one reminder ("cancelled in 3 days");
 *  - 14+ days old it is cancelled automatically and the customer is told.
 * An order with an open "I have paid" report is never touched (it is waiting for the superadmin), and neither is one
 * with a partial payment (money was received: the superadmin decides).
 */
export async function runUnpaidSweep(env: Env, rt: MailCtx, at: number = now()): Promise<{ reminded: number; cancelled: number }> {
  const db = env.DB;
  const open = `status = 'pending_payment' AND paid_cents = 0 AND NOT EXISTS (SELECT 1 FROM payment_reports r WHERE r.order_id = orders.id AND r.status = 'reported')`;
  let reminded = 0;
  let cancelled = 0;

  const toCancel = await db.prepare(`SELECT id, account_id, public_no, created_at FROM orders WHERE ${open} AND created_at <= ? ORDER BY created_at LIMIT 50`).bind(at - UNPAID_CANCEL_DAYS * DAY_MS).all<SweepRow>();
  for (const r of toCancel.results) {
    const res = await db.batch([
      db.prepare(`INSERT INTO order_status_history (order_id, status, actor_type, actor_label, created_at) SELECT id, 'cancelled', 'system', 'unpaid_14_days', ?2 FROM orders WHERE id = ?1 AND ${open}`).bind(r.id, at),
      db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ?2, cancel_reason = 'unpaid_14_days', updated_at = ?2 WHERE id = ?1 AND ${open}`).bind(r.id, at),
    ]);
    if ((res[1].meta.changes ?? 0) === 0) continue;
    cancelled++;
    const o = await getOrder(db, r.account_id, r.public_no);
    const person = o ? await loadPerson(db, env, r.account_id) : null;
    if (o && person) {
      await notify(env, r.account_id, "order.cancelled", { order: o.publicNo }, `cancel-${o.publicNo}`, `/account/orders/${o.publicNo}`);
      mailCustomer(rt, env, person, "autoCancelled", { order: o.publicNo, service: orderNames(o, person.lang) }, `cancel-${o.publicNo}`);
    }
  }

  const toRemind = await db
    .prepare(`SELECT id, account_id, public_no, created_at FROM orders WHERE ${open} AND reminder_sent_at IS NULL AND created_at <= ? AND created_at > ? ORDER BY created_at LIMIT 50`)
    .bind(at - (UNPAID_CANCEL_DAYS - REMINDER_BEFORE_DAYS) * DAY_MS, at - UNPAID_CANCEL_DAYS * DAY_MS)
    .all<SweepRow>();
  for (const r of toRemind.results) {
    const res = await db.prepare("UPDATE orders SET reminder_sent_at = ? WHERE id = ? AND reminder_sent_at IS NULL").bind(at, r.id).run();
    if ((res.meta.changes ?? 0) === 0) continue;
    reminded++;
    const o = await getOrder(db, r.account_id, r.public_no);
    const person = o ? await loadPerson(db, env, r.account_id) : null;
    if (o && person) {
      const due = unpaidDeadline(o);
      await notify(env, r.account_id, "order.reminder", { order: o.publicNo, dueAt: due }, `remind-${o.publicNo}`, `/account/payments/order/${o.publicNo}`);
      mailCustomer(rt, env, person, "unpaidReminder", { order: o.publicNo, service: orderNames(o, person.lang), dueDate: fmtDate(person.lang, due), link: `/account/orders/${o.publicNo}` }, `remind-${o.publicNo}`);
    }
  }
  return { reminded, cancelled };
}
