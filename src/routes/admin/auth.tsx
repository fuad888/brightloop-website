/** @jsxImportSource hono/jsx */
// Admin authentication: first-run setup, login with lockout, optional TOTP, sessions, CSRF.
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Child } from "hono/jsx";
import type { AppEnv } from "../../env";
import { randomToken, safeEqual, verifyTotp } from "../../lib/crypto";
import { clientIp } from "../../lib/security";
import { oneLine, str } from "../../lib/validate";
import { audit } from "../../models/audit";
import { hit, peek } from "../../models/ratelimit";
import {
  MFA_SESSION_MS, SESSION_MS, USERNAME_RE, checkPassword, countUsers, createSession, createUser, deleteSessionByToken,
  findById, findByUsername, getSession, isLocked, passwordProblem, recordFailure, recordLogin,
} from "../../models/users";
import { AdminLayout, AuthShell, Csrf, Notice } from "../../views/admin";

const SID = "bl_sid";
const PRE = "bl_pre";
const LOGIN_WINDOW_MS = 15 * 60_000;
const LOGIN_IP_LIMIT = 20;
const SETUP_LIMIT = 5;

const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: true, sameSite: "Strict" as const, path: "/", maxAge, prefix: "host" as const });

function setSessionCookie(c: Context<AppEnv>, token: string, ms: number) {
  setCookie(c, SID, token, cookieOpts(Math.floor(ms / 1000)));
}

/** Pre-login CSRF token (double-submit cookie, __Host- prefixed, SameSite=Strict). */
function preToken(c: Context<AppEnv>): string {
  let tok = getCookie(c, PRE, "host");
  if (!tok || tok.length !== 43) {
    tok = randomToken(32);
    setCookie(c, PRE, tok, cookieOpts(3600));
  }
  return tok;
}

async function checkPre(c: Context<AppEnv>, form: FormData): Promise<boolean> {
  const cookie = getCookie(c, PRE, "host");
  const sent = form.get("_csrf");
  return !!cookie && typeof sent === "string" && (await safeEqual(cookie, sent));
}

export async function formOf(c: Context<AppEnv>): Promise<FormData> {
  return c.req.formData();
}

export function adminPage(c: Context<AppEnv>, title: string, active: string, body: Child, status = 200) {
  const page = (
    <AdminLayout title={title} user={c.get("user")} csrf={c.get("session").csrf} active={active} bell={c.get("adminBell")}>
      {body}
    </AdminLayout>
  );
  return c.html("<!doctype html>" + page.toString(), status as 200);
}

export function back(c: Context<AppEnv>, path: string, msg?: string) {
  return c.redirect(msg ? `${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}` : path, 303);
}

/** Loads a full session; redirects to login otherwise. Checks the CSRF token on every POST. */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const s = await getSession(c.env.DB, getCookie(c, SID, "host"));
  if (!s || s.session.stage !== "full") {
    if (c.req.method === "GET") return c.redirect("/admin/login", 303);
    return c.text("Session expired. Please log in again.", 401);
  }
  c.set("session", s.session);
  c.set("user", s.user);
  if (c.req.method === "POST") {
    const form = await formOf(c);
    const sent = form.get("_csrf");
    if (typeof sent !== "string" || !(await safeEqual(sent, s.session.csrf))) return c.text("Invalid form token. Reload the page and try again.", 403);
  }
  await next();
};

export const requireSuper: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get("user").role !== "superadmin") return c.text("Only the superadmin can do this.", 403);
  await next();
};

/** The scoped /admin/my panel is only for "member" accounts — editors/superadmins use the full admin instead. */
export const requireMember: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get("user").role !== "member") return c.text("Not available for this account.", 403);
  await next();
};

function page(c: Context<AppEnv>, title: string, body: Child, status = 200) {
  return c.html("<!doctype html>" + (<AuthShell title={title}>{body}</AuthShell>).toString(), status as 200);
}

export const auth = new Hono<AppEnv>();

// ---------- First-run setup ----------

function SetupForm({ csrf, error, tokenMissing }: { csrf: string; error?: string; tokenMissing: boolean }) {
  if (tokenMissing) {
    return <p class="auth-text">Setup is locked. Set the <code>SETUP_TOKEN</code> secret first (<code>npx wrangler secret put SETUP_TOKEN</code>), then reload this page.</p>;
  }
  return (
    <form method="post" action="/admin/setup" class="admin-form">
      <p class="auth-text">Create the superadmin account. This page works only once.</p>
      <Notice error={error} />
      <Csrf token={csrf} />
      <label class="field"><span>Setup token</span><input type="password" name="token" required autocomplete="off" /></label>
      <label class="field"><span>Username</span><input type="text" name="username" required minlength={3} maxlength={40} autocomplete="username" /></label>
      <label class="field"><span>Display name</span><input type="text" name="display_name" required maxlength={80} /></label>
      <label class="field"><span>Password (12+ characters)</span><input type="password" name="password" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
      <label class="field"><span>Repeat password</span><input type="password" name="password2" required minlength={12} maxlength={200} autocomplete="new-password" /></label>
      <button type="submit" class="btn btn-primary">Create superadmin</button>
    </form>
  );
}

