// Member payouts (stage E). BrightLoop receives the money and transfers each member's share by hand; the superadmin records
// every transfer here with a reference. Commission defaults to 0% (member_commission.basis_points). A member reads only
// their own report. Net received = payments allocated to the order minus refunds recorded for it (the provider's own
// commission arrives with the payments module). After a member is deactivated only payments recorded up to that moment
// count for them (orders.seller_changed_at); later payments belong to the new seller.
import type { Env } from "../../env";
import { now } from "../../models/db";
import { ordersExtReady } from "./ready";
import type { Actor } from "./workflow";

export interface PayoutOrder {
  orderId: number;
  orderNo: string;
  sellerUserId: number;
  collectedCents: number;
  refundedCents: number;
  /** collected - refunded */
  netCents: number;
  /** The member's share after commission. */
  shareCents: number;
  paidCents: number;
  pendingCents: number;
  basisPoints: number;
  payouts: { at: number; amountCents: number; reference: string }[];
}

interface Raw { id: number; public_no: string; seller: number; collected: number; refunded: number; paid_out: number; bp: number | null }

/** Orders with money collected, for one member or (null) for all members. Member access: the route passes the signed-in member's own id. */
export async function payoutOrders(db: D1Database, sellerId: number | null): Promise<PayoutOrder[]> {
  if (!(await ordersExtReady(db))) return [];
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT o.id, o.public_no, COALESCE(o.origin_seller_user_id, o.seller_user_id) AS seller,
                (SELECT COALESCE(SUM(pa.amount_cents), 0) FROM payment_allocations pa JOIN payments p ON p.id = pa.payment_id
                  WHERE pa.order_id = o.id AND p.status IN ('paid', 'partially_refunded')
                    AND (o.seller_changed_at IS NULL OR p.created_at <= o.seller_changed_at)) AS collected,
                (SELECT COALESCE(SUM(r.amount_cents), 0) FROM order_refunds r WHERE r.order_id = o.id AND r.status = 'recorded') AS refunded,
                (SELECT COALESCE(SUM(mp.amount_cents), 0) FROM member_payouts mp WHERE mp.order_id = o.id) AS paid_out,
                (SELECT c.basis_points FROM member_commission c WHERE c.seller_user_id = COALESCE(o.origin_seller_user_id, o.seller_user_id)) AS bp,
                o.created_at
           FROM orders o WHERE COALESCE(o.origin_seller_user_id, o.seller_user_id) IS NOT NULL ${sellerId != null ? "AND COALESCE(o.origin_seller_user_id, o.seller_user_id) = ?" : ""}
       ) WHERE collected > 0 ORDER BY created_at, id LIMIT 500`,
    )
    .bind(...(sellerId != null ? [sellerId] : []))
    .all<Raw>();
  const ids = results.map((r) => r.id);
  const rows = new Map<number, PayoutOrder["payouts"]>();
  if (ids.length) {
    const pays: { order_id: number; paid_at: number; amount_cents: number; reference: string }[] = [];
    for (let i = 0; i < ids.length; i += 90) { // D1: at most 100 bound parameters per statement
      const part = ids.slice(i, i + 90);
      const { results: chunk } = await db
        .prepare(`SELECT order_id, paid_at, amount_cents, reference FROM member_payouts WHERE order_id IN (${part.map(() => "?").join(",")}) ORDER BY paid_at, id`)
        .bind(...part)
        .all<(typeof pays)[number]>();
      pays.push(...chunk);
    }
    pays.sort((x, y) => x.paid_at - y.paid_at);
    for (const p of pays) {
      const a = rows.get(p.order_id) ?? [];
      a.push({ at: p.paid_at, amountCents: p.amount_cents, reference: p.reference });
      rows.set(p.order_id, a);
    }
  }
  return results.map((r) => {
    const bp = r.bp ?? 0;
    const net = Math.max(0, r.collected - r.refunded);
    const share = Math.floor((net * (10000 - bp)) / 10000);
    return {
      orderId: r.id, orderNo: r.public_no, sellerUserId: r.seller, collectedCents: r.collected, refundedCents: r.refunded, netCents: net, shareCents: share, paidCents: r.paid_out,
      pendingCents: Math.max(0, share - r.paid_out), basisPoints: bp, payouts: rows.get(r.id) ?? [],
    };
  });
}

export interface MemberSummary { sellerUserId: number; orders: number; collectedCents: number; shareCents: number; paidCents: number; pendingCents: number; basisPoints: number }
export function summarize(rows: PayoutOrder[]): MemberSummary[] {
  const m = new Map<number, MemberSummary>();
  for (const r of rows) {
    const s = m.get(r.sellerUserId) ?? { sellerUserId: r.sellerUserId, orders: 0, collectedCents: 0, shareCents: 0, paidCents: 0, pendingCents: 0, basisPoints: r.basisPoints };
    s.orders++;
    s.collectedCents += r.netCents;
    s.shareCents += r.shareCents;
    s.paidCents += r.paidCents;
    s.pendingCents += r.pendingCents;
    m.set(r.sellerUserId, s);
  }
  return [...m.values()];
}

/**
 * "Mark as paid": records one payout per order of the member for what is still pending, all with the same reference, in one
 * batch with the audit row. Each insert re-checks the paid-out total, so a double submit can never pay an order twice.
 */
export async function markPaid(env: Env, actor: Actor, sellerId: number, reference: string): Promise<number> {
  const db = env.DB;
  const rows = (await payoutOrders(db, sellerId)).filter((r) => r.pendingCents > 0);
  if (rows.length === 0) return 0;
  const t = now();
  const stmts = rows.map((r) =>
    db
      .prepare(
        `INSERT INTO member_payouts (seller_user_id, amount_cents, currency, reference, paid_at, recorded_by, created_at, order_id)
         SELECT ?1, ?2, 'USD', ?3, ?4, ?5, ?4, ?6
          WHERE (SELECT COALESCE(SUM(amount_cents), 0) FROM member_payouts WHERE order_id = ?6) + ?2 <= ?7`,
      )
      .bind(sellerId, r.pendingCents, reference, t, actor.userId, r.orderId, r.shareCents),
  );
  stmts.push(
    db
      .prepare("INSERT INTO audit_log (user_id, username, action, entity, entity_id, detail, created_at, actor_type) VALUES (?, ?, 'payout.recorded', 'member', ?, ?, ?, 'admin')")
      .bind(actor.userId, actor.username, String(sellerId), `${rows.length} order(s), ${rows.reduce((s, r) => s + r.pendingCents, 0)} cents, ref ${reference}`.slice(0, 200), t),
  );
  const res = await db.batch(stmts);
  return res.slice(0, rows.length).reduce((n, r) => n + ((r.meta.changes ?? 0) > 0 ? 1 : 0), 0);
}
