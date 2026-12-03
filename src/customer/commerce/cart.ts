// Carts. A visitor without an account has an anonymous cart (cookie __Host-bl_cart, only its SHA-256 is stored); a logged-in
// customer has one cart per account. On login the anonymous cart is MERGED into the account cart (one line per package, no
// duplicates) and nothing is ever reset. The header count is the non-sensitive cookie bl_cart_n (number of lines).
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { randomToken, sha256Hex } from "../../lib/crypto";
import { now } from "../../models/db";
import { loadSession } from "../model/sessions";
import { SID, type CCtx } from "../security";
import { loadPackages, type Package } from "./catalog";

const CART = "bl_cart"; // sent as __Host-bl_cart
export const COUNT = "bl_cart_n";
const CART_MAX_AGE_S = 30 * 86_400;
export const MAX_LINES = 20;
const ANON_KEEP_MS = 60 * 86_400_000;

export interface CartRef {
  id: number;
  /** Set when the cart belongs to a logged-in account. */
  accountId: number | null;
}

const cookieOpts = { httpOnly: true, secure: true, sameSite: "Lax" as const, path: "/", maxAge: CART_MAX_AGE_S, prefix: "host" as const };

/** Count cookie for the header icon. Not HttpOnly on purpose (public/assets/customer-nav.js reads it); it holds only a number. */
export function setCountCookie(c: CCtx, n: number): void {
  if (n <= 0) deleteCookie(c, COUNT, { path: "/", secure: true });
  else setCookie(c, COUNT, String(Math.min(n, 99)), { secure: true, sameSite: "Lax", path: "/", maxAge: CART_MAX_AGE_S });
}

async function accountCart(db: D1Database, accountId: number, create: boolean): Promise<CartRef | null> {
  let row = await db.prepare("SELECT id FROM carts WHERE account_id = ?").bind(accountId).first<{ id: number }>();
  if (!row && create) {
    const t = now();
    await db.prepare("INSERT OR IGNORE INTO carts (account_id, created_at, updated_at) VALUES (?, ?, ?)").bind(accountId, t, t).run();
    row = await db.prepare("SELECT id FROM carts WHERE account_id = ?").bind(accountId).first<{ id: number }>();
  }
  return row ? { id: row.id, accountId } : null;
}

async function anonCart(db: D1Database, token: string, create: boolean): Promise<CartRef | null> {
  const hash = await sha256Hex(token);
  let row = await db.prepare("SELECT id FROM carts WHERE token_hash = ?").bind(hash).first<{ id: number }>();
  if (!row && create) {
    const t = now();
    await db.prepare("INSERT OR IGNORE INTO carts (token_hash, created_at, updated_at) VALUES (?, ?, ?)").bind(hash, t, t).run();
    row = await db.prepare("SELECT id FROM carts WHERE token_hash = ?").bind(hash).first<{ id: number }>();
  }
  return row ? { id: row.id, accountId: null } : null;
}