auth.get("/setup", async (c) => {
  if ((await countUsers(c.env.DB)) > 0) return c.notFound();
  return page(c, "First-run setup", <SetupForm csrf={preToken(c)} tokenMissing={!c.env.SETUP_TOKEN} />);
});

auth.post("/setup", async (c) => {
  if ((await countUsers(c.env.DB)) > 0) return c.notFound();
  const form = await formOf(c);
  const csrf = preToken(c);
  const fail = (error: string, status = 400) => page(c, "First-run setup", <SetupForm csrf={csrf} error={error} tokenMissing={!c.env.SETUP_TOKEN} />, status);
  if (!c.env.SETUP_TOKEN) return fail("SETUP_TOKEN is not set.", 403);
  if (!(await checkPre(c, form))) return fail("Form expired. Try again.", 403);
  if ((await hit(c.env.DB, "setup", clientIp(c.req.raw), LOGIN_WINDOW_MS)) > SETUP_LIMIT) return fail("Too many attempts. Wait 15 minutes.", 429);

  const token = str(form.get("token"), 500);
  if (!(await safeEqual(token, c.env.SETUP_TOKEN))) return fail("Wrong setup token.", 403);

  const username = oneLine(form.get("username"), 40);
  const display = oneLine(form.get("display_name"), 80);
  const pw = typeof form.get("password") === "string" ? (form.get("password") as string) : "";
  const pw2 = typeof form.get("password2") === "string" ? (form.get("password2") as string) : "";
  if (!USERNAME_RE.test(username)) return fail("Username: 3–40 letters, digits, dots, dashes or underscores.");
  if (!display) return fail("Display name is required.");
  const problem = passwordProblem(pw);
  if (problem) return fail(problem);
  if (pw !== pw2) return fail("Passwords do not match.");

  // The INSERT only succeeds while the users table is empty, so two parallel setups can't both win.
  const id = await createUser(c.env.DB, { username, display_name: display, role: "superadmin", password: pw }, true);
  if (!id) return c.notFound();
  await audit(c.env.DB, { id, username }, "setup.superadmin_created", "user", id);
  return page(c, "Setup complete", (
    <>
      <p class="auth-text">The superadmin account was created and setup is now disabled.</p>
      <p class="auth-text">Delete the token now: <code>npx wrangler secret delete SETUP_TOKEN</code></p>
      <a href="/admin/login" class="btn btn-primary">Go to login</a>
    </>
  ));
});

// ---------- Login ----------

function LoginForm({ csrf, error }: { csrf: string; error?: string }) {
  return (
    <form method="post" action="/admin/login" class="admin-form">
      <Notice error={error} />
      <Csrf token={csrf} />
      <label class="field"><span>Username</span><input type="text" name="username" required maxlength={40} autocomplete="username" /></label>
      <label class="field"><span>Password</span><input type="password" name="password" required maxlength={200} autocomplete="current-password" /></label>
      <button type="submit" class="btn btn-primary">Log in</button>
    </form>
  );
}

auth.get("/login", async (c) => {
  if ((await countUsers(c.env.DB)) === 0) return c.redirect("/admin/setup", 303);
  const s = await getSession(c.env.DB, getCookie(c, SID, "host"));
  if (s?.session.stage === "full") return c.redirect("/admin", 303);
  return page(c, "Admin login", <LoginForm csrf={preToken(c)} />);
});

const GENERIC = "Wrong username or password, or the account is locked. After 5 failed attempts an account is locked for 15 minutes.";

