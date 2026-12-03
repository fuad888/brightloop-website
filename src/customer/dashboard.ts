// Data for the overview page. Every loader is scoped by the session's account id.
//
// Orders, forms, messages and payments do not exist yet (their tables arrive with the commerce, forms, chat and payment
// stages), so those loaders return empty lists and the overview shows its empty states. Each later stage fills in ITS
// loader here and the page renders the result without further changes; the SQL must keep `WHERE account_id = ?`.
import type { Lang } from "../i18n/strings";
import { collabReady, commerceReady } from "./commerce/ready";
import { customerUnread } from "./collab/chat";
import { openResponsesOfAccount } from "./collab/forms";
import { customerStatus, fmtDate, getOrder, listOrders, orderTitle } from "./commerce/orders";
import { listPayments } from "../payments/api";
import type { CKey } from "./i18n";
import { ct } from "./i18n";
import type { NotificationItem } from "./notifications/store";
import { listNotifications } from "./notifications/store";

export type OrderStatus = "deposit" | "input" | "in_progress" | "review" | "final" | "done" | "cancelled";

/** "Your input needed": a form to fill in or a final payment to make. */
export interface InputItem { title: string; sub: string; action: "fill" | "view"; href: string }
export interface DashOrder { title: string; sub: string; status: OrderStatus; href: string }
export interface DashMessage { count: number; sub: string; href: string }
export interface DashPayment { amountCents: number; currency: string; paidAt: number; receiptNo: string; href: string }

export interface DashData {
  inputNeeded: InputItem[];
  orders: DashOrder[];
  messages: DashMessage[];
  payments: DashPayment[];
  notifications: NotificationItem[];
}

export const STATUS_KEY: Record<OrderStatus, CKey> = {
  deposit: "st.deposit", input: "st.input", in_progress: "st.in_progress", review: "st.review", final: "st.final", done: "st.done", cancelled: "st.cancelled",
};

// Orders and payments are real (stage D1); forms and messages arrive in later stages and stay empty until then.
async function loadInputNeeded(db: D1Database, accountId: number, lang: Lang): Promise<InputItem[]> {
  if (!(await commerceReady(db))) return [];
  // "Your input needed" for now: a final payment that is due (forms are added by the forms stage).
  const orders = (await listOrders(db, accountId, 50)).filter((o) => o.status === "final_payment_due");
  const out: InputItem[] = orders.map((o) => ({
    title: orderTitle(o, lang),
    sub: `${ct(lang, "st.final")} · ${o.publicNo}`,
    action: "view" as const,
    href: `/account/orders/${o.publicNo}`,
  }));
  // Forms waiting for the customer (new, in progress, or sent back with a comment).
  if (await collabReady(db)) {
    for (const f of await openResponsesOfAccount(db, accountId)) {
      out.push({ title: f.version.title, sub: `${ct(lang, f.status === "needs_changes" ? "ov.formFix" : "ov.formTo")} · ${f.orderNo}`, action: "fill", href: `/account/forms/${f.publicNo}` });
    }
  }
  return out;
}
async function loadActiveOrders(db: D1Database, accountId: number, lang: Lang): Promise<DashOrder[]> {
  if (!(await commerceReady(db))) return [];
  const orders = (await listOrders(db, accountId, 50)).filter((o) => o.status !== "cancelled").slice(0, 5);
  return orders.map((o) => {
    return { title: orderTitle(o, lang), sub: `${o.publicNo} · ${o.sellerName} · ${fmtDate(lang, o.updatedAt)}`, status: customerStatus(o.status), href: `/account/orders/${o.publicNo}` };
  });
}
async function loadUnreadMessages(db: D1Database, accountId: number): Promise<DashMessage[]> {
  if (!(await commerceReady(db)) || !(await collabReady(db))) return [];
  const unread = await customerUnread(db, accountId);
  const out: DashMessage[] = [];
  for (const [no, count] of unread) {
    const o = await getOrder(db, accountId, no);
    if (o) out.push({ count, sub: `${o.sellerName} · ${no}`, href: `/account/orders/${no}` });
  }
  return out.slice(0, 5);
}
async function loadRecentPayments(db: D1Database, accountId: number): Promise<DashPayment[]> {
  if (!(await commerceReady(db))) return [];
  const pays = await listPayments(db, accountId, 3);
  return pays.map((p) => ({ amountCents: p.amountCents, currency: p.currency, paidAt: p.receivedAt, receiptNo: p.receiptNo, href: `/account/receipts/${p.receiptNo}` }));
}

export async function loadDashboard(db: D1Database, accountId: number, lang: Lang = "en"): Promise<DashData> {
  const [inputNeeded, orders, messages, payments, notifications] = await Promise.all([
    loadInputNeeded(db, accountId, lang),
    loadActiveOrders(db, accountId, lang),
    loadUnreadMessages(db, accountId),
    loadRecentPayments(db, accountId),
    listNotifications(db, accountId, "all", 3),
  ]);
  return { inputNeeded, orders, messages, payments, notifications };
}
