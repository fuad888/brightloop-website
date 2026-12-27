// Gift codes: issued by a promotion, linked to a customer account, used at checkout (discount or benefit) or
// as a support request (free service). Tables: migration 0019. What each gift does: src/content/gifts.ts.
// Codes never expire. A code is "free" again when the order that used it is cancelled with nothing paid.
import { giftById, type Gift } from "../../content/gifts";
import type { Env } from "../../env";
import { randomBytes } from "../../lib/crypto";
import type { Lang } from "../../i18n/strings";
import { keyedHash } from "../security";
import type { CartLine } from "./cart";

const now = () => Date.now();

// ---------- issuing ----------

/** The same mailbox written differently: case, and for Gmail also dots and "+tag". */
export function mailbox(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  const host = domain === "googlemail.com" ? "gmail.com" : domain;
  return `${host === "gmail.com" ? local.split("+")[0].replace(/\./g, "") : local}@${host}`;
}

/**
 * What a second claim is recognised by ("+tag" never makes a new person here). Stored as a keyed hash, so it
 * stays after account deletion (no second gift by deleting and claiming again) without keeping the address.
 */
export function giftEmailKey(env: Env, email: string): Promise<string> {
  const [local = "", domain = ""] = mailbox(email).split("@");
  return keyedHash(env, "gift-email", `${local.split("+")[0]}@${domain}`);
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 characters, no 0/O/1/I: no modulo bias
export function newGiftCode(): string {
  const b = randomBytes(8);
  const s = Array.from(b, (x) => ALPHABET[x % 32]).join("");
  return `GIFT-${s.slice(0, 4)}-${s.slice(4)}`;
}

/** What a person types: any case, spaces or missing dashes. "" when it cannot be a code. */
export function normaliseCode(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 40) return "";
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^GIFT/, "");
  return /^[2-9A-HJ-NP-Z]{8}$/.test(s) ? `GIFT-${s.slice(0, 4)}-${s.slice(4)}` : "";
}

export interface NewGiftCode {
  code: string; gift: string; campaign: string; email: string; emailKey: string; business: string; language: Lang; deviceHash: string; ipHash: string; createdAt: number;
}

/**
 * The INSERT, to run in the same batch as whatever awarded the gift. A second claim fails with a UNIQUE error.
 * `onlyIf` is the award's own condition (e.g. "this spin is still unclaimed"): when false, nothing is inserted.
 */
export function insertGiftCode(db: D1Database, g: NewGiftCode, onlyIf?: { sql: string; binds: unknown[] }): D1PreparedStatement {
  return db
    .prepare(`INSERT INTO gift_codes (code, gift, campaign, email, email_key, business, language, device_hash, ip_hash, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${onlyIf ? ` WHERE ${onlyIf.sql}` : ""}`)
    .bind(g.code, g.gift, g.campaign, g.email, g.emailKey, g.business, g.language, g.deviceHash, g.ipHash, g.createdAt, ...(onlyIf?.binds ?? []));
}

// ---------- the customer's codes ----------

export type GiftState = "active" | "reserved" | "used" | "done" | "revoked";

export interface GiftCodeView {
  id: number;
  code: string;
  gift: Gift;
  state: GiftState;
  createdAt: number;
  orderNo: string;
  ticketNo: string;
  discountCents: number;
}

export interface UseRow { order_id: number | null; ticket_no: string | null; discount_cents: number | null; fulfilled_at: number | null; use_id: number | null; order_no: string | null; status: string | null; paid_cents: number | null }

export const USE_COLS = "u.id AS use_id, u.order_id, u.ticket_no, u.discount_cents, u.fulfilled_at, o.public_no AS order_no, o.status, o.paid_cents";
export const USE_JOIN = "LEFT JOIN gift_uses u ON u.code_id = g.id AND u.released_at IS NULL LEFT JOIN orders o ON o.id = u.order_id";

