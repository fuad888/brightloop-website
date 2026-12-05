/** @jsxImportSource hono/jsx */
// Customer routes of stage G: order chat posting, forms, file downloads, Messages overview, Support.
// Two routers: `collabUpload` (multipart bodies up to ~26 MB, mounted BEFORE the 32 KB body limit of the customer router) and
// `collabRoutes` (normal pages). Every query is scoped by the session's account id; a foreign or unknown number is a 404.
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { hit } from "../../models/ratelimit";
import { getOrder, listOrders } from "../commerce/orders";
import { isPublicNo } from "../commerce/money";
import { collabReady, commerceReady } from "../commerce/ready";
import { HOUR_MS, page } from "../common";
import { ct } from "../i18n";
import { panelState } from "../panel";
import { requireCustomer, requireVerified, type CCtx, type CEnv } from "../security";
import { errorPage } from "../views/errors";
import { FormPage, MessagesPage, SupportPage, TicketPage, type FileItem } from "../views/collab";
import { customerUnread, loadMessages, postMessage } from "./chat";
import { fileOfAccount, serveFile, storeFile, type FileError } from "./files";
import { EDITABLE, MAX_FILES_PER_FIELD, responseOfAccount, saveDraft, shapeAnswers, submitResponse, validateAll, type RawAnswers, type ResponseView } from "./forms";
import { createTicket, listTickets, replyTicket, ticketOfAccount } from "./support";

const MIN_MS = 60_000;
const UPLOAD_LIMIT = bodyLimit({ maxSize: 27 * 1024 * 1024, onError: (c) => c.text("The upload is too large (max 25 MB per file).", 413) });

export const collabUpload = new Hono<CEnv>();
export const collabRoutes = new Hono<CEnv>();

type Raw = Record<string, string | File | (string | File)[]>;
const str = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) && typeof v[0] === "string" ? v[0] : "");
const fileOf = (v: unknown): File | null => (v instanceof File && v.size > 0 ? v : Array.isArray(v) && v[0] instanceof File && v[0].size > 0 ? v[0] : null);

/** Parsed multipart/urlencoded body incl. files (Hono caches the parse, so this does not read the stream twice). */
async function rawBody(c: CCtx): Promise<Raw> {
  try {
    return (await c.req.parseBody({ all: true })) as Raw;
  } catch {
    return {};
  }
}

async function mineOrder(c: CCtx, no: string) {
  return isPublicNo("ORD", no) ? await getOrder(c.env.DB, c.get("acct").id, no) : null;
}
const uploadCode = (e: FileError | "empty" | "closed"): string => e;

// ---------- order chat ----------
collabUpload.post("/orders/:no/messages", UPLOAD_LIMIT, requireCustomer, requireVerified, async (c, next) => {
  const db = c.env.DB;
  if (!(await commerceReady(db)) || !(await collabReady(db))) return next();
  const a = c.get("acct");
  const order = await mineOrder(c, c.req.param("no") ?? "");
  if (!order) return errorPage(c, 404, "notfound");
  const to = (code: string) => c.redirect(`/account/orders/${order.publicNo}?c=${code}#chat`, 303);
  // Count first: every attempt counts, whatever happens next.
  if ((await hit(db, "c_chat", String(a.id), 10 * MIN_MS)) > 20) return to("limit");
  const raw = await rawBody(c);
  const file = fileOf(raw.file);
  if (file && (await hit(db, "c_upload", String(a.id), HOUR_MS)) > 40) return to("limit");
  const kind = str(raw.kind) === "revision" ? "revision" : "message";
  const r = await postMessage(c, c.env, order, { type: "customer", userId: null, label: "" }, kind, str(raw.body), file);
  return to(r.ok ? "sent" : uploadCode(r.error));
});

