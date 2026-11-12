// Serves uploaded images from R2. Keys are random and immutable, so they are cached for a year.
import { Hono } from "hono";
import type { AppEnv } from "../env";
import { MEDIA_KEY_RE } from "../models/media";

export const media = new Hono<AppEnv>();

media.get("/:key", async (c) => {
  const key = c.req.param("key");
  if (!MEDIA_KEY_RE.test(key)) return c.notFound();

  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(new URL(c.req.url).origin + "/media/" + key, { method: "GET" });
  const hit = await cache.match(cacheKey);
  if (hit) return new Response(hit.body, hit);

  const obj = await c.env.MEDIA.get(key);
  if (!obj) return c.notFound();
  const headers = new Headers();
  headers.set("Content-Type", obj.httpMetadata?.contentType || "application/octet-stream");
  headers.set("Content-Length", String(obj.size));
  headers.set("ETag", obj.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Content-Disposition", "inline");
  // Images never run scripts, even if opened directly.
  headers.set("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
  const res = new Response(obj.body, { headers });
  c.executionCtx.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
});
