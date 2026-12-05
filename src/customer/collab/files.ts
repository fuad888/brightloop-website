// Private customer files (stage G): chat attachments, form uploads and support attachments.
// The bytes live in R2 under "c/<random hex>"; /media only serves "<32 hex>.<image ext>" keys, so this prefix can never be
// reached from there. Type = decided from the MAGIC BYTES (never from the browser's Content-Type) and must agree with the file
// extension, so "evil.html" and a PNG renamed to ".pdf" are both refused. Downloads are always attachments with a sandbox CSP.
import type { Env } from "../../env";
import { randomBytes, toHex } from "../../lib/crypto";
import { now } from "../../models/db";
import { newPublicNo } from "../commerce/money";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
/** Total stored per account (chat, forms and tickets together). */
export const ACCOUNT_QUOTA_BYTES = 300 * 1024 * 1024;

export type FileError = "empty" | "toolarge" | "type" | "quota" | "failed";

interface Kind { mime: string; exts: string[] }
const KINDS: Record<string, Kind> = {
  jpg: { mime: "image/jpeg", exts: ["jpg", "jpeg"] },
  png: { mime: "image/png", exts: ["png"] },
  webp: { mime: "image/webp", exts: ["webp"] },
  gif: { mime: "image/gif", exts: ["gif"] },
  pdf: { mime: "application/pdf", exts: ["pdf"] },
  mp4: { mime: "video/mp4", exts: ["mp4"] },
  // docx and xlsx are ZIP containers: the header says "zip", the extension says which of the three it claims to be.
  zip: { mime: "application/zip", exts: ["zip"] },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", exts: ["docx"] },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", exts: ["xlsx"] },
};

const ascii = (b: Uint8Array, from: number, s: string) => s.split("").every((ch, i) => b[from + i] === ch.charCodeAt(0));

/** "jpg" | "png" | ... | "zip" (container) from the first bytes, or null. */
export function sniff(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, "PNG") && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 6 && (ascii(b, 0, "GIF87a") || ascii(b, 0, "GIF89a"))) return "gif";
  if (b.length >= 12 && ascii(b, 0, "RIFF") && ascii(b, 8, "WEBP")) return "webp";
  if (b.length >= 5 && ascii(b, 0, "%PDF-")) return "pdf";
  if (b.length >= 12 && ascii(b, 4, "ftyp")) return "mp4";
  if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06)) return "zip";
  return null;
}

const extOf = (name: string) => (name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "");

/** The file kind this name + bytes really are, or null when the type is not allowed or the name lies about it. */
export function classify(name: string, head: Uint8Array): { kind: string; mime: string } | null {
  const sniffed = sniff(head);
  if (!sniffed) return null;
  const ext = extOf(name);
  if (sniffed === "zip") {
    // zip, docx and xlsx share the header; the claimed extension picks which one it is.
    const k = ext === "docx" || ext === "xlsx" || ext === "zip" ? ext : null;
    return k ? { kind: k, mime: KINDS[k].mime } : null;
  }
  return KINDS[sniffed].exts.includes(ext) ? { kind: sniffed, mime: KINDS[sniffed].mime } : null;
}

