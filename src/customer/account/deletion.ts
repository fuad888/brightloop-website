import type { Lang } from "../../i18n/strings";
import { commerceReady } from "../commerce/ready";
import { getOrder, orderTitle } from "../commerce/orders";
import { money } from "../views/ui";
// Account deletion rules. Later stages (orders, payments, subscriptions) add their own queries to
// deletionBlockers(); the UI (security page, "delete-blocked" screen) and the delete route already use it.
export interface DeletionBlocker {
  kind: "open_order" | "unpaid_balance";
  /** Short reference shown to the customer, e.g. an order number. */
  ref: string;
  /** Second line, e.g. "AI chatbot" or "Final payment · $400.00". */
  detail: string;
  /** Customer-panel link to resolve it. */
  href: string;
}

/**
 * Everything that must be settled before the account can be deleted: open orders and unpaid payment requests (subscriptions
 * follow in the payments release). Every query is scoped by accountId; without migration 0011 nothing blocks.
 */
export async function deletionBlockers(db: D1Database, accountId: number, lang: Lang = "en"): Promise<DeletionBlocker[]> {
  if (!(await commerceReady(db))) return [];
  const orders = await db
    .prepare("SELECT id, public_no, status FROM orders WHERE account_id = ? AND status NOT IN ('completed', 'cancelled') ORDER BY created_at LIMIT 20")
    .bind(accountId)
    .all<{ id: number; public_no: string; status: string }>();
  const out: DeletionBlocker[] = [];
  for (const o of orders.results) {
    const full = await getOrder(db, accountId, o.public_no);
    out.push({ kind: "open_order", ref: o.public_no, detail: full ? orderTitle(full, lang) : "", href: `/account/orders/${o.public_no}` });
  }
  const reqs = await db
    .prepare("SELECT public_no, title, amount_cents, currency FROM payment_requests WHERE account_id = ? AND status IN ('sent', 'viewed') ORDER BY created_at LIMIT 20")
    .bind(accountId)
    .all<{ public_no: string; title: string; amount_cents: number; currency: string }>();
  for (const r of reqs.results) out.push({ kind: "unpaid_balance", ref: r.public_no, detail: `${r.title} · ${money(lang, r.amount_cents, r.currency)}`, href: `/account/payments/request/${r.public_no}` });
  return out;
}