export function stateOf(r: UseRow & { revoked_at: number | null }): GiftState {
  if (r.revoked_at != null) return "revoked";
  if (r.use_id == null) return "active";
  if (r.order_id == null) return r.fulfilled_at != null ? "done" : "used";
  if (r.status === "cancelled" && !r.paid_cents) return "active"; // released by the next use
  if (r.status === "pending_payment" && !r.paid_cents) return "reserved";
  return r.fulfilled_at != null ? "done" : "used";
}

type CodeRow = UseRow & { id: number; code: string; gift: string; created_at: number; revoked_at: number | null };

export async function listGifts(db: D1Database, accountId: number): Promise<GiftCodeView[]> {
  const { results } = await db
    .prepare(`SELECT g.id, g.code, g.gift, g.created_at, g.revoked_at, ${USE_COLS} FROM gift_codes g ${USE_JOIN} WHERE g.account_id = ? ORDER BY g.created_at DESC, g.id DESC LIMIT 50`)
    .bind(accountId)
    .all<CodeRow>();
  return results.flatMap((r) => {
    const gift = giftById(r.gift);
    if (!gift) return [];
    const state = stateOf(r);
    const live = state !== "active" && state !== "revoked";
    return [{ id: r.id, code: r.code, gift, state, createdAt: r.created_at, orderNo: live ? r.order_no ?? "" : "", ticketNo: live ? r.ticket_no ?? "" : "", discountCents: live ? r.discount_cents ?? 0 : 0 }];
  });
}

/**
 * Attaches codes claimed with this account's mailbox. Call only for a VERIFIED email: that is what proves the
 * account owns it. The mailbox a code was issued to also takes it back from an account that added it by hand,
 * as long as it is unused: whoever typed someone else's address into the wheel does not keep the gift.
 * OR IGNORE: one code per campaign and account.
 */
export async function linkGifts(env: Env, account: { id: number; email: string; verified: boolean }): Promise<void> {
  if (!account.verified) return;
  const { results } = await env.DB
    .prepare(
      `SELECT id, email FROM gift_codes g WHERE email_key = ? AND revoked_at IS NULL AND (account_id IS NULL OR
         (account_id <> ? AND NOT EXISTS (SELECT 1 FROM gift_uses u WHERE u.code_id = g.id AND u.released_at IS NULL)))`,
    )
    .bind(await giftEmailKey(env, account.email), account.id)
    .all<{ id: number; email: string }>();
  for (const r of results) {
    if (mailbox(r.email) === mailbox(account.email)) await env.DB.prepare("UPDATE OR IGNORE gift_codes SET account_id = ? WHERE id = ?").bind(account.id, r.id).run();
  }
}

export type AddCodeResult = "added" | "mine" | "invalid" | "one_only";

/** A code typed by hand (claimed with a different address). The first account to add it keeps it. */
export async function addCode(db: D1Database, accountId: number, raw: unknown): Promise<AddCodeResult> {
  const code = normaliseCode(raw);
  if (!code) return "invalid";
  const row = await db.prepare("SELECT id, account_id FROM gift_codes WHERE code = ? AND revoked_at IS NULL").bind(code).first<{ id: number; account_id: number | null }>();
  if (!row) return "invalid";
  if (row.account_id === accountId) return "mine";
  if (row.account_id != null) return "invalid"; // someone else's: say no more than for a wrong code
  try {
    const res = await db.prepare("UPDATE gift_codes SET account_id = ? WHERE id = ? AND account_id IS NULL").bind(accountId, row.id).run();
    return res.meta.changes ? "added" : "invalid";
  } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) return "one_only";
    throw e;
  }
}

// ---------- checkout ----------

export interface Applied {
  codeId: number;
  code: string;
  gift: Gift;
  /** 0 for a benefit: the price does not change. */
  discountCents: number;
  /** Seller group (groupBySeller key) whose order carries the gift. */
  groupKey: string;
}

const sellerKey = (l: CartLine) => String(l.pkg.sellerUserId ?? 0);

/**
 * What a gift does to this cart, or why not: `missing` lists the package slugs still needed. The discount never
 * covers a whole order (an order of $0 cannot exist).
 */
