/** @jsxImportSource hono/jsx */
// Admin UI building blocks. Same visual language as the public site (style.css) plus admin.css.
import type { Child } from "hono/jsx";
import { LANGS, LANG_NAMES } from "../i18n/strings";
import type { Field, ResourceDef } from "../models/resource";
import type { AdminUser } from "../models/users";

const LOGO = "/assets/logo.svg";

export const MESSAGES: Record<string, string> = {
  saved: "Saved.",
  created: "Created.",
  deleted: "Deleted.",
  uploaded: "Image uploaded.",
  password: "Password changed.",
  "2fa-on": "Two-factor authentication is on.",
  "2fa-off": "Two-factor authentication is off.",
  handled: "Lead updated.",
  user: "User saved.",
  reset: "Password reset. The user's sessions were signed out.",
};

function Head({ title }: { title: string }) {
  return (
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="robots" content="noindex, nofollow" />
      <title>{title} · BrightLoop admin</title>
      <link rel="icon" type="image/svg+xml" href={LOGO} />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="/assets/style.css?v=20261225" />
      <link rel="stylesheet" href="/assets/admin.css?v=20261206" />
      <script src="/assets/admin.js?v=20261113" defer></script>
    </head>
  );
}

export function Csrf({ token }: { token: string }) {
  return <input type="hidden" name="_csrf" value={token} />;
}

export function Notice({ msg, error }: { msg?: string; error?: string | string[] }) {
  const errors = error ? (Array.isArray(error) ? error : [error]) : [];
  return (
    <>
      {msg && MESSAGES[msg] ? <p class="admin-notice admin-notice--ok" role="status">{MESSAGES[msg]}</p> : null}
      {errors.length ? (
        <div class="admin-notice admin-notice--error" role="alert">
          {errors.map((e) => <p>{e}</p>)}
        </div>
      ) : null}
    </>
  );
}

/** Pages shown before login (login, 2FA, setup). */
export function AuthShell({ title, children }: { title: string; children: Child }) {
  return (
    <html lang="en">
      <Head title={title} />
      <body class="admin admin-auth">
        <div class="hero-bg" aria-hidden="true">
          <span class="rod rod--1"></span><span class="rod rod--2"></span><span class="rod rod--3"></span>
          <span class="rod rod--4"></span><span class="rod rod--5"></span>
        </div>
        <main class="auth-wrap">
          <a href="/" class="brand auth-brand">
            <img src={LOGO} alt="" width="34" height="34" class="brand-mark" />
            <span class="brand-word">Bright<span>Loop</span></span>
          </a>
          <div class="glass-card auth-card">
            <h1>{title}</h1>
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}

const NAV: { href: string; label: string; super?: boolean }[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/blog", label: "Blog" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/prices", label: "Prices" },
  { href: "/admin/faq", label: "FAQ" },
  { href: "/admin/quick-answers", label: "Chat quick answers" },
  { href: "/admin/about", label: "About page" },
  { href: "/admin/leads", label: "Leads", super: true },
  { href: "/admin/users", label: "Users", super: true },
  { href: "/admin/audit", label: "Audit log", super: true },
  { href: "/admin/account", label: "My account" },
];

const MEMBER_NAV: { href: string; label: string }[] = [
  { href: "/admin/my", label: "Dashboard" },
  { href: "/admin/my/services", label: "My services" },
  { href: "/admin/my/projects", label: "My projects" },
  { href: "/admin/my/profile", label: "My profile" },
  { href: "/admin/account", label: "My account" },
];

// Customer module sections (superadmin only; shown when CUSTOMER_LIVE is on, i.e. when `bell` is set).
const CUSTOMER_NAV = [
  { href: "/admin/orders", label: "Customer orders" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/payment-requests", label: "Payment requests" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/gifts", label: "Gift codes" },
  { href: "/admin/forms", label: "Forms" },
  { href: "/admin/support", label: "Support" },
];
// Member links of the same module (shown to members while CUSTOMER_LIVE is on).
const MEMBER_CUSTOMER_NAV = [
  { href: "/admin/my/orders", label: "My orders" },
  { href: "/admin/my/forms", label: "My forms" },
  { href: "/admin/my/payouts", label: "My payouts" },
];

