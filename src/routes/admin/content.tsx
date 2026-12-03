/** @jsxImportSource hono/jsx */
// Admin content management: dashboard, simple resources, projects with images and updates.
import { saveServiceLinks, serviceLinksField } from "../../customer/admin/links";
import { Hono, type Context } from "hono";
import type { AppEnv } from "../../env";
import { LANGS } from "../../i18n/strings";
import { bool, int, isDate, isSlug, oneLine, str } from "../../lib/validate";
import { audit } from "../../models/audit";
import { clearChatCache } from "../../models/chat";
import { invalidateContent } from "../../models/content";
import { openLeadCount } from "../../models/leads";
import { deleteMedia, updateAlt, uploadImage } from "../../models/media";
import {
  STATUSES, kindOf, type Kind, addGalleryImage, addUpdateImage, createProject, createUpdate, editUpdate, getProjectById, listProjects,
  mediaBelongsToProject, projectMediaIds, setCover, updateBelongs, updateMediaIds, updateProject, type ImageRef,
  type ProjectInput, type Status, type UpdateInput,
} from "../../models/projects";
import {
  RESOURCES, deleteRow, getRow, insertRow, listRows, parseForm, updateRow, type ResourceDef,
} from "../../models/resource";
import { listUsers, type AdminUser } from "../../models/users";
import { listAllPosts } from "../../blog/model";
import { Csrf, DeleteButton, FieldRow, I18nInputs, Notice, OwnerSelect, ResourceForm } from "../../views/admin";
import { adminPage, back, formOf } from "./auth";
import { ABOUT_FIELDS, aboutFormValues, aboutLinkErrors, readAboutRow, saveAboutRow } from "../../models/about";

export const content = new Hono<AppEnv>();

const idParam = (c: Context<AppEnv>, name = "id") => int(c.req.param(name), 1, Number.MAX_SAFE_INTEGER, 0);
const isUnique = (e: unknown) => String(e).includes("UNIQUE");

async function contentChanged(c: Context<AppEnv>, def?: ResourceDef) {
  invalidateContent();
  if (!def || def.affectsChat) await clearChatCache(c.env.DB);
}

// ---------- Dashboard ----------

content.get("/", async (c) => {
  const user = c.get("user");
  const [projects, posts, leads] = await Promise.all([
    listProjects(c.env.DB, false),
    listAllPosts(c.env.DB),
    user.role === "superadmin" ? openLeadCount(c.env.DB) : Promise.resolve(null),
  ]);
  return adminPage(c, "Dashboard", "/admin", (
    <>
      <div class="stat-grid">
        <a href="/admin/projects" class="glass-card stat-card"><span class="stat-num">{projects.length}</span><span>Projects</span></a>
        <a href="/admin/blog" class="glass-card stat-card"><span class="stat-num">{posts.length}</span><span>Blog posts</span></a>
        {leads != null ? <a href="/admin/leads" class="glass-card stat-card"><span class="stat-num">{leads}</span><span>Open leads</span></a> : null}
        {RESOURCES.map((r) => <a href={`/admin/${r.key}`} class="glass-card stat-card"><span class="stat-icon">→</span><span>{r.title}</span></a>)}
      </div>
      <p class="admin-hint">Public pages are cached for about a minute, so edits can take up to 60 seconds to appear on the site.</p>
      {!user.totp_enabled ? <p class="admin-hint">Tip: turn on two-factor authentication in <a href="/admin/account">My account</a>.</p> : null}
    </>
  ));
});

// ---------- Simple resources (services, prices, FAQ, quick answers) ----------

// One set of routes per resource (no regex alternation in route params).
for (const def of RESOURCES) registerResource(def);

