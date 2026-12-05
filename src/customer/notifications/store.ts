// In-app notifications (table `notifications`, migration 0010). Every query is scoped by account_id.
// Until migration 0010 is applied the table does not exist: reads then return "nothing" and writes are skipped, so the
// panel keeps working (see tableMissing()).
import type { Env } from "../../env";
import { randomBytes, toHex } from "../../lib/crypto";
import { now } from "../../models/db";
import { isNotifKind, NOTIF_KINDS, type NotifCategory, type NotifFilter, type NotifKind, type NotifParams } from "./kinds";

/** True for the "no such table" error of a migration that has not been applied yet. */
export function tableMissing(e: unknown): boolean {
  return e instanceof Error && /no such (table|column)/i.test(e.message);
}

/** Runs a read; a missing table (migration pending) yields `fallback`, anything else is rethrown. */
export async function orFallback<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (tableMissing(e)) return fallback;
    throw e;
  }
}

/** Only paths inside the customer panel are stored as link targets. */
function cleanLink(link: string | undefined): string {
  if (!link) return "";
  return /^\/(?:account|cart)(?:[/?][A-Za-z0-9._~!$&'()*+,;=:@%/?-]*)?$/.test(link) && !link.includes("//") && !link.includes("..") && link.length <= 300 ? link : "";
}

/**
 * Creates a notification unless one with the same (account, dedupeKey) already exists (INSERT OR IGNORE on the unique
 * index), so retried jobs and double-fired events never produce duplicates. Returns true when a new row was written.
 * Never throws for a missing table; other errors propagate. Do NOT put free personal text into `params`.
 */
export async function notify(
  env: Pick<Env, "DB">,
  accountId: number,
  kind: NotifKind,
  params: NotifParams,
  dedupeKey: string,
  link?: string,
): Promise<boolean> {
  try {
    const r = await env.DB
      .prepare(
        `INSERT OR IGNORE INTO notifications (public_id, account_id, kind, category, params, link, dedupe_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(toHex(randomBytes(8)), accountId, kind, NOTIF_KINDS[kind].category, JSON.stringify(params).slice(0, 1000), cleanLink(link), dedupeKey.slice(0, 120), now())
      .run();
    return (r.meta.changes ?? 0) > 0;
  } catch (e) {
    if (tableMissing(e)) return false;
    throw e;
  }
}

export interface NotificationItem {
  publicId: string;
  kind: NotifKind | null;
  category: NotifCategory;
  params: NotifParams;
  link: string;
  read: boolean;
  createdAt: number;
}

interface Row { public_id: string; kind: string; category: NotifCategory; params: string; link: string; read_at: number | null; created_at: number }

function toItem(r: Row): NotificationItem {
  let params: NotifParams = {};
  try {
    const p = JSON.parse(r.params);
    if (p && typeof p === "object" && !Array.isArray(p)) params = p as NotifParams;
  } catch {
    // unreadable params: the text falls back to the generic line
  }
  return { publicId: r.public_id, kind: isNotifKind(r.kind) ? r.kind : null, category: r.category, params, link: r.link, read: r.read_at != null, createdAt: r.created_at };
}

export async function unreadCount(db: D1Database, accountId: number): Promise<number> {
  return orFallback(
    db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE account_id = ? AND read_at IS NULL").bind(accountId).first<{ n: number }>().then((r) => r?.n ?? 0),
    0,
  );
}

const FILTER_SQL: Record<NotifFilter, string> = {
  all: "",
  unread: " AND read_at IS NULL",
  payment: " AND category IN ('payment', 'receipt')",
  support: " AND category = 'support'",
  order: " AND category = 'order'",
  account: " AND category = 'account'",
  news: " AND category = 'news'",
};

/** Newest first. The filter SQL comes from the fixed map above, never from the request. */
export async function listNotifications(db: D1Database, accountId: number, filter: NotifFilter, limit: number): Promise<NotificationItem[]> {
  return orFallback(
    db
      .prepare(`SELECT public_id, kind, category, params, link, read_at, created_at FROM notifications WHERE account_id = ?${FILTER_SQL[filter]} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .bind(accountId, limit)
      .all<Row>()
      .then((r) => r.results.map(toItem)),
    [],
  );
}

/** Marks one of the account's own notifications read. Returns its link, or null when it is not this account's. */
export async function markRead(db: D1Database, accountId: number, publicId: string): Promise<{ link: string } | null> {
  return orFallback(
    (async () => {
      const row = await db.prepare("SELECT link FROM notifications WHERE account_id = ? AND public_id = ?").bind(accountId, publicId).first<{ link: string }>();
      if (!row) return null;
      await db.prepare("UPDATE notifications SET read_at = ? WHERE account_id = ? AND public_id = ? AND read_at IS NULL").bind(now(), accountId, publicId).run();
      return { link: row.link };
    })(),
    null,
  );
}

export async function markAllRead(db: D1Database, accountId: number): Promise<void> {
  await orFallback(db.prepare("UPDATE notifications SET read_at = ? WHERE account_id = ? AND read_at IS NULL").bind(now(), accountId).run().then(() => undefined), undefined);
}

/** Account deletion: notifications and queued emails of the account are erased. */
export async function purgeAccountMessages(db: D1Database, accountId: number): Promise<void> {
  await orFallback(db.prepare("DELETE FROM notifications WHERE account_id = ?").bind(accountId).run().then(() => undefined), undefined);
  await orFallback(db.prepare("DELETE FROM email_outbox WHERE account_id = ?").bind(accountId).run().then(() => undefined), undefined);
}