export function AdminLayout({ title, user, csrf, active, bell, children }: { title: string; user: AdminUser; csrf: string; active: string; bell?: { unread: number }; children: Child }) {
  return (
    <html lang="en">
      <Head title={title} />
      <body class="admin">
        <header class="site-header scrolled admin-header">
          <div class="container nav">
            <a href="/admin" class="brand">
              <img src={LOGO} alt="" width="34" height="34" class="brand-mark" />
              <span class="brand-word">Bright<span>Loop</span></span>
              <span class="admin-badge">admin</span>
            </a>
            <div class="nav-actions">
              <span class="admin-user">{user.display_name} · {user.role}</span>
              <a href="/en" class="btn btn-glass btn-sm" target="_blank" rel="noopener">View site</a>
              <form method="post" action="/admin/logout" class="inline-form">
                <Csrf token={csrf} />
                <button type="submit" class="btn btn-glass btn-sm">Log out</button>
              </form>
            </div>
          </div>
        </header>
        <div class="container admin-shell">
          <nav class="admin-nav" aria-label="Admin">
            {(user.role === "member" ? MEMBER_NAV : NAV.filter((n) => !n.super || user.role === "superadmin")).map((n) => (
              <a href={n.href} aria-current={active === n.href ? "page" : undefined}>{n.label}</a>
            ))}
            {bell && user.role === "member" ? MEMBER_CUSTOMER_NAV.map((n) => <a href={n.href} aria-current={active === n.href ? "page" : undefined}>{n.label}</a>) : null}
            {bell && user.role === "superadmin" ? (
              <>
                {CUSTOMER_NAV.map((n) => <a href={n.href} aria-current={active === n.href ? "page" : undefined}>{n.label}</a>)}
                <a href="/admin/notifications" aria-current={active === "/admin/notifications" ? "page" : undefined} aria-label={`Notifications, ${bell.unread} unread`}>
                  Notifications{bell.unread > 0 ? <span class="nav-badge">{bell.unread > 99 ? "99+" : bell.unread}</span> : null}
                </a>
              </>
            ) : null}
          </nav>
          <main class="admin-main">
            <h1 class="admin-title">{title}</h1>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

// ---------- Form fields ----------

function inputFor(f: Field, name: string, value: unknown) {
  const v = value == null ? "" : String(value);
  switch (f.type) {
    case "textarea":
      return <textarea name={name} rows={f.rows ?? 4} maxlength={f.max}>{v}</textarea>;
    case "number":
      return <input type="number" name={name} value={v} min={f.min} max={f.max} step={1} />;
    case "checkbox":
      return <input type="checkbox" name={name} value="1" checked={v === "1"} />;
    case "email":
      return <input type="email" name={name} value={v} maxlength={f.max} />;
    default:
      return <input type="text" name={name} value={v} maxlength={f.type === "slug" ? 64 : f.max} pattern={f.type === "slug" ? "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?" : undefined} />;
  }
}

export function FieldRow({ f, row }: { f: Field; row: Record<string, unknown> }) {
  if (f.type === "checkbox") {
    return (
      <label class="check-field">
        {inputFor(f, f.name, row[f.name] ?? (f.name === "active" ? 1 : 0))}
        <span>{f.label}</span>
      </label>
    );
  }
  if (!f.i18n) {
    return (
      <label class="field">
        <span>{f.label}{f.required ? " *" : ""}</span>
        {inputFor(f, f.name, row[f.name])}
        {f.help ? <small class="help">{f.help}</small> : null}
      </label>
    );
  }
  return (
    <fieldset class="field i18n-field">
      <legend>{f.label}{f.required ? " *" : ""}</legend>
      <div class="i18n-grid">
        {LANGS.map((l) => (
          <label class="field">
            <span class="lang-tag" title={LANG_NAMES[l]}>{l.toUpperCase()}</span>
            {inputFor(f, `${f.name}_${l}`, row[`${f.name}_${l}`])}
          </label>
        ))}
      </div>
      {f.help ? <small class="help">{f.help}</small> : null}
    </fieldset>
  );
}

/** Full-admin "who owns this" dropdown for ownable resources/projects. Empty = no owner. */
export function OwnerSelect({ users, value }: { users: AdminUser[]; value: unknown }) {
  const current = value == null ? "" : String(value);
  return (
    <label class="field">
      <span>Owner</span>
      <select name="owner_user_id">
        <option value="" selected={current === ""}>— no owner —</option>
        {users.map((u) => (
          <option value={String(u.id)} selected={current === String(u.id)}>{u.display_name} ({u.username})</option>
        ))}
      </select>
      <small class="help">Who this is attributed to on the public site (the Team page, the "by" badge).</small>
    </label>
  );
}

export function ResourceForm({ def, row, action, csrf, users, extra }: { def: ResourceDef; row: Record<string, unknown>; action: string; csrf: string; users?: AdminUser[]; extra?: Child }) {
  return (
    <form method="post" action={action} class="glass-card admin-form">
      <Csrf token={csrf} />
      {def.fields.map((f) => <FieldRow f={f} row={row} />)}
      {def.ownable && users ? <OwnerSelect users={users} value={row.owner_user_id} /> : null}
      {extra}
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Save</button>
        <a href={`/admin/${def.key}`} class="btn btn-glass">Cancel</a>
      </div>
    </form>
  );
}

export function DeleteButton({ action, csrf, label = "Delete", confirm = "Delete this item? This cannot be undone." }: { action: string; csrf: string; label?: string; confirm?: string }) {
  return (
    <form method="post" action={action} class="inline-form" data-confirm={confirm}>
      <Csrf token={csrf} />
      <button type="submit" class="btn btn-danger btn-sm">{label}</button>
    </form>
  );
}

export function I18nInputs({ name, label, row, textarea, rows, max }: { name: string; label: string; row: Record<string, unknown>; textarea?: boolean; rows?: number; max: number }) {
  return (
    <FieldRow f={{ name, label, type: textarea ? "textarea" : "text", i18n: true, rows, max }} row={row} />
  );
}

export function fmtTime(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

export function Pager({ base, page, hasNext }: { base: string; page: number; hasNext: boolean }) {
  const sep = base.includes("?") ? "&" : "?";
  return (
    <div class="pager">
      {page > 1 ? <a class="btn btn-glass btn-sm" href={`${base}${sep}page=${page - 1}`}>← Newer</a> : <span></span>}
      {hasNext ? <a class="btn btn-glass btn-sm" href={`${base}${sep}page=${page + 1}`}>Older →</a> : null}
    </div>
  );
}
