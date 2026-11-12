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
}

export async function audit(
  db: D1Database,
  user: { id: AdminUser["id"] | null; username: string } | null,
  action: string,
  entity?: string,
  entityId?: string | number,
  detail?: string,
) {
  await db
    .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(user?.id ?? null, user?.username ?? null, action, entity ?? null, entityId != null ? String(entityId) : null, detail?.slice(0, 500) ?? null, now())
    .run();
}

export async function listAudit(db: D1Database, limit: number, offset: number) {
  const { results } = await db
    .prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ? OFFSET ?")
    .bind(limit, offset)
    .all<AuditEntry>();
  return results;
}