function registerResource(def: ResourceDef) {
  const RES = `/${def.key}`;

  content.get(RES, async (c) => {
    const rows = await listRows(c.env.DB, def);
    return adminPage(c, def.title, `/admin/${def.key}`, (
      <>
        <Notice msg={c.req.query("msg")} />
        <p><a href={`/admin/${def.key}/new`} class="btn btn-primary btn-sm">Add {def.singular}</a></p>
        <table class="admin-table">
          <thead><tr><th>Order</th><th>Name</th><th>Visible</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr>
                <td>{String(r.sort)}</td>
                <td><a href={`/admin/${def.key}/${r.id}`}>{def.listTitle(r)}</a></td>
                <td>{r.active ? "yes" : "no"}</td>
                <td class="row-actions"><a href={`/admin/${def.key}/${r.id}`} class="btn btn-glass btn-sm">Edit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    ));
  });

  /** Parses the owner dropdown's submitted value for ownable resources; undefined when not ownable. */
  function ownerFromForm(form: FormData): number | null | undefined {
    if (!def.ownable) return undefined;
    const raw = form.get("owner_user_id");
    return typeof raw === "string" && raw.trim() !== "" ? int(raw, 1, Number.MAX_SAFE_INTEGER, 0) : null;
  }

  content.get(`${RES}/new`, async (c) => {
    const users = def.ownable ? await listUsers(c.env.DB) : undefined;
    const extra = def.key === "prices" ? await serviceLinksField(c.env) : undefined;
    return adminPage(c, `New ${def.singular}`, `/admin/${def.key}`, <ResourceForm def={def} row={{ active: 1, sort: 0 }} action={`/admin/${def.key}`} csrf={c.get("session").csrf} users={users} extra={extra} />);
  });

  content.post(RES, async (c) => {
    const form = await formOf(c);
    const { values, errors } = parseForm(def, form);
    const setOwnerUserId = ownerFromForm(form);
    const users = def.ownable ? await listUsers(c.env.DB) : undefined;
    const again = (errs: string[]) =>
      adminPage(c, `New ${def.singular}`, `/admin/${def.key}`, <><Notice error={errs} /><ResourceForm def={def} row={{ ...values, owner_user_id: setOwnerUserId }} action={`/admin/${def.key}`} csrf={c.get("session").csrf} users={users} /></>, 400);
    if (errors.length) return again(errors);
    try {
      const id = await insertRow(c.env.DB, def, values, undefined, setOwnerUserId);
      if (def.key === "prices") await saveServiceLinks(c.env, id, form);
      await audit(c.env.DB, c.get("user"), "create", def.table, id);
    } catch (e) {
      if (isUnique(e)) return again(["That key/slug is already used."]);
      throw e;
    }
    await contentChanged(c, def);
    return back(c, `/admin/${def.key}`, "created");
  });

  content.get(`${RES}/:id{[0-9]+}`, async (c) => {
    const id = idParam(c);
    const row = await getRow(c.env.DB, def, id);
    if (!row) return c.notFound();
    const csrf = c.get("session").csrf;
    const users = def.ownable ? await listUsers(c.env.DB) : undefined;
    const extra = def.key === "prices" ? await serviceLinksField(c.env, id) : undefined;
    return adminPage(c, `Edit ${def.singular}`, `/admin/${def.key}`, (
      <>
        <Notice msg={c.req.query("msg")} />
        <ResourceForm def={def} row={row} action={`/admin/${def.key}/${id}`} csrf={csrf} users={users} extra={extra} />
        <div class="danger-zone"><DeleteButton action={`/admin/${def.key}/${id}/delete`} csrf={csrf} /></div>
      </>
    ));
  });

  content.post(`${RES}/:id{[0-9]+}`, async (c) => {
    const id = idParam(c);
    if (!(await getRow(c.env.DB, def, id))) return c.notFound();
    const form = await formOf(c);
    const { values, errors } = parseForm(def, form);
    const setOwnerUserId = ownerFromForm(form);
    const users = def.ownable ? await listUsers(c.env.DB) : undefined;
    const again = (errs: string[]) =>
      adminPage(c, `Edit ${def.singular}`, `/admin/${def.key}`, <><Notice error={errs} /><ResourceForm def={def} row={{ ...values, owner_user_id: setOwnerUserId }} action={`/admin/${def.key}/${id}`} csrf={c.get("session").csrf} users={users} /></>, 400);
    if (errors.length) return again(errors);
    try {
      await updateRow(c.env.DB, def, id, values, undefined, setOwnerUserId);
      if (def.key === "prices") await saveServiceLinks(c.env, id, form);
    } catch (e) {
      if (isUnique(e)) return again(["That key/slug is already used."]);
      throw e;
    }
    await audit(c.env.DB, c.get("user"), "update", def.table, id);
    await contentChanged(c, def);
    return back(c, `/admin/${def.key}/${id}`, "saved");
  });

  content.post(`${RES}/:id{[0-9]+}/delete`, async (c) => {
    const id = idParam(c);
    await deleteRow(c.env.DB, def, id);
    await audit(c.env.DB, c.get("user"), "delete", def.table, id);
    await contentChanged(c, def);
    return back(c, `/admin/${def.key}`, "deleted");
  });

}

