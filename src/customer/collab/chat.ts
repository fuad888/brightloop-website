// Order chat (stage G). One conversation per order between the customer and the order's seller (member or owner); the superadmin
// can read and write in every chat, a member only in the chats of orders they sell. Message text is user text: it is stored as
// typed (control characters removed) and ESCAPED when rendered. Emails and notifications NEVER contain it.
import type { Env } from "../../env";
import { now } from "../../models/db";
import { adminNotify } from "../commerce/admin-notify";
import { loadPerson, mailCustomer, memberAddress, orderNames, type OrderView } from "../commerce/orders";
import { originOf } from "../commerce/orders";
import type { MailCtx } from "../notifications/email";
import { sendMail } from "../notifications/outbox";
import { storeFile, type FileError, type StoredFile } from "./files";

export const MAX_BODY = 4000;

export type SenderType = "customer" | "seller" | "admin";
export interface Sender { type: SenderType; userId: number | null; label: string }

export interface MessageView {
  id: number;
  senderType: SenderType;
  label: string;
  kind: "message" | "revision" | "form";
  body: string;
  createdAt: number;
  formResponseId: number | null;
  files: { publicNo: string; name: string; sizeBytes: number }[];
}

/** Text the user typed: no control characters except new lines, trimmed, capped. Escaping happens at render time. */
export function cleanBody(raw: unknown): string {
  return String(raw ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, MAX_BODY);
}

/** The conversation of an order (created on first use; the partial unique index makes a race harmless). */
export async function ensureConversation(db: D1Database, order: { id: number; accountId: number }): Promise<number> {
  const t = now();
  await db.prepare("INSERT OR IGNORE INTO conversations (kind, account_id, order_id, created_at, last_message_at) VALUES ('order', ?, ?, ?, 0)").bind(order.accountId, order.id, t).run();
  const r = await db.prepare("SELECT id FROM conversations WHERE order_id = ?").bind(order.id).first<{ id: number }>();
  return r!.id;
}

export async function loadMessages(db: D1Database, convId: number, limit = 300): Promise<MessageView[]> {
  const { results } = await db
    .prepare("SELECT id, sender_type, sender_label, kind, body, created_at, form_response_id FROM (SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id")
    .bind(convId, limit)
    .all<{ id: number; sender_type: SenderType; sender_label: string; kind: MessageView["kind"]; body: string; created_at: number; form_response_id: number | null }>();
  const files = new Map<number, MessageView["files"]>();
  if (results.length) {
    // One subquery instead of one bound parameter per message (D1 allows at most 100 per statement).
    const { results: fs } = await db
      .prepare("SELECT message_id, public_no, name, size_bytes FROM customer_files WHERE message_id IN (SELECT id FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id")
      .bind(convId, limit)
      .all<{ message_id: number; public_no: string; name: string; size_bytes: number }>();
    for (const f of fs) files.set(f.message_id, [...(files.get(f.message_id) ?? []), { publicNo: f.public_no, name: f.name, sizeBytes: f.size_bytes }]);
  }
  return results.map((m) => ({ id: m.id, senderType: m.sender_type, label: m.sender_label, kind: m.kind, body: m.body, createdAt: m.created_at, formResponseId: m.form_response_id, files: files.get(m.id) ?? [] }));
}

// ---------- read state ----------
/** Readers: 'c' = the customer, 'u<id>' = a member seller, 'o' = the owner pool (orders sold by BrightLoop itself). */
export const staffReader = (order: Pick<OrderView, "sellerUserId">): string => (order.sellerUserId != null ? `u${order.sellerUserId}` : "o");

export async function markRead(db: D1Database, convId: number, reader: string): Promise<void> {
  await db
    .prepare(
      `INSERT INTO conversation_reads (conversation_id, reader, last_read_id, updated_at)
       VALUES (?1, ?2, COALESCE((SELECT MAX(id) FROM messages WHERE conversation_id = ?1), 0), ?3)
       ON CONFLICT(conversation_id, reader) DO UPDATE SET last_read_id = excluded.last_read_id, updated_at = excluded.updated_at`,
    )
    .bind(convId, reader, now())
    .run();
}

/** Unread messages the customer has NOT read, per order number (messages from the seller side only). Scoped by account. */
export async function customerUnread(db: D1Database, accountId: number): Promise<Map<string, number>> {
  const { results } = await db
    .prepare(
      `SELECT o.public_no AS no, COUNT(*) AS n FROM messages m
         JOIN conversations c ON c.id = m.conversation_id AND c.kind = 'order' AND c.account_id = ?1
         JOIN orders o ON o.id = c.order_id
         LEFT JOIN conversation_reads r ON r.conversation_id = c.id AND r.reader = 'c'
        WHERE m.sender_type <> 'customer' AND m.id > COALESCE(r.last_read_id, 0)
        GROUP BY o.public_no`,
    )
    .bind(accountId)
    .all<{ no: string; n: number }>();
  return new Map(results.map((r) => [r.no, r.n]));
}

