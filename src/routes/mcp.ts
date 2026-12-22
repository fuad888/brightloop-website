// MCP endpoint (Streamable HTTP transport, stateless JSON responses, JSON-RPC 2.0).
// Lets AI agents manage site content with tool calls. Create and update only: no deletes,
// no user management, no secrets, no raw SQL. Off (404) unless the MCP_TOKEN secret is set.
import { Hono, type Context } from "hono";
import type { AppEnv, Env } from "../env";
import { LANGS } from "../i18n/strings";
import { safeEqual } from "../lib/crypto";
import { clientIp } from "../lib/security";
import { isAccessToken } from "./oauth";
import { audit } from "../models/audit";
import { clearChatCache } from "../models/chat";
import { invalidateContent } from "../models/content";
import { listLeads, setHandled, type LeadFilter } from "../models/leads";
import { MAX_UPLOAD_BYTES, updateAlt, uploadImage } from "../models/media";
import {
  STATUSES, KINDS, kindOf, addGalleryImage, addUpdateImage, createProject, createUpdate, editUpdate, getProjectById, listProjects,
  setCover, updateProject,
} from "../models/projects";
import { hit } from "../models/ratelimit";
import {
  RESOURCES, columnsOf, getRow, insertRow, listRows, parseForm, updateRow, type Field, type ResourceDef,
} from "../models/resource";
import { listAudit } from "../models/audit";
import { findById, listUsers } from "../models/users";
import { ensureProfile, getProfileByUserId, parseProfileForm, setPublished, updateProfileText, type TeamMember } from "../models/team";
import { mediaBelongsToProject } from "../models/projects";
import { ABOUT_DEF, parseProject, parseUpdate } from "./admin/content";
import { ABOUT_FIELDS, aboutFormValues, aboutLinkErrors, readAboutRow, saveAboutRow } from "../models/about";
import { parsePost } from "../blog/admin";
import { createPost, getPostById, listAllPosts, setCover as setPostCover, updatePost, type Post } from "../blog/model";

const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;
// A 5 MB image is about 6.7 MB as base64, plus JSON around it.
const MAX_BODY_BYTES = 7 * 1024 * 1024 + 64 * 1024;
const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const ACTOR = { id: null, username: "mcp" };

type Json = Record<string, unknown>;
type Schema = Json;
type ToolResult = { data: unknown } | { error: string };

class ToolError extends Error {}
const fail = (msg: string): never => {
  throw new ToolError(msg);
};

interface Tool {
  name: string;
  description: string;
  inputSchema: Schema;
  write?: boolean;
  run: (env: Env, args: Json) => Promise<unknown>;
}

// ---------- Argument helpers ----------

function obj(properties: Record<string, Schema>, required: string[] = []): Schema {
  return { type: "object", properties, required, additionalProperties: false };
}
const S = (description?: string, extra: Json = {}): Schema => ({ type: "string", ...(description ? { description } : {}), ...extra });
const I = (min: number, max: number, description?: string): Schema => ({ type: "integer", minimum: min, maximum: max, ...(description ? { description } : {}) });
const B = (description?: string): Schema => ({ type: "boolean", ...(description ? { description } : {}) });
const ID = I(1, Number.MAX_SAFE_INTEGER);

function i18nProps(name: string, description: string, maxLength: number): Record<string, Schema> {
  return Object.fromEntries(LANGS.map((l) => [`${name}_${l}`, S(`${description} (${l.toUpperCase()})`, { maxLength })]));
}

function checkUnknown(args: Json, schema: Schema) {
  const allowed = Object.keys((schema.properties as Json) || {});
  const extra = Object.keys(args).filter((k) => !allowed.includes(k));
  if (extra.length) fail(`Unknown argument(s): ${extra.join(", ")}`);
}

function intArg(args: Json, name: string, min = 1, max = Number.MAX_SAFE_INTEGER): number {
  const v = args[name];
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) fail(`${name} must be an integer between ${min} and ${max}.`);
  return v as number;
}

/** Converts tool arguments (merged over an existing row) into the FormData the admin parsers expect. */
function toForm(values: Json): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === undefined) fd.set(k, "");
    else if (typeof v === "boolean") fd.set(k, v ? "1" : "0");
    else if (typeof v === "number") fd.set(k, String(v));
    else if (typeof v === "string") fd.set(k, v);
    else fail(`${k} has an unsupported type.`);
  }
  return fd;
}

function typeCheck(args: Json, schema: Schema) {
  const props = (schema.properties as Record<string, Schema>) || {};
  for (const [k, v] of Object.entries(args)) {
    const p = props[k];
    if (!p) continue;
    const types = Array.isArray(p.type) ? (p.type as string[]) : [p.type as string];
    const ok = types.some((t) =>
      t === "null" ? v === null : t === "integer" ? typeof v === "number" && Number.isInteger(v) : t === "array" ? Array.isArray(v) : typeof v === t,
    );
    if (!ok) fail(`${k} must be of type ${types.join(" or ")}.`);
    if (typeof v === "string" && typeof p.maxLength === "number" && v.length > p.maxLength) fail(`${k} is longer than ${p.maxLength} characters.`);
    if (typeof v === "string" && Array.isArray(p.enum) && !p.enum.includes(v)) fail(`${k} must be one of: ${(p.enum as string[]).join(", ")}.`);
  }
}

