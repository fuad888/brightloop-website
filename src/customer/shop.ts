// What the PUBLIC pages need to show "Add to cart": which packages can be bought and which service they belong to.
// The result is the same for every visitor (it never looks at cookies or sessions), so cached pages stay identical.
// Returns null when CUSTOMER_LIVE is off or migration 0011 is not applied: the public pages then render exactly as before.
import type { Env } from "../env";
import { loadPackages, loadServiceLinks } from "./commerce/catalog";
import { commerceReady } from "./commerce/ready";

export interface Shop {
  /** Package (price) id -> amount in cents, only for packages that can be put in the cart. */
  sellable: Map<number, number>;
  /** Service id -> linked package ids (sellable or custom). */
  byService: Map<number, number[]>;
}

export async function loadShop(env: Pick<Env, "CUSTOMER_LIVE" | "DB">): Promise<Shop | null> {
  if (env.CUSTOMER_LIVE !== "true") return null;
  try {
    if (!(await commerceReady(env.DB))) return null;
    const [pkgs, links] = await Promise.all([loadPackages(env.DB), loadServiceLinks(env.DB)]);
    return { sellable: new Map([...pkgs].map(([id, p]) => [id, p.amountCents])), byService: links };
  } catch (e) {
    console.error("shop load failed", e instanceof Error ? e.message.slice(0, 120) : "error");
    return null;
  }
}
