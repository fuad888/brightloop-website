// Projects with a cover image, gallery and a news-style timeline of updates.
import { now, type I18nRow } from "./db";

export const STATUSES = ["planned", "in_progress", "done"] as const;
export const KINDS = ["client", "personal"] as const;
export type Kind = (typeof KINDS)[number];

// The `kind` column comes from migration 0003. Until it is applied to a database, queries that use it
// fail with "no such column"; the code then behaves as before (every project counts as "client").
const missingKind = (e: unknown) => /no such column: (p\.)?kind|has no column named kind/.test(String(e));
export const kindOf = (p: Record<string, unknown>): Kind => (p.kind === "personal" ? "personal" : "client");
export type Status = (typeof STATUSES)[number];

export interface Project extends I18nRow {
  id: number;
  slug: string;
  status: Status;
  progress: number;
  sort: number;
  published: number;
  cover_media_id: number | null;
  cover_key: string | null;
  cover_alt_en?: string | null;
  cover_alt_de?: string | null;
  cover_alt_az?: string | null;
  owner_user_id?: number | null;
  owner_name?: string | null;
  created_at: number;
  updated_at: number;
}

export interface ImageRef extends I18nRow {
  link_id: number;
  media_id: number;
  key: string;
}

export interface ProjectUpdate extends I18nRow {
  id: number;
  project_id: number;
  published_on: string;
  published: number;
  images: ImageRef[];
}

export interface ProjectDetail {
  project: Project;
  gallery: ImageRef[];
  updates: ProjectUpdate[];
}

// owner_user_id comes from migration 0005; until it is applied, fall back to the plain select
// (same tolerance pattern as missingKind/0003, just for a different column).
const missingOwner = (e: unknown) => /no such column: (p\.)?owner_user_id/.test(String(e));
const PROJECT_SELECT = `SELECT p.*, m.key AS cover_key, m.alt_en AS cover_alt_en, m.alt_de AS cover_alt_de, m.alt_az AS cover_alt_az, o.display_name AS owner_name
  FROM projects p LEFT JOIN media m ON m.id = p.cover_media_id LEFT JOIN users o ON o.id = p.owner_user_id`;
const PROJECT_SELECT_NO_OWNER = `SELECT p.*, m.key AS cover_key, m.alt_en AS cover_alt_en, m.alt_de AS cover_alt_de, m.alt_az AS cover_alt_az, NULL AS owner_name
  FROM projects p LEFT JOIN media m ON m.id = p.cover_media_id`;

export async function listProjects(db: D1Database, publishedOnly: boolean, kind?: Kind): Promise<Project[]> {
  const conds = [publishedOnly ? "p.published = 1" : "", kind ? "p.kind = ?" : ""].filter(Boolean);
  const where = conds.length ? ` WHERE ${conds.join(" AND ")}` : "";
  const run = async (select: string) => {
    const stmt = db.prepare(`${select}${where} ORDER BY p.sort, p.id DESC`);
    const { results } = await (kind ? stmt.bind(kind) : stmt).all<Project>();
    return results;
  };
  try {
    return await run(PROJECT_SELECT);
  } catch (e) {
    if (missingOwner(e)) return run(PROJECT_SELECT_NO_OWNER);
    if (!kind || !missingKind(e)) throw e;
    // Before migration 0003: no personal projects exist yet.
    return kind === "client" ? listProjects(db, publishedOnly) : [];
  }
}

async function detail(db: D1Database, project: Project | null, publishedOnly: boolean): Promise<ProjectDetail | null> {
  if (!project) return null;
  const upWhere = publishedOnly ? " AND u.published = 1" : "";
  const [g, u, ui] = await db.batch([
    db.prepare(
      `SELECT pi.id AS link_id, m.id AS media_id, m.key, m.alt_en, m.alt_de, m.alt_az
       FROM project_images pi JOIN media m ON m.id = pi.media_id WHERE pi.project_id = ? ORDER BY pi.sort, pi.id`,
    ).bind(project.id),
    db.prepare(`SELECT u.* FROM project_updates u WHERE u.project_id = ?${upWhere} ORDER BY u.published_on DESC, u.id DESC`).bind(project.id),
    db.prepare(
      `SELECT ui.id AS link_id, ui.update_id, m.id AS media_id, m.key, m.alt_en, m.alt_de, m.alt_az
       FROM update_images ui JOIN media m ON m.id = ui.media_id
       JOIN project_updates u ON u.id = ui.update_id WHERE u.project_id = ? ORDER BY ui.sort, ui.id`,
    ).bind(project.id),
  ]);
  const imgs = ui.results as (ImageRef & { update_id: number })[];
  const updates = (u.results as ProjectUpdate[]).map((x) => ({ ...x, images: imgs.filter((i) => i.update_id === x.id) }));
  return { project, gallery: g.results as ImageRef[], updates };
}

