/** @jsxImportSource hono/jsx */
// Scoped admin panel for "member" accounts: their own services, their own projects, their own profile.
// Every query here is explicitly scoped to the signed-in user's id — the role check alone is not
// trusted to prevent one member from reading or editing another member's rows.
import { Hono, type Context } from "hono";
import type { AppEnv } from "../../env";
import { LANGS } from "../../i18n/strings";
import { bool, int, isSlug, oneLine, str } from "../../lib/validate";
import { audit } from "../../models/audit";
import { clearChatCache } from "../../models/chat";
import { invalidateContent } from "../../models/content";
import { deleteMedia, updateAlt, uploadImage } from "../../models/media";
import { RESOURCES, getRow, insertRow, listRows, parseForm, updateRow } from "../../models/resource";
import {
  STATUSES, addGalleryImage, createProject, getProjectById, kindOf, listProjects, mediaBelongsToProject, setCover,
  updateProject, type Kind, type ProjectInput, type Status,
} from "../../models/projects";
import { TEAM_FIELDS, ensureProfile, getProfileByUserId, parseProfileForm, updateProfileText } from "../../models/team";
import { Csrf, DeleteButton, FieldRow, I18nInputs, Notice } from "../../views/admin";
import { adminPage, back, formOf, requireMember } from "./auth";

export const my = new Hono<AppEnv>();
// Scoped to "/my" and "/my/*", not "*": a bare "*" here gets merged by admin.route("/", my) into
// the PARENT admin app's own route table as a global middleware, blocking every /admin/* request
// (including the dashboard) for every non-member account — not just this router's own routes.
my.use("/my", requireMember);
my.use("/my/*", requireMember);

const SERVICE_DEF = RESOURCES.find((r) => r.key === "services")!;
const idParam = (c: Context<AppEnv>, name = "id") => int(c.req.param(name), 1, Number.MAX_SAFE_INTEGER, 0);
const isUnique = (e: unknown) => String(e).includes("UNIQUE");

async function servicesChanged(c: Context<AppEnv>) {
  invalidateContent();
  await clearChatCache(c.env.DB);
}

// ---------- Dashboard ----------

my.get("/my", async (c) => {
  const uid = c.get("user").id;
  const [services, projects] = await Promise.all([listRows(c.env.DB, SERVICE_DEF, uid), listProjects(c.env.DB, false)]);
  const ownProjects = projects.filter((p) => p.owner_user_id === uid);
  return adminPage(c, "My dashboard", "/admin/my", (
    <>
      <div class="stat-grid">
        <a href="/admin/my/services" class="glass-card stat-card"><span class="stat-num">{services.length}</span><span>My services</span></a>
        <a href="/admin/my/projects" class="glass-card stat-card"><span class="stat-num">{ownProjects.length}</span><span>My projects</span></a>
        <a href="/admin/my/profile" class="glass-card stat-card"><span class="stat-icon">→</span><span>My profile</span></a>
      </div>
      <p class="admin-hint">Your services and projects are shown with a small "by {c.get("user").display_name}" note on the public site. Fill in your profile and ask the site owner to publish it so you appear on the Team page.</p>
    </>
  ));
});

// ---------- My services ----------

my.get("/my/services", async (c) => {
  const uid = c.get("user").id;
  const rows = await listRows(c.env.DB, SERVICE_DEF, uid);
  return adminPage(c, "My services", "/admin/my/services", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p><a href="/admin/my/services/new" class="btn btn-primary btn-sm">Add service</a></p>
      {rows.length === 0 ? <p class="admin-hint">No services yet.</p> : (
        <table class="admin-table">
          <thead><tr><th>Order</th><th>Name</th><th>Visible</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr>
                <td>{String(r.sort)}</td>
                <td><a href={`/admin/my/services/${r.id}`}>{SERVICE_DEF.listTitle(r)}</a></td>
                <td>{r.active ? "yes" : "no"}</td>
                <td class="row-actions"><a href={`/admin/my/services/${r.id}`} class="btn btn-glass btn-sm">Edit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  ));
});

function MyServiceForm({ row, action, csrf }: { row: Record<string, unknown>; action: string; csrf: string }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      {SERVICE_DEF.fields.map((f) => <FieldRow f={f} row={row} />)}
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Save</button>
        <a href="/admin/my/services" class="btn btn-glass">Cancel</a>
      </div>
    </form>
  );
}

my.get("/my/services/new", (c) =>
  adminPage(c, "New service", "/admin/my/services", <MyServiceForm row={{ active: 1, sort: 0 }} action="/admin/my/services" csrf={c.get("session").csrf} />),
);

