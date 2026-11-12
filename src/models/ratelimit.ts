import { sha256Hex } from "../lib/crypto";
import { now } from "./db";

async function keyFor(bucket: string, ip: string) {
  return `${bucket}:${await sha256Hex(ip)}`;
}

/**
 * Counts one hit in a fixed window and returns the count including this hit.
 * One D1 write per call.
 */
export async function hit(db: D1Database, bucket: string, ip: string, windowMs: number): Promise<number> {
  const t = now();
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN rate_limits.window_start <= ?3 THEN ?2 ELSE rate_limits.window_start END
       RETURNING count`,
    )
    .bind(await keyFor(bucket, ip), t, t - windowMs)
    .first<{ count: number }>();
  // Occasional cleanup of stale counters keeps the table small without a cron job.
  if (Math.random() < 0.02) {
    await db.prepare("DELETE FROM rate_limits WHERE window_start < ?").bind(t - 86_400_000).run();
  }
  return row?.count ?? 1;
}

/** Current count in the window without writing. */
export async function peek(db: D1Database, bucket: string, ip: string, windowMs: number): Promise<number> {
  const row = await db
    .prepare("SELECT count, window_start FROM rate_limits WHERE key = ?")
    .bind(await keyFor(bucket, ip))
    .first<{ count: number; window_start: number }>();
  if (!row || row.window_start <= now() - windowMs) return 0;
  return row.count;
}

export async function clear(db: D1Database, bucket: string, ip: string): Promise<void> {
  await db.prepare("DELETE FROM rate_limits WHERE key = ?").bind(await keyFor(bucket, ip)).run();
}
