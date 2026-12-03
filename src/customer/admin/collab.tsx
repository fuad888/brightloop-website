/** @jsxImportSource hono/jsx */
// Staff side of stage G: order chat, form builder, form review and file downloads for the superadmin (/admin/...) and for members
// (/admin/my/...). The same code is registered twice with a different guard; a member only ever loads orders they sell (a foreign
// order, form or file is a 404) and never a support ticket. Message text is escaped (plain JSX children).
import type { Context, Hono, MiddlewareHandler } from "hono";
import type { Child } from "hono/jsx";
import type { AppEnv } from "../../env";
import { hit } from "../../models/ratelimit";
import { adminPage, back, formOf } from "../../routes/admin/auth";
import { Csrf } from "../../views/admin";
import { loadMessages, markRead, postMessage, ensureConversation, type MessageView } from "../collab/chat";
import { fileAny, fileOfSeller, serveFile, sizeLabel, type FileError } from "../collab/files";
import {
  FIELD_TYPES, TYPE_LABEL, createForm, getForm, isFieldType, latestVersion, listForms, normalizeFields, responseOfOrder, responsesOfOrder, reviewResponse, saveForm, sendForm,
  answered, type Field, type FormView,
} from "../collab/forms";
import { listAllTickets, replyTicket, setTicketStatus, ticketAny, ticketMessages, type TStatus } from "../collab/support";
import { isPublicNo } from "../commerce/money";
import { getOrderAdmin, type OrderView } from "../commerce/orders";
import { collabReady } from "../commerce/ready";
import { MSG, Msg, STATUS_LABEL, when } from "./shared";

type C = Context<AppEnv>;
const HOUR = 3_600_000;
const FILE_MSG: Record<FileError | "empty" | "closed", string> = {
  empty: "Write a message or attach a file.", closed: "This order is cancelled; its chat is read-only.", toolarge: "That file is larger than 25 MB.",
  type: "That file type is not allowed (JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP).", quota: "This customer's file storage is full.", failed: "The file could not be saved.",
};
const EXTRA_MSG: Record<string, string> = {
  chatsent: "Message sent.", chatlimit: "You are sending messages very fast. Please wait a little.", formsent: "Form sent to the customer.", formexists: "This version of the form was already sent to that order.",
  formempty: "Add at least one question first.", formsaved: "Form saved.", reviewed: "Marked as reviewed.", changes: "Sent back to the customer for changes.", comment: "Add a comment of at least 3 characters.",
  replied: "Reply sent. The customer sees it in Notifications.", ticketclosed: "Ticket closed.", ticketopen: "Ticket re-opened.", noorder: "Pick one of your open orders.",
  ...Object.fromEntries(Object.entries(FILE_MSG).map(([k, v]) => [`chat${k}`, v])),
};
Object.assign(MSG, EXTRA_MSG); // the shared <Msg> banner then knows these codes

const cleanLine = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const fileOf = (v: unknown): File | null => (v instanceof File && v.size > 0 ? v : null);

// ---------- order page blocks ----------

function Bubble({ m, customerLabel, filesBase }: { m: MessageView; customerLabel: string; filesBase: string }) {
  if (m.kind === "form") return <div class="a-chat-sys">📝 Form sent · {when(m.createdAt)}</div>;
  const mine = m.senderType !== "customer";
  return (
    <div class={mine ? "a-chat-msg a-chat-msg--staff" : "a-chat-msg"}>
      <strong>{m.senderType === "customer" ? customerLabel : m.senderType === "admin" ? "BrightLoop" : m.label || "Seller"}{m.kind === "revision" ? " · Revision request" : ""}</strong>
      {m.body ? <p>{m.body}</p> : null}
      {m.files.map((f) => <a class="a-chat-file" href={`${filesBase}/${f.publicNo}`}>📎 {f.name} ({sizeLabel(f.sizeBytes)})</a>)}
      <small>{when(m.createdAt)}</small>
    </div>
  );
}

/**
 * Chat + forms + files of one order for a staff page. `base` is the page's URL prefix (/admin/orders/ORD-... or
 * /admin/my/orders/ORD-...), `filesBase` the download prefix of that role.
 */
