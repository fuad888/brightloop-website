// Blog posts (migration 0008). Flat /{lang}/blog/:slug pages, admin-manageable like projects —
// a cover image (same media table), a slug, and title/excerpt/body/meta_description per language.
// Queries tolerate the table not existing yet (same pattern as about.ts/projects.ts) so a deploy
// that lands before `wrangler d1 migrations apply` degrades to "no posts" instead of a 500.
import { now, type I18nRow } from "../models/db";

export interface Post extends I18nRow {
  id: number;
  slug: string;
  category: string | null;
  cover_media_id: number | null;
  cover_key: string | null;
  cover_alt_en?: string | null;
  cover_alt_de?: string | null;
  cover_alt_az?: string | null;
  published: number;
  /** ISO date (YYYY-MM-DD); empty until the post has been published at least once. */
  published_at: string;
  created_at: number;
  updated_at: number;
}

const missingTable = (e: unknown) => /no such table: posts/.test(String(e));

const POST_SELECT = `SELECT p.*, m.key AS cover_key, m.alt_en AS cover_alt_en, m.alt_de AS cover_alt_de, m.alt_az AS cover_alt_az
  FROM posts p LEFT JOIN media m ON m.id = p.cover_media_id`;

/** Newest first; `limit` -1 (SQLite: no limit) returns everything. */
export async function listPublishedPosts(db: D1Database, limit = -1): Promise<Post[]> {
  try {
    const { results } = await db.prepare(`${POST_SELECT} WHERE p.published = 1 ORDER BY p.published_at DESC, p.id DESC LIMIT ?`).bind(limit).all<Post>();
    return results;
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function listAllPosts(db: D1Database): Promise<Post[]> {
  try {
    const { results } = await db.prepare(`${POST_SELECT} ORDER BY p.published_at DESC, p.id DESC`).all<Post>();
    return results;
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function getPublishedPostBySlug(db: D1Database, slug: string): Promise<Post | null> {
  try {
    return await db.prepare(`${POST_SELECT} WHERE p.slug = ? AND p.published = 1`).bind(slug).first<Post>();
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

export async function getPostById(db: D1Database, id: number): Promise<Post | null> {
  try {
    return await db.prepare(`${POST_SELECT} WHERE p.id = ?`).bind(id).first<Post>();
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/** Every published slug, for sitemap.xml/IndexNow — [] before migration 0008 is applied. */
export async function publishedSlugs(db: D1Database): Promise<string[]> {
  return (await listPublishedPosts(db)).map((p) => p.slug);
}

export interface PostInput {
  slug: string;
  published: number;
  published_at: string;
  text: Record<string, string>; // title_en, excerpt_de, body_az, meta_description_en, ...
}

const TEXT_COLS = [
  "title_en", "title_de", "title_az",
  "excerpt_en", "excerpt_de", "excerpt_az",
  "body_en", "body_de", "body_az",
  "meta_description_en", "meta_description_de", "meta_description_az",
];

export async function createPost(db: D1Database, i: PostInput): Promise<number> {
  const t = now();
  const row = await db
    .prepare(
      `INSERT INTO posts (slug, published, published_at, ${TEXT_COLS.join(", ")}, created_at, updated_at)
       VALUES (?, ?, ?, ${TEXT_COLS.map(() => "?").join(", ")}, ?, ?) RETURNING id`,
    )
    .bind(i.slug, i.published, i.published_at, ...TEXT_COLS.map((c) => i.text[c] ?? ""), t, t)
    .first<{ id: number }>();
  return row!.id;
}

export async function updatePost(db: D1Database, id: number, i: PostInput): Promise<void> {
  await db
    .prepare(
      `UPDATE posts SET slug = ?, published = ?, published_at = ?, ${TEXT_COLS.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
    )
    .bind(i.slug, i.published, i.published_at, ...TEXT_COLS.map((c) => i.text[c] ?? ""), now(), id)
    .run();
}

export async function deletePost(db: D1Database, id: number): Promise<void> {
  await db.prepare("DELETE FROM posts WHERE id = ?").bind(id).run();
}

export async function setCover(db: D1Database, postId: number, mediaId: number | null) {
  await db.prepare("UPDATE posts SET cover_media_id = ?, updated_at = ? WHERE id = ?").bind(mediaId, now(), postId).run();
}

export async function mediaBelongsToPost(db: D1Database, postId: number, mediaId: number): Promise<boolean> {
  return !!(await db.prepare("SELECT 1 AS x FROM posts WHERE id = ? AND cover_media_id = ?").bind(postId, mediaId).first());
}