// ---------- About/Founder page copy (single row) ----------

export const ABOUT_DEF = { key: "about", table: "about_content", title: "About page", singular: "about page", fields: ABOUT_FIELDS, listTitle: () => "" } as unknown as ResourceDef;

function AboutForm({ row, csrf }: { row: Record<string, unknown>; csrf: string }) {
  return (
    <form method="post" action="/admin/about" class="glass-card admin-form">
      <Csrf token={csrf} />
      {ABOUT_FIELDS.map((f) => <FieldRow f={f} row={row} />)}
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save</button></div>
    </form>
  );
}

content.get("/about", async (c) => {
  const row = await readAboutRow(c.env.DB);
  return adminPage(c, "About page", "/admin/about", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p class="admin-hint">Texts of the About/Founder page and the homepage teaser. Lists (chips, “How I work”) take one item per line. Empty DE/AZ fields fall back to EN.</p>
      {row ? null : <p class="admin-hint">Showing the built-in texts. Saving needs migration 0004 (<code>about_content</code> table) on the database.</p>}
      <AboutForm row={aboutFormValues(row)} csrf={c.get("session").csrf} />
    </>
  ));
});

content.post("/about", async (c) => {
  const { values, errors } = parseForm(ABOUT_DEF, await formOf(c));
  errors.push(...aboutLinkErrors(values));
  if (errors.length) return adminPage(c, "About page", "/admin/about", <><Notice error={errors} /><AboutForm row={values} csrf={c.get("session").csrf} /></>, 400);
  try {
    await saveAboutRow(c.env.DB, values);
  } catch (e) {
    if (/no such table: about_content/.test(String(e))) {
      return adminPage(c, "About page", "/admin/about", <><Notice error="The about_content table doesn't exist yet. Apply migration 0004 first." /><AboutForm row={values} csrf={c.get("session").csrf} /></>, 503);
    }
    throw e;
  }
  await audit(c.env.DB, c.get("user"), "update", "about_content", 1);
  invalidateContent();
  return back(c, "/admin/about", "saved");
});

// ---------- Projects ----------

export function parseProject(form: FormData): { input: ProjectInput; errors: string[] } {
  const errors: string[] = [];
  const slug = oneLine(form.get("slug"), 64).toLowerCase();
  if (!isSlug(slug)) errors.push("URL slug: use lowercase letters, digits and dashes.");
  const statusRaw = oneLine(form.get("status"), 20);
  const status = (STATUSES as readonly string[]).includes(statusRaw) ? (statusRaw as Status) : "planned";
  const kind: Kind = form.get("kind") === "personal" ? "personal" : "client";
  const text: Record<string, string> = {};
  for (const l of LANGS) {
    text[`title_${l}`] = oneLine(form.get(`title_${l}`), 160);
    text[`summary_${l}`] = str(form.get(`summary_${l}`), 600);
    text[`body_${l}`] = str(form.get(`body_${l}`), 10000);
  }
  if (!text.title_en) errors.push("Title (EN) is required.");
  const ownerRaw = form.get("owner_user_id");
  const ownerUserId = typeof ownerRaw === "string" && ownerRaw.trim() !== "" ? int(ownerRaw, 1, Number.MAX_SAFE_INTEGER, 0) : null;
  return {
    input: {
      slug, status, progress: int(form.get("progress"), 0, 100, 0), sort: int(form.get("sort"), 0, 9999, 0),
      published: bool(form.get("published")) ? 1 : 0, kind, text, ownerUserId,
    },
    errors,
  };
}