my.post("/my/services", async (c) => {
  const uid = c.get("user").id;
  const form = await formOf(c);
  const { values, errors } = parseForm(SERVICE_DEF, form);
  const again = (errs: string[]) =>
    adminPage(c, "New service", "/admin/my/services", <><Notice error={errs} /><MyServiceForm row={values} action="/admin/my/services" csrf={c.get("session").csrf} /></>, 400);
  if (errors.length) return again(errors);
  try {
    const id = await insertRow(c.env.DB, SERVICE_DEF, values, uid);
    await audit(c.env.DB, c.get("user"), "create", "services", id);
  } catch (e) {
    if (isUnique(e)) return again(["That URL slug is already used."]);
    throw e;
  }
  await servicesChanged(c);
  return back(c, "/admin/my/services", "created");
});

my.get("/my/services/:id{[0-9]+}", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  const row = await getRow(c.env.DB, SERVICE_DEF, id, uid);
  if (!row) return c.notFound();
  return adminPage(c, "Edit service", "/admin/my/services", (
    <>
      <Notice msg={c.req.query("msg")} />
      <MyServiceForm row={row} action={`/admin/my/services/${id}`} csrf={c.get("session").csrf} />
    </>
  ));
});

my.post("/my/services/:id{[0-9]+}", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  if (!(await getRow(c.env.DB, SERVICE_DEF, id, uid))) return c.notFound();
  const form = await formOf(c);
  const { values, errors } = parseForm(SERVICE_DEF, form);
  const again = (errs: string[]) =>
    adminPage(c, "Edit service", "/admin/my/services", <><Notice error={errs} /><MyServiceForm row={values} action={`/admin/my/services/${id}`} csrf={c.get("session").csrf} /></>, 400);
  if (errors.length) return again(errors);
  try {
    await updateRow(c.env.DB, SERVICE_DEF, id, values, uid);
  } catch (e) {
    if (isUnique(e)) return again(["That URL slug is already used."]);
    throw e;
  }
  await audit(c.env.DB, c.get("user"), "update", "services", id);
  await servicesChanged(c);
  return back(c, `/admin/my/services/${id}`, "saved");
});

// ---------- My projects (personal) ----------

function parseMyProject(form: FormData): { input: ProjectInput; errors: string[] } {
  const errors: string[] = [];
  const slug = oneLine(form.get("slug"), 64).toLowerCase();
  if (!isSlug(slug)) errors.push("URL slug: use lowercase letters, digits and dashes.");
  const statusRaw = oneLine(form.get("status"), 20);
  const status = (STATUSES as readonly string[]).includes(statusRaw) ? (statusRaw as Status) : "planned";
  const text: Record<string, string> = {};
  for (const l of LANGS) {
    text[`title_${l}`] = oneLine(form.get(`title_${l}`), 160);
    text[`summary_${l}`] = str(form.get(`summary_${l}`), 600);
    text[`body_${l}`] = str(form.get(`body_${l}`), 10000);
  }
  if (!text.title_en) errors.push("Title (EN) is required.");
  const kind: Kind = form.get("kind") === "client" ? "client" : "personal";
  return {
    input: { slug, status, progress: int(form.get("progress"), 0, 100, 0), sort: int(form.get("sort"), 0, 9999, 0), published: bool(form.get("published")) ? 1 : 0, kind, text },
    errors,
  };
}

