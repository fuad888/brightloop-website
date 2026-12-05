/** @jsxImportSource hono/jsx */
// "Belongs to service(s)" field of the admin price form (owner decision: variant B chips on the service pages).
// Only active when CUSTOMER_LIVE is on and migration 0011 exists; otherwise the price form is exactly as before.
import type { Env } from "../../env";
import { commerceReady } from "../commerce/ready";

/** Checkbox list of services for one package (or none selected for a new package). Undefined = leave the form unchanged. */
export async function serviceLinksField(env: Env, priceId?: number) {
  if (env.CUSTOMER_LIVE !== "true" || !(await commerceReady(env.DB))) return undefined;
  const [services, linked] = await Promise.all([
    env.DB.prepare("SELECT id, title_en FROM services ORDER BY sort, id").all<{ id: number; title_en: string }>(),
    priceId ? env.DB.prepare("SELECT service_id FROM service_prices WHERE price_id = ?").bind(priceId).all<{ service_id: number }>() : Promise.resolve({ results: [] as { service_id: number }[] }),
  ]);
  const on = new Set(linked.results.map((r) => r.service_id));
  return (
    <fieldset class="field">
      <input type="hidden" name="service_links" value="1" />
      <legend>Belongs to service(s)</legend>
      <p class="admin-hint">The package appears as a chip with “Add to cart” on these service pages. A package with no service is shown on the Pricing page only. Custom-quote packages (no price) are never added to the cart.</p>
      {services.results.map((s) => (
        <label class="check"><input type="checkbox" name="service_ids" value={s.id} checked={on.has(s.id)} /> <span>{s.title_en}</span></label>
      ))}
    </fieldset>
  );
}

/** Replaces the links of one package with the submitted services (only ids that exist are kept). */
export async function saveServiceLinks(env: Env, priceId: number, form: FormData): Promise<void> {
  if (env.CUSTOMER_LIVE !== "true" || !(await commerceReady(env.DB))) return;
  // The field only exists on pages that rendered it; a form without the marker never touches the links.
  if (form.get("service_links") !== "1") return;
  const ids = [...new Set(form.getAll("service_ids").map((v) => (typeof v === "string" && /^\d{1,9}$/.test(v) ? Number(v) : 0)).filter((n) => n > 0))].slice(0, 50);
  const db = env.DB;
  const existing = ids.length
    ? await db.prepare(`SELECT id FROM services WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: number }>()
    : { results: [] as { id: number }[] };
  await db.batch([
    db.prepare("DELETE FROM service_prices WHERE price_id = ?").bind(priceId),
    ...existing.results.map((s, i) => db.prepare("INSERT OR IGNORE INTO service_prices (service_id, price_id, sort) VALUES (?, ?, ?)").bind(s.id, priceId, i)),
  ]);
}