function ProjectForm({ row, action, csrf, users }: { row: Record<string, unknown>; action: string; csrf: string; users: AdminUser[] }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      <FieldRow f={{ name: "slug", label: "URL slug", type: "slug", required: true, help: "Used in /projects/<slug>." }} row={row} />
      <label class="field">
        <span>Status</span>
        <select name="status">
          {STATUSES.map((s) => <option value={s} selected={row.status === s}>{s.replace("_", " ")}</option>)}
        </select>
      </label>
      <label class="field">
        <span>Project type</span>
        <select name="kind">
          <option value="client" selected={kindOf(row) === "client"}>Client (shown under /projects)</option>
          <option value="personal" selected={kindOf(row) === "personal"}>Personal (shown on the About page)</option>
        </select>
      </label>
      <FieldRow f={{ name: "progress", label: "Progress %", type: "number", min: 0, max: 100 }} row={row} />
      <FieldRow f={{ name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 }} row={row} />
      <FieldRow f={{ name: "published", label: "Published on the site", type: "checkbox" }} row={row} />
      <OwnerSelect users={users} value={row.owner_user_id} />
      <I18nInputs name="title" label="Title *" row={row} max={160} />
      <I18nInputs name="summary" label="Summary" row={row} textarea rows={2} max={600} />
      <I18nInputs name="body" label="Description (blank line = new paragraph)" row={row} textarea rows={6} max={10000} />
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save</button></div>
    </form>
  );
}

function UploadForm({ action, csrf, label }: { action: string; csrf: string; label: string }) {
  return (
    <form method="post" action={action} enctype="multipart/form-data" class="glass-card admin-form upload-form">
      <Csrf token={csrf} />
      <label class="field"><span>{label} (JPEG, PNG, WebP, GIF or AVIF, max 5 MB)</span><input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" required /></label>
      <I18nInputs name="alt" label="Image description (alt text)" row={{}} max={200} />
      <button type="submit" class="btn btn-primary btn-sm">Upload</button>
    </form>
  );
}

function Thumb({ img, projectId, csrf }: { img: { media_id: number; key: string } & Record<string, unknown>; projectId: number; csrf: string }) {
  return (
    <div class="thumb">
      <img src={`/media/${img.key}`} alt="" loading="lazy" />
      <details>
        <summary>Edit description</summary>
        <form method="post" action={`/admin/projects/${projectId}/media/${img.media_id}/alt`} class="admin-form">
          <Csrf token={csrf} />
          <I18nInputs name="alt" label="Alt text" row={img} max={200} />
          <button type="submit" class="btn btn-glass btn-sm">Save</button>
        </form>
      </details>
      <DeleteButton action={`/admin/projects/${projectId}/media/${img.media_id}/delete`} csrf={csrf} label="Remove" confirm="Remove this image?" />
    </div>
  );
}

function altOf(form: FormData) {
  return { en: oneLine(form.get("alt_en"), 200), de: oneLine(form.get("alt_de"), 200), az: oneLine(form.get("alt_az"), 200) };
}

