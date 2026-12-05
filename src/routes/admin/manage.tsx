/** @jsxImportSource hono/jsx */
// Leads, users, audit log (superadmin) and the user's own account (password, 2FA).
import { Hono, type Context } from "hono";
import type { AppEnv } from "../../env";
import { newTotpSecret, verifyTotp } from "../../lib/crypto";
import { int, oneLine } from "../../lib/validate";
import { audit, listAudit } from "../../models/audit";
import { allLeads, deleteLead, leadsCsv, listLeads, setHandled, type LeadFilter } from "../../models/leads";
import {
  USERNAME_RE, activeSuperadmins, checkPassword, createUser, deleteUserSessions, findById, listUsers, passwordProblem,
  setPassword, type Role,
} from "../../models/users";
import { TEAM_FIELDS, ensureProfile, getProfileByUserId, parseProfileForm, setPublished, updateProfileText } from "../../models/team";
import { invalidateContent } from "../../models/content";
import { Csrf, DeleteButton, FieldRow, Notice, Pager, fmtTime } from "../../views/admin";
import { adminPage, back, formOf, requireSuper } from "./auth";
import { onMemberDeactivated } from "../../customer/admin/public";

export const manage = new Hono<AppEnv>();

const PAGE = 50;
const idParam = (c: Context<AppEnv>) => int(c.req.param("id"), 1, Number.MAX_SAFE_INTEGER, 0);
const pageParam = (c: Context<AppEnv>) => int(c.req.query("page"), 1, 10_000, 1);
const pw = (form: FormData, name: string) => (typeof form.get(name) === "string" ? (form.get(name) as string) : "");

// ---------- Leads ----------

manage.use("/leads/*", requireSuper);
manage.use("/leads", requireSuper);
manage.use("/leads.csv", requireSuper);
manage.use("/users/*", requireSuper);
manage.use("/users", requireSuper);
manage.use("/audit", requireSuper);

manage.get("/leads", async (c) => {
  const f = c.req.query("f");
  const filter: LeadFilter = f === "handled" || f === "all" ? f : "open";
  const page = pageParam(c);
  const rows = await listLeads(c.env.DB, filter, PAGE + 1, (page - 1) * PAGE);
  const csrf = c.get("session").csrf;
  return adminPage(c, "Leads", "/admin/leads", (
    <>
      <Notice msg={c.req.query("msg")} />
      <div class="toolbar">
        {(["open", "handled", "all"] as const).map((x) => (
          <a href={`/admin/leads?f=${x}`} class={filter === x ? "btn btn-primary btn-sm" : "btn btn-glass btn-sm"}>{x}</a>
        ))}
        <a href="/admin/leads.csv" class="btn btn-glass btn-sm">Export CSV</a>
      </div>
      {rows.length === 0 ? <p class="admin-hint">No leads here.</p> : null}
      <div class="lead-list">
        {rows.slice(0, PAGE).map((l) => (
          <article class={l.handled ? "glass-card lead lead--handled" : "glass-card lead"}>
            <header>
              <strong>{l.name}</strong> · <a href={`mailto:${l.email}`}>{l.email}</a>
              <span class="lead-meta">{l.service} · {l.language.toUpperCase()} · {fmtTime(l.created_at)}</span>
            </header>
            <p class="lead-message">{l.message}</p>
            <footer class="row-actions">
              {l.handled ? <span class="lead-meta">Handled by {l.handled_by} · {fmtTime(l.handled_at)}</span> : null}
              <form method="post" action={`/admin/leads/${l.id}/handled`} class="inline-form">
                <Csrf token={csrf} />
                <input type="hidden" name="handled" value={l.handled ? "0" : "1"} />
                <input type="hidden" name="f" value={filter} />
                <button type="submit" class="btn btn-glass btn-sm">{l.handled ? "Mark as open" : "Mark handled"}</button>
              </form>
              <DeleteButton action={`/admin/leads/${l.id}/delete`} csrf={csrf} confirm="Delete this lead permanently?" />
            </footer>
          </article>
        ))}
      </div>
      <Pager base={`/admin/leads?f=${filter}`} page={page} hasNext={rows.length > PAGE} />
    </>
  ));
});

