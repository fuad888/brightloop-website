// Audit trail for customer-side security events (audit_log.actor_type = 'customer', migration 0010).
// The actor is the account's random public number, never an email address or a name.
import { audit } from "../models/audit";

export function customerAudit(db: D1Database, publicNo: string, action: string, detail?: string): Promise<void> {
  return audit(db, { id: null, username: `customer:${publicNo}` }, action, "customer_account", publicNo, detail, "customer");
}
