/** @jsxImportSource hono/jsx */
// Admin CRUD for blog posts — mounted at /admin/blog from src/routes/admin/index.ts. Everything
// blog-related (model, public views, public routes, this admin UI) lives under src/blog/.
import { Hono, type Context } from "hono";
import type { AppEnv } from "../env";
import { LANGS } from "../i18n/strings";
import { bool, isDate, isSlug, oneLine, str } from "../lib/validate";
import { audit } from "../models/audit";
import { deleteMedia, updateAlt, uploadImage } from "../models/media";
import { Csrf, DeleteButton, FieldRow, I18nInputs, Notice } from "../views/admin";
import { adminPage, back, formOf } from "../routes/admin/auth";
import {
  createPost, deletePost, getPostById, listAllPosts, mediaBelongsToPost, setCover, updatePost, type PostInput,
} from "./model";

export const blogAdmin = new Hono<AppEnv>();

const idParam = (c: Context<AppEnv>) => Number(c.req.param("id")) || 0;
const isUnique = (e: unknown) => String(e).includes("UNIQUE");

export function parsePost(form: FormData): { input: PostInput; errors: string[] } {
  const errors: string[] = [];
  const slug = oneLine(form.get("slug"), 64).toLowerCase();
  if (!isSlug(slug)) errors.push("URL slug: use lowercase letters, digits and dashes.");
  const publishedAt = oneLine(form.get("published_at"), 10);
  if (!isDate(publishedAt)) errors.push("Published date must be YYYY-MM-DD.");
  const text: Record<string, string> = {};
  for (const l of LANGS) {
    text[`title_${l}`] = oneLine(form.get(`title_${l}`), 160);
    text[`excerpt_${l}`] = str(form.get(`excerpt_${l}`), 300);
    text[`body_${l}`] = str(form.get(`body_${l}`), 20000);
    text[`meta_description_${l}`] = oneLine(form.get(`meta_description_${l}`), 200);
  }
  if (!text.title_en) errors.push("Title (EN) is required.");
  if (!text.body_en) errors.push("Body (EN) is required.");
  return { input: { slug, published: bool(form.get("published")) ? 1 : 0, published_at: publishedAt, text }, errors };
}

function PostForm({ row, action, csrf }: { row: Record<string, unknown>; action: string; csrf: string }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      <FieldRow f={{ name: "slug", label: "URL slug", type: "slug", required: true, help: "Used in /blog/<slug>, the same in every language." }} row={row} />
      <label class="field">
        <span>Published date</span>
        <input type="date" name="published_at" value={String(row.published_at ?? new Date().toISOString().slice(0, 10))} required />
        <small class="help">Shown on the page and used for sorting and datePublished.</small>
      </label>
      <FieldRow f={{ name: "published", label: "Published on the site", type: "checkbox" }} row={row} />
      <I18nInputs name="title" label="Title *" row={row} max={160} />
      <I18nInputs name="excerpt" label="Excerpt (blog index card)" row={row} textarea rows={2} max={300} />
      <I18nInputs name="meta_description" label="Meta description (search results, ~155 chars)" row={row} max={200} />
      <I18nInputs name="body" label="Body * (blank line = new paragraph)" row={row} textarea rows={10} max={20000} />
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Save</button>
        <a href="/admin/blog" class="btn btn-glass">Cancel</a>
      </div>
    </form>
  );
}

function altOf(form: FormData) {
  return { en: oneLine(form.get("alt_en"), 200), de: oneLine(form.get("alt_de"), 200), az: oneLine(form.get("alt_az"), 200) };
}