/** Unread customer messages for a seller reader ('u<id>' for a member, 'o' for the owner pool), per order number. */
export async function staffUnread(db: D1Database, sellerUserId: number | null): Promise<Map<string, number>> {
  const reader = sellerUserId != null ? `u${sellerUserId}` : "o";
  const { results } = await db
    .prepare(
      `SELECT o.public_no AS no, COUNT(*) AS n FROM messages m
         JOIN conversations c ON c.id = m.conversation_id AND c.kind = 'order'
         JOIN orders o ON o.id = c.order_id AND ${sellerUserId != null ? "o.seller_user_id = ?2" : "o.seller_user_id IS NULL"}
         LEFT JOIN conversation_reads r ON r.conversation_id = c.id AND r.reader = ?1
        WHERE m.sender_type = 'customer' AND m.id > COALESCE(r.last_read_id, 0)
        GROUP BY o.public_no`,
    )
    .bind(...(sellerUserId != null ? [reader, sellerUserId] : [reader]))
    .all<{ no: string; n: number }>();
  return new Map(results.map((r) => [r.no, r.n]));
}

const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
export const totalUnread = sum;

async function hasUnread(db: D1Database, convId: number, reader: string, fromCustomer: boolean): Promise<boolean> {
  const r = await db
    .prepare(
      `SELECT 1 AS x FROM messages m LEFT JOIN conversation_reads r ON r.conversation_id = m.conversation_id AND r.reader = ?2
        WHERE m.conversation_id = ?1 AND (m.sender_type = 'customer') = ?3 AND m.id > COALESCE(r.last_read_id, 0) LIMIT 1`,
    )
    .bind(convId, reader, fromCustomer ? 1 : 0)
    .first();
  return !!r;
}

// ---------- posting ----------
export type PostResult = { ok: true; id: number } | { ok: false; error: "empty" | "closed" | FileError };

/**
 * Adds a message (and at most one file) to the order chat. The order must not be cancelled. The recipient is told by email
 * only when they had nothing unread before (a burst of messages is ONE email), and the email never contains the text.
 */
export async function postMessage(rt: MailCtx, env: Env, order: OrderView, sender: Sender, kind: "message" | "revision", rawBody: string, file: File | null): Promise<PostResult> {
  const db = env.DB;
  const body = cleanBody(rawBody);
  const hasFile = !!file && file.size > 0;
  if (!body && !hasFile) return { ok: false, error: "empty" };
  if (order.status === "cancelled") return { ok: false, error: "closed" };
  const convId = await ensureConversation(db, order);
  const fromCustomer = sender.type === "customer";
  const recipient = fromCustomer ? staffReader(order) : "c";
  const alreadyUnread = await hasUnread(db, convId, recipient, fromCustomer);

  let stored: StoredFile | null = null;
  if (hasFile) {
    const r = await storeFile(env, file!, { accountId: order.accountId, orderId: order.id, conversationId: convId, by: sender.type, userId: sender.userId });
    if (!r.ok) return { ok: false, error: r.error };
    stored = r.file;
  }
  const t = now();
  const row = await db
    .prepare(
      `INSERT INTO messages (conversation_id, sender_type, sender_user_id, sender_label, kind, body, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?8 AND status <> 'cancelled') RETURNING id`,
    )
    .bind(convId, sender.type, sender.userId, sender.label.slice(0, 80), fromCustomer ? kind : "message", body, t, order.id)
    .first<{ id: number }>();
  if (!row) {
    if (stored) await deleteFileRow(env, stored.id);
    return { ok: false, error: "closed" };
  }
  const stmts = [db.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?").bind(t, convId)];
  if (stored) stmts.push(db.prepare("UPDATE customer_files SET message_id = ? WHERE id = ?").bind(row.id, stored.id));
  await db.batch(stmts);
  // The sender has read everything up to their own message.
  if (fromCustomer) await markRead(db, convId, "c");
  await notifyRecipient(rt, env, order, sender, alreadyUnread);
  return { ok: true, id: row.id };
}

async function deleteFileRow(env: Env, id: number): Promise<void> {
  const f = await env.DB.prepare("SELECT r2_key FROM customer_files WHERE id = ?").bind(id).first<{ r2_key: string }>();
  if (f) await env.MEDIA.delete(f.r2_key).catch(() => undefined);
  await env.DB.prepare("DELETE FROM customer_files WHERE id = ?").bind(id).run();
}

async function notifyRecipient(rt: MailCtx, env: Env, order: OrderView, sender: Sender, alreadyUnread: boolean): Promise<void> {
  if (alreadyUnread) return;
  try {
    const person = await loadPerson(env.DB, env, order.accountId);
    if (sender.type === "customer") {
      if (order.sellerUserId != null) {
        const m = await memberAddress(env.DB, order.sellerUserId);
        if (m) sendMail(rt, env, "memberChat", m.email, { lang: "en", origin: originOf(rt, env), name: m.name, order: order.publicNo, service: orderNames(order, "en"), customer: person?.customer ?? "A customer", link: `/account/orders/${order.publicNo}` }, {});
      } else {
        await adminNotify(env.DB, "chat.new", { acct: person?.publicNo ?? "", orders: order.publicNo }, `/admin/orders/${order.publicNo}`, `chat-${order.publicNo}-${now()}`);
      }
    } else if (person) {
      mailCustomer(rt, env, person, "chat", { order: order.publicNo, seller: sender.type === "admin" ? "BrightLoop" : order.sellerName, service: orderNames(order, person.lang), link: `/account/orders/${order.publicNo}` });
    }
  } catch (e) {
    console.error("chat notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
}