content.get("/projects", async (c) => {
  const projects = await listProjects(c.env.DB, false);
  return adminPage(c, "Projects", "/admin/projects", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p><a href="/admin/projects/new" class="btn btn-primary btn-sm">Add project</a></p>
      {projects.length === 0 ? <p class="admin-hint">No projects yet.</p> : (
        <table class="admin-table">
          <thead><tr><th>Order</th><th>Title</th><th>Type</th><th>Status</th><th>Progress</th><th>Published</th><th></th></tr></thead>
          <tbody>
            {projects.map((p) => (
              <tr>
                <td>{p.sort}</td>
                <td><a href={`/admin/projects/${p.id}`}>{String(p.title_en)}</a></td>
                <td>{kindOf(p)}</td>
                <td>{p.status.replace("_", " ")}</td>
                <td>{p.progress}%</td>
                <td>{p.published ? "yes" : "no"}</td>
                <td class="row-actions"><a href={`/admin/projects/${p.id}`} class="btn btn-glass btn-sm">Edit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  ));
});

content.get("/projects/new", async (c) => {
  const users = await listUsers(c.env.DB);
  return adminPage(c, "New project", "/admin/projects", <ProjectForm row={{ status: "planned", progress: 0, sort: 0, published: 0 }} action="/admin/projects" csrf={c.get("session").csrf} users={users} />);
});

content.post("/projects", async (c) => {
  const { input, errors } = parseProject(await formOf(c));
  const row = { ...input, ...input.text };
  const users = await listUsers(c.env.DB);
  const again = (errs: string[]) => adminPage(c, "New project", "/admin/projects", <><Notice error={errs} /><ProjectForm row={row} action="/admin/projects" csrf={c.get("session").csrf} users={users} /></>, 400);
  if (errors.length) return again(errors);
  try {
    const id = await createProject(c.env.DB, input);
    await audit(c.env.DB, c.get("user"), "create", "projects", id);
    return back(c, `/admin/projects/${id}`, "created");
  } catch (e) {
    if (isUnique(e)) return again(["That slug is already used."]);
    throw e;
  }
});

content.get("/projects/:id{[0-9]+}", async (c) => {
  const id = idParam(c);
  const d = await getProjectById(c.env.DB, id);
  if (!d) return c.notFound();
  const p = d.project;
  const csrf = c.get("session").csrf;
  const base = `/admin/projects/${id}`;
  const users = await listUsers(c.env.DB);
  return adminPage(c, `Project: ${p.title_en}`, "/admin/projects", (
    <>
      <Notice msg={c.req.query("msg")} error={c.req.query("err") === "upload" ? "Upload failed: use a JPEG, PNG, WebP, GIF or AVIF image up to 5 MB." : undefined} />
      {p.published ? <p><a href={`/en/projects/${p.slug}`} target="_blank" rel="noopener" class="text-link">View on site →</a></p> : null}
      <ProjectForm row={p} action={base} csrf={csrf} users={users} />

      <h2 class="admin-subtitle">Cover image</h2>
      {p.cover_key && p.cover_media_id ? (
        <div class="thumb-grid">
          <Thumb img={{ media_id: p.cover_media_id, key: p.cover_key, alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }} projectId={id} csrf={csrf} />
        </div>
      ) : <p class="admin-hint">No cover yet.</p>}
      <UploadForm action={`${base}/cover`} csrf={csrf} label={p.cover_key ? "Replace cover" : "Upload cover"} />

      <h2 class="admin-subtitle">Gallery</h2>
      <div class="thumb-grid">{d.gallery.map((g) => <Thumb img={g} projectId={id} csrf={csrf} />)}</div>
      <UploadForm action={`${base}/gallery`} csrf={csrf} label="Add gallery image" />

      <h2 class="admin-subtitle">Updates (timeline)</h2>
      <table class="admin-table">
        <thead><tr><th>Date</th><th>Title</th><th>Images</th><th>Published</th><th></th></tr></thead>
        <tbody>
          {d.updates.map((u) => (
            <tr>
              <td>{u.published_on}</td>
              <td>{String(u.title_en)}</td>
              <td>{u.images.length}</td>
              <td>{u.published ? "yes" : "no"}</td>
              <td class="row-actions"><a href={`${base}/updates/${u.id}`} class="btn btn-glass btn-sm">Edit</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 class="admin-subtitle">Add update</h3>
      <UpdateForm row={{ published_on: new Date().toISOString().slice(0, 10), published: 1 }} action={`${base}/updates`} csrf={csrf} />

      <div class="danger-zone">
        <DeleteButton action={`${base}/delete`} csrf={csrf} label="Delete project" confirm="Delete this project with all its images and updates? This cannot be undone." />
      </div>
    </>
  ));
});

content.post("/projects/:id{[0-9]+}", async (c) => {
  const id = idParam(c);
  const d = await getProjectById(c.env.DB, id);
  if (!d) return c.notFound();
  const { input, errors } = parseProject(await formOf(c));
  if (errors.length) {
    const users = await listUsers(c.env.DB);
    return adminPage(c, "Edit project", "/admin/projects", <><Notice error={errors} /><ProjectForm row={{ ...input, ...input.text }} action={`/admin/projects/${id}`} csrf={c.get("session").csrf} users={users} /></>, 400);
  }
  try {
    await updateProject(c.env.DB, id, input);
  } catch (e) {
    if (isUnique(e)) {
      const users = await listUsers(c.env.DB);
      return adminPage(c, "Edit project", "/admin/projects", <><Notice error="That slug is already used." /><ProjectForm row={{ ...input, ...input.text }} action={`/admin/projects/${id}`} csrf={c.get("session").csrf} users={users} /></>, 400);
    }
    throw e;
  }
  await audit(c.env.DB, c.get("user"), "update", "projects", id);
  return back(c, `/admin/projects/${id}`, "saved");
});

content.post("/projects/:id{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  const mediaIds = await projectMediaIds(c.env.DB, id);
  await c.env.DB.prepare("DELETE FROM projects WHERE id = ?").bind(id).run();
  await deleteMedia(c.env, mediaIds);
  await audit(c.env.DB, c.get("user"), "delete", "projects", id, `${mediaIds.length} images removed`);
  return back(c, "/admin/projects", "deleted");
});

content.post("/projects/:id{[0-9]+}/cover", async (c) => {
  const id = idParam(c);
  const d = await getProjectById(c.env.DB, id);
  if (!d) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), c.get("user").id);
  if (!r.ok) return c.redirect(`/admin/projects/${id}?err=upload`, 303);
  const old = d.project.cover_media_id;
  await setCover(c.env.DB, id, r.media.id);
  if (old) await deleteMedia(c.env, [old]);
  await audit(c.env.DB, c.get("user"), "upload.cover", "projects", id, r.media.key);
  return back(c, `/admin/projects/${id}`, "uploaded");
});

content.post("/projects/:id{[0-9]+}/gallery", async (c) => {
  const id = idParam(c);
  if (!(await getProjectById(c.env.DB, id))) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), c.get("user").id);
  if (!r.ok) return c.redirect(`/admin/projects/${id}?err=upload`, 303);
  await addGalleryImage(c.env.DB, id, r.media.id);
  await audit(c.env.DB, c.get("user"), "upload.gallery", "projects", id, r.media.key);
  return back(c, `/admin/projects/${id}`, "uploaded");
});

content.post("/projects/:id{[0-9]+}/media/:mid{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  const mid = idParam(c, "mid");
  if (!(await mediaBelongsToProject(c.env.DB, id, mid))) return c.notFound();
  await deleteMedia(c.env, [mid]);
  await audit(c.env.DB, c.get("user"), "delete.image", "projects", id, `media ${mid}`);
  const to = c.req.query("update");
  const uid = to ? int(to, 1, Number.MAX_SAFE_INTEGER, 0) : 0;
  return back(c, uid ? `/admin/projects/${id}/updates/${uid}` : `/admin/projects/${id}`, "deleted");
});

content.post("/projects/:id{[0-9]+}/media/:mid{[0-9]+}/alt", async (c) => {
  const id = idParam(c);
  const mid = idParam(c, "mid");
  if (!(await mediaBelongsToProject(c.env.DB, id, mid))) return c.notFound();
  await updateAlt(c.env.DB, mid, altOf(await formOf(c)));
  await audit(c.env.DB, c.get("user"), "update.image_alt", "projects", id, `media ${mid}`);
  return back(c, `/admin/projects/${id}`, "saved");
});

// ---------- Project updates ----------

export function parseUpdate(form: FormData): { input: UpdateInput; errors: string[] } {
  const errors: string[] = [];
  const date = oneLine(form.get("published_on"), 10);
  if (!isDate(date)) errors.push("Date must be YYYY-MM-DD.");
  const text: Record<string, string> = {};
  for (const l of LANGS) {
    text[`title_${l}`] = oneLine(form.get(`title_${l}`), 160);
    text[`body_${l}`] = str(form.get(`body_${l}`), 10000);
  }
  if (!text.title_en) errors.push("Title (EN) is required.");
  return { input: { published_on: date, published: bool(form.get("published")) ? 1 : 0, text }, errors };
}

function UpdateForm({ row, action, csrf }: { row: Record<string, unknown>; action: string; csrf: string }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      <label class="field"><span>Date</span><input type="date" name="published_on" value={String(row.published_on ?? "")} required /></label>
      <FieldRow f={{ name: "published", label: "Published", type: "checkbox" }} row={row} />
      <I18nInputs name="title" label="Title *" row={row} max={160} />
      <I18nInputs name="body" label="Text (blank line = new paragraph)" row={row} textarea rows={5} max={10000} />
      <div class="form-actions"><button type="submit" class="btn btn-primary">Save update</button></div>
    </form>
  );
}

