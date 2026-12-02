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
 * Everything that must be settled before the account can be deleted: open orders, unpaid balances, active
 * subscriptions. Stage B has no orders yet, so nothing blocks. Every query added here MUST be scoped by accountId.
 */
export async function deletionBlockers(_db: D1Database, _accountId: number): Promise<DeletionBlocker[]> {
  return [];
}
