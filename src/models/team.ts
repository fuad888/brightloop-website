// Team member profiles (table team_profiles, one row per user, migration 0005).
// Replaces the single-founder about_content as the source for the public Team page: every
// team member (including the founder) is one row here, shown only once `published = 1`.
import type { Field } from "./resource";
import { now, tr, type I18nRow } from "./db";
import { LANGS, type Lang } from "../i18n/strings";
import { oneLine, str } from "../lib/validate";

export interface TeamProfileRow extends I18nRow {
  id: number;
  user_id: number;
  published: number;
  sort: number;
  avatar_media_id: number | null;
  /** Shown only inside this member's own profile detail (never the grid, never elsewhere). */
  contact_email: string;
}

export interface TeamMember extends TeamProfileRow {
  username: string;
  display_name: string;
  avatar_key: string | null;
}

/** Admin-form field definitions for a member's own profile (reused by the scoped /admin/my panel). */
export const TEAM_FIELDS: Field[] = [
  { name: "role", label: "Role (e.g. “Founder · Python/Django developer”)", type: "text", i18n: true, max: 60 },
  { name: "bio", label: "Short bio (2–3 sentences, first person)", type: "textarea", i18n: true, max: 300, rows: 3,
    help: "Say what you build. Only things that are true — no invented experience, clients or superlatives." },
  { name: "focus", label: "Focus areas (one per line, up to 3)", type: "textarea", i18n: true, max: 200, rows: 3 },
  { name: "project_note", label: "One real project (optional, one sentence)", type: "text", i18n: true, max: 200 },
  { name: "contact_email", label: "Contact email (optional)", type: "email", max: 150,
    help: "Shown only inside your own profile detail on the Team page — never on the grid, never anywhere else." },
];

const SELECT = `SELECT t.*, u.username, u.display_name, m.key AS avatar_key
  FROM team_profiles t JOIN users u ON u.id = t.user_id LEFT JOIN media m ON m.id = t.avatar_media_id`;

/** Published team members for the public Team page, in display order. */
export async function listPublishedTeam(db: D1Database): Promise<TeamMember[]> {
  try {
    const { results } = await db.prepare(`${SELECT} WHERE t.published = 1 AND u.active = 1 ORDER BY t.sort, t.user_id`).all<TeamMember>();
    return results;
  } catch (e) {
    if (/no such table: team_profiles/.test(String(e))) return [];
    throw e;
  }
}

/** True once 2+ distinct users own at least one service/project; controls whether "by {name}" badges show at all. */
export async function multipleAuthorsExist(db: D1Database): Promise<boolean> {
  try {
    const r = await db
      .prepare(
        `SELECT COUNT(DISTINCT owner_user_id) AS n FROM (
           SELECT owner_user_id FROM services WHERE owner_user_id IS NOT NULL
           UNION SELECT owner_user_id FROM projects WHERE owner_user_id IS NOT NULL
         )`,
      )
      .first<{ n: number }>();
    return (r?.n ?? 0) >= 2;
  } catch (e) {
    if (/no such column: owner_user_id/.test(String(e))) return false;
    throw e;
  }
}

export async function getProfileByUserId(db: D1Database, userId: number): Promise<TeamMember | null> {
  return db.prepare(`${SELECT} WHERE t.user_id = ?`).bind(userId).first<TeamMember>();
}

/** Creates the (unpublished, empty) profile row a new non-superadmin user gets on account creation. */
export async function ensureProfile(db: D1Database, userId: number): Promise<void> {
  const t = now();
  await db
    .prepare("INSERT INTO team_profiles (user_id, published, sort, created_at, updated_at) SELECT ?, 0, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM team_profiles WHERE user_id = ?)")
    .bind(userId, userId, t, t, userId)
    .run();
}

export interface ProfileValues {
  role_en: string; role_de: string; role_az: string;
  bio_en: string; bio_de: string; bio_az: string;
  focus_en: string; focus_de: string; focus_az: string;
  project_note_en: string; project_note_de: string; project_note_az: string;
  contact_email: string;
}

/** Parses TEAM_FIELDS out of a submitted profile form (shared by the member and self-service admin forms). */
export function parseProfileForm(form: FormData): ProfileValues {
  const v: Record<string, string> = {};
  for (const f of TEAM_FIELDS) {
    if (!f.i18n) {
      v[f.name] = oneLine(form.get(f.name), f.max ?? 200);
      continue;
    }
    for (const l of LANGS) v[`${f.name}_${l}`] = f.type === "textarea" ? str(form.get(`${f.name}_${l}`), f.max ?? 2000) : oneLine(form.get(`${f.name}_${l}`), f.max ?? 200);
  }
  return v as unknown as ProfileValues;
}

/** Updates a member's own profile text fields. Never touches `published`, `sort` or the avatar — see setPublished/setAvatar. */
export async function updateProfileText(db: D1Database, userId: number, v: ProfileValues): Promise<void> {
  await ensureProfile(db, userId);
  await db
    .prepare(
      `UPDATE team_profiles SET
         role_en = ?, role_de = ?, role_az = ?,
         bio_en = ?, bio_de = ?, bio_az = ?,
         focus_en = ?, focus_de = ?, focus_az = ?,
         project_note_en = ?, project_note_de = ?, project_note_az = ?,
         contact_email = ?,
         updated_at = ?
       WHERE user_id = ?`,
    )
    .bind(
      v.role_en, v.role_de, v.role_az,
      v.bio_en, v.bio_de, v.bio_az,
      v.focus_en, v.focus_de, v.focus_az,
      v.project_note_en, v.project_note_de, v.project_note_az,
      v.contact_email,
      now(), userId,
    )
    .run();
}

/** Only a superadmin flips this (see /admin/users or /admin/team) — keeps a half-filled profile off the public page. */
export async function setPublished(db: D1Database, userId: number, published: boolean): Promise<void> {
  await ensureProfile(db, userId);
  await db.prepare("UPDATE team_profiles SET published = ?, updated_at = ? WHERE user_id = ?").bind(published ? 1 : 0, now(), userId).run();
}

export async function setAvatar(db: D1Database, userId: number, mediaId: number | null): Promise<void> {
  await ensureProfile(db, userId);
  await db.prepare("UPDATE team_profiles SET avatar_media_id = ?, updated_at = ? WHERE user_id = ?").bind(mediaId, now(), userId).run();
}

/** "Focus areas" textarea (one per line) as a list, for the member card chips. */
export function focusTags(m: TeamMember, lang: Lang): string[] {
  return tr(m, "focus", lang).split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 3);
}