const isUnique = (e: unknown) => String(e).includes("UNIQUE");

// ---------- Content resources (services, prices, FAQ, quick answers) ----------

const RES_NAMES: Record<string, [string, string]> = {
  services: ["services", "service"],
  prices: ["prices", "price"],
  faq: ["faq", "faq"],
  "quick-answers": ["quick_answers", "quick_answer"],
};

function fieldSchema(f: Field): Record<string, Schema> {
  if (f.i18n) return i18nProps(f.name, f.label, f.max ?? (f.type === "textarea" ? 2000 : 200));
  switch (f.type) {
    case "checkbox":
      return { [f.name]: B(f.label) };
    case "number":
      return { [f.name]: f.nullable ? { type: ["integer", "null"], minimum: f.min ?? 0, maximum: f.max ?? 1_000_000, description: f.label } : I(f.min ?? 0, f.max ?? 1_000_000, f.label) };
    case "slug":
      return { [f.name]: S(`${f.label}${f.help ? " " + f.help : ""}`, { pattern: "^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$" }) };
    default:
      return { [f.name]: S(f.label, { maxLength: f.max ?? 200, ...(f.options ? { enum: f.options } : {}) }) };
  }
}

function requiredCols(def: ResourceDef): string[] {
  return def.fields.filter((f) => f.required).map((f) => (f.i18n ? `${f.name}_en` : f.name));
}

async function afterContentWrite(env: Env, def: ResourceDef) {
  invalidateContent();
  if (def.affectsChat) await clearChatCache(env.DB);
}

function resourceTools(def: ResourceDef): Tool[] {
  const [plural, singular] = RES_NAMES[def.key];
  const props = Object.assign({}, ...def.fields.map(fieldSchema)) as Record<string, Schema>;
  const ownerProp: Record<string, Schema> = def.ownable
    ? { owner_user_id: { type: ["integer", "null"], minimum: 1, description: "Owner user id to scope this row to one team member's own page instead of BrightLoop's own content; null (or omit on create) = BrightLoop's own." } }
    : {};
  const createSchema = obj({ ...props, ...ownerProp }, requiredCols(def));
  const updateSchema = obj({ id: ID, ...props, ...ownerProp }, ["id"]);
  const ownerSuffix = def.ownable ? " Pass owner_user_id to scope it to a team member's own page." : "";

  const save = async (env: Env, args: Json, existing: Record<string, unknown> | null) => {
    const base: Json = {};
    for (const col of columnsOf(def)) {
      if (existing) base[col] = existing[col];
      else if (col === "active") base[col] = 1;
    }
    const merged: Json = { ...base, ...args };
    delete merged.id;
    delete merged.owner_user_id;
    const { values, errors } = parseForm(def, toForm(merged));
    if (errors.length) fail(errors.join(" "));
    return values;
  };

  // undefined = not ownable, or the caller didn't pass owner_user_id (leave ownership as-is on update,
  // unset on create). A number or null means the caller explicitly wants it set/cleared.
  const ownerArg = (args: Json): number | null | undefined => (def.ownable && "owner_user_id" in args ? (args.owner_user_id as number | null) : undefined);

  return [
    {
      name: `list_${plural}`,
      description: `List all ${def.title.toLowerCase()} (including hidden ones), with EN/DE/AZ texts.`,
      inputSchema: obj({}),
      run: async (env) => listRows(env.DB, def),
    },
    {
      name: `create_${singular}`,
      description: `Create a ${def.singular}. Text fields come in _en/_de/_az variants.${def.affectsChat ? " Clears the chat reply cache." : ""}${ownerSuffix}`,
      inputSchema: createSchema,
      write: true,
      run: async (env, args) => {
        const values = await save(env, args, null);
        let id: number;
        try {
          id = await insertRow(env.DB, def, values, undefined, ownerArg(args));
        } catch (e) {
          if (isUnique(e)) fail("That key/slug is already used.");
          throw e;
        }
        await audit(env.DB, ACTOR, "create", def.table, id!);
        await afterContentWrite(env, def);
        return getRow(env.DB, def, id!);
      },
    },
    {
      name: `update_${singular}`,
      description: `Update a ${def.singular} by id. Only the fields you pass change.${def.affectsChat ? " Clears the chat reply cache." : ""}${ownerSuffix}`,
      inputSchema: updateSchema,
      write: true,
      run: async (env, args) => {
        const id = intArg(args, "id");
        const existing = await getRow(env.DB, def, id);
        if (!existing) fail(`No ${def.singular} with id ${id}.`);
        const values = await save(env, args, existing);
        try {
          await updateRow(env.DB, def, id, values, undefined, ownerArg(args));
        } catch (e) {
          if (isUnique(e)) fail("That key/slug is already used.");
          throw e;
        }
        await audit(env.DB, ACTOR, "update", def.table, id);
        await afterContentWrite(env, def);
        return getRow(env.DB, def, id);
      },
    },
  ];
}

