// "Download my data": a JSON copy of the personal data held about ONE account (GDPR access request).
// Built field by field from an allow-list: password hash/salt, session ids and handles, CSRF tokens, token hashes, the 2FA
// secret and recovery-code hashes, consent IP hashes and the data key are never selected, so they cannot leak by accident.
// Later stages add their own sections here (orders, payments, files, tickets), each query scoped by account_id.
import type { Env } from "../../env";
import { getMfa, mfaEnabled } from "../model/mfa";
import { orFallback } from "../notifications/store";
import { exportGifts } from "../commerce/gifts";
import { giftsReady } from "../commerce/ready";
import { readProfile, type AccountRow } from "../model/accounts";
import { listSessions } from "../model/sessions";

const iso = (ms: number | null | undefined) => (ms == null ? null : new Date(ms).toISOString());

export async function buildExport(db: D1Database, env: Env, a: AccountRow, currentSessionId: string): Promise<Record<string, unknown>> {
  const [profile, mfa, sessions, consents, notifs] = await Promise.all([
    readProfile(db, env, { id: a.id, public_no: a.public_no }),
    getMfa(db, a.id),
    listSessions(db, a.id, currentSessionId),
    db.prepare("SELECT document, version, context, created_at FROM consents WHERE account_id = ? ORDER BY created_at").bind(a.id).all<{ document: string; version: string; context: string; created_at: number }>(),
    orFallback(
      db.prepare("SELECT kind, category, params, link, read_at, created_at FROM notifications WHERE account_id = ? ORDER BY created_at").bind(a.id).all<{ kind: string; category: string; params: string; link: string; read_at: number | null; created_at: number }>().then((r) => r.results),
      [],
    ),
  ]);
  const collab = await collabExport(db, a.id);
  const gifts = (await giftsReady(db)) ? await exportGifts(env, { id: a.id, email: a.email, verified: a.email_verified_at != null }) : [];
  return {
    format: "brightloop-customer-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    account: {
      accountNumber: a.public_no,
      email: a.email,
      type: a.account_type,
      language: a.lang,
      emailVerifiedAt: iso(a.email_verified_at),
      createdAt: iso(a.created_at),
      lastLoginAt: iso(a.last_login_at),
      passwordChangedAt: iso(a.password_changed_at),
    },
    profile: {
      fullName: profile.fullName,
      companyName: profile.companyName,
      contactPerson: profile.contactPerson,
      country: profile.country,
      phone: profile.phone,
      taxId: profile.taxId,
    },
    consents: consents.results.map((c) => ({ document: c.document, version: c.version, context: c.context, acceptedAt: iso(c.created_at) })),
    twoStepVerification: { enabled: mfaEnabled(mfa) },
    sessions: sessions.map((s) => ({ device: s.ua, signedInAt: iso(s.createdAt), lastActiveAt: iso(s.lastSeenAt), thisDevice: s.current })),
    ...collab,
    gifts,
    notifications: notifs.map((n) => {
      let params: unknown = {};
      try { params = JSON.parse(n.params); } catch { /* keep empty */ }
      return { kind: n.kind, category: n.category, details: params, link: n.link || null, readAt: iso(n.read_at), createdAt: iso(n.created_at) };
    }),
  };
}

/** Stage G data: the customer's own chats, form answers, support tickets and file METADATA (never the file bytes). */
async function collabExport(db: D1Database, accountId: number): Promise<Record<string, unknown>> {
  const rows = <T,>(p: Promise<{ results: T[] }>) => p.then((r) => r.results).catch((e) => { if (e instanceof Error && /no such table/i.test(e.message)) return [] as T[]; throw e; });
  const [messages, forms, tickets, files] = await Promise.all([
    rows(db.prepare(
      `SELECT c.kind AS conv, o.public_no AS order_no, t.public_no AS ticket_no, m.sender_type, m.kind, m.body, m.created_at
         FROM messages m JOIN conversations c ON c.id = m.conversation_id AND c.account_id = ?1
         LEFT JOIN orders o ON o.id = c.order_id LEFT JOIN support_tickets t ON t.conversation_id = c.id
        WHERE m.kind <> 'form' ORDER BY m.id LIMIT 5000`).bind(accountId).all<{ conv: string; order_no: string | null; ticket_no: string | null; sender_type: string; kind: string; body: string; created_at: number }>()),
    rows(db.prepare(
      `SELECT r.public_no, o.public_no AS order_no, v.title, v.version, r.status, r.answers_json, r.reviewer_comment, r.submitted_at
         FROM form_responses r JOIN form_versions v ON v.id = r.form_version_id JOIN orders o ON o.id = r.order_id WHERE r.account_id = ? ORDER BY r.id`).bind(accountId).all<{ public_no: string; order_no: string; title: string; version: number; status: string; answers_json: string; reviewer_comment: string; submitted_at: number | null }>()),
    rows(db.prepare("SELECT public_no, category, subject, status, created_at FROM support_tickets WHERE account_id = ? ORDER BY id").bind(accountId).all<{ public_no: string; category: string; subject: string; status: string; created_at: number }>()),
    rows(db.prepare("SELECT public_no, name, mime, size_bytes, uploaded_by, created_at FROM customer_files WHERE account_id = ? ORDER BY id").bind(accountId).all<{ public_no: string; name: string; mime: string; size_bytes: number; uploaded_by: string; created_at: number }>()),
  ]);
  return {
    messages: messages.map((m) => ({ in: m.conv === "support" ? `support ${m.ticket_no}` : `order ${m.order_no}`, from: m.sender_type, type: m.kind, text: m.body, sentAt: iso(m.created_at) })),
    forms: forms.map((f) => {
      let answers: unknown = {};
      try { answers = JSON.parse(f.answers_json); } catch { /* keep empty */ }
      return { form: f.title, version: f.version, order: f.order_no, status: f.status, answers, sellerComment: f.reviewer_comment || null, submittedAt: iso(f.submitted_at) };
    }),
    supportTickets: tickets.map((t) => ({ number: t.public_no, category: t.category, subject: t.subject, status: t.status, createdAt: iso(t.created_at) })),
    files: files.map((f) => ({ number: f.public_no, name: f.name, type: f.mime, sizeBytes: f.size_bytes, uploadedBy: f.uploaded_by, uploadedAt: iso(f.created_at) })),
  };
}