export async function collabBlocks(c: C, order: OrderView, o: { base: string; filesBase: string; role: "admin" | "seller"; csrf: string }): Promise<Child> {
  const db = c.env.DB;
  if (!(await collabReady(db))) return null;
  const convId = await ensureConversation(db, order);
  const [messages, responses, files] = await Promise.all([
    loadMessages(db, convId, 300),
    responsesOfOrder(db, order.id),
    db.prepare("SELECT public_no, name, size_bytes FROM customer_files WHERE order_id = ? ORDER BY id DESC LIMIT 100").bind(order.id).all<{ public_no: string; name: string; size_bytes: number }>(),
  ]);
  // The seller (or the superadmin on an order BrightLoop sells itself) has now read the chat; the superadmin looking at a member's order does not clear the member's unread count.
  const me = c.get("user");
  if (o.role === "seller") await markRead(db, convId, `u${me.id}`);
  else if (order.sellerUserId == null) await markRead(db, convId, "o");
  return (
    <>
      <section class="glass-card admin-form" id="chat">
        <h2>Chat with the customer</h2>
        <p class="admin-hint">{o.role === "admin" ? "You can read and write in every chat." : "Only you and BrightLoop staff can read this chat."} Message text is never sent by email.</p>
        <div class="a-chat-log">
          {messages.length === 0 ? <p class="admin-hint">No messages yet.</p> : messages.map((m) => <Bubble m={m} customerLabel="Customer" filesBase={o.filesBase} />)}
        </div>
        {order.status === "cancelled" ? <p class="admin-hint">This order is cancelled; the chat is read-only.</p> : (
          <form method="post" action={`${o.base}/messages`} enctype="multipart/form-data" class="admin-form">
            <Csrf token={o.csrf} />
            <label class="field"><span>Your message</span><textarea name="body" rows={3} maxlength={4000} /></label>
            <label class="field"><span>Attach a file (max 25 MB; JPG, PNG, WebP, GIF, PDF, DOCX, XLSX, MP4, ZIP)</span><input type="file" name="file" /></label>
            <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Send</button></div>
          </form>
        )}
      </section>
      <section class="glass-card admin-form" id="forms">
        <h2>Forms</h2>
        {responses.length === 0 ? <p class="admin-hint">No form was sent for this order. Build one under “{o.role === "admin" ? "Forms" : "My forms"}” and send it from there.</p> : (
          <table class="admin-table">
            <thead><tr><th>Form</th><th>Version</th><th>Status</th><th>Answered</th><th></th></tr></thead>
            <tbody>
              {responses.map((r) => (
                <tr><td>{r.version.title}</td><td>v{r.version.version}</td><td>{r.status.replace("_", " ")}</td><td>{answered(r.version.fields, r.answers)}/{r.version.fields.length}</td><td><a href={`${o.base}/forms/${r.publicNo}`}>Open</a></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section class="glass-card admin-form">
        <h2>Files</h2>
        {files.results.length === 0 ? <p class="admin-hint">No files.</p> : <ul>{files.results.map((f) => <li><a href={`${o.filesBase}/${f.public_no}`}>📎 {f.name}</a> ({sizeLabel(f.size_bytes)})</li>)}</ul>}
      </section>
    </>
  );
}

// ---------- order-scoped actions (chat posting, form review) ----------

export function registerCollabActions(app: Hono<AppEnv>, o: { prefix: string; guard: MiddlewareHandler<AppEnv>; role: "admin" | "seller"; page: (no: string) => string; filesBase: string }): void {
  const p = o.prefix;
  async function load(c: C): Promise<OrderView | null> {
    const no = c.req.param("no") ?? "";
    const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
    if (!order) return null;
    if (o.role === "seller" && order.sellerUserId !== c.get("user").id) return null; // another member's order: plain 404
    return order;
  }
  const notFound = (c: C) => c.text("Order not found.", 404);

  app.post(`${p}/messages`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const me = c.get("user");
    // Count first; uploads have their own, smaller allowance.
    if ((await hit(c.env.DB, "a_chat", String(me.id), 10 * 60_000)) > 40) return back(c, o.page(order.publicNo), "chatlimit");
    const form = await formOf(c);
    const file = fileOf(form.get("file"));
    if (file && (await hit(c.env.DB, "a_upload", String(me.id), HOUR)) > 60) return back(c, o.page(order.publicNo), "chatlimit");
    const r = await postMessage(c, c.env, order, { type: o.role === "admin" ? "admin" : "seller", userId: me.id, label: o.role === "admin" ? "BrightLoop" : me.display_name }, "message", String(form.get("body") ?? ""), file);
    return back(c, o.page(order.publicNo), r.ok ? "chatsent" : `chat${r.error}`);
  });

  app.get(`${p}/forms/:frp`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const r = await responseOfOrder(c.env.DB, order.id, c.req.param("frp") ?? "");
    if (!r) return c.text("Form not found.", 404);
    const { results } = await c.env.DB
      .prepare("SELECT public_no, name, size_bytes, field_key FROM customer_files WHERE response_id = ? ORDER BY id")
      .bind(r.id)
      .all<{ public_no: string; name: string; size_bytes: number; field_key: string }>();
    const csrf = c.get("session").csrf;
    return adminPage(c, `Form: ${r.version.title}`, o.role === "admin" ? "/admin/orders" : "/admin/my/orders", (
      <>
        <Msg msg={c.req.query("msg")} />
        <p><a href={o.page(order.publicNo)}>← Order {order.publicNo}</a></p>
        <section class="glass-card admin-form">
          <h2>{r.version.title} · v{r.version.version} · {r.status.replace("_", " ")}</h2>
          <p class="admin-hint">Answers stay linked to the version that was sent. Sent {when(r.sentAt)}{r.submittedAt ? ` · submitted ${when(r.submittedAt)}` : ""}.</p>
          <dl class="kv">
            {r.version.fields.map((f) => {
              const a = r.answers[f.key];
              return (
                <>
                  <dt>{f.label}{f.required ? " *" : ""}</dt>
                  <dd>
                    {f.type === "file"
                      ? results.filter((x) => x.field_key === f.key).map((x) => <a href={`${o.filesBase}/${x.public_no}`}>📎 {x.name} ({sizeLabel(x.size_bytes)}) </a>)
                      : Array.isArray(a) ? a.join(", ") || "—" : (a as string) || "—"}
                  </dd>
                </>
              );
            })}
          </dl>
          {r.comment ? <p class="admin-hint">Last comment to the customer: “{r.comment}”</p> : null}
        </section>
        {r.status === "submitted" ? (
          <section class="glass-card admin-form">
            <h2>Review</h2>
            <form method="post" action={`${o.page(order.publicNo)}/forms/${r.publicNo}/review`} class="admin-form">
              <Csrf token={csrf} />
              <label class="field"><span>Comment for the customer (required when requesting changes)</span><textarea name="comment" rows={3} maxlength={300} /></label>
              <div class="form-actions">
                <button type="submit" name="decision" value="reviewed" class="btn btn-primary btn-sm">Mark reviewed</button>
                <button type="submit" name="decision" value="needs_changes" class="btn btn-glass btn-sm">Request changes</button>
              </div>
            </form>
          </section>
        ) : null}
      </>
    ));
  });

  app.post(`${p}/forms/:frp/review`, o.guard, async (c) => {
    const order = await load(c);
    if (!order) return notFound(c);
    const r = await responseOfOrder(c.env.DB, order.id, c.req.param("frp") ?? "");
    if (!r) return c.text("Form not found.", 404);
    const form = await formOf(c);
    const decision = String(form.get("decision")) === "needs_changes" ? "needs_changes" : "reviewed";
    const res = await reviewResponse(c, c.env, r, order, decision, String(form.get("comment") ?? ""));
    const to = `${o.page(order.publicNo)}/forms/${r.publicNo}`;
    return back(c, res === "ok" ? o.page(order.publicNo) : to, res === "ok" ? (decision === "reviewed" ? "reviewed" : "changes") : res === "comment" ? "comment" : "state");
  });
}

// ---------- file downloads ----------

export function registerFileDownload(app: Hono<AppEnv>, o: { path: string; guard: MiddlewareHandler<AppEnv>; role: "admin" | "seller" }): void {
  app.get(`${o.path}/:no`, o.guard, async (c) => {
    const no = c.req.param("no") ?? "";
    const f = o.role === "admin" ? await fileAny(c.env.DB, no) : await fileOfSeller(c.env.DB, c.get("user").id, no);
    if (!f) return c.text("File not found.", 404);
    return serveFile(c.env, f);
  });
}

// ---------- form builder ----------

interface BuilderOpts { prefix: string; guard: MiddlewareHandler<AppEnv>; role: "admin" | "seller"; base: string }

const NEW_LABEL: Record<string, string> = { text: "New short question", textarea: "New long question", email: "Email", phone: "Phone", url: "Link (URL)", select: "Choose one", multiselect: "Choose any", date: "Date", file: "Photos or files" };

function parseBuilder(form: FormData): { title: string; description: string; fields: Field[]; act: string } {
  const n = Math.min(60, Math.max(0, Number(form.get("n")) || 0));
  const fields: Field[] = [];
  for (let i = 0; i < n; i++) {
    const type = String(form.get(`type_${i}`) ?? "");
    if (!isFieldType(type)) continue;
    fields.push({
      key: String(form.get(`key_${i}`) ?? ""), label: cleanLine(form.get(`label_${i}`), 120), type, required: form.get(`req_${i}`) === "1",
      options: String(form.get(`opts_${i}`) ?? "").split(/\r?\n/).map((x) => cleanLine(x, 80)).filter(Boolean),
    });
  }
  return { title: cleanLine(form.get("title"), 120), description: cleanLine(form.get("description"), 300), fields, act: String(form.get("act") ?? "save") };
}

export function registerFormBuilder(app: Hono<AppEnv>, o: BuilderOpts): void {
  const owner = (c: C) => (o.role === "seller" ? c.get("user").id : null);
  const active = o.role === "admin" ? "/admin/forms" : "/admin/my/forms";

  app.get(o.prefix, o.guard, async (c) => {
    const forms = await listForms(c.env.DB, owner(c));
    const csrf = c.get("session").csrf;
    return adminPage(c, o.role === "admin" ? "Forms" : "My forms", active, (
      <>
        <Msg msg={c.req.query("msg")} />
        <p class="admin-hint">Build a form, then send it to the customer in an order chat. A sent version is frozen; editing it later creates a new version, and answers already given stay linked to the version they answered.</p>
        <section class="glass-card admin-form">
          <h2>New form</h2>
          <form method="post" action={o.base} class="admin-form">
            <Csrf token={csrf} />
            <label class="field"><span>Title</span><input type="text" name="title" required maxlength={120} /></label>
            <label class="field"><span>Description (shown to the customer)</span><input type="text" name="description" maxlength={300} /></label>
            <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Create form</button></div>
          </form>
        </section>
        {forms.length === 0 ? <p class="admin-hint">No forms yet.</p> : (
          <table class="admin-table">
            <thead><tr><th>Form</th>{o.role === "admin" ? <th>Owner</th> : null}<th>Version</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {forms.map((f) => <tr><td>{f.title}</td>{o.role === "admin" ? <td>{f.ownerName}</td> : null}<td>v{f.version}{f.frozen ? " (sent)" : " (draft)"}</td><td>{when(f.updatedAt)}</td><td><a href={`${o.base}/${f.publicNo}`}>Edit / send</a></td></tr>)}
            </tbody>
          </table>
        )}
      </>
    ));
  });

  app.post(o.prefix, o.guard, async (c) => {
    const form = await formOf(c);
    const title = cleanLine(form.get("title"), 120);
    if (title.length < 2) return back(c, o.base, "comment");
    if ((await hit(c.env.DB, "a_form_new", String(c.get("user").id), HOUR)) > 30) return back(c, o.base, "chatlimit");
    const no = await createForm(c.env.DB, c.get("user").id, title, String(form.get("description") ?? ""));
    return c.redirect(`${o.base}/${no}`, 303);
  });

  async function load(c: C): Promise<FormView | null> {
    return getForm(c.env.DB, c.req.param("frm") ?? "", owner(c));
  }

  app.get(`${o.prefix}/:frm`, o.guard, async (c) => {
    const f = await load(c);
    if (!f) return c.text("Form not found.", 404);
    const v = (await latestVersion(c.env.DB, f.id))!;
    const csrf = c.get("session").csrf;
    // Orders this form can be sent to: a member's own open orders, or any open order for the superadmin.
    const { results: orders } = await c.env.DB
      .prepare(`SELECT public_no, status FROM orders WHERE status <> 'cancelled' ${o.role === "seller" ? "AND seller_user_id = ?" : ""} ORDER BY created_at DESC LIMIT 100`)
      .bind(...(o.role === "seller" ? [c.get("user").id] : []))
      .all<{ public_no: string; status: string }>();
    return adminPage(c, `Form: ${f.title}`, active, (
      <>
        <Msg msg={c.req.query("msg")} />
        <p><a href={o.base}>← All forms</a></p>
        <form method="post" action={`${o.base}/${f.publicNo}`} class="admin-form">
          <Csrf token={csrf} />
          <input type="hidden" name="n" value={String(v.fields.length)} />
          <section class="glass-card admin-form">
            <h2>Version v{v.version} {v.frozen ? <small>(already sent: saving creates v{v.version + 1})</small> : <small>(draft: not sent yet)</small>}</h2>
            <label class="field"><span>Title</span><input type="text" name="title" value={v.title} maxlength={120} required /></label>
            <label class="field"><span>Description</span><input type="text" name="description" value={v.description} maxlength={300} /></label>
            <ol class="a-fields">
              {v.fields.map((fl, i) => (
                <li>
                  <input type="hidden" name={`key_${i}`} value={fl.key} />
                  <label class="field"><span>{i + 1}. Label</span><input type="text" name={`label_${i}`} value={fl.label} maxlength={120} /></label>
                  <label class="field"><span>Type</span>
                    <select name={`type_${i}`}>{FIELD_TYPES.map((t) => <option value={t} selected={fl.type === t}>{TYPE_LABEL[t]}</option>)}</select>
                  </label>
                  <label class="check"><input type="checkbox" name={`req_${i}`} value="1" checked={fl.required} /> Required</label>
                  {fl.type === "select" || fl.type === "multiselect" ? <label class="field"><span>Options (one per line)</span><textarea name={`opts_${i}`} rows={3}>{fl.options.join("\n")}</textarea></label> : <input type="hidden" name={`opts_${i}`} value="" />}
                  <span class="row-actions">
                    <button type="submit" name="act" value={`up:${i}`} class="btn btn-glass btn-sm" aria-label="Move up">↑</button>
                    <button type="submit" name="act" value={`down:${i}`} class="btn btn-glass btn-sm" aria-label="Move down">↓</button>
                    <button type="submit" name="act" value={`remove:${i}`} class="btn btn-glass btn-sm">Remove</button>
                  </span>
                </li>
              ))}
            </ol>
            <div class="inline-form">
              <label class="field"><span>Field type</span><select name="new_type">{FIELD_TYPES.map((t) => <option value={t}>{TYPE_LABEL[t]}</option>)}</select></label>
              <button type="submit" name="act" value="add" class="btn btn-glass btn-sm">Add field</button>
            </div>
            <div class="form-actions"><button type="submit" name="act" value="save" class="btn btn-primary btn-sm">Save</button></div>
          </section>
        </form>
        <section class="glass-card admin-form">
          <h2>Preview</h2>
          <p class="admin-hint">This is what the customer sees.</p>
          <h3>{v.title}</h3>
          {v.description ? <p>{v.description}</p> : null}
          {v.fields.map((fl) => (
            <label class="field"><span>{fl.label}{fl.required ? " *" : ""}</span>
              {fl.type === "textarea" ? <textarea disabled rows={2} />
                : fl.type === "select" || fl.type === "multiselect" ? <span>{fl.options.join(" / ")}</span>
                : <input disabled type={fl.type === "date" ? "date" : fl.type === "file" ? "file" : "text"} />}
            </label>
          ))}
        </section>
        <section class="glass-card admin-form">
          <h2>Send to the customer</h2>
          <p class="admin-hint">Sending freezes version v{v.version}. If you edit it later, a new version is created. Answers already given stay linked to the version they answered.</p>
          <form method="post" action={`${o.base}/${f.publicNo}/send`} class="inline-form">
            <Csrf token={csrf} />
            <label class="field"><span>Order</span><select name="order" required><option value="">—</option>{orders.map((r) => <option value={r.public_no}>{r.public_no} · {STATUS_LABEL[r.status] ?? r.status}</option>)}</select></label>
            <button type="submit" class="btn btn-primary btn-sm">Send to customer in order chat</button>
          </form>
        </section>
      </>
    ));
  });

  app.post(`${o.prefix}/:frm`, o.guard, async (c) => {
    const f = await load(c);
    if (!f) return c.text("Form not found.", 404);
    const form = await formOf(c);
    const b = parseBuilder(form);
    let fields = b.fields;
    const [op, arg] = b.act.split(":");
    const i = Number(arg);
    if (op === "add") {
      const t = String(form.get("new_type") ?? "text");
      fields = [...fields, { key: "", label: NEW_LABEL[t] ?? "New question", type: isFieldType(t) ? t : "text", required: false, options: t === "select" || t === "multiselect" ? ["Option 1", "Option 2"] : [] }];
    } else if (op === "remove" && Number.isInteger(i)) {
      fields = fields.filter((_, k) => k !== i);
    } else if ((op === "up" || op === "down") && Number.isInteger(i)) {
      const j = op === "up" ? i - 1 : i + 1;
      if (j >= 0 && j < fields.length && i >= 0 && i < fields.length) [fields[i], fields[j]] = [fields[j], fields[i]];
    }
    // Empty labels are dropped by normalizeFields; keep new fields visible by labelling them.
    fields = fields.map((x, k) => ({ ...x, label: x.label || `Question ${k + 1}` }));
    await saveForm(c.env.DB, f, { title: b.title || f.title, description: b.description, fields: normalizeFields(fields) });
    return back(c, `${o.base}/${f.publicNo}`, "formsaved");
  });

  app.post(`${o.prefix}/:frm/send`, o.guard, async (c) => {
    const f = await load(c);
    if (!f) return c.text("Form not found.", 404);
    const no = String((await formOf(c)).get("order") ?? "");
    const order = isPublicNo("ORD", no) ? await getOrderAdmin(c.env.DB, no) : null;
    const me = c.get("user");
    if (!order || (o.role === "seller" && order.sellerUserId !== me.id)) return back(c, `${o.base}/${f.publicNo}`, "noorder");
    if ((await hit(c.env.DB, "a_form_send", String(me.id), HOUR)) > 60) return back(c, `${o.base}/${f.publicNo}`, "chatlimit");
    const r = await sendForm(c, c.env, f, order, { userId: me.id, label: o.role === "admin" ? "BrightLoop" : me.display_name, type: o.role === "admin" ? "admin" : "seller" });
    return back(c, `${o.base}/${f.publicNo}`, r.ok ? "formsent" : r.error === "exists" ? "formexists" : r.error === "empty" ? "formempty" : "state");
  });
}

// ---------- Support (superadmin only) ----------

export function registerSupportAdmin(app: Hono<AppEnv>, guard: MiddlewareHandler<AppEnv>): void {
  app.get("/support", guard, async (c) => {
    const st = c.req.query("status");
    const filter: TStatus | "all" = st === "open" || st === "answered" || st === "closed" ? st : "all";
    const tickets = await listAllTickets(c.env.DB, filter);
    return adminPage(c, "Support", "/admin/support", (
      <>
        <Msg msg={c.req.query("msg")} />
        <p class="admin-hint">Customers' general questions. Replies go to the customer's Notifications (and an email without text). Order questions are answered in the order chat.</p>
        <p>{(["all", "open", "answered", "closed"] as const).map((s) => <a class="btn btn-glass btn-sm" href={`/admin/support${s === "all" ? "" : `?status=${s}`}`}>{s}</a>)}</p>
        {tickets.length === 0 ? <p class="admin-hint">No tickets.</p> : (
          <table class="admin-table">
            <thead><tr><th>Ticket</th><th>Subject</th><th>Customer</th><th>Category</th><th>Status</th><th>Updated</th></tr></thead>
            <tbody>
              {tickets.map((t) => <tr><td><a href={`/admin/support/${t.publicNo}`}>{t.publicNo}</a></td><td>{t.subject}</td><td><a href={`/admin/customers/${t.accountNo}`}>{t.accountNo}</a></td><td>{t.category}</td><td>{t.status}</td><td>{when(t.updatedAt)}</td></tr>)}
            </tbody>
          </table>
        )}
      </>
    ));
  });

  app.get("/support/:no", guard, async (c) => {
    const t = await ticketAny(c.env.DB, c.req.param("no") ?? "");
    if (!t) return c.text("Ticket not found.", 404);
    const msgs = await ticketMessages(c.env.DB, t.conversationId);
    const acct = await c.env.DB.prepare("SELECT public_no FROM customer_accounts WHERE id = ?").bind(t.accountId).first<{ public_no: string }>();
    const csrf = c.get("session").csrf;
    return adminPage(c, `Ticket ${t.publicNo}`, "/admin/support", (
      <>
        <Msg msg={c.req.query("msg")} />
        <p><a href="/admin/support">← All tickets</a></p>
        <section class="glass-card admin-form">
          <h2>{t.subject}</h2>
          <p class="admin-hint">{t.publicNo} · {t.category} · {t.status}{t.orderNo ? <> · order <a href={`/admin/orders/${t.orderNo}`}>{t.orderNo}</a></> : null} · customer {acct ? <a href={`/admin/customers/${acct.public_no}`}>{acct.public_no}</a> : "(deleted)"}</p>
          <div class="a-chat-log">
            {msgs.map((m) => (
              <div class={m.senderType === "customer" ? "a-chat-msg" : "a-chat-msg a-chat-msg--staff"}>
                <strong>{m.senderType === "customer" ? "Customer" : "BrightLoop Support"}</strong>
                {m.body ? <p>{m.body}</p> : null}
                {m.files.map((f) => <a class="a-chat-file" href={`/admin/files/${f.publicNo}`}>📎 {f.name} ({sizeLabel(f.sizeBytes)})</a>)}
                <small>{when(m.createdAt)}</small>
              </div>
            ))}
          </div>
          <form method="post" action={`/admin/support/${t.publicNo}/reply`} enctype="multipart/form-data" class="admin-form">
            <Csrf token={csrf} />
            <label class="field"><span>Reply</span><textarea name="body" rows={4} maxlength={4000} /></label>
            <label class="field"><span>Attach a file (max 25 MB)</span><input type="file" name="file" /></label>
            <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Send reply</button></div>
          </form>
          <form method="post" action={`/admin/support/${t.publicNo}/status`} class="inline-form">
            <Csrf token={csrf} />
            {t.status === "closed" ? <button type="submit" name="to" value="open" class="btn btn-glass btn-sm">Re-open</button> : <button type="submit" name="to" value="closed" class="btn btn-glass btn-sm">Close ticket</button>}
          </form>
        </section>
      </>
    ));
  });

  app.post("/support/:no/reply", guard, async (c) => {
    const t = await ticketAny(c.env.DB, c.req.param("no") ?? "");
    if (!t) return c.text("Ticket not found.", 404);
    const me = c.get("user");
    if ((await hit(c.env.DB, "a_ticket_reply", String(me.id), 10 * 60_000)) > 40) return back(c, `/admin/support/${t.publicNo}`, "chatlimit");
    const form = await formOf(c);
    const r = await replyTicket(c, c.env, t, { type: "admin", userId: me.id }, String(form.get("body") ?? ""), fileOf(form.get("file")));
    return back(c, `/admin/support/${t.publicNo}`, r.ok ? "replied" : r.error === "message" ? "chatempty" : `chat${r.error}`);
  });

  app.post("/support/:no/status", guard, async (c) => {
    const t = await ticketAny(c.env.DB, c.req.param("no") ?? "");
    if (!t) return c.text("Ticket not found.", 404);
    const to = String((await formOf(c)).get("to")) === "open" ? "open" : "closed";
    await setTicketStatus(c.env.DB, t, to);
    return back(c, `/admin/support/${t.publicNo}`, to === "closed" ? "ticketclosed" : "ticketopen");
  });
}