/** Display name: no path, no control or markup characters, at most 100 characters, extension kept. */
export function cleanName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const s = base.replace(/[\u0000-\u001f\u007f<>"'`|*?:;&%$#{}[\]\\]/g, "_").replace(/\s+/g, " ").trim().replace(/^\.+/, "");
  if (s.length <= 100) return s || "file";
  const ext = extOf(s);
  return s.slice(0, 100 - (ext ? ext.length + 1 : 0)) + (ext ? `.${ext}` : "");
}

export interface FileOwner {
  accountId: number;
  orderId?: number | null;
  conversationId?: number | null;
  messageId?: number | null;
  responseId?: number | null;
  fieldKey?: string;
  by: "customer" | "seller" | "admin";
  userId?: number | null;
}
export interface StoredFile { id: number; publicNo: string; name: string; sizeBytes: number; mime: string }

export async function accountUsage(db: D1Database, accountId: number): Promise<number> {
  const r = await db.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS n FROM customer_files WHERE account_id = ?").bind(accountId).first<{ n: number }>();
  return r?.n ?? 0;
}

/** Validates and stores one uploaded file. Checks run cheapest first: size, quota, then the bytes. */
export async function storeFile(env: Env, file: File, o: FileOwner): Promise<{ ok: true; file: StoredFile } | { ok: false; error: FileError }> {
  if (!file || file.size === 0) return { ok: false, error: "empty" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "toolarge" };
  const db = env.DB;
  if ((await accountUsage(db, o.accountId)) + file.size > ACCOUNT_QUOTA_BYTES) return { ok: false, error: "quota" };
  const name = cleanName(file.name || "file");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const kind = classify(name, head);
  if (!kind) return { ok: false, error: "type" };
  const key = `c/${toHex(randomBytes(16))}`;
  const publicNo = newPublicNo("FIL");
  // Reserve the quota and the row in ONE statement (parallel uploads cannot overshoot the limit), then write the object.
  let id: number;
  try {
    const r = await db
      .prepare(
        `INSERT INTO customer_files (public_no, account_id, order_id, conversation_id, message_id, response_id, field_key, uploaded_by, uploaded_by_user_id, r2_key, name, mime, size_bytes, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14
         WHERE (SELECT COALESCE(SUM(size_bytes), 0) FROM customer_files WHERE account_id = ?2) + ?13 <= ?15 RETURNING id`,
      )
      .bind(publicNo, o.accountId, o.orderId ?? null, o.conversationId ?? null, o.messageId ?? null, o.responseId ?? null, o.fieldKey ?? "", o.by, o.userId ?? null, key, name, kind.mime, file.size, now(), ACCOUNT_QUOTA_BYTES)
      .first<{ id: number }>();
    if (!r) return { ok: false, error: "quota" };
    id = r.id;
  } catch {
    return { ok: false, error: "failed" };
  }
  try {
    await env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: kind.mime } });
  } catch {
    await db.prepare("DELETE FROM customer_files WHERE id = ?").bind(id).run().catch(() => undefined); // never leave a row without an object
    return { ok: false, error: "failed" };
  }
  return { ok: true, file: { id, publicNo, name, sizeBytes: file.size, mime: kind.mime } };
}

export interface FileRow { id: number; public_no: string; account_id: number; order_id: number | null; conversation_id: number | null; r2_key: string; name: string; mime: string; size_bytes: number; created_at: number; message_id: number | null; response_id: number | null; field_key: string }
const COLS = "id, public_no, account_id, order_id, conversation_id, r2_key, name, mime, size_bytes, created_at, message_id, response_id, field_key";

/** The customer's own file (account scoped: someone else's number is simply not found). */
export const fileOfAccount = (db: D1Database, accountId: number, no: string) =>
  /^FIL-[2-9A-HJ-NP-Z]{6}$/.test(no) ? db.prepare(`SELECT ${COLS} FROM customer_files WHERE public_no = ? AND account_id = ?`).bind(no, accountId).first<FileRow>() : Promise.resolve(null);

/** For the superadmin: any file. */
export const fileAny = (db: D1Database, no: string) =>
  /^FIL-[2-9A-HJ-NP-Z]{6}$/.test(no) ? db.prepare(`SELECT ${COLS} FROM customer_files WHERE public_no = ?`).bind(no).first<FileRow>() : Promise.resolve(null);

/** For a member: only files of orders THEY sell (ticket files have no order and are never visible to members). */
export const fileOfSeller = (db: D1Database, userId: number, no: string) =>
  /^FIL-[2-9A-HJ-NP-Z]{6}$/.test(no)
    ? db
        .prepare(`SELECT ${COLS.split(", ").map((c) => `f.${c}`).join(", ")} FROM customer_files f JOIN orders o ON o.id = f.order_id WHERE f.public_no = ? AND o.seller_user_id = ?`)
        .bind(no, userId)
        .first<FileRow>()
    : Promise.resolve(null);

/** The download response: attachment, no sniffing, sandboxed, never cached. */
export async function serveFile(env: Env, f: FileRow): Promise<Response> {
  const obj = await env.MEDIA.get(f.r2_key);
  if (!obj) return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const ascii = f.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(obj.body, {
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(obj.size),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export const sizeLabel = (n: number): string => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Deletes every file of the account: R2 objects first, then the rows. Used by account deletion. */
export async function purgeAccountFiles(env: Env, accountId: number): Promise<void> {
  const { results } = await env.DB.prepare("SELECT r2_key FROM customer_files WHERE account_id = ?").bind(accountId).all<{ r2_key: string }>();
  for (let i = 0; i < results.length; i += 500) await env.MEDIA.delete(results.slice(i, i + 500).map((r) => r.r2_key));
  await env.DB.prepare("DELETE FROM customer_files WHERE account_id = ?").bind(accountId).run();
}
