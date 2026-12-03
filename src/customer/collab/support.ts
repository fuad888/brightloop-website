// Support tickets (stage G): general questions not tied to an order (an order of the SAME account may be referenced).
// A ticket is a conversation of kind 'support'. The customer writes, the superadmin replies; a reply goes to the customer's
// Notifications (plus email #17, never with the text), NOT to the order Messages. A new ticket mails the superadmin (#25).
import type { Env } from "../../env";
import { now } from "../../models/db";
import { adminNotify } from "../commerce/admin-notify";
import { isPublicNo, newPublicNo } from "../commerce/money";
import { loadPerson, mailAdmin, mailCustomer } from "../commerce/orders";
import type { MailCtx } from "../notifications/email";
import { notify } from "../notifications/store";
import { cleanBody } from "./chat";
import { storeFile, type FileError } from "./files";

export const CATEGORIES = ["account", "technical", "payment", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export const isCategory = (s: unknown): s is Category => typeof s === "string" && (CATEGORIES as readonly string[]).includes(s);
export type TStatus = "open" | "answered" | "closed";

export interface TicketView { id: number; publicNo: string; accountId: number; conversationId: number; category: Category; subject: string; orderNo: string | null; status: TStatus; createdAt: number; updatedAt: number }
interface Raw { id: number; public_no: string; account_id: number; conversation_id: number; category: Category; subject: string; order_no: string | null; status: TStatus; created_at: number; updated_at: number }
const COLS = "t.id, t.public_no, t.account_id, t.conversation_id, t.category, t.subject, o.public_no AS order_no, t.status, t.created_at, t.updated_at";
const FROM = "support_tickets t LEFT JOIN orders o ON o.id = t.order_id";
const toView = (r: Raw): TicketView => ({ id: r.id, publicNo: r.public_no, accountId: r.account_id, conversationId: r.conversation_id, category: r.category, subject: r.subject, orderNo: r.order_no, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at });

export async function listTickets(db: D1Database, accountId: number): Promise<TicketView[]> {
  const { results } = await db.prepare(`SELECT ${COLS} FROM ${FROM} WHERE t.account_id = ? ORDER BY t.updated_at DESC LIMIT 100`).bind(accountId).all<Raw>();
  return results.map(toView);
}

/** The customer's own ticket (account scoped). */
export async function ticketOfAccount(db: D1Database, accountId: number, no: string): Promise<TicketView | null> {
  if (!isPublicNo("SUP", no)) return null;
  const r = await db.prepare(`SELECT ${COLS} FROM ${FROM} WHERE t.public_no = ? AND t.account_id = ?`).bind(no, accountId).first<Raw>();
  return r ? toView(r) : null;
}

/** Superadmin: any ticket. */
export async function ticketAny(db: D1Database, no: string): Promise<TicketView | null> {
  if (!isPublicNo("SUP", no)) return null;
  const r = await db.prepare(`SELECT ${COLS} FROM ${FROM} WHERE t.public_no = ?`).bind(no).first<Raw>();
  return r ? toView(r) : null;
}

export async function listAllTickets(db: D1Database, status: TStatus | "all"): Promise<(TicketView & { accountNo: string })[]> {
  const { results } = await db
    .prepare(`SELECT ${COLS}, a.public_no AS account_no FROM ${FROM} JOIN customer_accounts a ON a.id = t.account_id ${status === "all" ? "" : "WHERE t.status = ?"} ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'answered' THEN 1 ELSE 2 END, t.updated_at DESC LIMIT 200`)
    .bind(...(status === "all" ? [] : [status]))
    .all<Raw & { account_no: string }>();
  return results.map((r) => ({ ...toView(r), accountNo: r.account_no }));
}

export const openTicketCount = async (db: D1Database, accountId: number): Promise<number> => {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM support_tickets WHERE account_id = ? AND status = 'answered'").bind(accountId).first<{ n: number }>();
  return r?.n ?? 0;
};

export type NewTicketError = "subject" | "message" | "order" | "limit" | FileError;

export async function createTicket(rt: MailCtx, env: Env, accountId: number, accountNo: string, input: { category: string; subject: string; orderNo: string; body: string }, file: File | null): Promise<{ ok: true; no: string } | { ok: false; error: NewTicketError }> {
  const db = env.DB;
  const subject = input.subject.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  const body = cleanBody(input.body);
  if (subject.length < 3) return { ok: false, error: "subject" };
  if (body.length < 3) return { ok: false, error: "message" };
  const category: Category = isCategory(input.category) ? input.category : "other";
  let orderId: number | null = null;
  if (input.orderNo) {
    // Only an order of THIS account can be referenced.
    const o = isPublicNo("ORD", input.orderNo) ? await db.prepare("SELECT id FROM orders WHERE public_no = ? AND account_id = ?").bind(input.orderNo, accountId).first<{ id: number }>() : null;
    if (!o) return { ok: false, error: "order" };
    orderId = o.id;
  }
  const t = now();
  const no = newPublicNo("SUP");
  const conv = await db.prepare("INSERT INTO conversations (kind, account_id, order_id, created_at, last_message_at) VALUES ('support', ?, NULL, ?, ?) RETURNING id").bind(accountId, t, t).first<{ id: number }>();
  const convId = conv!.id;
  let fileId: number | null = null;
  if (file && file.size > 0) {
    const f = await storeFile(env, file, { accountId, conversationId: convId, by: "customer" });
    if (!f.ok) {
      await db.prepare("DELETE FROM conversations WHERE id = ?").bind(convId).run();
      return { ok: false, error: f.error };
    }
    fileId = f.file.id;
  }
  const res = await db.batch([
    db.prepare("INSERT INTO support_tickets (public_no, account_id, conversation_id, category, subject, order_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)").bind(no, accountId, convId, category, subject, orderId, t, t),
    db.prepare("INSERT INTO messages (conversation_id, sender_type, sender_label, kind, body, created_at) VALUES (?, 'customer', '', 'message', ?, ?) RETURNING id").bind(convId, body, t),
  ]);
  const msgId = (res[1].results?.[0] as { id: number } | undefined)?.id;
  if (fileId != null && msgId != null) await db.prepare("UPDATE customer_files SET message_id = ? WHERE id = ?").bind(msgId, fileId).run();
  try {
    await adminNotify(db, "support.new", { acct: accountNo, ticket: no }, `/admin/support/${no}`, `support-new-${no}`);
    const person = await loadPerson(db, env, accountId);
    mailAdmin(rt, env, "adminNewTicket", { title: subject, customer: person?.customer ?? "A customer", note: category, reference: input.orderNo, link: `/admin/support/${no}` }, `support-new-${no}`, accountId);
  } catch (e) {
    console.error("support notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, no };
}

/** A reply from the customer (re-opens the ticket) or from the superadmin (marks it answered, tells the customer). */
export async function replyTicket(rt: MailCtx, env: Env, t: TicketView, by: { type: "customer" } | { type: "admin"; userId: number }, rawBody: string, file: File | null): Promise<{ ok: true } | { ok: false; error: "message" | FileError }> {
  const db = env.DB;
  const body = cleanBody(rawBody);
  const hasFile = !!file && file.size > 0;
  if (!body && !hasFile) return { ok: false, error: "message" };
  let fileId: number | null = null;
  if (hasFile) {
    const f = await storeFile(env, file!, { accountId: t.accountId, conversationId: t.conversationId, by: by.type, userId: by.type === "admin" ? by.userId : null });
    if (!f.ok) return { ok: false, error: f.error };
    fileId = f.file.id;
  }
  const now_ = now();
  const customer = by.type === "customer";
  const res = await db.batch([
    db
      .prepare("INSERT INTO messages (conversation_id, sender_type, sender_user_id, sender_label, kind, body, created_at) VALUES (?, ?, ?, ?, 'message', ?, ?) RETURNING id")
      .bind(t.conversationId, by.type, by.type === "admin" ? by.userId : null, customer ? "" : "BrightLoop Support", body, now_),
    db.prepare("UPDATE support_tickets SET status = ?, updated_at = ?, closed_at = NULL WHERE id = ?").bind(customer ? "open" : "answered", now_, t.id),
    db.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?").bind(now_, t.conversationId),
  ]);
  const msgId = (res[0].results?.[0] as { id: number } | undefined)?.id;
  if (fileId != null && msgId != null) await db.prepare("UPDATE customer_files SET message_id = ? WHERE id = ?").bind(msgId, fileId).run();
  try {
    if (customer) {
      const a = await db.prepare("SELECT public_no FROM customer_accounts WHERE id = ?").bind(t.accountId).first<{ public_no: string }>();
      await adminNotify(db, "support.reply", { acct: a?.public_no ?? "", ticket: t.publicNo }, `/admin/support/${t.publicNo}`, `support-reply-${t.publicNo}-${now_}`);
    } else {
      const person = await loadPerson(db, env, t.accountId);
      await notify(env, t.accountId, "support.replied", { subject: t.subject }, `support-reply-${t.publicNo}-${now_}`, `/account/support/${t.publicNo}`);
      if (person) mailCustomer(rt, env, person, "supportReply", { title: t.subject, link: `/account/support/${t.publicNo}` }, `support-reply-${t.publicNo}-${now_}`);
    }
  } catch (e) {
    console.error("support reply notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true };
}

export async function setTicketStatus(db: D1Database, t: TicketView, status: "open" | "closed"): Promise<boolean> {
  const n = now();
  const r = await db.prepare("UPDATE support_tickets SET status = ?, updated_at = ?, closed_at = ? WHERE id = ? AND status <> ?").bind(status, n, status === "closed" ? n : null, t.id, status).run();
  return (r.meta.changes ?? 0) > 0;
}

export async function ticketMessages(db: D1Database, conversationId: number) {
  const { loadMessages } = await import("./chat");
  return loadMessages(db, conversationId, 300);
}

/** Account deletion: every conversation, message, form answer, ticket and file of the account (R2 objects first). */
export async function purgeCollabData(env: Env, accountId: number): Promise<void> {
  const { purgeAccountFiles } = await import("./files");
  try {
    await purgeAccountFiles(env, accountId);
    const db = env.DB;
    await db.batch([
      db.prepare("DELETE FROM conversation_reads WHERE conversation_id IN (SELECT id FROM conversations WHERE account_id = ?)").bind(accountId),
      db.prepare("DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE account_id = ?)").bind(accountId),
      db.prepare("DELETE FROM support_tickets WHERE account_id = ?").bind(accountId),
      db.prepare("DELETE FROM conversations WHERE account_id = ?").bind(accountId),
      db.prepare("DELETE FROM form_responses WHERE account_id = ?").bind(accountId),
    ]);
  } catch (e) {
    if (!(e instanceof Error && /no such table/i.test(e.message))) throw e;
  }
}