auth.post("/login", async (c) => {
  const form = await formOf(c);
  const csrf = preToken(c);
  const fail = (error: string, status = 401) => page(c, "Admin login", <LoginForm csrf={csrf} error={error} />, status);
  if (!(await checkPre(c, form))) return fail("Form expired. Try again.", 403);

  const ip = clientIp(c.req.raw);
  if ((await peek(c.env.DB, "login", ip, LOGIN_WINDOW_MS)) >= LOGIN_IP_LIMIT) return fail("Too many failed logins from your network. Wait 15 minutes.", 429);

  const username = oneLine(form.get("username"), 40);
  const password = typeof form.get("password") === "string" ? (form.get("password") as string).slice(0, 200) : "";
  const user = USERNAME_RE.test(username) ? await findByUsername(c.env.DB, username) : null;
  const usable = user && user.active === 1 && !isLocked(user) ? user : null;
  // The password hash runs even for unknown or locked users, so timing doesn't reveal which usernames exist.
  const ok = await checkPassword(usable, password);
  if (!ok || !usable) {
    await hit(c.env.DB, "login", ip, LOGIN_WINDOW_MS);
    if (user && user.active === 1 && !isLocked(user)) {
      await recordFailure(c.env.DB, user);
      await audit(c.env.DB, { id: user.id, username: user.username }, "login.failed", "user", user.id);
    }
    return fail(GENERIC);
  }

  // Rotate: drop whatever session the browser had before, then issue a new one.
  await deleteSessionByToken(c.env.DB, getCookie(c, SID, "host"));
  if (usable.totp_enabled && usable.totp_secret) {
    // Failed-attempt counter is only reset after the second factor, so TOTP guesses count toward the lockout.
    const token = await createSession(c.env.DB, usable.id, "mfa");
    setSessionCookie(c, token, MFA_SESSION_MS);
    return c.redirect("/admin/2fa", 303);
  }
  await recordLogin(c.env.DB, usable.id);
  const token = await createSession(c.env.DB, usable.id, "full");
  setSessionCookie(c, token, SESSION_MS);
  deleteCookie(c, PRE, { path: "/", secure: true, prefix: "host" });
  await audit(c.env.DB, { id: usable.id, username: usable.username }, "login", "user", usable.id);
  return c.redirect("/admin", 303);
});

// ---------- Two-factor step ----------

function MfaForm({ csrf, error }: { csrf: string; error?: string }) {
  return (
    <form method="post" action="/admin/2fa" class="admin-form">
      <p class="auth-text">Enter the 6-digit code from your authenticator app.</p>
      <Notice error={error} />
      <Csrf token={csrf} />
      <label class="field"><span>Code</span><input type="text" name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength={6} autocomplete="one-time-code" /></label>
      <button type="submit" class="btn btn-primary">Verify</button>
    </form>
  );
}

auth.get("/2fa", async (c) => {
  const s = await getSession(c.env.DB, getCookie(c, SID, "host"));
  if (!s || s.session.stage !== "mfa") return c.redirect("/admin/login", 303);
  return page(c, "Two-factor check", <MfaForm csrf={s.session.csrf} />);
});

auth.post("/2fa", async (c) => {
  const oldToken = getCookie(c, SID, "host");
  const s = await getSession(c.env.DB, oldToken);
  if (!s || s.session.stage !== "mfa") return c.redirect("/admin/login", 303);
  const form = await formOf(c);
  const sent = form.get("_csrf");
  if (typeof sent !== "string" || !(await safeEqual(sent, s.session.csrf))) return c.text("Invalid form token.", 403);

  const user = await findById(c.env.DB, s.user.id);
  if (!user || !user.totp_secret || isLocked(user)) {
    await deleteSessionByToken(c.env.DB, oldToken);
    return c.redirect("/admin/login", 303);
  }
  const code = oneLine(form.get("code"), 10).replace(/\s/g, "");
  const step = await verifyTotp(user.totp_secret, code, user.totp_last_step);
  if (step == null) {
    await recordFailure(c.env.DB, user);
    await audit(c.env.DB, { id: user.id, username: user.username }, "login.2fa_failed", "user", user.id);
    if (user.failed_attempts + 1 >= 5) {
      await deleteSessionByToken(c.env.DB, oldToken);
      return c.redirect("/admin/login", 303);
    }
    return page(c, "Two-factor check", <MfaForm csrf={s.session.csrf} error="Wrong code." />, 401);
  }
  await c.env.DB.prepare("UPDATE users SET totp_last_step = ? WHERE id = ?").bind(step, user.id).run();
  await recordLogin(c.env.DB, user.id);
  await deleteSessionByToken(c.env.DB, oldToken);
  const token = await createSession(c.env.DB, user.id, "full");
  setSessionCookie(c, token, SESSION_MS);
  deleteCookie(c, PRE, { path: "/", secure: true, prefix: "host" });
  await audit(c.env.DB, { id: user.id, username: user.username }, "login", "user", user.id, "with 2FA");
  return c.redirect("/admin", 303);
});

// ---------- Logout ----------

auth.post("/logout", async (c) => {
  const token = getCookie(c, SID, "host");
  const s = await getSession(c.env.DB, token);
  if (s) {
    const form = await formOf(c);
    const sent = form.get("_csrf");
    if (typeof sent !== "string" || !(await safeEqual(sent, s.session.csrf))) return c.text("Invalid form token.", 403);
    await deleteSessionByToken(c.env.DB, token);
    await audit(c.env.DB, s.user, "logout");
  }
  deleteCookie(c, SID, { path: "/", secure: true, prefix: "host" });
  return c.redirect("/admin/login", 303);
});

export { SID };