export function fitGift(gift: Gift, lines: CartLine[]): { ok: true; discountCents: number; groupKey: string } | { ok: false; missing: string[] } {
  const rule = gift.rule;
  if (rule.kind === "service") return { ok: false, missing: [] };
  const found = rule.requires.map((slug) => lines.find((l) => l.pkg.slug === slug));
  const missing = rule.requires.filter((_, i) => !found[i]);
  if (missing.length) return { ok: false, missing };
  const target = rule.kind === "free-item" ? lines.find((l) => l.pkg.slug === rule.free)! : found[0]!;
  const groupKey = sellerKey(target);
  // Everything the gift needs must end up in one order (one seller).
  if (found.some((l) => sellerKey(l!) !== groupKey)) return { ok: false, missing: rule.requires };
  const groupTotal = lines.filter((l) => sellerKey(l) === groupKey).reduce((s, l) => s + l.pkg.amountCents, 0);
  const discountCents = rule.kind === "amount" ? Math.min(rule.offCents, target.pkg.amountCents) : rule.kind === "free-item" ? target.pkg.amountCents : 0;
  return discountCents < groupTotal ? { ok: true, discountCents, groupKey } : { ok: false, missing: rule.requires };
}

export interface CheckoutGifts {
  /** Unused codes that change something in this cart. */
  usable: Applied[];
  /** Unused codes that need something else in the cart first. */
  waiting: { code: string; gift: Gift; missing: string[] }[];
  /** The one this checkout applies; null = the customer chose none, or nothing fits. */
  applied: Applied | null;
}

/** `choice`: a code, "none", or "" (nothing chosen yet: the first usable gift is applied). */
export function checkoutGifts(codes: GiftCodeView[], lines: CartLine[], choice: string): CheckoutGifts {
  const usable: Applied[] = [];
  const waiting: CheckoutGifts["waiting"] = [];
  for (const c of codes) {
    if (c.state !== "active" || c.gift.rule.kind === "service") continue;
    const fit = fitGift(c.gift, lines);
    if (fit.ok) usable.push({ codeId: c.id, code: c.code, gift: c.gift, discountCents: fit.discountCents, groupKey: fit.groupKey });
    else waiting.push({ code: c.code, gift: c.gift, missing: fit.missing });
  }
  const applied = choice === "none" ? null : usable.find((u) => u.code === choice) ?? usable[0] ?? null;
  return { usable, waiting, applied };
}

// ---------- using ----------

/** Frees a code whose order was cancelled unpaid, so it can be used again (run before the next use). */
export const releaseDeadUse = (db: D1Database, codeId: number, t: number): D1PreparedStatement =>
  db
    .prepare("UPDATE gift_uses SET released_at = ? WHERE code_id = ? AND released_at IS NULL AND order_id IN (SELECT id FROM orders WHERE status = 'cancelled' AND paid_cents = 0)")
    .bind(t, codeId);

/**
 * Records the use on an order, inside the order batch. When the code is revoked or not this account's, code_id
 * is NULL and when it is already in use the unique index is hit: both FAIL the whole batch, so no order is
 * ever written with a discount that was not available.
 */