content.post("/projects/:id{[0-9]+}/updates", async (c) => {
  const id = idParam(c);
  if (!(await getProjectById(c.env.DB, id))) return c.notFound();
  const { input, errors } = parseUpdate(await formOf(c));
  if (errors.length) return adminPage(c, "Add update", "/admin/projects", <><Notice error={errors} /><UpdateForm row={{ ...input, ...input.text }} action={`/admin/projects/${id}/updates`} csrf={c.get("session").csrf} /></>, 400);
  const uid = await createUpdate(c.env.DB, id, input);
  await audit(c.env.DB, c.get("user"), "create", "project_updates", uid, `project ${id}`);
  return back(c, `/admin/projects/${id}/updates/${uid}`, "created");
});

content.get("/projects/:id{[0-9]+}/updates/:uid{[0-9]+}", async (c) => {
  const id = idParam(c);
  const uid = idParam(c, "uid");
  const d = await getProjectById(c.env.DB, id);
  const u = d?.updates.find((x) => x.id === uid);
  if (!d || !u) return c.notFound();
  const csrf = c.get("session").csrf;
  const base = `/admin/projects/${id}/updates/${uid}`;
  return adminPage(c, `Update: ${u.title_en}`, "/admin/projects", (
    <>
      <Notice msg={c.req.query("msg")} error={c.req.query("err") === "upload" ? "Upload failed: use a JPEG, PNG, WebP, GIF or AVIF image up to 5 MB." : undefined} />
      <p><a href={`/admin/projects/${id}`} class="text-link">← Back to project</a></p>
      <UpdateForm row={u} action={base} csrf={csrf} />
      <h2 class="admin-subtitle">Images</h2>
      <div class="thumb-grid">
        {u.images.map((im: ImageRef) => (
          <div class="thumb">
            <img src={`/media/${im.key}`} alt="" loading="lazy" />
            <DeleteButton action={`/admin/projects/${id}/media/${im.media_id}/delete?update=${uid}`} csrf={csrf} label="Remove" confirm="Remove this image?" />
          </div>
        ))}
      </div>
      <UploadForm action={`${base}/images`} csrf={csrf} label="Add image" />
      <div class="danger-zone"><DeleteButton action={`${base}/delete`} csrf={csrf} label="Delete update" confirm="Delete this update and its images?" /></div>
    </>
  ));
});

