// Image uploads: stored in R2 under a random key, tracked in the `media` table.
import { randomBytes, toHex } from "../lib/crypto";
import { now } from "./db";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface Media {
  id: number;
  key: string;
  content_type: string;
  size: number;
  alt_en: string;
  alt_de: string;
  alt_az: string;
}

const TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
} as const;
type Ext = keyof typeof TYPES;

export const MEDIA_KEY_RE = /^[a-f0-9]{32}\.(jpg|png|webp|gif|avif)$/;

/** Detects the image type from its first bytes. The client's file name and type are ignored. SVG is never accepted. */
export function sniffImage(b: Uint8Array): Ext | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((x, j) => b[i + j] === x);
  if (b.length < 12) return null;
  if (at(0, 0xff, 0xd8, 0xff)) return "jpg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "webp";
  if (at(0, 0x47, 0x49, 0x46, 0x38) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return "gif";
  if (at(4, 0x66, 0x74, 0x79, 0x70) && (at(8, 0x61, 0x76, 0x69, 0x66) || at(8, 0x61, 0x76, 0x69, 0x73))) return "avif";
  return null;
}

export type UploadResult = { ok: true; media: Media } | { ok: false; error: string };

export async function uploadImage(
  env: { DB: D1Database; MEDIA: R2Bucket },
  file: File | string | null,
  alt: { en: string; de: string; az: string },
  userId: number,
): Promise<UploadResult> {
  if (!file || typeof file === "string" || file.size === 0) return { ok: false, error: "Choose an image file." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "Image is larger than 5 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffImage(bytes);
  if (!ext) return { ok: false, error: "Only JPEG, PNG, WebP, GIF or AVIF images are allowed." };
  const key = `${toHex(randomBytes(16))}.${ext}`;
  const contentType = TYPES[ext];
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType } });
  const media = await env.DB.prepare(
    "INSERT INTO media (key, content_type, size, alt_en, alt_de, alt_az, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *",
  )
    .bind(key, contentType, bytes.length, alt.en, alt.de, alt.az, userId, now())
    .first<Media>();
  return { ok: true, media: media! };
}

/** Deletes media rows (and their R2 objects). Links cascade in D1. */
export async function deleteMedia(env: { DB: D1Database; MEDIA: R2Bucket }, ids: number[]): Promise<void> {
  const unique = [...new Set(ids.filter((x) => Number.isInteger(x)))];
  if (!unique.length) return;
  const placeholders = unique.map(() => "?").join(",");
  const { results } = await env.DB.prepare(`SELECT key FROM media WHERE id IN (${placeholders})`).bind(...unique).all<{ key: string }>();
  await env.DB.prepare(`DELETE FROM media WHERE id IN (${placeholders})`).bind(...unique).run();
  if (results.length) await env.MEDIA.delete(results.map((r) => r.key));
}

export async function updateAlt(db: D1Database, id: number, alt: { en: string; de: string; az: string }) {
  await db.prepare("UPDATE media SET alt_en = ?, alt_de = ?, alt_az = ? WHERE id = ?").bind(alt.en, alt.de, alt.az, id).run();
}