export async function getPublishedProject(db: D1Database, slug: string): Promise<ProjectDetail | null> {
  let p: Project | null;
  try {
    p = await db.prepare(`${PROJECT_SELECT} WHERE p.slug = ? AND p.published = 1 AND p.kind = 'client'`).bind(slug).first<Project>();
  } catch (e) {
    if (missingOwner(e)) {
      p = await db.prepare(`${PROJECT_SELECT_NO_OWNER} WHERE p.slug = ? AND p.published = 1 AND p.kind = 'client'`).bind(slug).first<Project>();
    } else if (missingKind(e)) {
      p = await db.prepare(`${PROJECT_SELECT} WHERE p.slug = ? AND p.published = 1`).bind(slug).first<Project>();
    } else {
      throw e;
    }
  }
  return detail(db, p, true);
}

export async function getProjectById(db: D1Database, id: number): Promise<ProjectDetail | null> {
  let p: Project | null;
  try {
    p = await db.prepare(`${PROJECT_SELECT} WHERE p.id = ?`).bind(id).first<Project>();
  } catch (e) {
    if (!missingOwner(e)) throw e;
    p = await db.prepare(`${PROJECT_SELECT_NO_OWNER} WHERE p.id = ?`).bind(id).first<Project>();
  }
  return detail(db, p, false);
}

/** Personal-project section for one team member (About page), owner-scoped and migration-tolerant. */
export async function listMemberPersonalProjects(db: D1Database, ownerUserId: number): Promise<Project[]> {
  try {
    const { results } = await db
      .prepare(`${PROJECT_SELECT} WHERE p.published = 1 AND p.kind = 'personal' AND p.owner_user_id = ? ORDER BY p.sort, p.id DESC`)
      .bind(ownerUserId)
      .all<Project>();
    return results;
  } catch (e) {
    if (missingOwner(e) || missingKind(e)) return [];
    throw e;
  }
}

export interface ProjectInput {
  slug: string;
  status: Status;
  progress: number;
  sort: number;
  published: number;
  kind: Kind;
  text: Record<string, string>; // title_en, summary_de, ...
  /**
   * Who this project is attributed to: a definite id from the scoped /admin/my panel (always
   * their own id), or the full admin's "Owner" dropdown (a chosen id, or null to clear it).
   * Left undefined only means "don't touch the column" — no current caller does that.
   */
  ownerUserId?: number | null;
}

const TEXT_COLS = ["title_en", "title_de", "title_az", "summary_en", "summary_de", "summary_az", "body_en", "body_de", "body_az"];

export async function createProject(db: D1Database, i: ProjectInput): Promise<number> {
  const t = now();
  const insert = (withKind: boolean, withOwner: boolean) =>
    db
      .prepare(
        `INSERT INTO projects (slug, status, progress, sort, published, ${withKind ? "kind, " : ""}${withOwner ? "owner_user_id, " : ""}${TEXT_COLS.join(", ")}, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ${withKind ? "?, " : ""}${withOwner ? "?, " : ""}${TEXT_COLS.map(() => "?").join(", ")}, ?, ?) RETURNING id`,
      )
      .bind(
        i.slug, i.status, i.progress, i.sort, i.published,
        ...(withKind ? [i.kind] : []), ...(withOwner ? [i.ownerUserId ?? null] : []),
        ...TEXT_COLS.map((c) => i.text[c] ?? ""), t, t,
      )
      .first<{ id: number }>();
  let row: { id: number } | null;
  try {
    row = await insert(true, i.ownerUserId !== undefined);
  } catch (e) {
    if (missingOwner(e)) row = await insert(true, false);
    else if (missingKind(e)) row = await insert(false, false);
    else throw e;
  }
  return row!.id;
}

