/** @jsxImportSource hono/jsx */
// Small shared view pieces for the customer panel.
import { azDate } from "../../lib/az-date";
import type { Child } from "hono/jsx";
import type { Lang } from "../../i18n/strings";
import { ct } from "../i18n";

export function Csrf({ token }: { token: string }) {
  return <input type="hidden" name="_csrf" value={token} />;
}

export function Notice({ kind, children, role }: { kind: "info" | "warn" | "ok" | "error"; children: Child; role?: "alert" | "status" }) {
  return (
    <div class={`notice notice--${kind}`} role={role ?? (kind === "error" ? "alert" : "status")}>
      {children}
    </div>
  );
}

/** Splits "text {a} text {b}" and drops the given nodes in place of the placeholders. */
export function fill(template: string, nodes: Record<string, Child>): Child[] {
  return template.split(/(\{\w+\})/).map((part) => {
    const m = /^\{(\w+)\}$/.exec(part);
    return m && m[1] in nodes ? nodes[m[1]] : part;
  });
}

const LOCALE: Record<Lang, string> = { en: "en-GB", de: "de-DE", az: "az-AZ" }; // az dates come from azDate()

/** Money from integer minor units (cents) for display, e.g. 40000 + "USD" -> "$400.00". */
export function money(lang: Lang, cents: number, currency: string): string {
  const n = cents / 100;
  if (!/^[A-Z]{3}$/.test(currency)) return `${n.toFixed(2)} ${currency}`;
  try {
    // "en-US" so USD reads "$400.00" (en-GB would print "US$400.00").
    return new Intl.NumberFormat(lang === "en" ? "en-US" : LOCALE[lang], { style: "currency", currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

/**
 * A timestamp. The server prints it in UTC (readable without JavaScript); account.js replaces the text with the browser's
 * locale and time zone (Intl.DateTimeFormat, data-local="time" | "datetime" | "date"). `suffix` is appended by the script only.
 */
export function LocalTime({ ms, lang, kind, suffix }: { ms: number; lang: Lang; kind: "time" | "datetime" | "date"; suffix?: string }) {
  const opts: Intl.DateTimeFormatOptions =
    kind === "time"
      ? { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }
      : kind === "date"
        ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
        : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" };
  const d = new Date(ms);
  const hm = d.toISOString().slice(11, 16);
  const local = lang === "az" && kind !== "time" ? azDate(d, true) + (kind === "datetime" ? `, ${hm}` : "") : new Intl.DateTimeFormat(LOCALE[lang], opts).format(d);
  const text = local + (kind === "date" ? "" : " UTC");
  return (
    <time datetime={new Date(ms).toISOString()} data-local={kind} data-suffix={suffix}>
      {text}
    </time>
  );
}

/** Live password checklist (updated by account.js; server-rendered in the "not met" state). */
export function PwRules({ lang }: { lang: Lang }) {
  const rules: { key: string; label: string }[] = [
    { key: "len", label: ct(lang, "pw.len") },
    { key: "lower", label: ct(lang, "pw.lower") },
    { key: "upper", label: ct(lang, "pw.upper") },
    { key: "special", label: ct(lang, "pw.special") },
  ];
  return (
    <>
      <ul class="pw-rules" id="pwRules" aria-live="polite" aria-label={ct(lang, "pw.aria")}>
        {rules.map((r) => (
          <li data-rule={r.key} data-met={ct(lang, "pw.met")} data-unmet={ct(lang, "pw.unmet")}>
            <span class="rule-mark" aria-hidden="true"></span>
            {r.label} <span class="sr-only">{ct(lang, "pw.unmet")}</span>
          </li>
        ))}
      </ul>
      <p class="pw-note">{ct(lang, "pw.note")}</p>
    </>
  );
}

/** Cloudflare Turnstile mount point (account.js renders the widget); nothing when no keys are configured. */
export function TurnstileBox({ siteKey, action }: { siteKey: string | null; action: string }) {
  if (!siteKey) return null;
  return <div class="turnstile-box" data-turnstile-action={action}></div>;
}

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? (
    <span class="field-error" id={id} role="alert">
      {msg}
    </span>
  ) : null;
}
