// Read-only view of the price catalogue for the cart and checkout. Prices come from the `prices` table through the same
// loadContent() the public site uses; nothing is copied. An order stores its own snapshot (see orders.ts).
import type { Lang } from "../../i18n/strings";
import { linesOf } from "../../lib/validate";
import type { Price } from "../../models/content";
import { loadContent } from "../../models/content";
import { tr } from "../../models/db";

export type Tri = Record<Lang, string>;

export interface Package {
  id: number;
  slug: string;
  amountCents: number;
  names: Tri;
  descs: Tri;
  /** First linked service (null when the package belongs to none). */
  serviceId: number | null;
  serviceNames: Tri;
  sellerUserId: number | null;
  sellerName: string;
}

const tri = (f: (l: Lang) => string): Tri => ({ en: f("en"), de: f("de"), az: f("az") });
export const pick = (t: Tri, lang: Lang): string => t[lang] || t.en;

/** service id -> price ids (ordered), from service_prices. Empty until migration 0011 is applied. */
export async function loadServiceLinks(db: D1Database): Promise<Map<number, number[]>> {
  const m = new Map<number, number[]>();
  try {
    const { results } = await db.prepare("SELECT service_id, price_id FROM service_prices ORDER BY sort, price_id").all<{ service_id: number; price_id: number }>();
    for (const r of results) {
      const a = m.get(r.service_id);
      if (a) a.push(r.price_id);
      else m.set(r.service_id, [r.price_id]);
    }
  } catch (e) {
    if (!(e instanceof Error && /no such table/i.test(e.message))) throw e;
  }
  return m;
}

/**
 * Every package that can be bought right now: active, with a fixed price. Custom packages (amount NULL) and inactive or
 * deleted ones are absent, so a stale cart line or a forged price_id simply does not resolve.
 */
export async function loadPackages(db: D1Database): Promise<Map<number, Package>> {
  const content = await loadContent(db); // service names only: the cached copy is fine for those
  // Prices are always read fresh: the public content cache lives up to 30 s, and an order must never be priced from a stale copy.
  const { results: prices } = await db.prepare("SELECT * FROM prices WHERE active = 1 AND amount IS NOT NULL AND amount > 0").all<Price>();
  const links = await loadServiceLinks(db);
  const serviceOf = new Map<number, number>(); // price id -> first service id
  for (const [sid, pids] of links) for (const pid of pids) if (!serviceOf.has(pid)) serviceOf.set(pid, sid);
  const owners = [...new Set(prices.map((p) => p.owner_user_id).filter((x): x is number => x != null))];
  const ownerName = new Map<number, string>();
  if (owners.length) {
    const marks = owners.map(() => "?").join(",");
    const { results } = await db.prepare(`SELECT id, display_name FROM users WHERE id IN (${marks})`).bind(...owners).all<{ id: number; display_name: string }>();
    for (const u of results) ownerName.set(u.id, u.display_name);
  }
  const out = new Map<number, Package>();
  for (const p of prices) {
    if (!p.active || p.amount == null || !(p.amount > 0)) continue;
    const sid = serviceOf.get(p.id) ?? null;
    const svc = sid != null ? content.services.find((s) => s.id === sid) : undefined;
    out.set(p.id, {
      id: p.id,
      slug: p.slug,
      amountCents: Math.round(p.amount * 100),
      names: tri((l) => tr(p, "name", l)),
      // Description = the note under the price plus the feature list, in each language.
      descs: tri((l) => [tr(p, "note", l), ...linesOf(tr(p, "features", l))].filter(Boolean).join(" · ").slice(0, 400)),
      serviceId: svc ? svc.id : null,
      serviceNames: svc ? tri((l) => tr(svc, "title", l)) : { en: "", de: "", az: "" },
      sellerUserId: p.owner_user_id ?? null,
      sellerName: p.owner_user_id != null ? ownerName.get(p.owner_user_id) || "BrightLoop" : "BrightLoop",
    });
  }
  return out;
}
