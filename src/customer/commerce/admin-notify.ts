// The superadmin's notification list and bell (table admin_notifications, migration 0011). English only.
// Every row is created with a dedupe key, so a retried job never notifies twice. Reads tolerate the table not existing yet.
import { now } from "../../models/db";
import { orFallback, tableMissing } from "../notifications/store";

export type AdminNotifKind =
  | "order.new" | "payment.reported" | "payment.confirmed" | "payment.reminder" | "payment.rejected"
  | "order.cancel_requested" | "refund.agreed" | "orders.reassigned" | "handover.confirmed" | "handover.stalled"
  | "chat.new" | "form.submitted" | "support.new" | "support.reply" | "subscription.auto_paused";

/** Small JSON: strings and numbers only. Never a card number, password or message text. */
export type AdminNotifParams = Record<string, string | number>;

export async function adminNotify(db: D1Database, kind: AdminNotifKind, params: AdminNotifParams, link: string, dedupeKey: string): Promise<boolean> {
  try {
    const r = await db
      .prepare("INSERT OR IGNORE INTO admin_notifications (kind, params, link, dedupe_key, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(kind, JSON.stringify(params).slice(0, 1500), /^\/admin(\/[A-Za-z0-9._~%/?=&-]*)?$/.test(link) ? link : "", dedupeKey.slice(0, 120), now())
      .run();
    return (r.meta.changes ?? 0) > 0;
  } catch (e) {
    if (tableMissing(e)) return false;
    throw e;
  }
}

export async function adminUnreadCount(db: D1Database): Promise<number> {
  return orFallback(db.prepare("SELECT COUNT(*) AS n FROM admin_notifications WHERE read_at IS NULL").first<{ n: number }>().then((r) => r?.n ?? 0), 0);
}

export interface AdminNotifItem { id: number; kind: string; params: AdminNotifParams; link: string; read: boolean; createdAt: number }

export async function listAdminNotifs(db: D1Database, unreadOnly: boolean, limit: number): Promise<AdminNotifItem[]> {
  return orFallback(
    db
      .prepare(`SELECT id, kind, params, link, read_at, created_at FROM admin_notifications ${unreadOnly ? "WHERE read_at IS NULL" : ""} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .bind(limit)
      .all<{ id: number; kind: string; params: string; link: string; read_at: number | null; created_at: number }>()
      .then((r) =>
        r.results.map((x) => {
          let params: AdminNotifParams = {};
          try {
            const p = JSON.parse(x.params);
            if (p && typeof p === "object" && !Array.isArray(p)) params = p as AdminNotifParams;
          } catch {
            // unreadable params: shown without details
          }
          return { id: x.id, kind: x.kind, params, link: x.link, read: x.read_at != null, createdAt: x.created_at };
        }),
      ),
    [],
  );
}

export async function markAdminRead(db: D1Database, id: number | null): Promise<void> {
  await orFallback(
    (id == null
      ? db.prepare("UPDATE admin_notifications SET read_at = ? WHERE read_at IS NULL").bind(now())
      : db.prepare("UPDATE admin_notifications SET read_at = ? WHERE id = ? AND read_at IS NULL").bind(now(), id)
    ).run().then(() => undefined),
    undefined,
  );
}