export const insertOrderUse = (db: D1Database, codeId: number, accountId: number, orderPublicNo: string, discountCents: number, t: number): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO gift_uses (code_id, order_id, discount_cents, created_at)
       VALUES ((SELECT id FROM gift_codes WHERE id = ? AND account_id = ? AND revoked_at IS NULL), (SELECT id FROM orders WHERE public_no = ?), ?, ?)`,
    )
    .bind(codeId, accountId, orderPublicNo, discountCents, t);

/** True for the errors insertOrderUse raises (and only those). */
export const isGiftClash = (e: unknown): boolean => e instanceof Error && /(UNIQUE|NOT NULL) constraint failed: gift_uses\./i.test(e.message);

export interface OrderGift { gift: Gift; code: string; discountCents: number }

/** The gift on each of these orders (also on cancelled ones: it explains the total). */
export async function giftsOfOrders(db: D1Database, orderIds: number[]): Promise<Map<number, OrderGift>> {
  const out = new Map<number, OrderGift>();
  for (let i = 0; i < orderIds.length; i += 90) {
    const part = orderIds.slice(i, i + 90);
    const { results } = await db
      .prepare(`SELECT u.order_id, u.discount_cents, g.code, g.gift FROM gift_uses u JOIN gift_codes g ON g.id = u.code_id WHERE u.order_id IN (${part.map(() => "?").join(",")})`)
      .bind(...part)
      .all<{ order_id: number; discount_cents: number; code: string; gift: string }>();
    for (const r of results) {
      const gift = giftById(r.gift);
      if (gift) out.set(r.order_id, { gift, code: r.code, discountCents: r.discount_cents });
    }
  }
  return out;
}

/** Reserves a free-service gift. Returns the use id, or null when it cannot be used (again). */
export async function reserveService(db: D1Database, codeId: number, accountId: number): Promise<number | null> {
  try {
    const r = await db
      .prepare("INSERT INTO gift_uses (code_id, created_at) VALUES ((SELECT id FROM gift_codes WHERE id = ? AND account_id = ? AND revoked_at IS NULL), ?) RETURNING id")
      .bind(codeId, accountId, now())
      .first<{ id: number }>();
    return r?.id ?? null;
  } catch (e) {
    if (isGiftClash(e)) return null;
    throw e;
  }
}
export const setServiceTicket = (db: D1Database, useId: number, ticketNo: string) => db.prepare("UPDATE gift_uses SET ticket_no = ? WHERE id = ?").bind(ticketNo, useId).run();
export const dropServiceUse = (db: D1Database, useId: number) => db.prepare("DELETE FROM gift_uses WHERE id = ? AND order_id IS NULL AND ticket_no = ''").bind(useId).run();

// ---------- account deletion, data export ----------

type Account = { id: number; email: string; verified: boolean };
interface OwnRow { id: number; code: string; gift: string; email: string; business: string; created_at: number; account_id: number | null }

/**
 * Every record about this person: the codes on the account and, for a verified address, every code claimed with
 * that mailbox (also one that was never linked, e.g. revoked or claimed before the account ever opened My gifts).
 */
async function ownRows(env: Env, account: Account): Promise<(OwnRow & { mine: boolean })[]> {
  const key = account.verified ? await giftEmailKey(env, account.email) : "";
  const { results } = await env.DB
    .prepare("SELECT id, code, gift, email, business, created_at, account_id FROM gift_codes WHERE account_id = ? OR email_key = ? ORDER BY id")
    .bind(account.id, key)
    .all<OwnRow>();
  const own = mailbox(account.email);
  return results
    .map((r) => ({ ...r, mine: account.verified && r.email !== "" && mailbox(r.email) === own }))
    .filter((r) => r.mine || r.account_id === account.id);
}

/** The "New Year gift" enquiry in /admin/leads is a second copy of the address and business name. */
const scrubLead = (db: D1Database, code: string) =>
  db.prepare("UPDATE leads SET name = '(erased)', email = '', message = ? WHERE service LIKE '% gift' AND instr(message, ?) > 0").bind(`Gift claim, contact details erased. Code: ${code}`, code);

const scrubCode = (db: D1Database, id: number) => db.prepare("UPDATE gift_codes SET email = '', business = '', ip_hash = '' WHERE id = ?").bind(id);

/** The address and business name go; the code, its state and the keyed hashes stay. */
export async function purgeGifts(env: Env, account: Account): Promise<void> {
  const rows = await ownRows(env, account);
  for (const r of rows) await env.DB.batch([scrubCode(env.DB, r.id), scrubLead(env.DB, r.code)]);
}

export async function exportGifts(env: Env, account: Account): Promise<Record<string, unknown>[]> {
  const state = new Map((await listGifts(env.DB, account.id)).map((g) => [g.code, g.state]));
  return (await ownRows(env, account)).map((r) => ({
    code: r.code, gift: giftById(r.gift)?.name.en ?? r.gift,
    // A code added by hand may have been claimed by someone else: their details are not this person's data.
    claimedWith: r.mine ? r.email : null, business: r.mine ? r.business : null,
    state: state.get(r.code) ?? null, claimedAt: new Date(r.created_at).toISOString(),
  }));
}

// ---------- superadmin ----------

export interface AdminGiftRow {
  id: number; code: string; gift: string; campaign: string; email: string; business: string; createdAt: number; state: GiftState;
  accountNo: string; orderNo: string; ticketNo: string; discountCents: number;
  /** Something to deliver: a used or reserved code whose order was not cancelled. */
  canDeliver: boolean;
  /** Its order was cancelled after a payment, or its service request will not be carried out: may be given back. */
  canFree: boolean;
  /** Other codes of the same campaign claimed from the same network or under the same business name. */
  sameNetwork: number; sameBusiness: number;
}

export async function adminListGifts(db: D1Database, limit: number): Promise<AdminGiftRow[]> {
  const { results } = await db
    .prepare(
      `SELECT g.id, g.code, g.gift, g.campaign, g.email, g.business, g.created_at, g.revoked_at, a.public_no AS account_no, ${USE_COLS},
              (SELECT COUNT(*) FROM gift_codes x WHERE x.campaign = g.campaign AND x.ip_hash = g.ip_hash AND x.id <> g.id AND g.ip_hash <> '') AS same_network,
              (SELECT COUNT(*) FROM gift_codes x WHERE x.campaign = g.campaign AND lower(x.business) = lower(g.business) AND x.id <> g.id AND g.business <> '') AS same_business
         FROM gift_codes g ${USE_JOIN} LEFT JOIN customer_accounts a ON a.id = g.account_id ORDER BY g.id DESC LIMIT ?`,
    )
    .bind(limit)
    .all<CodeRow & { campaign: string; email: string; business: string; account_no: string | null; same_network: number; same_business: number }>();
  return results.map((r) => {
    const state = stateOf(r);
    const live = r.use_id != null && state !== "active";
    return {
      id: r.id, code: r.code, gift: r.gift, campaign: r.campaign, email: r.email, business: r.business, createdAt: r.created_at, state,
      accountNo: r.account_no ?? "", orderNo: live ? r.order_no ?? "" : "", ticketNo: live ? r.ticket_no ?? "" : "", discountCents: live ? r.discount_cents ?? 0 : 0,
      canDeliver: live && (state === "used" || state === "reserved") && r.status !== "cancelled",
      canFree: live && (r.status === "cancelled" || (r.order_id == null && r.fulfilled_at == null)),
      sameNetwork: r.same_network, sameBusiness: r.same_business,
    };
  });
}

/** Revoking stops further use; an order that already carries the gift keeps its price. */
export const setRevoked = async (db: D1Database, id: number, revoked: boolean): Promise<boolean> =>
  ((await db.prepare(`UPDATE gift_codes SET revoked_at = ? WHERE id = ? AND revoked_at IS ${revoked ? "" : "NOT "}NULL`).bind(revoked ? now() : null, id).run()).meta.changes ?? 0) > 0;

/** Makes a code usable again: its paid order was cancelled (e.g. a withdrawal), or its service request is dropped. */
export const freeCode = async (db: D1Database, codeId: number): Promise<boolean> =>
  ((await db.prepare("UPDATE gift_uses SET released_at = ? WHERE code_id = ? AND released_at IS NULL AND ((order_id IS NULL AND fulfilled_at IS NULL) OR order_id IN (SELECT id FROM orders WHERE status = 'cancelled'))").bind(now(), codeId).run()).meta.changes ?? 0) > 0;

/** A claimer's request to be forgotten (also works for people without an account). */
export async function eraseContact(db: D1Database, id: number): Promise<boolean> {
  const row = await db.prepare("SELECT code FROM gift_codes WHERE id = ? AND email <> ''").bind(id).first<{ code: string }>();
  if (!row) return false;
  await db.batch([scrubCode(db, id), scrubLead(db, row.code)]);
  return true;
}

export const markFulfilled = async (db: D1Database, codeId: number): Promise<boolean> =>
  ((await db.prepare("UPDATE gift_uses SET fulfilled_at = ? WHERE code_id = ? AND released_at IS NULL AND fulfilled_at IS NULL").bind(now(), codeId).run()).meta.changes ?? 0) > 0;