// ---------- forms ----------
async function formFiles(c: CCtx, resp: ResponseView): Promise<Map<string, FileItem[]>> {
  const { results } = await c.env.DB
    .prepare("SELECT public_no, name, size_bytes, field_key FROM customer_files WHERE response_id = ? AND account_id = ? ORDER BY id")
    .bind(resp.id, resp.accountId)
    .all<{ public_no: string; name: string; size_bytes: number; field_key: string }>();
  const m = new Map<string, FileItem[]>();
  for (const f of results) m.set(f.field_key, [...(m.get(f.field_key) ?? []), { publicNo: f.public_no, name: f.name, sizeBytes: f.size_bytes }]);
  return m;
}

async function renderForm(c: CCtx, resp: ResponseView, problems: Record<string, ReturnType<typeof validateAll>[string]>, status = 200) {
  const a = c.get("acct");
  const orderRow = await c.env.DB.prepare("SELECT public_no FROM orders WHERE id = ? AND account_id = ?").bind(resp.orderId, a.id).first<{ public_no: string }>();
  const order = orderRow ? await getOrder(c.env.DB, a.id, orderRow.public_no) : null;
  if (!order) return errorPage(c, 404, "notfound");
  const files = await formFiles(c, resp);
  return page(c, <FormPage lang={a.lang} csrf={c.get("cs").csrf} path={`/account/forms/${resp.publicNo}`} panel={await panelState(c)} resp={resp} order={order} files={files} problems={problems} code={c.req.query("c") ?? null} />, status);
}

collabRoutes.get("/forms/:no", requireCustomer, async (c, next) => {
  if (!(await collabReady(c.env.DB))) return next();
  const resp = await responseOfAccount(c.env.DB, c.get("acct").id, c.req.param("no") ?? "");
  if (!resp) return errorPage(c, 404, "notfound");
  return renderForm(c, resp, {});
});

collabUpload.post("/forms/:no", UPLOAD_LIMIT, requireCustomer, requireVerified, async (c, next) => {
  const db = c.env.DB;
  if (!(await collabReady(db))) return next();
  const a = c.get("acct");
  const wantsJson = (c.req.header("accept") ?? "").includes("application/json");
  const resp = await responseOfAccount(db, a.id, c.req.param("no") ?? "");
  if (!resp) return wantsJson ? c.json({ ok: false }, 404) : errorPage(c, 404, "notfound");
  const raw = await rawBody(c);
  const action = str(raw.action) === "submit" ? "submit" : str(raw.action) === "autosave" ? "autosave" : "save";
  // Count first (autosave is chatty, so its window is wide; uploads have their own, smaller one).
  if ((await hit(db, "c_autosave", String(a.id), HOUR_MS)) > 600) return wantsJson ? c.json({ ok: false }, 429) : errorPage(c, 403, "form");
  const locked = await db.prepare("SELECT 1 AS x FROM orders WHERE id = ? AND account_id = ? AND status = 'cancelled'").bind(resp.orderId, a.id).first();
  if (locked || !EDITABLE.includes(resp.status)) return wantsJson ? c.json({ ok: false, closed: true }, 409) : c.redirect(`/account/forms/${resp.publicNo}?c=closed`, 303);

  const fields = resp.version.fields;
  const posted: RawAnswers = {};
  for (const f of fields) {
    if (f.type === "file") continue;
    const v = raw[`a_${f.key}`];
    if (Array.isArray(v)) posted[f.key] = v.filter((x): x is string => typeof x === "string");
    else if (typeof v === "string") posted[f.key] = v;
  }
  const answers = shapeAnswers(fields, posted, resp.answers);

  // File fields: new uploads are added to the field's list (the list itself is only ever written by the server).
  let fileError: string | null = null;
  if (action !== "autosave") {
    for (const f of fields) {
      if (f.type !== "file") continue;
      const file = fileOf(raw[`file_${f.key}`]);
      if (!file) continue;
      const have = Array.isArray(answers[f.key]) ? (answers[f.key] as string[]) : [];
      if (have.length >= MAX_FILES_PER_FIELD) { fileError = "failed"; continue; }
      if ((await hit(db, "c_upload", String(a.id), HOUR_MS)) > 40) { fileError = "failed"; continue; }
      const stored = await storeFile(c.env, file, { accountId: a.id, orderId: resp.orderId, responseId: resp.id, fieldKey: f.key, by: "customer" });
      if (!stored.ok) { fileError = stored.error; continue; }
      answers[f.key] = [...have, stored.file.publicNo];
    }
  }
  const saved = await saveDraft(db, resp, answers);
  if (action === "autosave") return c.json({ ok: saved.ok, at: saved.savedAt });
  if (!saved.ok) return c.redirect(`/account/forms/${resp.publicNo}?c=closed`, 303);
  const fresh = (await responseOfAccount(db, a.id, resp.publicNo)) ?? resp;
  const orderRow = await db.prepare("SELECT public_no FROM orders WHERE id = ? AND account_id = ?").bind(resp.orderId, a.id).first<{ public_no: string }>();
  if (action === "save") return c.redirect(fileError ? `/account/forms/${resp.publicNo}?c=${fileError}` : `/account/orders/${orderRow?.public_no ?? ""}`, 303);
  const problems = validateAll(fresh, fresh.answers);
  if (Object.keys(problems).length) return renderForm(c, fresh, problems, 422);
  const order = orderRow ? await getOrder(db, a.id, orderRow.public_no) : null;
  if (!order) return errorPage(c, 404, "notfound");
  await submitResponse(c, c.env, fresh, order);
  return c.redirect(`/account/forms/${resp.publicNo}`, 303);
});