manage.post("/leads/:id{[0-9]+}/handled", async (c) => {
  const id = idParam(c);
  const form = await formOf(c);
  const handled = form.get("handled") === "1";
  await setHandled(c.env.DB, id, handled, c.get("user").username);
  await audit(c.env.DB, c.get("user"), handled ? "lead.handled" : "lead.reopened", "leads", id);
  const f = oneLine(form.get("f"), 10);
  return back(c, `/admin/leads?f=${f === "handled" || f === "all" ? f : "open"}`, "handled");
});

manage.post("/leads/:id{[0-9]+}/delete", async (c) => {
  const id = idParam(c);
  await deleteLead(c.env.DB, id);
  await audit(c.env.DB, c.get("user"), "delete", "leads", id);
  return back(c, "/admin/leads", "deleted");
});

manage.get("/leads.csv", async (c) => {
  const rows = await allLeads(c.env.DB);
  await audit(c.env.DB, c.get("user"), "lead.export", "leads", undefined, `${rows.length} rows`);
  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header("Content-Disposition", `attachment; filename="brightloop-leads-${new Date().toISOString().slice(0, 10)}.csv"`);
  return c.body(leadsCsv(rows));
});

// ---------- Users ----------

function UserForm({ csrf, error, row }: { csrf: string; error?: string; row?: { username?: string; display_name?: string; role?: string } }) {
  return (
    <form method="post" action="/admin/users" class="glass-card admin-form">
      <Notice error={error} />
      <Csrf token={csrf} />
      <label class="field"><span>Username</span><input type="text" name="username" value={row?.username ?? ""} required minlength={3} maxlength={40} autocomplete="off" /></label>
      <label class="field"><span>Display name</span><input type="text" name="display_name" value={row?.display_name ?? ""} required maxlength={80} /></label>
      <label class="field"><span>Role</span>
        <select name="role">
          <option value="member" selected={row?.role === "member" || !row?.role}>member (own services/projects/profile only)</option>
          <option value="editor" selected={row?.role === "editor"}>editor (content only)</option>
          <option value="superadmin" selected={row?.role === "superadmin"}>superadmin</option>
        </select>
      </label>
      <label class="field"><span>Temporary password (12+ characters)</span><input type="password" name="password" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
      <div class="form-actions"><button type="submit" class="btn btn-primary">Create user</button></div>
    </form>
  );
}

manage.get("/users", async (c) => {
  const users = await listUsers(c.env.DB);
  return adminPage(c, "Users", "/admin/users", (
    <>
      <Notice msg={c.req.query("msg")} />
      <table class="admin-table">
        <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th>2FA</th><th>Last login</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr>
              <td>{u.username}</td>
              <td>{u.display_name}</td>
              <td>{u.role}</td>
              <td>{u.active ? (u.locked_until && u.locked_until > Date.now() ? "locked" : "active") : "deactivated"}</td>
              <td>{u.totp_enabled ? "on" : "off"}</td>
              <td>{fmtTime(u.last_login_at)}</td>
              <td class="row-actions"><a href={`/admin/users/${u.id}`} class="btn btn-glass btn-sm">Manage</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 class="admin-subtitle">Add user</h2>
      <UserForm csrf={c.get("session").csrf} />
    </>
  ));
});

function parseRole(v: unknown): Role {
  return v === "superadmin" ? "superadmin" : v === "editor" ? "editor" : "member";
}