function MyProjectForm({ row, action, csrf }: { row: Record<string, unknown>; action: string; csrf: string }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      <FieldRow f={{ name: "slug", label: "URL slug", type: "slug", required: true, help: "Used on your About page section." }} row={row} />
      <label class="field">
        <span>Project type</span>
        <select name="kind">
          <option value="personal" selected={kindOf(row) === "personal"}>Personal (shown on the About page)</option>
          <option value="client" selected={kindOf(row) === "client"}>Client (shown under /projects)</option>
        </select>
      </label>
      <label class="field">
        <span>Status</span>
        <select name="status">
          {STATUSES.map((s) => <option value={s} selected={row.status === s}>{s.replace("_", " ")}</option>)}
        </select>
      </label>
      <FieldRow f={{ name: "progress", label: "Progress %", type: "number", min: 0, max: 100 }} row={row} />
      <FieldRow f={{ name: "sort", label: "Sort order", type: "number", min: 0, max: 9999 }} row={row} />
      <FieldRow f={{ name: "published", label: "Published on the site", type: "checkbox" }} row={row} />
      <I18nInputs name="title" label="Title *" row={row} max={160} />
      <I18nInputs name="summary" label="Summary" row={row} textarea rows={2} max={600} />
      <I18nInputs name="body" label="Description (blank line = new paragraph)" row={row} textarea rows={6} max={10000} />
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Save</button>
        <a href="/admin/my/projects" class="btn btn-glass">Cancel</a>
      </div>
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

function Thumb({ img, projectId, csrf, base }: { img: { media_id: number; key: string } & Record<string, unknown>; projectId: number; csrf: string; base: string }) {
  return (
    <div class="thumb">
      <img src={`/media/${img.key}`} alt="" loading="lazy" />
      <details>
        <summary>Edit description</summary>
        <form method="post" action={`${base}/media/${img.media_id}/alt`} class="admin-form">
          <Csrf token={csrf} />
          <I18nInputs name="alt" label="Alt text" row={img} max={200} />
          <button type="submit" class="btn btn-glass btn-sm">Save</button>
        </form>
      </details>
      <DeleteButton action={`${base}/media/${img.media_id}/delete`} csrf={csrf} label="Remove" confirm="Remove this image?" />
    </div>
  );
}

function altOf(form: FormData) {
  return { en: oneLine(form.get("alt_en"), 200), de: oneLine(form.get("alt_de"), 200), az: oneLine(form.get("alt_az"), 200) };
}

/** A member's own personal project, or null if it doesn't exist or belongs to someone else. */
async function ownProject(db: D1Database, id: number, ownerUserId: number) {
  const d = await getProjectById(db, id);
  if (!d || d.project.owner_user_id !== ownerUserId) return null;
  return d;
}

my.get("/my/projects", async (c) => {
  const uid = c.get("user").id;
  const projects = (await listProjects(c.env.DB, false)).filter((p) => p.owner_user_id === uid);
  return adminPage(c, "My projects", "/admin/my/projects", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p><a href="/admin/my/projects/new" class="btn btn-primary btn-sm">Add project</a></p>
      {projects.length === 0 ? <p class="admin-hint">No personal projects yet. These appear in your section on the About/Team page.</p> : (
        <table class="admin-table">
          <thead><tr><th>Order</th><th>Title</th><th>Status</th><th>Progress</th><th>Published</th><th></th></tr></thead>
          <tbody>
            {projects.map((p) => (
              <tr>
                <td>{p.sort}</td>
                <td><a href={`/admin/my/projects/${p.id}`}>{String(p.title_en)}</a></td>
                <td>{p.status.replace("_", " ")}</td>
                <td>{p.progress}%</td>
                <td>{p.published ? "yes" : "no"}</td>
                <td class="row-actions"><a href={`/admin/my/projects/${p.id}`} class="btn btn-glass btn-sm">Edit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  ));
});

my.get("/my/projects/new", (c) =>
  adminPage(c, "New project", "/admin/my/projects", <MyProjectForm row={{ status: "planned", progress: 0, sort: 0, published: 0 }} action="/admin/my/projects" csrf={c.get("session").csrf} />),
);

my.post("/my/projects", async (c) => {
  const uid = c.get("user").id;
  const { input, errors } = parseMyProject(await formOf(c));
  const row = { ...input, ...input.text };
  const again = (errs: string[]) => adminPage(c, "New project", "/admin/my/projects", <><Notice error={errs} /><MyProjectForm row={row} action="/admin/my/projects" csrf={c.get("session").csrf} /></>, 400);
  if (errors.length) return again(errors);
  try {
    const id = await createProject(c.env.DB, { ...input, ownerUserId: uid });
    await audit(c.env.DB, c.get("user"), "create", "projects", id);
    invalidateContent();
    return back(c, `/admin/my/projects/${id}`, "created");
  } catch (e) {
    if (isUnique(e)) return again(["That slug is already used."]);
    throw e;
  }
});

my.get("/my/projects/:id{[0-9]+}", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  const d = await ownProject(c.env.DB, id, uid);
  if (!d) return c.notFound();
  const p = d.project;
  const csrf = c.get("session").csrf;
  const base = `/admin/my/projects/${id}`;
  return adminPage(c, `Project: ${p.title_en}`, "/admin/my/projects", (
    <>
      <Notice msg={c.req.query("msg")} error={c.req.query("err") === "upload" ? "Upload failed: use a JPEG, PNG, WebP, GIF or AVIF image up to 5 MB." : undefined} />
      <MyProjectForm row={p} action={base} csrf={csrf} />

      <h2 class="admin-subtitle">Cover image</h2>
      {p.cover_key && p.cover_media_id ? (
        <div class="thumb-grid">
          <Thumb img={{ media_id: p.cover_media_id, key: p.cover_key, alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }} projectId={id} csrf={csrf} base={base} />
        </div>
      ) : <p class="admin-hint">No cover yet.</p>}
      <UploadForm action={`${base}/cover`} csrf={csrf} label={p.cover_key ? "Replace cover" : "Upload cover"} />

      <h2 class="admin-subtitle">Gallery</h2>
      <div class="thumb-grid">{d.gallery.map((g) => <Thumb img={g} projectId={id} csrf={csrf} base={base} />)}</div>
      <UploadForm action={`${base}/gallery`} csrf={csrf} label="Add gallery image" />
    </>
  ));
});

my.post("/my/projects/:id{[0-9]+}", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  if (!(await ownProject(c.env.DB, id, uid))) return c.notFound();
  const { input, errors } = parseMyProject(await formOf(c));
  if (errors.length) {
    return adminPage(c, "Edit project", "/admin/my/projects", (
      <><Notice error={errors} /><MyProjectForm row={{ ...input, ...input.text }} action={`/admin/my/projects/${id}`} csrf={c.get("session").csrf} /></>
    ), 400);
  }
  try {
    await updateProject(c.env.DB, id, { ...input, ownerUserId: uid });
  } catch (e) {
    if (isUnique(e)) {
      return adminPage(c, "Edit project", "/admin/my/projects", (
        <><Notice error="That slug is already used." /><MyProjectForm row={{ ...input, ...input.text }} action={`/admin/my/projects/${id}`} csrf={c.get("session").csrf} /></>
      ), 400);
    }
    throw e;
  }
  await audit(c.env.DB, c.get("user"), "update", "projects", id);
  invalidateContent();
  return back(c, `/admin/my/projects/${id}`, "saved");
});

my.post("/my/projects/:id{[0-9]+}/cover", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  const d = await ownProject(c.env.DB, id, uid);
  if (!d) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), uid);
  if (!r.ok) return c.redirect(`/admin/my/projects/${id}?err=upload`, 303);
  const old = d.project.cover_media_id;
  await setCover(c.env.DB, id, r.media.id);
  if (old) await deleteMedia(c.env, [old]);
  await audit(c.env.DB, c.get("user"), "upload.cover", "projects", id, r.media.key);
  invalidateContent();
  return back(c, `/admin/my/projects/${id}`, "uploaded");
});