blogAdmin.get("/blog", async (c) => {
  const posts = await listAllPosts(c.env.DB);
  return adminPage(c, "Blog", "/admin/blog", (
    <>
      <Notice msg={c.req.query("msg")} />
      <p><a href="/admin/blog/new" class="btn btn-primary btn-sm">Add post</a></p>
      {posts.length === 0 ? <p class="admin-hint">No posts yet.</p> : (
        <table class="admin-table">
          <thead><tr><th>Date</th><th>Title</th><th>Published</th><th></th></tr></thead>
          <tbody>
            {posts.map((p) => (
              <tr>
                <td>{p.published_at || "—"}</td>
                <td><a href={`/admin/blog/${p.id}`}>{String(p.title_en)}</a></td>
                <td>{p.published ? "yes" : "no"}</td>
                <td class="row-actions"><a href={`/admin/blog/${p.id}`} class="btn btn-glass btn-sm">Edit</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  ));
});

blogAdmin.get("/blog/new", (c) =>
  adminPage(c, "New post", "/admin/blog", <PostForm row={{ published: 0 }} action="/admin/blog" csrf={c.get("session").csrf} />));

blogAdmin.post("/blog", async (c) => {
  const { input, errors } = parsePost(await formOf(c));
  const row = { ...input, ...input.text };
  const again = (errs: string[]) => adminPage(c, "New post", "/admin/blog", <><Notice error={errs} /><PostForm row={row} action="/admin/blog" csrf={c.get("session").csrf} /></>, 400);
  if (errors.length) return again(errors);
  try {
    const id = await createPost(c.env.DB, input);
    await audit(c.env.DB, c.get("user"), "create", "posts", id);
    return back(c, `/admin/blog/${id}`, "created");
  } catch (e) {
    if (isUnique(e)) return again(["That slug is already used."]);
    throw e;
  }
});

blogAdmin.get("/blog/:id{[0-9]+}", async (c) => {
  const id = idParam(c);
  const p = await getPostById(c.env.DB, id);
  if (!p) return c.notFound();
  const csrf = c.get("session").csrf;
  const base = `/admin/blog/${id}`;
  return adminPage(c, `Post: ${p.title_en}`, "/admin/blog", (
    <>
      <Notice msg={c.req.query("msg")} error={c.req.query("err") === "upload" ? "Upload failed: use a JPEG, PNG, WebP, GIF or AVIF image up to 5 MB." : undefined} />
      {p.published ? <p><a href={`/en/blog/${p.slug}`} target="_blank" rel="noopener" class="text-link">View on site →</a></p> : null}
      <PostForm row={p} action={base} csrf={csrf} />

      <h2 class="admin-subtitle">Cover image</h2>
      {p.cover_key && p.cover_media_id ? (
        <div class="thumb-grid">
          <div class="thumb">
            <img src={`/media/${p.cover_key}`} alt="" loading="lazy" />
            <details>
              <summary>Edit description</summary>
              <form method="post" action={`${base}/media/${p.cover_media_id}/alt`} class="admin-form">
                <Csrf token={csrf} />
                <I18nInputs name="alt" label="Alt text" row={{ alt_en: p.cover_alt_en, alt_de: p.cover_alt_de, alt_az: p.cover_alt_az }} max={200} />
                <button type="submit" class="btn btn-glass btn-sm">Save</button>
              </form>
            </details>
            <DeleteButton action={`${base}/media/${p.cover_media_id}/delete`} csrf={csrf} label="Remove" confirm="Remove the cover image?" />
          </div>
        </div>
      ) : <p class="admin-hint">No cover yet. Used as the blog-index thumbnail and the social-share (og:image) picture.</p>}
      <form method="post" action={`${base}/cover`} enctype="multipart/form-data" class="glass-card admin-form upload-form">
        <Csrf token={csrf} />
        <label class="field"><span>{p.cover_key ? "Replace cover" : "Upload cover"} (JPEG, PNG, WebP, GIF or AVIF, max 5 MB)</span><input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" required /></label>
        <I18nInputs name="alt" label="Image description (alt text)" row={{}} max={200} />
        <button type="submit" class="btn btn-primary btn-sm">Upload</button>
      </form>

      <div class="danger-zone">
        <DeleteButton action={`${base}/delete`} csrf={csrf} label="Delete post" confirm="Delete this post and its cover image? This cannot be undone." />
      </div>
    </>
  ));
});

blogAdmin.post("/blog/:id{[0-9]+}", async (c) => {
  const id = idParam(c);
  if (!(await getPostById(c.env.DB, id))) return c.notFound();
  const { input, errors } = parsePost(await formOf(c));
  const again = (errs: string[]) => adminPage(c, "Edit post", "/admin/blog", <><Notice error={errs} /><PostForm row={{ ...input, ...input.text }} action={`/admin/blog/${id}`} csrf={c.get("session").csrf} /></>, 400);
  if (errors.length) return again(errors);
  try {
    await updatePost(c.env.DB, id, input);
  } catch (e) {
    if (isUnique(e)) return again(["That slug is already used."]);
    throw e;
  }
  await audit(c.env.DB, c.get("user"), "update", "posts", id);
  return back(c, `/admin/blog/${id}`, "saved");
});

blogAdmin.post("/blog/:id{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  const p = await getPostById(c.env.DB, id);
  if (!p) return c.notFound();
  await deletePost(c.env.DB, id);
  if (p.cover_media_id) await deleteMedia(c.env, [p.cover_media_id]);
  await audit(c.env.DB, c.get("user"), "delete", "posts", id);
  return back(c, "/admin/blog", "deleted");
});

blogAdmin.post("/blog/:id{[0-9]+}/cover", async (c) => {
  const id = idParam(c);
  const p = await getPostById(c.env.DB, id);
  if (!p) return c.notFound();
  const form = await formOf(c);
  const r = await uploadImage(c.env, form.get("file"), altOf(form), c.get("user").id);
  if (!r.ok) return c.redirect(`/admin/blog/${id}?err=upload`, 303);
  const old = p.cover_media_id;
  await setCover(c.env.DB, id, r.media.id);
  if (old) await deleteMedia(c.env, [old]);
  await audit(c.env.DB, c.get("user"), "upload.cover", "posts", id, r.media.key);
  return back(c, `/admin/blog/${id}`, "uploaded");
});

blogAdmin.post("/blog/:id{[0-9]+}/media/:mid{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  const mid = Number(c.req.param("mid")) || 0;
  if (!(await mediaBelongsToPost(c.env.DB, id, mid))) return c.notFound();
  await setCover(c.env.DB, id, null);
  await deleteMedia(c.env, [mid]);
  await audit(c.env.DB, c.get("user"), "delete.image", "posts", id, `media ${mid}`);
  return back(c, `/admin/blog/${id}`, "deleted");
});

blogAdmin.post("/blog/:id{[0-9]+}/media/:mid{[0-9]+}/alt", async (c) => {
  const id = idParam(c);
  const mid = Number(c.req.param("mid")) || 0;
  if (!(await mediaBelongsToPost(c.env.DB, id, mid))) return c.notFound();
  await updateAlt(c.env.DB, mid, altOf(await formOf(c)));
  await audit(c.env.DB, c.get("user"), "update.image_alt", "posts", id, `media ${mid}`);
  return back(c, `/admin/blog/${id}`, "saved");
});
