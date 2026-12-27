// "Is migration 0011 / 0012 applied?" Code may be deployed before the owner applies a migration; the site and /account must
// keep working then, so every commerce entry point asks first. A positive answer is cached; a negative one is re-checked
// after 30 seconds.
const cache = new Map<string, { ok: boolean; at: number }>();

async function tableReady(db: D1Database, key: string, table: string): Promise<boolean> {
  const c = cache.get(key);
  if (c && (c.ok || Date.now() - c.at < 30_000)) return c.ok;
  try {
    await db.prepare(`SELECT 1 FROM ${table} LIMIT 1`).first();
    cache.set(key, { ok: true, at: Date.now() });
    return true;
  } catch (e) {
    if (e instanceof Error && /no such table/i.test(e.message)) {
      cache.set(key, { ok: false, at: Date.now() });
      return false;
    }
    throw e;
  }
}

/** Migration 0011 (carts, orders, payments, ...). */
export const commerceReady = (db: D1Database) => tableReady(db, "commerce", "orders");
/** Migration 0012 (receipt counters). Recording payments needs both. */
export const financeReady = (db: D1Database) => tableReady(db, "finance", "receipt_counters");
/** Migration 0014 (chat, forms, files, Support). Before it the order page has no chat and Support shows the contact form link. */
export const collabReady = (db: D1Database) => tableReady(db, "collab", "support_tickets");
/** Migration 0013 (cancellation, refunds, handover, payouts per order). Before it, orders behave exactly as in stage D1. */
export const ordersExtReady = (db: D1Database) => tableReady(db, "orders-ext", "order_refunds");
/** Migration 0016 (monthly technical-support subscriptions). Before it, the Subscription section and admin "Monthly" kind are hidden. */
export const subscriptionsReady = (db: D1Database) => tableReady(db, "subscriptions", "subscriptions");
/** Migration 0019 (gift codes). Before it there is no gift page and checkout applies nothing. */
export const giftsReady = (db: D1Database) => tableReady(db, "gifts", "gift_codes");
