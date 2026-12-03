// "Download my data": a JSON copy of the personal data held about ONE account (GDPR access request).
// Built field by field from an allow-list: password hash/salt, session ids and handles, CSRF tokens, token hashes, the 2FA
// secret and recovery-code hashes, consent IP hashes and the data key are never selected, so they cannot leak by accident.
// Later stages add their own sections here (orders, payments, files, tickets), each query scoped by account_id.
import type { Env } from "../../env";
import { getMfa, mfaEnabled } from "../model/mfa";
import { orFallback } from "../notifications/store";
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
    notifications: notifs.map((n) => {
      let params: unknown = {};
      try { params = JSON.parse(n.params); } catch { /* keep empty */ }
      return { kind: n.kind, category: n.category, details: params, link: n.link || null, readAt: iso(n.read_at), createdAt: iso(n.created_at) };
    }),
  };
}
