// Forms (stage G). A seller or the superadmin builds a form; sending it to an order FREEZES that version (a later edit becomes a
// new version) and creates one response for the order. The customer's answers are autosaved as a draft, validated by field type
// on submit, and reviewed by the seller ("reviewed" or "needs changes" with a comment). Old responses keep the version they answered.
import type { Env } from "../../env";
import { now } from "../../models/db";
import { adminNotify } from "../commerce/admin-notify";
import { isPublicNo, newPublicNo } from "../commerce/money";
import { loadPerson, mailCustomer, memberAddress, originOf, orderNames, type OrderView } from "../commerce/orders";
import type { MailCtx } from "../notifications/email";
import { sendMail } from "../notifications/outbox";
import { notify } from "../notifications/store";
import { ensureConversation } from "./chat";

export const FIELD_TYPES = ["text", "textarea", "email", "phone", "url", "select", "multiselect", "date", "file"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
export const TYPE_LABEL: Record<FieldType, string> = {
  text: "Short text", textarea: "Long text", email: "Email", phone: "Phone", url: "URL", select: "Single select", multiselect: "Multi select", date: "Date", file: "File upload",
};
export const MAX_FIELDS = 30;
export const MAX_OPTIONS = 20;
export const MAX_ANSWER = 4000;
const MAX_ANSWERS_JSON = 24_000;
export const MAX_FILES_PER_FIELD = 5;

export interface Field { key: string; label: string; type: FieldType; required: boolean; options: string[] }
export const isFieldType = (s: unknown): s is FieldType => typeof s === "string" && (FIELD_TYPES as readonly string[]).includes(s);

const line = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** Cleans the builder's fields: valid types, unique keys (kept when given), options only for the select types. */
export function normalizeFields(raw: unknown): Field[] {
  const list = Array.isArray(raw) ? raw : [];
  const used = new Set<string>();
  const out: Field[] = [];
  for (const f of list.slice(0, MAX_FIELDS)) {
    if (!f || typeof f !== "object") continue;
    const o = f as Record<string, unknown>;
    const label = line(o.label, 120);
    if (!label || !isFieldType(o.type)) continue;
    let key = typeof o.key === "string" && /^f\d{1,3}$/.test(o.key) && !used.has(o.key) ? o.key : "";
    if (!key) {
      let n = 1;
      while (used.has(`f${n}`)) n++;
      key = `f${n}`;
    }
    used.add(key);
    const options = o.type === "select" || o.type === "multiselect" ? [...new Set((Array.isArray(o.options) ? o.options : []).map((x) => line(x, 80)).filter(Boolean))].slice(0, MAX_OPTIONS) : [];
    out.push({ key, label, type: o.type, required: o.required === true, options });
  }
  return out;
}

export function parseFields(json: string): Field[] {
  try {
    return normalizeFields(JSON.parse(json));
  } catch {
    return [];
  }
}

// ---------- builder ----------
export interface FormView { id: number; publicNo: string; ownerUserId: number; title: string; description: string; updatedAt: number }
export interface VersionView { id: number; formId: number; version: number; title: string; description: string; fields: Field[]; frozen: boolean }

export async function listForms(db: D1Database, ownerUserId: number | null): Promise<(FormView & { ownerName: string; version: number; frozen: boolean })[]> {
  const { results } = await db
    .prepare(
      `SELECT f.id, f.public_no, f.owner_user_id, f.title, f.description, f.updated_at, u.display_name AS owner_name,
              v.version AS version, v.frozen_at AS frozen_at
         FROM forms f LEFT JOIN users u ON u.id = f.owner_user_id
         JOIN form_versions v ON v.form_id = f.id AND v.version = (SELECT MAX(version) FROM form_versions WHERE form_id = f.id)
        ${ownerUserId != null ? "WHERE f.owner_user_id = ?" : ""} ORDER BY f.updated_at DESC LIMIT 100`,
    )
    .bind(...(ownerUserId != null ? [ownerUserId] : []))
    .all<{ id: number; public_no: string; owner_user_id: number; title: string; description: string; updated_at: number; owner_name: string | null; version: number; frozen_at: number | null }>();
  return results.map((r) => ({ id: r.id, publicNo: r.public_no, ownerUserId: r.owner_user_id, title: r.title, description: r.description, updatedAt: r.updated_at, ownerName: r.owner_name ?? "", version: r.version, frozen: r.frozen_at != null }));
}

/** A form by number; a member passes their own id and only gets forms they own (someone else's is "not found"). */
export async function getForm(db: D1Database, no: string, ownerUserId: number | null): Promise<FormView | null> {
  if (!isPublicNo("FRM", no)) return null;
  const r = await db
    .prepare(`SELECT id, public_no, owner_user_id, title, description, updated_at FROM forms WHERE public_no = ? ${ownerUserId != null ? "AND owner_user_id = ?" : ""}`)
    .bind(...(ownerUserId != null ? [no, ownerUserId] : [no]))
    .first<{ id: number; public_no: string; owner_user_id: number; title: string; description: string; updated_at: number }>();
  return r ? { id: r.id, publicNo: r.public_no, ownerUserId: r.owner_user_id, title: r.title, description: r.description, updatedAt: r.updated_at } : null;
}

export async function latestVersion(db: D1Database, formId: number): Promise<VersionView | null> {
  const r = await db
    .prepare("SELECT id, form_id, version, title, description, fields_json, frozen_at FROM form_versions WHERE form_id = ? ORDER BY version DESC LIMIT 1")
    .bind(formId)
    .first<{ id: number; form_id: number; version: number; title: string; description: string; fields_json: string; frozen_at: number | null }>();
  return r ? { id: r.id, formId: r.form_id, version: r.version, title: r.title, description: r.description, fields: parseFields(r.fields_json), frozen: r.frozen_at != null } : null;
}

export async function createForm(db: D1Database, ownerUserId: number, title: string, description: string): Promise<string> {
  const no = newPublicNo("FRM");
  const t = now();
  const t1 = line(title, 120) || "Untitled form";
  const d1 = line(description, 300);
  await db.batch([
    db.prepare("INSERT INTO forms (public_no, owner_user_id, title, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(no, ownerUserId, t1, d1, t, t),
    db.prepare("INSERT INTO form_versions (form_id, version, title, description, fields_json, created_at) SELECT id, 1, ?, ?, '[]', ? FROM forms WHERE public_no = ?").bind(t1, d1, t, no),
  ]);
  return no;
}

/**
 * Saves the builder. A version that was already sent is never changed: the edit becomes version n+1 (the UNIQUE(form_id, version)
 * constraint makes two parallel edits safe). Before the first send the single draft version is updated in place.
 */
export async function saveForm(db: D1Database, form: FormView, input: { title: string; description: string; fields: Field[] }): Promise<VersionView> {
  const title = line(input.title, 120) || "Untitled form";
  const description = line(input.description, 300);
  const fields = JSON.stringify(normalizeFields(input.fields));
  const t = now();
  const cur = await latestVersion(db, form.id);
  if (cur && !cur.frozen) {
    await db.batch([
      db.prepare("UPDATE form_versions SET title = ?, description = ?, fields_json = ? WHERE id = ? AND frozen_at IS NULL").bind(title, description, fields, cur.id),
      db.prepare("UPDATE forms SET title = ?, description = ?, updated_at = ? WHERE id = ?").bind(title, description, t, form.id),
    ]);
  } else {
    try {
      await db.batch([
        db.prepare("INSERT INTO form_versions (form_id, version, title, description, fields_json, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(form.id, (cur?.version ?? 0) + 1, title, description, fields, t),
        db.prepare("UPDATE forms SET title = ?, description = ?, updated_at = ? WHERE id = ?").bind(title, description, t, form.id),
      ]);
    } catch (e) {
      if (!(e instanceof Error && /constraint/i.test(e.message))) throw e;
    }
  }
  return (await latestVersion(db, form.id))!;
}

// ---------- sending ----------
export type SendError = "empty" | "exists" | "state";

/** Sends the latest version of the form to an order: freezes it, creates the response, posts a "form" message, tells the customer. */
export async function sendForm(rt: MailCtx, env: Env, form: FormView, order: OrderView, sender: { userId: number; label: string; type: "seller" | "admin" }): Promise<{ ok: true; responseNo: string } | { ok: false; error: SendError }> {
  const db = env.DB;
  if (order.status === "cancelled") return { ok: false, error: "state" };
  const v = await latestVersion(db, form.id);
  if (!v || v.fields.length === 0) return { ok: false, error: "empty" };
  const t = now();
  const no = newPublicNo("FRP");
  const convId = await ensureConversation(db, order);
  try {
    const res = await db.batch([
      db.prepare("UPDATE form_versions SET frozen_at = COALESCE(frozen_at, ?) WHERE id = ?").bind(t, v.id),
      db
        .prepare("INSERT INTO form_responses (public_no, form_version_id, order_id, account_id, status, sent_by_user_id, sent_at, updated_at) VALUES (?, ?, ?, ?, 'sent', ?, ?, ?)")
        .bind(no, v.id, order.id, order.accountId, sender.userId, t, t),
      db
        .prepare("INSERT INTO messages (conversation_id, sender_type, sender_user_id, sender_label, kind, body, form_response_id, created_at) SELECT ?, ?, ?, ?, 'form', '', id, ? FROM form_responses WHERE public_no = ?")
        .bind(convId, sender.type, sender.userId, sender.label.slice(0, 80), t, no),
      db.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?").bind(t, convId),
    ]);
    void res;
  } catch (e) {
    if (e instanceof Error && /constraint/i.test(e.message)) return { ok: false, error: "exists" };
    throw e;
  }
  try {
    const person = await loadPerson(db, env, order.accountId);
    await notify(env, order.accountId, "order.form_new", { form: v.title, order: order.publicNo }, `form-new-${no}`, `/account/forms/${no}`);
    if (person) mailCustomer(rt, env, person, "formNew", { order: order.publicNo, seller: sender.type === "admin" ? "BrightLoop" : order.sellerName, title: v.title, link: `/account/forms/${no}` }, `form-new-${no}`);
  } catch (e) {
    console.error("form notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return { ok: true, responseNo: no };
}

// ---------- responses ----------
export type RStatus = "draft" | "sent" | "in_progress" | "submitted" | "reviewed" | "needs_changes";
export interface ResponseView {
  id: number;
  publicNo: string;
  orderId: number;
  accountId: number;
  status: RStatus;
  answers: Record<string, string | string[]>;
  comment: string;
  sentAt: number;
  savedAt: number | null;
  submittedAt: number | null;
  version: VersionView;
  formNo: string;
}

interface RawResp { id: number; public_no: string; order_id: number; account_id: number; status: RStatus; answers_json: string; reviewer_comment: string; sent_at: number; saved_at: number | null; submitted_at: number | null; vid: number; form_id: number; version: number; vtitle: string; vdesc: string; fields_json: string; frozen_at: number | null; form_no: string }
const RCOLS = `r.id, r.public_no, r.order_id, r.account_id, r.status, r.answers_json, r.reviewer_comment, r.sent_at, r.saved_at, r.submitted_at,
  v.id AS vid, v.form_id, v.version, v.title AS vtitle, v.description AS vdesc, v.fields_json, v.frozen_at, f.public_no AS form_no`;
const RFROM = "form_responses r JOIN form_versions v ON v.id = r.form_version_id JOIN forms f ON f.id = v.form_id";

function toResponse(r: RawResp): ResponseView {
  let answers: Record<string, string | string[]> = {};
  try {
    const a = JSON.parse(r.answers_json);
    if (a && typeof a === "object" && !Array.isArray(a)) answers = a;
  } catch { /* keep empty */ }
  return {
    id: r.id, publicNo: r.public_no, orderId: r.order_id, accountId: r.account_id, status: r.status, answers, comment: r.reviewer_comment, sentAt: r.sent_at, savedAt: r.saved_at, submittedAt: r.submitted_at,
    version: { id: r.vid, formId: r.form_id, version: r.version, title: r.vtitle, description: r.vdesc, fields: parseFields(r.fields_json), frozen: r.frozen_at != null }, formNo: r.form_no,
  };
}

/** The customer's own response (account scoped). */
export async function responseOfAccount(db: D1Database, accountId: number, no: string): Promise<ResponseView | null> {
  if (!isPublicNo("FRP", no)) return null;
  const r = await db.prepare(`SELECT ${RCOLS} FROM ${RFROM} WHERE r.public_no = ? AND r.account_id = ?`).bind(no, accountId).first<RawResp>();
  return r ? toResponse(r) : null;
}

/** A response of one ORDER (admin side: the caller already proved access to the order). */
export async function responseOfOrder(db: D1Database, orderId: number, no: string): Promise<ResponseView | null> {
  if (!isPublicNo("FRP", no)) return null;
  const r = await db.prepare(`SELECT ${RCOLS} FROM ${RFROM} WHERE r.public_no = ? AND r.order_id = ?`).bind(no, orderId).first<RawResp>();
  return r ? toResponse(r) : null;
}

export async function responsesOfOrder(db: D1Database, orderId: number): Promise<ResponseView[]> {
  const { results } = await db.prepare(`SELECT ${RCOLS} FROM ${RFROM} WHERE r.order_id = ? ORDER BY r.id`).bind(orderId).all<RawResp>();
  return results.map(toResponse);
}

/** Responses of the account that need the customer (to fill in or to fix), newest first. */
export async function openResponsesOfAccount(db: D1Database, accountId: number): Promise<(ResponseView & { orderNo: string })[]> {
  const { results } = await db
    .prepare(`SELECT ${RCOLS}, o.public_no AS order_no FROM ${RFROM} JOIN orders o ON o.id = r.order_id WHERE r.account_id = ? AND r.status IN ('sent', 'in_progress', 'needs_changes') AND o.status <> 'cancelled' ORDER BY r.updated_at DESC LIMIT 20`)
    .bind(accountId)
    .all<RawResp & { order_no: string }>();
  return results.map((r) => ({ ...toResponse(r), orderNo: r.order_no }));
}

/** How many questions have an answer (progress bar). */
export function answered(fields: Field[], answers: ResponseView["answers"]): number {
  return fields.filter((f) => {
    const a = answers[f.key];
    return Array.isArray(a) ? a.length > 0 : typeof a === "string" && a.trim() !== "";
  }).length;
}

export const EDITABLE: readonly RStatus[] = ["sent", "in_progress", "needs_changes"];

/** What the browser posted for one field (strings only; file fields are handled separately). */
export type RawAnswers = Record<string, string | string[]>;

function realDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export type FieldProblem = "required" | "email" | "phone" | "url" | "option" | "date";

/** Validates one answer by its field type. Empty optional answers are fine. Returns null when OK. */
export function checkAnswer(f: Field, a: string | string[] | undefined, fileCount: number): FieldProblem | null {
  if (f.type === "file") return f.required && fileCount === 0 ? "required" : null;
  const list = Array.isArray(a) ? a : a == null ? [] : [a];
  const values = list.map((x) => x.trim()).filter(Boolean);
  if (values.length === 0) return f.required ? "required" : null;
  const v = values[0];
  switch (f.type) {
    case "email": return /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[^\s@<>]{2,}$/.test(v) && v.length <= 254 ? null : "email";
    case "phone": return /^\+?[0-9][0-9 ()./-]{4,24}$/.test(v) ? null : "phone";
    case "url": {
      try {
        const u = new URL(v);
        return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") && !u.username && !u.password && v.length <= 300 ? null : "url";
      } catch {
        return "url";
      }
    }
    case "date": return realDate(v) ? null : "date";
    case "select": return values.length === 1 && f.options.includes(v) ? null : "option";
    case "multiselect": return values.every((x) => f.options.includes(x)) ? null : "option";
    default: return null; // text, textarea: length is capped on save
  }
}

/** Shapes raw posted values into storable answers (strings capped, only known keys, select values only from the options). */
export function shapeAnswers(fields: Field[], raw: RawAnswers, previous: ResponseView["answers"]): ResponseView["answers"] {
  const out: ResponseView["answers"] = {};
  for (const f of fields) {
    if (f.type === "file") {
      const prev = previous[f.key];
      if (Array.isArray(prev)) out[f.key] = prev;
      continue;
    }
    const v = raw[f.key];
    if (f.type === "multiselect") {
      const list = (Array.isArray(v) ? v : v == null ? [] : [v]).map((x) => line(x, 80)).filter((x) => f.options.includes(x));
      out[f.key] = [...new Set(list)];
    } else if (f.type === "textarea") {
      out[f.key] = String(Array.isArray(v) ? v[0] : v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, MAX_ANSWER);
    } else {
      out[f.key] = line(Array.isArray(v) ? v[0] : v, f.type === "url" ? 300 : 500);
    }
  }
  return out;
}

/** Autosave: stores the draft (only while the form is open for the customer). The first save moves "sent" to "in progress". */
export async function saveDraft(db: D1Database, resp: ResponseView, answers: ResponseView["answers"]): Promise<{ ok: boolean; savedAt: number }> {
  const t = now();
  const json = JSON.stringify(answers);
  if (json.length > MAX_ANSWERS_JSON) return { ok: false, savedAt: t };
  const r = await db
    .prepare(
      `UPDATE form_responses SET answers_json = ?1, saved_at = ?2, updated_at = ?2, status = CASE WHEN status = 'sent' THEN 'in_progress' ELSE status END
        WHERE id = ?3 AND account_id = ?4 AND status IN ('sent', 'in_progress', 'needs_changes')`,
    )
    .bind(json, t, resp.id, resp.accountId)
    .run();
  return { ok: (r.meta.changes ?? 0) > 0, savedAt: t };
}

/** Validation of a whole form for submit: field key -> problem. */
export function validateAll(resp: ResponseView, answers: ResponseView["answers"]): Record<string, FieldProblem> {
  const out: Record<string, FieldProblem> = {};
  for (const f of resp.version.fields) {
    const a = answers[f.key];
    const p = checkAnswer(f, a, f.type === "file" && Array.isArray(a) ? a.length : 0);
    if (p) out[f.key] = p;
  }
  return out;
}

export async function submitResponse(rt: MailCtx, env: Env, resp: ResponseView, order: OrderView): Promise<boolean> {
  const db = env.DB;
  const t = now();
  const r = await db
    .prepare("UPDATE form_responses SET status = 'submitted', submitted_at = ?1, updated_at = ?1 WHERE id = ?2 AND account_id = ?3 AND status IN ('sent', 'in_progress', 'needs_changes')")
    .bind(t, resp.id, resp.accountId)
    .run();
  if ((r.meta.changes ?? 0) === 0) return false;
  try {
    const person = await loadPerson(db, env, order.accountId);
    if (order.sellerUserId != null) {
      const m = await memberAddress(db, order.sellerUserId);
      if (m) sendMail(rt, env, "memberForm", m.email, { lang: "en", origin: originOf(rt, env), name: m.name, order: order.publicNo, service: orderNames(order, "en"), customer: person?.customer ?? "A customer", title: resp.version.title, link: `/account/orders/${order.publicNo}` }, { dedupeKey: `form-sub-${resp.publicNo}-${t}` });
    }
    await adminNotify(db, "form.submitted", { acct: person?.publicNo ?? "", orders: order.publicNo }, `/admin/orders/${order.publicNo}`, `form-sub-${resp.publicNo}-${t}`);
  } catch (e) {
    console.error("form submit notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
  }
  return true;
}

/** Seller / superadmin: "Mark reviewed" or "Request changes" (comment required). Only a submitted form can be reviewed. */
export async function reviewResponse(rt: MailCtx, env: Env, resp: ResponseView, order: OrderView, decision: "reviewed" | "needs_changes", comment: string): Promise<"ok" | "state" | "comment"> {
  const db = env.DB;
  const c = String(comment).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, 300);
  if (decision === "needs_changes" && c.length < 3) return "comment";
  const t = now();
  const r = await db
    .prepare("UPDATE form_responses SET status = ?1, reviewer_comment = ?2, reviewed_at = ?3, updated_at = ?3 WHERE id = ?4 AND order_id = ?5 AND status = 'submitted'")
    .bind(decision, decision === "needs_changes" ? c : "", t, resp.id, order.id)
    .run();
  if ((r.meta.changes ?? 0) === 0) return "state";
  if (decision === "needs_changes") {
    try {
      const person = await loadPerson(db, env, order.accountId);
      await notify(env, order.accountId, "order.form_changes", { form: resp.version.title, order: order.publicNo }, `form-changes-${resp.publicNo}-${t}`, `/account/forms/${resp.publicNo}`);
      if (person) mailCustomer(rt, env, person, "formChanges", { order: order.publicNo, seller: order.sellerName, title: resp.version.title, link: `/account/forms/${resp.publicNo}` }, `form-changes-${resp.publicNo}-${t}`);
    } catch (e) {
      console.error("form review notification failed", e instanceof Error ? e.message.slice(0, 200) : "error");
    }
  }
  return "ok";
}