manage.post("/users", async (c) => {
  const form = await formOf(c);
  const username = oneLine(form.get("username"), 40);
  const display = oneLine(form.get("display_name"), 80);
  const role = parseRole(form.get("role"));
  const password = pw(form, "password");
  const again = (error: string) => adminPage(c, "Users", "/admin/users", <UserForm csrf={c.get("session").csrf} error={error} row={{ username, display_name: display, role }} />, 400);
  if (!USERNAME_RE.test(username)) return again("Username: 3–40 letters, digits, dots, dashes or underscores.");
  if (!display) return again("Display name is required.");
  const problem = passwordProblem(password);
  if (problem) return again(problem);
  try {
    const id = await createUser(c.env.DB, { username, display_name: display, role, password });
    if (id && role === "member") await ensureProfile(c.env.DB, id);
    await audit(c.env.DB, c.get("user"), "user.create", "users", id ?? undefined, `${username} (${role})`);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return again("That username is taken.");
    throw e;
  }
  return back(c, "/admin/users", "user");
});

manage.get("/users/:id{[0-9]+}", async (c) => {
  const u = await findById(c.env.DB, idParam(c));
  if (!u) return c.notFound();
  const csrf = c.get("session").csrf;
  const self = u.id === c.get("user").id;
  const base = `/admin/users/${u.id}`;
  const profile = u.role === "member" ? await getProfileByUserId(c.env.DB, u.id) : null;
  return adminPage(c, `User: ${u.username}`, "/admin/users", (
    <>
      <Notice msg={c.req.query("msg")} error={c.req.query("err") ? decodeErr(c.req.query("err")!) : undefined} />
      <form method="post" action={base} class="glass-card admin-form">
        <Csrf token={csrf} />
        <label class="field"><span>Display name</span><input type="text" name="display_name" value={u.display_name} required maxlength={80} /></label>
        <label class="field"><span>Role</span>
          <select name="role" disabled={self}>
            <option value="member" selected={u.role === "member"}>member (own services/projects/profile only)</option>
            <option value="editor" selected={u.role === "editor"}>editor (content only)</option>
            <option value="superadmin" selected={u.role === "superadmin"}>superadmin</option>
          </select>
        </label>
        {self ? <small class="help">You can't change your own role.</small> : null}
        <div class="form-actions"><button type="submit" class="btn btn-primary">Save</button></div>
      </form>

      {u.role === "member" ? (
        <>
          <h2 class="admin-subtitle">Team page</h2>
          <form method="post" action={`${base}/team-publish`} class="glass-card admin-form">
            <Csrf token={csrf} />
            <p class="admin-hint">{profile?.published ? "This member's profile is shown on the public Team page." : "This member's profile is hidden from the public Team page until published."}</p>
            <input type="hidden" name="published" value={profile?.published ? "0" : "1"} />
            <div class="form-actions"><button type="submit" class="btn btn-glass btn-sm">{profile?.published ? "Unpublish from Team page" : "Publish to Team page"}</button></div>
          </form>
        </>
      ) : null}

      <h2 class="admin-subtitle">Reset password</h2>
      <form method="post" action={`${base}/password`} class="glass-card admin-form">
        <Csrf token={csrf} />
        <label class="field"><span>New password (12+ characters)</span><input type="password" name="password" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
        <label class="check-field"><input type="checkbox" name="reset_2fa" value="1" /><span>Also turn off this user's two-factor authentication</span></label>
        <div class="form-actions"><button type="submit" class="btn btn-primary">Reset password</button></div>
      </form>

      {!self ? (
        <div class="danger-zone">
          <form method="post" action={`${base}/${u.active ? "deactivate" : "activate"}`} class="inline-form" data-confirm={u.active ? "Deactivate this user? They are signed out immediately." : "Reactivate this user?"}>
            <Csrf token={csrf} />
            <button type="submit" class={u.active ? "btn btn-danger btn-sm" : "btn btn-glass btn-sm"}>{u.active ? "Deactivate user" : "Reactivate user"}</button>
          </form>
        </div>
      ) : null}
    </>
  ));
});

const ERRS: Record<string, string> = {
  last: "There must always be at least one active superadmin.",
  password: "Password must be 12–200 characters.",
  name: "Display name is required.",
};
function decodeErr(k: string) {
  return ERRS[k] ?? "Something went wrong.";
}

manage.post("/users/:id{[0-9]+}", async (c) => {
  const u = await findById(c.env.DB, idParam(c));
  if (!u) return c.notFound();
  const form = await formOf(c);
  const display = oneLine(form.get("display_name"), 80);
  if (!display) return c.redirect(`/admin/users/${u.id}?err=name`, 303);
  const self = u.id === c.get("user").id;
  const role = self ? u.role : parseRole(form.get("role"));
  if (u.role === "superadmin" && role !== "superadmin" && (await activeSuperadmins(c.env.DB)) <= 1) return c.redirect(`/admin/users/${u.id}?err=last`, 303);
  await c.env.DB.prepare("UPDATE users SET display_name = ?, role = ?, updated_at = ? WHERE id = ?").bind(display, role, Date.now(), u.id).run();
  if (role === "member" && role !== u.role) await ensureProfile(c.env.DB, u.id);
  if (role !== u.role) await deleteUserSessions(c.env.DB, u.id);
  await audit(c.env.DB, c.get("user"), "user.update", "users", u.id, role !== u.role ? `role ${u.role} → ${role}` : undefined);
  return back(c, `/admin/users/${u.id}`, "user");
});

manage.post("/users/:id{[0-9]+}/password", async (c) => {
  const u = await findById(c.env.DB, idParam(c));
  if (!u) return c.notFound();
  const form = await formOf(c);
  const password = pw(form, "password");
  if (passwordProblem(password)) return c.redirect(`/admin/users/${u.id}?err=password`, 303);
  await setPassword(c.env.DB, u.id, password);
  const reset2fa = form.get("reset_2fa") === "1";
  if (reset2fa) await c.env.DB.prepare("UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_pending = NULL, totp_last_step = NULL WHERE id = ?").bind(u.id).run();
  // Sign the user out everywhere (keep the current session if the superadmin reset their own password).
  await deleteUserSessions(c.env.DB, u.id, u.id === c.get("user").id ? c.get("session").id : undefined);
  await audit(c.env.DB, c.get("user"), "user.password_reset", "users", u.id, reset2fa ? "2FA reset" : undefined);
  return back(c, `/admin/users/${u.id}`, "reset");
});

manage.post("/users/:id{[0-9]+}/team-publish", async (c) => {
  const u = await findById(c.env.DB, idParam(c));
  if (!u || u.role !== "member") return c.notFound();
  const form = await formOf(c);
  const published = form.get("published") === "1";
  await setPublished(c.env.DB, u.id, published);
  invalidateContent();
  await audit(c.env.DB, c.get("user"), published ? "team.publish" : "team.unpublish", "team_profiles", u.id);
  return back(c, `/admin/users/${u.id}`, "user");
});

manage.post("/users/:id{[0-9]+}/deactivate", (c) => setActive(c, false));
manage.post("/users/:id{[0-9]+}/activate", (c) => setActive(c, true));

async function setActive(c: Context<AppEnv>, activate: boolean) {
  const u = await findById(c.env.DB, idParam(c));
  if (!u) return c.notFound();
  if (u.id === c.get("user").id) return c.text("You can't deactivate yourself.", 400);
  if (!activate && u.role === "superadmin" && (await activeSuperadmins(c.env.DB)) <= 1) return c.redirect(`/admin/users/${u.id}?err=last`, 303);
  await c.env.DB.prepare("UPDATE users SET active = ?, failed_attempts = 0, locked_until = NULL, updated_at = ? WHERE id = ?").bind(activate ? 1 : 0, Date.now(), u.id).run();
  if (!activate) await deleteUserSessions(c.env.DB, u.id);
  if (!activate && u.role === "member") await onMemberDeactivated(c.env, u.id); // customer module: their open orders go to the superadmin
  await audit(c.env.DB, c.get("user"), activate ? "user.activate" : "user.deactivate", "users", u.id);
  return back(c, `/admin/users/${u.id}`, "user");
}

// ---------- Audit log ----------

manage.get("/audit", async (c) => {
  const page = pageParam(c);
  const rows = await listAudit(c.env.DB, PAGE + 1, (page - 1) * PAGE);
  return adminPage(c, "Audit log", "/admin/audit", (
    <>
      <table class="admin-table">
        <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Item</th><th>Detail</th></tr></thead>
        <tbody>
          {rows.slice(0, PAGE).map((r) => (
            <tr>
              <td>{fmtTime(r.created_at)}</td>
              <td>{r.username ?? "—"}</td>
              <td>{r.action}</td>
              <td>{r.entity ? `${r.entity}${r.entity_id ? " #" + r.entity_id : ""}` : ""}</td>
              <td>{r.detail ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager base="/admin/audit" page={page} hasNext={rows.length > PAGE} />
    </>
  ));
});

// ---------- My account ----------

async function accountPage(c: Context<AppEnv>, error?: string, status = 200) {
  const u = (await findById(c.env.DB, c.get("user").id))!;
  const csrf = c.get("session").csrf;
  // Members have their own richer "My profile" page under /admin/my/profile — this is only for
  // editors/superadmins, who otherwise have no admin-UI way to edit their own Team page text.
  const profile = u.role !== "member" ? await getProfileByUserId(c.env.DB, u.id) : null;
  return adminPage(c, "My account", "/admin/account", (
    <>
      <Notice msg={c.req.query("msg")} error={error} />
      <h2 class="admin-subtitle">Change password</h2>
      <form method="post" action="/admin/account/password" class="glass-card admin-form">
        <Csrf token={csrf} />
        <label class="field"><span>Current password</span><input type="password" name="current" required maxlength={200} autocomplete="current-password" /></label>
        <label class="field"><span>New password (12+ characters)</span><input type="password" name="password" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
        <label class="field"><span>Repeat new password</span><input type="password" name="password2" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
        <div class="form-actions"><button type="submit" class="btn btn-primary">Change password</button></div>
      </form>

      <h2 class="admin-subtitle">Two-factor authentication</h2>
      {u.totp_enabled ? (
        <form method="post" action="/admin/account/2fa/disable" class="glass-card admin-form">
          <p class="admin-hint">Two-factor authentication is <strong>on</strong>.</p>
          <Csrf token={csrf} />
          <label class="field"><span>Current password</span><input type="password" name="current" required maxlength={200} autocomplete="current-password" /></label>
          <label class="field"><span>Code from your app</span><input type="text" name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength={6} autocomplete="one-time-code" /></label>
          <div class="form-actions"><button type="submit" class="btn btn-danger btn-sm">Turn off 2FA</button></div>
        </form>
      ) : u.totp_pending ? (
        <form method="post" action="/admin/account/2fa/confirm" class="glass-card admin-form">
          <p class="admin-hint">Add this key to an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, …) as a time-based key, then enter the 6-digit code it shows.</p>
          <p class="totp-key"><code>{u.totp_pending.match(/.{1,4}/g)!.join(" ")}</code></p>
          <p class="admin-hint">Account: <code>BrightLoop ({u.username})</code></p>
          <details><summary>Setup link (otpauth URI)</summary>
            <p class="totp-uri"><code>{`otpauth://totp/BrightLoop:${encodeURIComponent(u.username)}?secret=${u.totp_pending}&issuer=BrightLoop&algorithm=SHA1&digits=6&period=30`}</code></p>
          </details>
          <Csrf token={csrf} />
          <label class="field"><span>Code</span><input type="text" name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength={6} autocomplete="one-time-code" /></label>
          <div class="form-actions"><button type="submit" class="btn btn-primary">Turn on 2FA</button></div>
        </form>
      ) : (
        <form method="post" action="/admin/account/2fa/start" class="glass-card admin-form">
          <p class="admin-hint">Two-factor authentication is <strong>off</strong>. With it on, logging in also needs a code from your phone.</p>
          <Csrf token={csrf} />
          <div class="form-actions"><button type="submit" class="btn btn-primary btn-sm">Set up 2FA</button></div>
        </form>
      )}

      {u.role !== "member" ? (
        <>
          <h2 class="admin-subtitle">Team page profile</h2>
          <p class="admin-hint">
            {profile?.published
              ? "Your profile is shown on the public Team page."
              : "Your profile is not shown on the public Team page yet — ask a superadmin to publish it once it's filled in."}
          </p>
          <form method="post" action="/admin/account/team-profile" class="glass-card admin-form">
            <Csrf token={csrf} />
            {TEAM_FIELDS.map((f) => <FieldRow f={f} row={(profile ?? {}) as Record<string, unknown>} />)}
            <div class="form-actions"><button type="submit" class="btn btn-primary">Save profile</button></div>
          </form>
        </>
      ) : null}
    </>
  ), status);
}

manage.get("/account", (c) => accountPage(c));

manage.post("/account/team-profile", async (c) => {
  const user = c.get("user");
  if (user.role === "member") return c.notFound(); // members use the richer /admin/my/profile instead
  const form = await formOf(c);
  await updateProfileText(c.env.DB, user.id, parseProfileForm(form));
  await audit(c.env.DB, user, "update", "team_profiles", user.id);
  invalidateContent();
  return back(c, "/admin/account", "saved");
});

manage.post("/account/password", async (c) => {
  const form = await formOf(c);
  const u = (await findById(c.env.DB, c.get("user").id))!;
  if (!(await checkPassword(u, pw(form, "current")))) return accountPage(c, "Current password is wrong.", 400);
  const next = pw(form, "password");
  const problem = passwordProblem(next);
  if (problem) return accountPage(c, problem, 400);
  if (next !== pw(form, "password2")) return accountPage(c, "New passwords do not match.", 400);
  await setPassword(c.env.DB, u.id, next);
  await deleteUserSessions(c.env.DB, u.id, c.get("session").id);
  await audit(c.env.DB, c.get("user"), "account.password_changed", "users", u.id);
  return back(c, "/admin/account", "password");
});

manage.post("/account/2fa/start", async (c) => {
  await c.env.DB.prepare("UPDATE users SET totp_pending = ? WHERE id = ? AND totp_enabled = 0").bind(newTotpSecret(), c.get("user").id).run();
  return back(c, "/admin/account");
});

manage.post("/account/2fa/confirm", async (c) => {
  const form = await formOf(c);
  const u = (await findById(c.env.DB, c.get("user").id))!;
  if (!u.totp_pending) return back(c, "/admin/account");
  const step = await verifyTotp(u.totp_pending, oneLine(form.get("code"), 10).replace(/\s/g, ""), null);
  if (step == null) return accountPage(c, "Wrong code. Check the time on your phone and try again.", 400);
  await c.env.DB.prepare("UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_enabled = 1, totp_last_step = ? WHERE id = ?").bind(step, u.id).run();
  await deleteUserSessions(c.env.DB, u.id, c.get("session").id);
  await audit(c.env.DB, c.get("user"), "account.2fa_enabled", "users", u.id);
  return back(c, "/admin/account", "2fa-on");
});

manage.post("/account/2fa/disable", async (c) => {
  const form = await formOf(c);
  const u = (await findById(c.env.DB, c.get("user").id))!;
  if (!u.totp_enabled || !u.totp_secret) return back(c, "/admin/account");
  if (!(await checkPassword(u, pw(form, "current")))) return accountPage(c, "Current password is wrong.", 400);
  if ((await verifyTotp(u.totp_secret, oneLine(form.get("code"), 10).replace(/\s/g, ""), u.totp_last_step)) == null) return accountPage(c, "Wrong code.", 400);
  await c.env.DB.prepare("UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_pending = NULL, totp_last_step = NULL WHERE id = ?").bind(u.id).run();
  await audit(c.env.DB, c.get("user"), "account.2fa_disabled", "users", u.id);
  return back(c, "/admin/account", "2fa-off");
});
