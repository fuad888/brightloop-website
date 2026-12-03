import type { AdminUser } from "./users";
import { now } from "./db";

export interface AuditEntry {
  id: number;
  user_id: number | null;
  username: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  detail: string | null;
  created_at: number;
  /** Absent until migration 0010 is applied. */
  actor_type?: AuditActorType;
}

export type AuditActorType = "admin" | "customer";

/**
 * `actorType` is optional: omitted (every admin caller) it is "admin" and the row is written exactly as before.
 * Customer-side events pass "customer" (column added by migration 0010; until that migration is applied the
 * row is written without it, so a deploy that runs ahead of the migration never loses an audit entry).
 */
export async function audit(
  db: D1Database,
  user: { id: AdminUser["id"] | null; username: string } | null,
  action: string,
  entity?: string,
  entityId?: string | number,
  detail?: string,
  actorType: AuditActorType = "admin",
) {
  const vals = [user?.id ?? null, user?.username ?? null, action, entity ?? null, entityId != null ? String(entityId) : null, detail?.slice(0, 500) ?? null, now()];
  const legacy = () =>
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(...vals)
      .run();
  if (actorType === "admin") {
    await legacy();
    return;
  }
  try {
    await db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(...vals, actorType)
      .run();
  } catch (e) {
    if (!(e instanceof Error && /actor_type/i.test(e.message))) throw e;
    await legacy();
  }
}

export async function listAudit(db: D1Database, limit: number, offset: number, opts: { adminOnly?: boolean } = {}) {
  if (opts.adminOnly) {
    // Customer events must never reach the MCP endpoint (AGENTS.md rule 9). Before migration 0010 there is no
    // actor_type column and therefore no customer rows, so the plain query is safe as a fallback.
    try {
      const { results } = await db
        .prepare("SELECT * FROM audit_log WHERE actor_type = 'admin' ORDER BY id DESC LIMIT ? OFFSET ?")
        .bind(limit, offset)
        .all<AuditEntry>();
      return results;
    } catch (e) {
      if (!(e instanceof Error && /actor_type/i.test(e.message))) throw e;
    }
  }
  const { results } = await db
    .prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ? OFFSET ?")
    .bind(limit, offset)
    .all<AuditEntry>();
  return results;
}
