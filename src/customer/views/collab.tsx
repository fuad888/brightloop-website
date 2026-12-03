/** @jsxImportSource hono/jsx */
// Customer pages of stage G: order chat (inside the order page), forms, files, Messages overview, Support.
// Prototype: order, messages, form, form-submitted, form-needs-changes, support, support-ticket.
// Everything user-written (messages, answers, subjects, file names) is a plain text child: hono/jsx escapes it.
import type { Child } from "hono/jsx";
import type { Lang } from "../../i18n/strings";
import type { MessageView } from "../collab/chat";
import { sizeLabel } from "../collab/files";
import { answered, type Field, type FieldProblem, type ResponseView } from "../collab/forms";
import type { TicketView } from "../collab/support";
import { fmtDate, orderTitle, type OrderView } from "../commerce/orders";
import type { RefundView } from "../commerce/workflow";
import { ct, type CKey } from "../i18n";
import type { PanelState } from "../panel";
import { PanelFrame, Shell } from "./layout";
import { Csrf, LocalTime, Notice, money } from "./ui";

interface Base { lang: Lang; csrf: string; path: string; panel: PanelState }

export interface FileItem { publicNo: string; name: string; sizeBytes: number }

const FileLink = ({ f, lang }: { f: FileItem; lang: Lang }) => (
  <a class="chat-file" href={`/account/files/${f.publicNo}`} download="" title={ct(lang, "file.download")}>📎 {f.name} <small>{sizeLabel(f.sizeBytes)}</small></a>
);

// ---------- order chat ----------

export interface ChatForm { responseId: number; no: string; title: string; questions: number; status: ResponseView["status"] }

export function ChatSection({ lang, csrf, order, messages, refunds, forms, canPost, code }: { lang: Lang; csrf: string; order: OrderView; messages: MessageView[]; refunds: RefundView[]; forms: Map<number, ChatForm>; canPost: boolean; code: string | null }) {
  const seller = order.sellerName;
  type Row = { at: number; node: Child };
  const rows: Row[] = [];
  for (const m of messages) {
    if (m.kind === "form") {
      const f = m.formResponseId != null ? forms.get(m.formResponseId) : undefined;
      rows.push({
        at: m.createdAt,
        node: (
          <div class="chat-system">
            <span>📝 {ct(lang, "chat.newForm", { seller: m.label || seller })}</span>
            {f ? <><strong>{f.title}</strong> · {ct(lang, "chat.formQs", { n: f.questions })} <a class="btn btn-primary btn-sm" href={`/account/forms/${f.no}`}>{ct(lang, "chat.fill")}</a></> : null}
            <small><LocalTime ms={m.createdAt} lang={lang} kind="datetime" /></small>
          </div>
        ),
      });
      continue;
    }
    const mine = m.senderType === "customer";
    const who = mine ? ct(lang, "sup.you") : m.senderType === "admin" ? "BrightLoop" : m.label || seller;
    rows.push({
      at: m.createdAt,
      node: (
        <div class={mine ? "chat-msg chat-msg--mine" : "chat-msg"}>
          <span class="chat-who">{who}{m.kind === "revision" ? <> · <span class="chat-rev">{ct(lang, "chat.revTag")}</span></> : null}</span>
          {m.body ? <p class="chat-body">{m.body}</p> : null}
          {m.files.length ? <div class="chat-files">{m.files.map((f) => <FileLink f={f} lang={lang} />)}</div> : null}
          <small><LocalTime ms={m.createdAt} lang={lang} kind="datetime" /></small>
        </div>
      ),
    });
  }
  for (const r of refunds) {
    if (r.status === "withdrawn") continue;
    rows.push({
      at: r.createdAt,
      node: (
        <div class="chat-system">
          <span>{ct(lang, "chat.refundTag", { amount: money(lang, r.amountCents, order.currency) })}</span>
          {r.reason ? <span class="chat-body">{r.reason}</span> : null}
          {r.status === "proposed" || r.status === "discussing" ? <a class="btn btn-glass btn-sm" href="#refund">{ct(lang, "rf.agree")} / {ct(lang, "rf.discuss")}</a> : null}
          <small><LocalTime ms={r.createdAt} lang={lang} kind="datetime" /></small>
        </div>
      ),
    });
  }
  rows.sort((a, b) => a.at - b.at);
  return (
    <section class="glass-card cp-card" id="chat">
      <h2>{ct(lang, "chat.title", { seller })}</h2>
      <p class="muted">{ct(lang, "chat.explain")}</p>
      <div class="chat-log" role="log" aria-live="polite">
        {rows.length === 0 ? <p class="muted">{ct(lang, "chat.empty")}</p> : rows.map((r) => r.node)}
      </div>
      {code && (code === "sent" || code === "empty" || code === "limit" || code === "closed" || (FILE_ERRS as readonly string[]).includes(code)) ? <Notice kind={code === "sent" ? "ok" : "error"} role="status">{ct(lang, (code === "sent" ? "chat.sent" : code === "empty" || code === "limit" || code === "closed" ? `chat.err.${code}` : `file.err.${code}`) as CKey)}</Notice> : null}
      {canPost ? (
        <form method="post" action={`/account/orders/${order.publicNo}/messages`} enctype="multipart/form-data" class="cp-form collab-form chat-form">
          <Csrf token={csrf} />
          <label class="field">
            <span>{ct(lang, "chat.type")}</span>
            <select name="kind"><option value="message">{ct(lang, "chat.typeMsg")}</option><option value="revision">{ct(lang, "chat.typeRev")}</option></select>
          </label>
          <label class="field">
            <span>{ct(lang, "chat.yourMsg")}</span>
            <textarea name="body" rows={3} maxlength={4000} />
          </label>
          <p class="muted">{ct(lang, "chat.revNote")}</p>
          <label class="field">
            <span>📎 {ct(lang, "chat.attach")}</span>
            <input type="file" name="file" data-max="26214400" />
            <span class="hint">{ct(lang, "file.limit")}</span>
            <span class="field-error" data-file-error="" hidden></span>
          </label>
          <div class="cp-actions"><button type="submit" class="btn btn-primary">{ct(lang, "chat.send")}</button></div>
        </form>
      ) : <p class="muted">{ct(lang, "chat.closed")}</p>}
      <p class="muted">{ct(lang, "chat.staffNote")}</p>
    </section>
  );
}