content.post("/projects/:id{[0-9]+}/updates/:uid{[0-9]+}", async (c) => {
  const id = idParam(c);
  const uid = idParam(c, "uid");
  if (!(await updateBelongs(c.env.DB, id, uid))) return c.notFound();
  const { input, errors } = parseUpdate(await formOf(c));
  if (errors.length) return adminPage(c, "Edit update", "/admin/projects", <><Notice error={errors} /><UpdateForm row={{ ...input, ...input.text }} action={`/admin/projects/${id}/updates/${uid}`} csrf={c.get("session").csrf} /></>, 400);
  await editUpdate(c.env.DB, id, uid, input);
  await audit(c.env.DB, c.get("user"), "update", "project_updates", uid, `project ${id}`);
  return back(c, `/admin/projects/${id}/updates/${uid}`, "saved");
});

content.post("/projects/:id{[0-9]+}/updates/:uid{[0-9]+}/images", async (c) => {
  const id = idParam(c);
  const uid = idParam(c, "uid");
  if (!(await updateBelongs(c.env.DB, id, uid))) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), c.get("user").id);
  if (!r.ok) return c.redirect(`/admin/projects/${id}/updates/${uid}?err=upload`, 303);
  await addUpdateImage(c.env.DB, uid, r.media.id);
  await audit(c.env.DB, c.get("user"), "upload.update_image", "project_updates", uid, r.media.key);
  return back(c, `/admin/projects/${id}/updates/${uid}`, "uploaded");
});

content.post("/projects/:id{[0-9]+}/updates/:uid{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  const uid = idParam(c, "uid");
  if (!(await updateBelongs(c.env.DB, id, uid))) return c.notFound();
  const mediaIds = await updateMediaIds(c.env.DB, id, uid);
  await c.env.DB.prepare("DELETE FROM project_updates WHERE id = ? AND project_id = ?").bind(uid, id).run();
  await deleteMedia(c.env, mediaIds);
  await audit(c.env.DB, c.get("user"), "delete", "project_updates", uid, `project ${id}`);
  return back(c, `/admin/projects/${id}`, "deleted");
});