my.post("/my/projects/:id{[0-9]+}/gallery", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  if (!(await ownProject(c.env.DB, id, uid))) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), uid);
  if (!r.ok) return c.redirect(`/admin/my/projects/${id}?err=upload`, 303);
  await addGalleryImage(c.env.DB, id, r.media.id);
  await audit(c.env.DB, c.get("user"), "upload.gallery", "projects", id, r.media.key);
  return back(c, `/admin/my/projects/${id}`, "uploaded");
});

my.post("/my/projects/:id{[0-9]+}/media/:mid{[0-9]+}/delete", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  const mid = idParam(c, "mid");
  if (!(await ownProject(c.env.DB, id, uid)) || !(await mediaBelongsToProject(c.env.DB, id, mid))) return c.notFound();
  await deleteMedia(c.env, [mid]);
  await audit(c.env.DB, c.get("user"), "delete.image", "projects", id, `media ${mid}`);
  return back(c, `/admin/my/projects/${id}`, "deleted");
});

my.post("/my/projects/:id{[0-9]+}/media/:mid{[0-9]+}/alt", async (c) => {
  const uid = c.get("user").id;
  const id = idParam(c);
  const mid = idParam(c, "mid");
  if (!(await ownProject(c.env.DB, id, uid)) || !(await mediaBelongsToProject(c.env.DB, id, mid))) return c.notFound();
  await updateAlt(c.env.DB, mid, altOf(await formOf(c)));
  await audit(c.env.DB, c.get("user"), "update.image_alt", "projects", id, `media ${mid}`);
  return back(c, `/admin/my/projects/${id}`, "saved");
});

// ---------- My profile ----------

my.get("/my/profile", async (c) => {
  const uid = c.get("user").id;
  await ensureProfile(c.env.DB, uid);
  const profile = (await getProfileByUserId(c.env.DB, uid))!;
  return adminPage(c, "My profile", "/admin/my/profile", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p class="admin-hint">{profile.published ? "Your profile is shown on the public Team page." : "Your profile is not yet published — ask the site owner to publish it once it's filled in."}</p>
      <form method="post" action="/admin/my/profile" class="glass-card admin-form">
        <Csrf token={c.get("session").csrf} />
        {TEAM_FIELDS.map((f) => <FieldRow f={f} row={profile as unknown as Record<string, unknown>} />)}
        <div class="form-actions"><button type="submit" class="btn btn-primary">Save profile</button></div>
      </form>
    </>
  ));
});

my.post("/my/profile", async (c) => {
  const uid = c.get("user").id;
  const form = await formOf(c);
  await updateProfileText(c.env.DB, uid, parseProfileForm(form));
  await audit(c.env.DB, c.get("user"), "update", "team_profiles", uid);
  invalidateContent();
  return back(c, "/admin/my/profile", "saved");
});