/** A project's owner must be an existing user (or null). */
async function checkOwner(env: Env, owner: unknown) {
  if (typeof owner === "number" && !(await findById(env.DB, owner))) fail(`No user with id ${owner}.`);
}

/** Decodes a base64 image argument, enforcing the same 5 MB limit as the admin upload. */
function decodeBase64Image(raw: string): Uint8Array {
  const b64 = raw.replace(/^data:[^,]*,/, "").replace(/\s+/g, "");
  if (b64.length > Math.ceil(MAX_UPLOAD_BYTES / 3) * 4) fail("Image is larger than 5 MB.");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) fail("base64 is not valid.");
  let bin: string;
  try {
    bin = atob(b64);
  } catch {
    return fail("base64 is not valid.");
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// ---------- Projects ----------

const projectProps: Record<string, Schema> = {
  slug: S("URL slug, used in /projects/<slug>", { pattern: "^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$" }),
  status: S("Project status", { enum: [...STATUSES] }),
  kind: S("client = shown under /projects; personal = shown on the About page", { enum: [...KINDS] }),
  progress: I(0, 100, "Progress in percent"),
  sort: I(0, 9999, "Sort order (lower first)"),
  published: B("Visible on the public site"),
  owner_user_id: { type: ["integer", "null"], minimum: 1, description: "Team member this project is attributed to (their user id), or null for none." },
  ...i18nProps("title", "Title", 160),
  ...i18nProps("summary", "Summary", 600),
  ...i18nProps("body", "Description; a blank line starts a new paragraph", 10000),
};
const PROJECT_COLS = Object.keys(projectProps);

const updateProps: Record<string, Schema> = {
  published_on: S("Date, YYYY-MM-DD", { pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
  published: B("Visible on the public site"),
  ...i18nProps("title", "Title", 160),
  ...i18nProps("body", "Text; a blank line starts a new paragraph", 10000),
};
const UPDATE_COLS = Object.keys(updateProps);

function pick(row: Record<string, unknown>, cols: string[]): Json {
  return Object.fromEntries(cols.map((c) => [c, row[c]]));
}

function mediaUrl(key: string | null | undefined) {
  return key ? `/media/${key}` : null;
}

async function projectDetail(env: Env, id: number) {
  const d = await getProjectById(env.DB, id);
  if (!d) fail(`No project with id ${id}.`);
  const p = d!.project;
  return {
    ...pick(p, ["id", ...PROJECT_COLS, "created_at", "updated_at"]),
    kind: kindOf(p),
    published: !!p.published,
    cover: p.cover_key ? { media_id: p.cover_media_id, url: mediaUrl(p.cover_key) } : null,
    gallery: d!.gallery.map((g) => ({ media_id: g.media_id, url: mediaUrl(g.key), alt_en: g.alt_en, alt_de: g.alt_de, alt_az: g.alt_az })),
    updates: d!.updates.map((u) => ({
      ...pick(u, ["id", ...UPDATE_COLS]),
      published: !!u.published,
      images: u.images.map((im) => ({ media_id: im.media_id, url: mediaUrl(im.key) })),
    })),
  };
}

const projectTools: Tool[] = [
  {
    name: "list_projects",
    description: "List all projects (published and drafts) with status, progress and titles.",
    inputSchema: obj({}),
    run: async (env) =>
      (await listProjects(env.DB, false)).map((p) => ({
        id: p.id, slug: p.slug, kind: kindOf(p), owner_user_id: p.owner_user_id ?? null, status: p.status, progress: p.progress, sort: p.sort, published: !!p.published,
        title_en: p.title_en, title_de: p.title_de, title_az: p.title_az, cover_url: mediaUrl(p.cover_key), updated_at: p.updated_at,
      })),
  },
  {
    name: "get_project",
    description: "Get one project with all texts, cover, gallery and timeline updates.",
    inputSchema: obj({ id: ID }, ["id"]),
    run: async (env, args) => projectDetail(env, intArg(args, "id")),
  },
  {
    name: "create_project",
    description: "Create a project. New projects are unpublished unless published=true.",
    inputSchema: obj(projectProps, ["slug", "title_en"]),
    write: true,
    run: async (env, args) => {
      await checkOwner(env, args.owner_user_id);
      const { input, errors } = parseProject(toForm({ status: "planned", kind: "client", progress: 0, sort: 0, published: false, ...args }));
      if (errors.length) fail(errors.join(" "));
      let id: number;
      try {
        id = await createProject(env.DB, input);
      } catch (e) {
        if (isUnique(e)) fail("That slug is already used.");
        throw e;
      }
      await audit(env.DB, ACTOR, "create", "projects", id!);
      return projectDetail(env, id!);
    },
  },
  {
    name: "update_project",
    description: "Update a project by id (status, progress, published, sort, slug, texts). Only the fields you pass change.",
    inputSchema: obj({ id: ID, ...projectProps }, ["id"]),
    write: true,
    run: async (env, args) => {
      const id = intArg(args, "id");
      const d = await getProjectById(env.DB, id);
      if (!d) fail(`No project with id ${id}.`);
      const current = { ...pick(d!.project, PROJECT_COLS), kind: kindOf(d!.project), published: !!d!.project.published };
      const merged: Json = { ...current, ...args };
      delete merged.id;
      await checkOwner(env, args.owner_user_id);
      const { input, errors } = parseProject(toForm(merged));
      if (errors.length) fail(errors.join(" "));
      try {
        await updateProject(env.DB, id, input);
      } catch (e) {
        if (isUnique(e)) fail("That slug is already used.");
        throw e;
      }
      await audit(env.DB, ACTOR, "update", "projects", id);
      return projectDetail(env, id);
    },
  },
  {
    name: "add_project_update",
    description: "Add a news-style timeline update to a project.",
    inputSchema: obj({ project_id: ID, ...updateProps }, ["project_id", "published_on", "title_en"]),
    write: true,
    run: async (env, args) => {
      const pid = intArg(args, "project_id");
      if (!(await getProjectById(env.DB, pid))) fail(`No project with id ${pid}.`);
      const fields: Json = { published: true, ...args };
      delete fields.project_id;
      const { input, errors } = parseUpdate(toForm(fields));
      if (errors.length) fail(errors.join(" "));
      const uid = await createUpdate(env.DB, pid, input);
      await audit(env.DB, ACTOR, "create", "project_updates", uid, `project ${pid}`);
      return projectDetail(env, pid);
    },
  },
  {
    name: "update_project_update",
    description: "Edit a timeline update of a project. Only the fields you pass change.",
    inputSchema: obj({ project_id: ID, update_id: ID, ...updateProps }, ["project_id", "update_id"]),
    write: true,
    run: async (env, args) => {
      const pid = intArg(args, "project_id");
      const uid = intArg(args, "update_id");
      const d = await getProjectById(env.DB, pid);
      const u = d?.updates.find((x) => x.id === uid);
      if (!u) fail(`No update ${uid} in project ${pid}.`);
      const merged: Json = { ...pick(u!, UPDATE_COLS), published: !!u!.published, ...args };
      delete merged.project_id;
      delete merged.update_id;
      const { input, errors } = parseUpdate(toForm(merged));
      if (errors.length) fail(errors.join(" "));
      await editUpdate(env.DB, pid, uid, input);
      await audit(env.DB, ACTOR, "update", "project_updates", uid, `project ${pid}`);
      return projectDetail(env, pid);
    },
  },
  {
    name: "upload_project_image",
    description:
      "Upload an image (JPEG, PNG, WebP, GIF or AVIF, max 5 MB, base64) to a project's gallery, to a timeline update, " +
      "or as the cover when the project has none yet. Replacing an existing cover is not possible here (it would delete the old image); use /admin for that.",
    inputSchema: obj(
      {
        project_id: ID,
        target: S("Where the image goes", { enum: ["gallery", "cover", "update"] }),
        update_id: { ...ID, description: "Required when target is 'update'" },
        base64: S("The image file, base64-encoded (no data: prefix)"),
        content_type: S("Optional; the type is detected from the file's bytes anyway"),
        replace: B("Only for target 'cover': swap the current cover for this image. The old image is kept in the media library, not deleted."),
        ...i18nProps("alt", "Image description (alt text)", 200),
      },
      ["project_id", "target", "base64"],
    ),
    write: true,
    run: async (env, args) => {
      const pid = intArg(args, "project_id");
      const d = await getProjectById(env.DB, pid);
      if (!d) fail(`No project with id ${pid}.`);
      const target = args.target as string;
      let uid = 0;
      if (target === "update") {
        uid = intArg(args, "update_id");
        if (!d!.updates.some((u) => u.id === uid)) fail(`No update ${uid} in project ${pid}.`);
      }
      if (target === "cover" && d!.project.cover_media_id && args.replace !== true) fail("This project already has a cover. Pass replace=true to swap it (the old image stays in the media library).");

      const bytes = decodeBase64Image(args.base64 as string);
      const alt = {
        en: String(args.alt_en ?? "").trim().slice(0, 200),
        de: String(args.alt_de ?? "").trim().slice(0, 200),
        az: String(args.alt_az ?? "").trim().slice(0, 200),
      };
      // Same path as the admin upload: size limit, magic-byte type detection, random R2 key.
      const r = await uploadImage(env, new File([bytes], "upload"), alt, 0);
      if (!r.ok) fail(r.error);
      const media = (r as { ok: true; media: { id: number; key: string } }).media;
      if (target === "cover") await setCover(env.DB, pid, media.id);
      else if (target === "update") await addUpdateImage(env.DB, uid, media.id);
      else await addGalleryImage(env.DB, pid, media.id);
      await audit(env.DB, ACTOR, `upload.${target}`, "projects", pid, media.key);
      return { media_id: media.id, url: mediaUrl(media.key), target, project_id: pid };
    },
  },
];

/** Alt text for one image: only the languages passed change, the rest keep the current value. */
function mergeAlt(args: Json, current: { en?: unknown; de?: unknown; az?: unknown }) {
  const pick1 = (lang: "en" | "de" | "az") =>
    args[`alt_${lang}`] !== undefined ? String(args[`alt_${lang}`]).trim().slice(0, 200) : String(current[lang] ?? "");
  return { en: pick1("en"), de: pick1("de"), az: pick1("az") };
}

const projectImageTools: Tool[] = [
  {
    name: "update_project_image_alt",
    description: "Change the alt text of an image in a project (cover, gallery or timeline update image). Only the languages you pass change.",
    inputSchema: obj({ project_id: ID, media_id: ID, ...i18nProps("alt", "Image description (alt text)", 200) }, ["project_id", "media_id"]),
    write: true,
    run: async (env, args) => {
      const pid = intArg(args, "project_id");
      const mid = intArg(args, "media_id");
      const d = await getProjectById(env.DB, pid);
      if (!d) fail(`No project with id ${pid}.`);
      if (!(await mediaBelongsToProject(env.DB, pid, mid))) fail(`Image ${mid} is not in project ${pid}.`);
      const cover = d!.project.cover_media_id === mid;
      const cur = cover
        ? { en: d!.project.cover_alt_en, de: d!.project.cover_alt_de, az: d!.project.cover_alt_az }
        : (() => {
            const g = d!.gallery.find((x) => x.media_id === mid);
            return { en: g?.alt_en, de: g?.alt_de, az: g?.alt_az };
          })();
      await updateAlt(env.DB, mid, mergeAlt(args, cur));
      await audit(env.DB, ACTOR, "update.image_alt", "projects", pid, `media ${mid}`);
      return projectDetail(env, pid);
    },
  },
];

// ---------- Blog posts (src/blog/) ----------

const POST_TEXT_COLS = ["title", "excerpt", "body", "meta_description"].flatMap((f) => LANGS.map((l) => `${f}_${l}`));

const postProps: Record<string, Schema> = {
  slug: S("URL slug, used in /blog/<slug>, the same in every language", { pattern: "^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$" }),
  published: B("Visible on the public site"),
  published_at: S("Date shown on the post, YYYY-MM-DD (used for sorting)", { pattern: "^\\d{4}-\\d{2}-\\d{2}$" }),
  ...i18nProps("title", "Title", 160),
  ...i18nProps("excerpt", "Short excerpt for the blog index card", 300),
  ...i18nProps("body", "Article text; a blank line starts a new paragraph", 20000),
  ...i18nProps("meta_description", "Meta description for search results, about 155 characters", 200),
};

async function requirePost(env: Env, id: number): Promise<Post> {
  const p = await getPostById(env.DB, id);
  if (!p) fail(`No blog post with id ${id}.`);
  return p!;
}

function postDetail(p: Post) {
  const row = p as unknown as Json;
  return {
    ...pick(row, ["id", "slug", "published_at", "created_at", "updated_at", ...POST_TEXT_COLS]),
    published: !!p.published,
    cover: p.cover_media_id
      ? { media_id: p.cover_media_id, url: mediaUrl(p.cover_key), alt_en: p.cover_alt_en ?? "", alt_de: p.cover_alt_de ?? "", alt_az: p.cover_alt_az ?? "" }
      : null,
  };
}

const blogTools: Tool[] = [
  {
    name: "list_posts",
    description: "List all blog posts (published and drafts) with dates, status and titles.",
    inputSchema: obj({}),
    run: async (env) =>
      (await listAllPosts(env.DB)).map((p) => ({
        id: p.id, slug: p.slug, published: !!p.published, published_at: p.published_at,
        title_en: p.title_en, title_de: p.title_de, title_az: p.title_az, cover_url: mediaUrl(p.cover_key), updated_at: p.updated_at,
      })),
  },
  {
    name: "get_post",
    description: "Get one blog post with all texts (EN/DE/AZ) and its cover.",
    inputSchema: obj({ id: ID }, ["id"]),
    run: async (env, args) => postDetail(await requirePost(env, intArg(args, "id"))),
  },
  {
    name: "create_post",
    description: "Create a blog post. New posts are unpublished unless published=true. published_at defaults to today. Add the cover afterwards with upload_post_cover.",
    inputSchema: obj(postProps, ["slug", "title_en", "body_en"]),
    write: true,
    run: async (env, args) => {
      const today = new Date().toISOString().slice(0, 10);
      const { input, errors } = parsePost(toForm({ published: false, published_at: today, ...args }));
      if (errors.length) fail(errors.join(" "));
      let id: number;
      try {
        id = await createPost(env.DB, input);
      } catch (e) {
        if (isUnique(e)) fail("That slug is already used.");
        throw e;
      }
      await audit(env.DB, ACTOR, "create", "posts", id);
      return postDetail(await requirePost(env, id));
    },
  },
  {
    name: "update_post",
    description: "Update a blog post by id. Only the fields you pass change. The cover is changed with upload_post_cover.",
    inputSchema: obj({ id: ID, ...postProps }, ["id"]),
    write: true,
    run: async (env, args) => {
      const id = intArg(args, "id");
      const current = await requirePost(env, id);
      const merged: Json = {
        slug: current.slug,
        published: !!current.published,
        published_at: current.published_at,
        ...pick(current as unknown as Json, POST_TEXT_COLS),
        ...args,
      };
      delete merged.id;
      const { input, errors } = parsePost(toForm(merged));
      if (errors.length) fail(errors.join(" "));
      try {
        await updatePost(env.DB, id, input);
      } catch (e) {
        if (isUnique(e)) fail("That slug is already used.");
        throw e;
      }
      await audit(env.DB, ACTOR, "update", "posts", id);
      return postDetail(await requirePost(env, id));
    },
  },
  {
    name: "upload_post_cover",
    description:
      "Set a blog post's cover image (JPEG, PNG, WebP, GIF or AVIF, max 5 MB, base64). It is the blog-index thumbnail and the social-share picture. " +
      "Fails when the post already has a cover: replacing it would delete the old image, so that is done in /admin.",
    inputSchema: obj(
      {
        post_id: ID,
        base64: S("The image file, base64-encoded (no data: prefix)"),
        replace: B("Replace the current cover. The old image stays in the media library, not deleted."),
        ...i18nProps("alt", "Image description (alt text)", 200),
      },
      ["post_id", "base64"],
    ),
    write: true,
    run: async (env, args) => {
      const id = intArg(args, "post_id");
      const current = await requirePost(env, id);
      if (current.cover_media_id && args.replace !== true) fail("This post already has a cover. Pass replace=true to swap it (the old image stays in the media library).");
      const bytes = decodeBase64Image(args.base64 as string);
      const alt = {
        en: String(args.alt_en ?? "").trim().slice(0, 200),
        de: String(args.alt_de ?? "").trim().slice(0, 200),
        az: String(args.alt_az ?? "").trim().slice(0, 200),
      };
      const r = await uploadImage(env, new File([bytes], "upload"), alt, 0);
      if (!r.ok) fail(r.error);
      const media = (r as { ok: true; media: { id: number; key: string } }).media;
      await setPostCover(env.DB, id, media.id);
      await audit(env.DB, ACTOR, "upload.cover", "posts", id, media.key);
      return { media_id: media.id, url: mediaUrl(media.key), post_id: id };
    },
  },
  {
    name: "update_post_cover_alt",
    description: "Change the alt text of a blog post's cover image. Only the languages you pass change.",
    inputSchema: obj({ post_id: ID, ...i18nProps("alt", "Image description (alt text)", 200) }, ["post_id"]),
    write: true,
    run: async (env, args) => {
      const id = intArg(args, "post_id");
      const current = await requirePost(env, id);
      if (!current.cover_media_id) fail(`Post ${id} has no cover image.`);
      await updateAlt(env.DB, current.cover_media_id!, mergeAlt(args, { en: current.cover_alt_en, de: current.cover_alt_de, az: current.cover_alt_az }));
      await audit(env.DB, ACTOR, "update.image_alt", "posts", id, `media ${current.cover_media_id}`);
      return postDetail(await requirePost(env, id));
    },
  },
];

// ---------- Team profiles (/admin/my/profile, Team page) ----------

const TEAM_TEXT_COLS = ["role", "bio", "focus", "project_note"].flatMap((f) => LANGS.map((l) => `${f}_${l}`));

const teamProps: Record<string, Schema> = {
  ...i18nProps("role", "Role, e.g. Founder · Python/Django developer", 60),
  ...i18nProps("bio", "Short bio, 2–3 sentences, first person. Only true things", 300),
  ...i18nProps("focus", "Focus areas, one per line, up to 3", 200),
  ...i18nProps("project_note", "One real project, one sentence (optional)", 200),
  contact_email: S("Contact email, shown only inside the member's own profile detail", { maxLength: 150 }),
};

/** Only team members (role "member") have a profile. */
async function requireMember(env: Env, uid: number) {
  const u = await findById(env.DB, uid);
  if (!u || u.role !== "member") fail(`User ${uid} is not a team member.`);
  return u!;
}

async function teamProfileDetail(env: Env, uid: number) {
  const u = await requireMember(env, uid);
  await ensureProfile(env.DB, uid);
  const p = (await getProfileByUserId(env.DB, uid)) as TeamMember;
  return {
    user_id: uid,
    username: u.username,
    display_name: u.display_name,
    published: !!p.published,
    contact_email: p.contact_email,
    avatar_url: mediaUrl(p.avatar_key),
    ...pick(p as unknown as Json, TEAM_TEXT_COLS),
  };
}

const teamTools: Tool[] = [
  {
    name: "get_team_profile",
    description: "Get a team member's profile (role, bio, focus, project note in EN/DE/AZ, contact email, published flag).",
    inputSchema: obj({ user_id: ID }, ["user_id"]),
    run: async (env, args) => teamProfileDetail(env, intArg(args, "user_id")),
  },
  {
    name: "update_team_profile",
    description: "Update a team member's profile texts. Only the fields you pass change. Does not change whether the profile is published (use set_team_profile_published).",
    inputSchema: obj({ user_id: ID, ...teamProps }, ["user_id"]),
    write: true,
    run: async (env, args) => {
      const uid = intArg(args, "user_id");
      await requireMember(env, uid);
      await ensureProfile(env.DB, uid);
      const current = (await getProfileByUserId(env.DB, uid)) as TeamMember;
      const merged: Json = { ...pick(current as unknown as Json, [...TEAM_TEXT_COLS, "contact_email"]), ...args };
      delete merged.user_id;
      await updateProfileText(env.DB, uid, parseProfileForm(toForm(merged)));
      await audit(env.DB, ACTOR, "update", "team_profiles", uid);
      invalidateContent();
      return teamProfileDetail(env, uid);
    },
  },
  {
    name: "set_team_profile_published",
    description: "Show or hide a team member's profile on the public Team page. Hide it again if the profile is incomplete or wrong.",
    inputSchema: obj({ user_id: ID, published: B("true = show on the Team page") }, ["user_id", "published"]),
    write: true,
    run: async (env, args) => {
      const uid = intArg(args, "user_id");
      await requireMember(env, uid);
      const published = args.published === true;
      await setPublished(env.DB, uid, published);
      await audit(env.DB, ACTOR, published ? "team.publish" : "team.unpublish", "team_profiles", uid);
      invalidateContent();
      return teamProfileDetail(env, uid);
    },
  },
];

// ---------- Leads, users, audit ----------

const otherTools: Tool[] = [
  {
    name: "list_leads",
    description: "List contact-form leads, newest first.",
    inputSchema: obj({
      status: S("Which leads", { enum: ["open", "handled", "all"] }),
      limit: I(1, 100, "Default 50"),
      offset: I(0, 100000, "For paging"),
    }),
    run: async (env, args) => {
      const status = (args.status as LeadFilter) || "open";
      const limit = args.limit === undefined ? 50 : intArg(args, "limit", 1, 100);
      const offset = args.offset === undefined ? 0 : intArg(args, "offset", 0, 100000);
      return (await listLeads(env.DB, status, limit, offset)).map((l) => ({ ...l, handled: !!l.handled }));
    },
  },
  {
    name: "mark_lead_handled",
    description: "Mark a lead as handled (or open again with handled=false).",
    inputSchema: obj({ id: ID, handled: B("Default true") }, ["id"]),
    write: true,
    run: async (env, args) => {
      const id = intArg(args, "id");
      const handled = args.handled !== false;
      const exists = await env.DB.prepare("SELECT id FROM leads WHERE id = ?").bind(id).first();
      if (!exists) fail(`No lead with id ${id}.`);
      await setHandled(env.DB, id, handled, "mcp");
      await audit(env.DB, ACTOR, handled ? "lead.handled" : "lead.reopened", "leads", id);
      return { id, handled };
    },
  },
  {
    name: "list_users",
    description: "List admin users (read-only; no password hashes, salts or 2FA secrets).",
    inputSchema: obj({}),
    run: async (env) =>
      (await listUsers(env.DB)).map((u) => ({
        id: u.id, username: u.username, display_name: u.display_name, role: u.role, active: !!u.active,
        locked: !!(u.locked_until && u.locked_until > Date.now()), totp_enabled: !!u.totp_enabled,
        last_login_at: u.last_login_at, created_at: u.created_at,
      })),
  },
  {
    name: "read_audit_log",
    description: "Read the latest audit log entries (admin and MCP actions), newest first.",
    inputSchema: obj({ limit: I(1, 200, "Default 50") }),
    run: async (env, args) => listAudit(env.DB, args.limit === undefined ? 50 : intArg(args, "limit", 1, 200), 0, { adminOnly: true }),
  },
];

const aboutProps = Object.assign({}, ...ABOUT_FIELDS.map(fieldSchema)) as Record<string, Schema>;

const aboutTools: Tool[] = [
  {
    name: "get_about",
    description: "Get the About/Founder page and homepage teaser texts (EN/DE/AZ). Lists (chips_*, how_*) are one item per line.",
    inputSchema: obj({}),
    run: async (env) => {
      const row = await readAboutRow(env.DB);
      return { source: row ? "database" : "built-in (migration 0004 not applied yet)", ...aboutFormValues(row) };
    },
  },
  {
    name: "update_about",
    description: "Update About/Founder texts. Only the fields you pass change. meta_description_*: about 155 characters, max 200.",
    inputSchema: obj(aboutProps),
    write: true,
    run: async (env, args) => {
      if (!Object.keys(args).length) fail("Pass at least one field.");
      const row = await readAboutRow(env.DB);
      const { values, errors } = parseForm(ABOUT_DEF, toForm({ ...aboutFormValues(row), ...args }));
      errors.push(...aboutLinkErrors(values));
      if (errors.length) fail(errors.join(" "));
      try {
        await saveAboutRow(env.DB, values);
      } catch (e) {
        if (/no such table: about_content/.test(String(e))) fail("The about_content table doesn't exist yet (migration 0004).");
        throw e;
      }
      await audit(env.DB, ACTOR, "update", "about_content", 1);
      invalidateContent();
      return { source: "database", ...aboutFormValues(await readAboutRow(env.DB)) };
    },
  },
];

const TOOLS: Tool[] = [...projectTools, ...projectImageTools, ...RESOURCES.flatMap(resourceTools), ...aboutTools, ...blogTools, ...teamTools, ...otherTools];
const TOOL_MAP = new Map(TOOLS.map((t) => [t.name, t]));

async function callTool(env: Env, name: string, args: Json): Promise<ToolResult> {
  const tool = TOOL_MAP.get(name)!;
  try {
    checkUnknown(args, tool.inputSchema);
    typeCheck(args, tool.inputSchema);
    for (const r of (tool.inputSchema.required as string[]) || []) if (args[r] === undefined || args[r] === null || args[r] === "") fail(`${r} is required.`);
    return { data: await tool.run(env, args) };
  } catch (e) {
    if (e instanceof ToolError) return { error: e.message };
    console.error("MCP tool error", name, e);
    return { error: "Internal error." };
  }
}

// ---------- JSON-RPC over HTTP ----------

const rpcResult = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

export const mcp = new Hono<AppEnv>();

mcp.use("*", async (c, next) => {
  // Off unless the owner sets the MCP_TOKEN secret.
  if (!c.env.MCP_TOKEN) return c.text("Not found", 404);
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Robots-Tag", "noindex, nofollow");
});

async function authorized(c: Context<AppEnv>): Promise<boolean> {
  const h = c.req.header("Authorization") || "";
  const m = /^Bearer\s+(\S{1,512})$/.exec(h);
  if (!m) return false;
  // Either the static owner token (Claude Code / scripts) or an OAuth access token (Claude Desktop).
  if (await safeEqual(m[1], c.env.MCP_TOKEN!)) return true;
  return isAccessToken(c.env.MCP_TOKEN!, m[1]);
}

mcp.on(["GET", "DELETE", "PUT", "PATCH"], "/", (c) => {
  c.header("Allow", "POST");
  return c.text("Method not allowed", 405);
});

mcp.post("/", async (c) => {
  // Browsers always send Origin; MCP clients don't. Refusing foreign origins blocks
  // DNS-rebinding and cross-site use (there are no CORS headers either).
  const origin = c.req.header("Origin");
  if (origin && origin !== new URL(c.req.url).origin) return c.json(rpcError(null, -32000, "Forbidden origin"), 403);

  if ((await hit(c.env.DB, "mcp", clientIp(c.req.raw), RATE_WINDOW_MS)) > RATE_LIMIT) {
    c.header("Retry-After", "60");
    return c.json(rpcError(null, -32000, "Rate limited"), 429);
  }
  if (!(await authorized(c))) {
    const meta = `${new URL(c.req.url).origin}/.well-known/oauth-protected-resource`;
    c.header("WWW-Authenticate", `Bearer realm="brightloop-mcp", resource_metadata="${meta}"`);
    return c.json(rpcError(null, -32001, "Unauthorized"), 401);
  }

  if (Number(c.req.header("Content-Length") || "0") > MAX_BODY_BYTES) return c.json(rpcError(null, -32600, "Request too large"), 413);
  const text = await c.req.text();
  if (text.length > MAX_BODY_BYTES) return c.json(rpcError(null, -32600, "Request too large"), 413);
  let msg: Json;
  try {
    msg = JSON.parse(text);
  } catch {
    return c.json(rpcError(null, -32700, "Parse error"), 400);
  }
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return c.json(rpcError(null, -32600, "Invalid request (batches are not supported)"), 400);
  }

  const id = msg.id;
  const params = (msg.params && typeof msg.params === "object" ? msg.params : {}) as Json;

  // Notifications (no id) get no JSON-RPC response.
  if (id === undefined) return c.body(null, 202);

  switch (msg.method) {
    case "initialize": {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return c.json(rpcResult(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[1],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "brightloop", version: "1.0.0" },
        instructions:
          "Manage the BrightLoop website content (projects, blog posts, team profiles, services, prices, FAQ, chat quick answers, leads). " +
          "Texts have _en, _de and _az variants. Create and update only: nothing can be deleted through this server. " +
          "Public pages are cached for about a minute after a change.",
      }));
    }
    case "ping":
      return c.json(rpcResult(id, {}));
    case "tools/list":
      return c.json(rpcResult(id, {
        tools: TOOLS.map((t) => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: { readOnlyHint: !t.write, destructiveHint: false, idempotentHint: false, openWorldHint: false },
        })),
      }));
    case "tools/call": {
      const name = params.name;
      if (typeof name !== "string" || !TOOL_MAP.has(name)) return c.json(rpcError(id, -32602, `Unknown tool: ${String(name)}`));
      const args = (params.arguments ?? {}) as Json;
      if (typeof args !== "object" || Array.isArray(args)) return c.json(rpcError(id, -32602, "arguments must be an object"));
      const r = await callTool(c.env, name, args);
      if ("error" in r) return c.json(rpcResult(id, { content: [{ type: "text", text: r.error }], isError: true }));
      return c.json(rpcResult(id, { content: [{ type: "text", text: JSON.stringify(r.data, null, 2) }], isError: false }));
    }
    default:
      return c.json(rpcError(id, -32601, `Method not found: ${msg.method}`));
  }
});
