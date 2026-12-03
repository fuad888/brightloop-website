// Data for the overview page. Every loader is scoped by the session's account id.
//
// Orders, forms, messages and payments do not exist yet (their tables arrive with the commerce, forms, chat and payment
// stages), so those loaders return empty lists and the overview shows its empty states. Each later stage fills in ITS
// loader here and the page renders the result without further changes; the SQL must keep `WHERE account_id = ?`.
import type { CKey } from "./i18n";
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

// Filled in by later stages (D1 orders and forms, E chat, payments). Empty until then.
async function loadInputNeeded(_db: D1Database, _accountId: number): Promise<InputItem[]> { return []; }
async function loadActiveOrders(_db: D1Database, _accountId: number): Promise<DashOrder[]> { return []; }
async function loadUnreadMessages(_db: D1Database, _accountId: number): Promise<DashMessage[]> { return []; }
async function loadRecentPayments(_db: D1Database, _accountId: number): Promise<DashPayment[]> { return []; }

export async function loadDashboard(db: D1Database, accountId: number): Promise<DashData> {
  const [inputNeeded, orders, messages, payments, notifications] = await Promise.all([
    loadInputNeeded(db, accountId),
    loadActiveOrders(db, accountId),
    loadUnreadMessages(db, accountId),
    loadRecentPayments(db, accountId),
    listNotifications(db, accountId, "all", 3),
  ]);
  return { inputNeeded, orders, messages, payments, notifications };
}