/** Moves the anonymous cart's lines into the account cart (no duplicates) and deletes the anonymous cart. */
export async function mergeCarts(db: D1Database, anonId: number, accountCartId: number): Promise<void> {
  const t = now();
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO cart_items (cart_id, price_id, created_at)
         SELECT ?1, price_id, created_at FROM cart_items
          WHERE cart_id = ?2 AND price_id NOT IN (SELECT price_id FROM cart_items WHERE cart_id = ?1)
          ORDER BY created_at LIMIT MAX(0, ?3 - (SELECT COUNT(*) FROM cart_items WHERE cart_id = ?1))`,
      )
      .bind(accountCartId, anonId, MAX_LINES),
    db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").bind(t, accountCartId),
    db.prepare("DELETE FROM carts WHERE id = ? AND account_id IS NULL").bind(anonId),
  ]);
}

export async function lineCount(db: D1Database, cartId: number): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM cart_items WHERE cart_id = ?").bind(cartId).first<{ n: number }>();
  return r?.n ?? 0;
}

/**
 * Finds the cart of this request. A fully logged-in customer gets the account cart (an anonymous cart still held by the
 * browser is merged first); everyone else gets the anonymous cart, created on demand. Sets the count cookie when it merged.
 */
export async function resolveCart(c: CCtx, create: boolean): Promise<{ cart: CartRef | null; accountId: number | null }> {
  const db = c.env.DB;
  const token = getCookie(c, CART, "host");
  const validToken = token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
  const found = await loadSession(db, getCookie(c, SID, "host"));
  if (found && found.session.stage === "full") {
    const mine = await accountCart(db, found.account.id, create || !!validToken);
    if (validToken && mine) {
      const anon = await anonCart(db, validToken, false);
      if (anon) {
        await mergeCarts(db, anon.id, mine.id);
        setCountCookie(c, await lineCount(db, mine.id));
      }
      deleteCookie(c, CART, { path: "/", secure: true, prefix: "host" });
    }
    return { cart: mine, accountId: found.account.id };
  }
  if (validToken) {
    const anon = await anonCart(db, validToken, create);
    if (anon) return { cart: anon, accountId: null };
  }
  if (!create) return { cart: null, accountId: null };
  const fresh = randomToken(32);
  const cart = await anonCart(db, fresh, true);
  setCookie(c, CART, fresh, cookieOpts);
  // Opportunistic cleanup of long-forgotten anonymous carts (a cron job takes over at launch).
  if (Math.random() < 0.02) await db.prepare("DELETE FROM carts WHERE account_id IS NULL AND updated_at < ?").bind(now() - ANON_KEEP_MS).run();
  return { cart, accountId: null };
}

/** After a successful login: merge the browser's anonymous cart into the account's and refresh the header count. */
export async function mergeAfterLogin(c: CCtx, accountId: number): Promise<void> {
  const token = getCookie(c, CART, "host");
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  const db = c.env.DB;
  const anon = await anonCart(db, token, false);
  const mine = await accountCart(db, accountId, true);
  if (anon && mine) {
    await mergeCarts(db, anon.id, mine.id);
    setCountCookie(c, await lineCount(db, mine.id));
  }
  deleteCookie(c, CART, { path: "/", secure: true, prefix: "host" });
}

export type AddResult = "added" | "already" | "unavailable" | "full";

export async function addLine(db: D1Database, cartId: number, priceId: number): Promise<AddResult> {
  const pkgs = await loadPackages(db);
  if (!pkgs.has(priceId)) return "unavailable"; // custom / inactive / unknown: contact only
  if (await db.prepare("SELECT 1 AS x FROM cart_items WHERE cart_id = ? AND price_id = ?").bind(cartId, priceId).first()) return "already";
  if ((await lineCount(db, cartId)) >= MAX_LINES) return "full";
  const t = now();
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO cart_items (cart_id, price_id, created_at) VALUES (?, ?, ?)").bind(cartId, priceId, t),
    db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").bind(t, cartId),
  ]);
  return "added";
}

export async function removeLine(db: D1Database, cartId: number, priceId: number): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM cart_items WHERE cart_id = ? AND price_id = ?").bind(cartId, priceId),
    db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").bind(now(), cartId),
  ]);
}

export interface CartLine {
  priceId: number;
  addedAt: number;
  pkg: Package;
}

export interface CartView {
  lines: CartLine[];
  /** Lines whose package can no longer be bought (price changed to custom, deactivated, deleted): they are not shown or ordered. */
  stale: number[];
}

/** Lines of a cart priced from the CURRENT catalogue. */
export async function loadCartView(db: D1Database, cartId: number): Promise<CartView> {
  const { results } = await db.prepare("SELECT price_id, created_at FROM cart_items WHERE cart_id = ? ORDER BY created_at, id").bind(cartId).all<{ price_id: number; created_at: number }>();
  const pkgs = await loadPackages(db);
  const lines: CartLine[] = [];
  const stale: number[] = [];
  for (const r of results) {
    const pkg = pkgs.get(r.price_id);
    if (pkg) lines.push({ priceId: r.price_id, addedAt: r.created_at, pkg });
    else stale.push(r.price_id);
  }
  return { lines, stale };
}

export interface SellerGroup {
  key: string;
  sellerUserId: number | null;
  sellerName: string;
  lines: CartLine[];
  totalCents: number;
  depositCents: number;
}

/** One group per seller, oldest line first: each group becomes one order. */
export function groupBySeller(lines: CartLine[], splitDeposit: (t: number) => { deposit: number }): SellerGroup[] {
  const groups = new Map<string, SellerGroup>();
  for (const l of lines) {
    const key = String(l.pkg.sellerUserId ?? 0);
    let g = groups.get(key);
    if (!g) {
      g = { key, sellerUserId: l.pkg.sellerUserId, sellerName: l.pkg.sellerName, lines: [], totalCents: 0, depositCents: 0 };
      groups.set(key, g);
    }
    g.lines.push(l);
    g.totalCents += l.pkg.amountCents;
  }
  for (const g of groups.values()) g.depositCents = splitDeposit(g.totalCents).deposit;
  return [...groups.values()];
}