export async function updateProject(db: D1Database, id: number, i: ProjectInput): Promise<void> {
  const update = (withKind: boolean, withOwner: boolean) =>
    db
      .prepare(
        `UPDATE projects SET slug = ?, status = ?, progress = ?, sort = ?, published = ?, ${withKind ? "kind = ?, " : ""}${withOwner ? "owner_user_id = ?, " : ""}
         ${TEXT_COLS.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE id = ?`,
      )
      .bind(
        i.slug, i.status, i.progress, i.sort, i.published,
        ...(withKind ? [i.kind] : []), ...(withOwner ? [i.ownerUserId ?? null] : []),
        ...TEXT_COLS.map((c) => i.text[c] ?? ""), now(), id,
      )
      .run();
  try {
    await update(true, i.ownerUserId !== undefined);
  } catch (e) {
    if (missingOwner(e)) await update(true, false);
    else if (missingKind(e)) await update(false, false);
    else throw e;
  }
}

/** All media ids attached to a project (cover, gallery, update images). */
export async function projectMediaIds(db: D1Database, id: number): Promise<number[]> {
  const { results } = await db
    .prepare(
      `SELECT cover_media_id AS id FROM projects WHERE id = ?1 AND cover_media_id IS NOT NULL
       UNION SELECT media_id FROM project_images WHERE project_id = ?1
       UNION SELECT ui.media_id FROM update_images ui JOIN project_updates u ON u.id = ui.update_id WHERE u.project_id = ?1`,
    )
    .bind(id)
    .all<{ id: number }>();
  return results.map((r) => r.id);
}

export async function setCover(db: D1Database, projectId: number, mediaId: number | null) {
  await db.prepare("UPDATE projects SET cover_media_id = ?, updated_at = ? WHERE id = ?").bind(mediaId, now(), projectId).run();
}

export async function addGalleryImage(db: D1Database, projectId: number, mediaId: number) {
  await db
    .prepare("INSERT INTO project_images (project_id, media_id, sort) VALUES (?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM project_images WHERE project_id = ?))")
    .bind(projectId, mediaId, projectId)
    .run();
}

export interface UpdateInput {
  published_on: string;
  published: number;
  text: Record<string, string>; // title_*, body_*
}
const UPDATE_COLS = ["title_en", "title_de", "title_az", "body_en", "body_de", "body_az"];

export async function createUpdate(db: D1Database, projectId: number, i: UpdateInput): Promise<number> {
  const t = now();
  const row = await db
    .prepare(
      `INSERT INTO project_updates (project_id, published_on, published, ${UPDATE_COLS.join(", ")}, created_at, updated_at)
       VALUES (?, ?, ?, ${UPDATE_COLS.map(() => "?").join(", ")}, ?, ?) RETURNING id`,
    )
    .bind(projectId, i.published_on, i.published, ...UPDATE_COLS.map((c) => i.text[c] ?? ""), t, t)
    .first<{ id: number }>();
  return row!.id;
}

export async function editUpdate(db: D1Database, projectId: number, updateId: number, i: UpdateInput) {
  await db
    .prepare(`UPDATE project_updates SET published_on = ?, published = ?, ${UPDATE_COLS.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE id = ? AND project_id = ?`)
    .bind(i.published_on, i.published, ...UPDATE_COLS.map((c) => i.text[c] ?? ""), now(), updateId, projectId)
    .run();
}

export async function updateMediaIds(db: D1Database, projectId: number, updateId: number): Promise<number[]> {
  const { results } = await db
    .prepare("SELECT ui.media_id AS id FROM update_images ui JOIN project_updates u ON u.id = ui.update_id WHERE u.id = ? AND u.project_id = ?")
    .bind(updateId, projectId)
    .all<{ id: number }>();
  return results.map((r) => r.id);
}

export async function updateBelongs(db: D1Database, projectId: number, updateId: number): Promise<boolean> {
  return !!(await db.prepare("SELECT 1 AS x FROM project_updates WHERE id = ? AND project_id = ?").bind(updateId, projectId).first());
}

export async function addUpdateImage(db: D1Database, updateId: number, mediaId: number) {
  await db
    .prepare("INSERT INTO update_images (update_id, media_id, sort) VALUES (?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM update_images WHERE update_id = ?))")
    .bind(updateId, mediaId, updateId)
    .run();
}

/** Returns true when the media id is attached to the given project (cover, gallery or one of its updates). */
export async function mediaBelongsToProject(db: D1Database, projectId: number, mediaId: number): Promise<boolean> {
  return (await projectMediaIds(db, projectId)).includes(mediaId);
}