// ---------- files ----------
collabRoutes.get("/files/:no", requireCustomer, async (c, next) => {
  if (!(await collabReady(c.env.DB))) return next();
  const f = await fileOfAccount(c.env.DB, c.get("acct").id, c.req.param("no") ?? "");
  if (!f) return errorPage(c, 404, "notfound");
  return serveFile(c.env, f);
});

// ---------- Messages overview ----------
collabRoutes.get("/messages", requireCustomer, async (c, next) => {
  const db = c.env.DB;
  if (!(await commerceReady(db)) || !(await collabReady(db))) return next();
  const a = c.get("acct");
  const [orders, unread, convs, panel] = await Promise.all([
    listOrders(db, a.id, 100),
    customerUnread(db, a.id),
    db.prepare("SELECT order_id, last_message_at FROM conversations WHERE account_id = ? AND kind = 'order'").bind(a.id).all<{ order_id: number; last_message_at: number }>(),
    panelState(c),
  ]);
  const last = new Map(convs.results.map((r) => [r.order_id, r.last_message_at]));
  const rows = orders
    .filter((o) => o.status !== "cancelled" || last.has(o.id))
    .map((o) => ({ order: o, unread: unread.get(o.publicNo) ?? 0, lastAt: last.get(o.id) || null }))
    .sort((x, y) => (y.lastAt ?? y.order.createdAt) - (x.lastAt ?? x.order.createdAt));
  return page(c, <MessagesPage lang={a.lang} csrf={c.get("cs").csrf} path="/account/messages" panel={panel} rows={rows} />);
});

/** Tiny private JSON for the nav badge: only a number, never message text. */
collabRoutes.get("/messages/unread", requireCustomer, async (c, next) => {
  if (!(await collabReady(c.env.DB)) || !(await commerceReady(c.env.DB))) return next();
  const m = await customerUnread(c.env.DB, c.get("acct").id);
  return c.json({ unread: [...m.values()].reduce((x, y) => x + y, 0) });
});

// ---------- Support ----------
const emptyValues = { category: "other", order: "", subject: "", body: "" };

