// First-question reply cache (moved from the old function's memory to D1).
// Only first questions are cached: later answers depend on the earlier conversation.
import { now } from "./db";

export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHED = 500;

export function cacheKey(messages: { role: string; content: string }[]): string | null {
  if (messages.length !== 1) return null;
  const key = messages[0].content
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return key && key.length <= 200 ? key : null;
}

export async function cachedReply(db: D1Database, key: string | null): Promise<string | null> {
  if (!key) return null;
  const row = await db.prepare("SELECT reply FROM chat_cache WHERE key = ? AND created_at > ?").bind(key, now() - CACHE_TTL_MS).first<{ reply: string }>();
  return row?.reply ?? null;
}

export async function storeReply(db: D1Database, key: string | null, reply: string) {
  if (!key) return;
  await db
    .prepare("INSERT INTO chat_cache (key, reply, created_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET reply = excluded.reply, created_at = excluded.created_at")
    .bind(key, reply, now())
    .run();
  if (Math.random() < 0.05) {
    await db.batch([
      db.prepare("DELETE FROM chat_cache WHERE created_at < ?").bind(now() - CACHE_TTL_MS),
      db.prepare("DELETE FROM chat_cache WHERE key NOT IN (SELECT key FROM chat_cache ORDER BY created_at DESC LIMIT ?)").bind(MAX_CACHED),
    ]);
  }
}

/** Called when prices or quick answers change, so cached replies never quote old prices. */
export async function clearChatCache(db: D1Database) {
  await db.prepare("DELETE FROM chat_cache").run();
}