export function FormsSection({ lang, forms }: { lang: Lang; forms: ResponseView[] }) {
  if (forms.length === 0) return null;
  return (
    <section class="glass-card cp-card">
      <h2>{ct(lang, "forms.title")}</h2>
      <ul class="cp-list">
        {forms.map((f) => {
          const open = f.status === "sent" || f.status === "in_progress" || f.status === "needs_changes";
          const n = f.version.fields.length;
          return (
            <li class="cp-row">
              <span>
                <strong>{f.version.title}</strong>
                <small class="muted"> · {f.status === "needs_changes" ? ct(lang, "form.needsChanges") : f.status === "submitted" ? ct(lang, "form.submitted") : f.status === "reviewed" ? ct(lang, "form.reviewed") : f.status === "in_progress" ? ct(lang, "forms.progress", { a: answered(f.version.fields, f.answers), b: n }) : ct(lang, "forms.sent")}</small>
              </span>
              <a class="btn btn-glass btn-sm" href={`/account/forms/${f.publicNo}`}>{open ? (f.status === "in_progress" ? ct(lang, "forms.continue") : ct(lang, "forms.open")) : ct(lang, "forms.view")}</a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FilesSection({ lang, files }: { lang: Lang; files: FileItem[] }) {
  return (
    <section class="glass-card cp-card">
      <h2>{ct(lang, "file.title")}</h2>
      {files.length === 0 ? <p class="muted">{ct(lang, "file.empty")}</p> : (
        <ul class="cp-list">
          {files.map((f) => (
            <li class="cp-row"><span>📎 {f.name} <small class="muted">{sizeLabel(f.sizeBytes)}</small></span><a class="btn btn-glass btn-sm" href={`/account/files/${f.publicNo}`}>{ct(lang, "file.download")}</a></li>
          ))}
        </ul>
      )}
      <p class="muted">{ct(lang, "file.hint")}</p>
    </section>
  );
}

// ---------- Messages overview ----------

export interface ChatRow { order: OrderView; unread: number; lastAt: number | null }

export function MessagesPage({ lang, csrf, path, panel, rows }: Base & { rows: ChatRow[] }) {
  return (
    <Shell lang={lang} title={ct(lang, "nav.messages")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="messages" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "nav.messages")}</h1>
        <p class="lead">{ct(lang, "msg.lead")}</p>
        {rows.length === 0 ? (
          <section class="glass-card cp-card"><div class="cp-empty">{ct(lang, "msg.empty")}</div></section>
        ) : (
          <section class="glass-card cp-card">
            <ul class="cp-list">
              {rows.map((r) => (
                <li class="cp-row">
                  <span>
                    <strong>{r.order.sellerName}</strong> {orderTitle(r.order, lang)}
                    <small class="muted"> · {r.order.publicNo}{r.lastAt ? <> · <LocalTime ms={r.lastAt} lang={lang} kind="datetime" /></> : null}</small>
                  </span>
                  <span class="cp-actions">
                    {r.unread > 0 ? <span class="nav-badge" role="img" aria-label={ct(lang, "msg.unread", { n: r.unread })}>{r.unread}</span> : null}
                    <a class="btn btn-glass btn-sm" href={`/account/orders/${r.order.publicNo}#chat`}>{ct(lang, "msg.openChat")}</a>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p class="muted">{ct(lang, "chat.staffNote")}</p>
      </PanelFrame>
    </Shell>
  );
}

// ---------- form filling ----------

function FieldInput({ lang, f, value, problem, files }: { lang: Lang; f: Field; value: string | string[] | undefined; problem?: FieldProblem; files: FileItem[] }) {
  const name = `a_${f.key}`;
  const label = <>{f.label}{f.required ? " *" : ""}</>;
  const err = problem ? <span class="field-error" role="alert">{ct(lang, `form.err.${problem}` as CKey)}</span> : null;
  const bad = problem ? "true" : undefined;
  const str = Array.isArray(value) ? value[0] ?? "" : value ?? "";
  switch (f.type) {
    case "textarea":
      return <label class="field"><span>{label}</span><textarea name={name} rows={4} maxlength={4000} aria-invalid={bad}>{str}</textarea>{err}</label>;
    case "select":
      return (
        <fieldset class="field" aria-invalid={bad}>
          <legend>{label}</legend>
          {f.options.map((o) => <label class="check"><input type="radio" name={name} value={o} checked={str === o} /> {o}</label>)}
          {err}
        </fieldset>
      );
    case "multiselect": {
      const sel = Array.isArray(value) ? value : [];
      return (
        <fieldset class="field" aria-invalid={bad}>
          <legend>{label}</legend>
          {f.options.map((o) => <label class="check"><input type="checkbox" name={name} value={o} checked={sel.includes(o)} /> {o}</label>)}
          {err}
        </fieldset>
      );
    }
    case "file":
      return (
        <label class="field">
          <span>{label}{f.required ? "" : ` ${ct(lang, "form.optional")}`}</span>
          {files.map((x) => <FileLink f={x} lang={lang} />)}
          <input type="file" name={`file_${f.key}`} data-max="26214400" />
          <span class="hint">{ct(lang, "file.limit")}</span>
          <span class="field-error" data-file-error="" hidden></span>
          {err}
        </label>
      );
    default: {
      const type = f.type === "email" ? "email" : f.type === "phone" ? "tel" : f.type === "url" ? "url" : f.type === "date" ? "date" : "text";
      return <label class="field"><span>{label}</span><input type={type} name={name} value={str} maxlength={f.type === "url" ? 300 : 500} aria-invalid={bad} />{err}</label>;
    }
  }
}

const FILE_ERRS = ["empty", "toolarge", "type", "quota", "failed"] as const;

export function FormPage({ lang, csrf, path, panel, resp, order, files, problems, code }: Base & { resp: ResponseView; order: OrderView; files: Map<string, FileItem[]>; problems: Record<string, FieldProblem>; code: string | null }) {
  const fields = resp.version.fields;
  const open = resp.status === "sent" || resp.status === "in_progress" || resp.status === "needs_changes";
  const done = answered(fields, resp.answers);
  const seller = order.sellerName;
  return (
    <Shell lang={lang} title={resp.version.title} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="orders" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href={`/account/orders/${order.publicNo}`}>{ct(lang, "form.back", { order: order.publicNo })}</a>
        <h1 class="acct-title">{resp.version.title}</h1>
        {resp.version.description ? <p class="order-meta">{resp.version.description}</p> : null}
        {resp.status === "needs_changes" ? <Notice kind="warn" role="status">{ct(lang, "form.changesAsked", { seller, comment: resp.comment })}</Notice> : null}
        {code === "closed" ? <Notice kind="error" role="alert">{ct(lang, "form.err.closed")}</Notice> : null}
        {code && (FILE_ERRS as readonly string[]).includes(code) ? <Notice kind="error" role="alert">{ct(lang, `file.err.${code}` as CKey)}</Notice> : null}
        {Object.keys(problems).length ? <Notice kind="error" role="alert">{ct(lang, "form.fixHint")}</Notice> : null}
        {!open ? (
          <>
            <p class="order-meta">{resp.submittedAt ? ct(lang, "form.submittedOn", { date: fmtDate(lang, resp.submittedAt) }) : ""} · {resp.status === "reviewed" ? ct(lang, "form.reviewed") : ct(lang, "form.submitted")}</p>
            <Notice kind="ok">{ct(lang, "form.thanks", { seller })}</Notice>
            <section class="glass-card cp-card">
              <h2>{ct(lang, "form.answers")}</h2>
              <dl class="kv">
                {fields.map((f) => {
                  const a = resp.answers[f.key];
                  return (
                    <>
                      <dt>{f.label}</dt>
                      <dd>
                        {f.type === "file"
                          ? (files.get(f.key) ?? []).map((x) => <FileLink f={x} lang={lang} />)
                          : Array.isArray(a) ? a.join(", ") || "—" : (a as string) || "—"}
                      </dd>
                    </>
                  );
                })}
              </dl>
            </section>
          </>
        ) : (
          <>
            <p class="muted">{ct(lang, "form.lead", { seller })}</p>
            <p><progress class="progress" value={done} max={fields.length || 1} aria-label={ct(lang, "form.progress")}></progress> {done}/{fields.length}</p>
            <p class="muted" data-autosave-status="" aria-live="polite">{resp.savedAt ? <>{ct(lang, "form.savedAt", { time: "" })}<LocalTime ms={resp.savedAt} lang={lang} kind="time" /></> : ct(lang, "form.noDraft")}</p>
            <form method="post" action={`/account/forms/${resp.publicNo}`} enctype="multipart/form-data" class="cp-form collab-form glass-card cp-card" data-autosave="">
              <Csrf token={csrf} />
              {fields.map((f) => <FieldInput lang={lang} f={f} value={resp.answers[f.key]} problem={problems[f.key]} files={files.get(f.key) ?? []} />)}
              <div class="cp-actions">
                <button type="submit" name="action" value="submit" class="btn btn-primary">{resp.status === "needs_changes" ? ct(lang, "form.submitAgain") : ct(lang, "form.submit")}</button>
                <button type="submit" name="action" value="save" class="btn btn-glass">{ct(lang, "form.leave")}</button>
              </div>
            </form>
            <p class="muted">{ct(lang, "form.after")}</p>
          </>
        )}
      </PanelFrame>
    </Shell>
  );
}

// ---------- Support ----------

const STATUS_KEY: Record<TicketView["status"], CKey> = { open: "sup.st.open", answered: "sup.st.answered", closed: "sup.st.closed" };
const CAT_KEY: Record<TicketView["category"], CKey> = { account: "sup.cat.account", technical: "sup.cat.technical", payment: "sup.cat.payment", other: "sup.cat.other" };

export function SupportPage({ lang, csrf, path, panel, tickets, orders, error, notice, values }: Base & { tickets: TicketView[]; orders: { publicNo: string }[]; error: string | null; notice: boolean; values: { category: string; order: string; subject: string; body: string } }) {
  return (
    <Shell lang={lang} title={ct(lang, "sup.title")} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="support" csrf={csrf} path={path} panel={panel}>
        <h1 class="acct-title">{ct(lang, "sup.title")}</h1>
        <p class="lead">{ct(lang, "sup.lead")}</p>
        {notice ? <Notice kind="ok" role="status">{ct(lang, "sup.created")}</Notice> : null}
        <section class="glass-card cp-card">
          {tickets.length === 0 ? <div class="cp-empty">{ct(lang, "sup.empty")}</div> : (
            <table class="cp-table">
              <thead><tr><th>{ct(lang, "sup.thSubject")}</th><th>{ct(lang, "sup.thCategory")}</th><th>{ct(lang, "sup.thStatus")}</th><th>{ct(lang, "sup.thUpdated")}</th><th></th></tr></thead>
              <tbody>
                {tickets.map((t) => (
                  <tr>
                    <td><strong>{t.subject}</strong><small class="muted"> {t.publicNo}</small></td>
                    <td>{ct(lang, CAT_KEY[t.category])}</td>
                    <td><span class={`status-badge status-badge--${t.status === "answered" ? "done" : t.status === "closed" ? "planned" : "reported"}`}>{ct(lang, STATUS_KEY[t.status])}</span></td>
                    <td><LocalTime ms={t.updatedAt} lang={lang} kind="date" /></td>
                    <td><a class="btn btn-glass btn-sm" href={`/account/support/${t.publicNo}`}>{ct(lang, "sup.open")}</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <h2 class="acct-sub">{ct(lang, "sup.new")}</h2>
        <section class="glass-card cp-card">
          {error ? <Notice kind="error" role="alert">{error}</Notice> : null}
          <form method="post" action="/account/support" enctype="multipart/form-data" class="cp-form collab-form">
            <Csrf token={csrf} />
            <label class="field">
              <span>{ct(lang, "sup.category")}</span>
              <select name="category">{(["account", "technical", "payment", "other"] as const).map((c) => <option value={c} selected={values.category === c}>{ct(lang, CAT_KEY[c])}</option>)}</select>
            </label>
            <label class="field">
              <span>{ct(lang, "sup.order")}</span>
              <select name="order"><option value="">—</option>{orders.map((o) => <option value={o.publicNo} selected={values.order === o.publicNo}>{o.publicNo}</option>)}</select>
            </label>
            <label class="field"><span>{ct(lang, "sup.subject")}</span><input type="text" name="subject" maxlength={120} value={values.subject} required /></label>
            <label class="field"><span>{ct(lang, "sup.message")}</span><textarea name="body" rows={5} maxlength={4000} required>{values.body}</textarea></label>
            <label class="field">
              <span>{ct(lang, "sup.attach")}</span>
              <input type="file" name="file" data-max="26214400" />
              <span class="hint">{ct(lang, "file.limitShort")}</span>
              <span class="field-error" data-file-error="" hidden></span>
            </label>
            <div class="cp-actions"><button type="submit" class="btn btn-primary">{ct(lang, "sup.send")}</button></div>
          </form>
        </section>
        <p class="muted"><a class="link" href={`/${lang}/contact`}>{ct(lang, "sup.publicForm")}</a></p>
      </PanelFrame>
    </Shell>
  );
}

export function TicketPage({ lang, csrf, path, panel, ticket, messages, error, notice }: Base & { ticket: TicketView; messages: MessageView[]; error: string | null; notice: boolean }) {
  return (
    <Shell lang={lang} title={ticket.subject} account={{ csrf }} path={path}>
      <PanelFrame lang={lang} active="support" csrf={csrf} path={path} panel={panel}>
        <a class="back-link-top" href="/account/support">{ct(lang, "sup.back")}</a>
        <div class="order-head">
          <div>
            <h1 class="acct-title">{ticket.subject}</h1>
            <p class="order-meta">{ticket.publicNo} · {ct(lang, CAT_KEY[ticket.category])}{ticket.orderNo ? ` · ${ticket.orderNo}` : ""}</p>
          </div>
          <span class={`status-badge status-badge--${ticket.status === "answered" ? "done" : ticket.status === "closed" ? "planned" : "reported"}`}>{ct(lang, STATUS_KEY[ticket.status])}</span>
        </div>
        {notice ? <Notice kind="ok" role="status">{ct(lang, "sup.replySent")}</Notice> : null}
        <section class="glass-card cp-card">
          <div class="chat-log">
            {messages.map((m) => (
              <div class={m.senderType === "customer" ? "chat-msg chat-msg--mine" : "chat-msg"}>
                <span class="chat-who">{m.senderType === "customer" ? ct(lang, "sup.you") : ct(lang, "sup.team")}</span>
                {m.body ? <p class="chat-body">{m.body}</p> : null}
                {m.files.length ? <div class="chat-files">{m.files.map((f) => <FileLink f={f} lang={lang} />)}</div> : null}
                <small><LocalTime ms={m.createdAt} lang={lang} kind="datetime" /></small>
              </div>
            ))}
          </div>
          {error ? <Notice kind="error" role="alert">{error}</Notice> : null}
          {ticket.status === "closed" ? <p class="muted">{ct(lang, "sup.closedNote")}</p> : null}
          <form method="post" action={`/account/support/${ticket.publicNo}/reply`} enctype="multipart/form-data" class="cp-form collab-form">
            <Csrf token={csrf} />
            <label class="field"><span>{ct(lang, "sup.reply")}</span><textarea name="body" rows={3} maxlength={4000} /></label>
            <label class="field">
              <span>📎 {ct(lang, "chat.attach")}</span>
              <input type="file" name="file" data-max="26214400" />
              <span class="hint">{ct(lang, "file.limitShort")}</span>
              <span class="field-error" data-file-error="" hidden></span>
            </label>
            <div class="cp-actions"><button type="submit" class="btn btn-primary">{ct(lang, "sup.sendReply")}</button></div>
          </form>
        </section>
      </PanelFrame>
    </Shell>
  );
}