async function supportList(c: CCtx, status: number, error: string | null, values = emptyValues, notice = false) {
  const a = c.get("acct");
  const [tickets, orders, panel] = await Promise.all([listTickets(c.env.DB, a.id), commerceReady(c.env.DB).then((ok) => (ok ? listOrders(c.env.DB, a.id, 100) : [])), panelState(c)]);
  return page(c, <SupportPage lang={a.lang} csrf={c.get("cs").csrf} path="/account/support" panel={panel} tickets={tickets} orders={orders} error={error} notice={notice} values={values} />, status);
}

collabRoutes.get("/support", requireCustomer, async (c, next) => {
  if (!(await collabReady(c.env.DB))) return next();
  return supportList(c, 200, null, emptyValues, c.req.query("n") === "created");
});

collabUpload.post("/support", UPLOAD_LIMIT, requireCustomer, requireVerified, async (c, next) => {
  const db = c.env.DB;
  if (!(await collabReady(db))) return next();
  const a = c.get("acct");
  const raw = await rawBody(c);
  const values = { category: str(raw.category), order: str(raw.order), subject: str(raw.subject), body: str(raw.body) };
  if ((await hit(db, "c_ticket", String(a.id), HOUR_MS)) > 10) return supportList(c, 429, ct(a.lang, "sup.err.limit"), values);
  const file = fileOf(raw.file);
  if (file && (await hit(db, "c_upload", String(a.id), HOUR_MS)) > 40) return supportList(c, 429, ct(a.lang, "sup.err.limit"), values);
  const r = await createTicket(c, c.env, a.id, a.publicNo, { category: values.category, subject: values.subject, orderNo: values.order, body: values.body }, file);
  if (!r.ok) {
    const key = r.error === "subject" || r.error === "message" || r.error === "order" || r.error === "limit" ? (`sup.err.${r.error}` as const) : (`file.err.${r.error}` as const);
    return supportList(c, 422, ct(a.lang, key), values);
  }
  return c.redirect(`/account/support/${r.no}?n=created`, 303);
});

async function ticketPage(c: CCtx, status: number, error: string | null) {
  const a = c.get("acct");
  const t = await ticketOfAccount(c.env.DB, a.id, c.req.param("no") ?? "");
  if (!t) return errorPage(c, 404, "notfound");
  const msgs = await loadMessages(c.env.DB, t.conversationId, 300);
  return page(c, <TicketPage lang={a.lang} csrf={c.get("cs").csrf} path={`/account/support/${t.publicNo}`} panel={await panelState(c)} ticket={t} messages={msgs} error={error} notice={c.req.query("n") === "replied" || c.req.query("n") === "created"} />, status);
}

collabRoutes.get("/support/:no", requireCustomer, async (c, next) => {
  if (!(await collabReady(c.env.DB))) return next();
  return ticketPage(c, 200, null);
});

collabUpload.post("/support/:no/reply", UPLOAD_LIMIT, requireCustomer, requireVerified, async (c, next) => {
  const db = c.env.DB;
  if (!(await collabReady(db))) return next();
  const a = c.get("acct");
  const t = await ticketOfAccount(db, a.id, c.req.param("no") ?? "");
  if (!t) return errorPage(c, 404, "notfound");
  if ((await hit(db, "c_ticket_reply", String(a.id), 10 * MIN_MS)) > 20) return ticketPage(c, 429, ct(a.lang, "sup.err.limit"));
  const raw = await rawBody(c);
  const file = fileOf(raw.file);
  if (file && (await hit(db, "c_upload", String(a.id), HOUR_MS)) > 40) return ticketPage(c, 429, ct(a.lang, "sup.err.limit"));
  const r = await replyTicket(c, c.env, t, { type: "customer" }, str(raw.body), file);
  if (!r.ok) return ticketPage(c, 422, ct(a.lang, r.error === "message" ? "sup.err.message" : (`file.err.${r.error}` as const)));
  return c.redirect(`/account/support/${t.publicNo}?n=replied`, 303);
});
