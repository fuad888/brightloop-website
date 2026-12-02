// Helpers shared by the customer route files.
import type { Env } from "../env";
import { isPwnedPassword } from "./netchecks";
import type { CCtx } from "./security";
import { ct } from "./i18n";
import type { Lang } from "../i18n/strings";

/** Renders a JSX page as an HTML response. */
export function page(c: CCtx, node: { toString(): string }, status = 200) {
  return c.html("<!doctype html>" + node.toString(), status as 200);
}

export const PASSWORD_MAX = 200;

// Same rules as the live checklist in public/assets/account.js (Unicode-aware, so AZ/DE letters count).
export function passwordRulesOk(pw: string): boolean {
  return pw.length >= 10 && pw.length <= PASSWORD_MAX && /\p{Ll}/u.test(pw) && /\p{Lu}/u.test(pw) && /[^\p{L}\p{N}]/u.test(pw);
}

/** Message for a rejected new password, or null when it is acceptable (rules first, then the breach check). */
export async function newPasswordProblem(env: Env, lang: Lang, pw: string): Promise<string | null> {
  if (!passwordRulesOk(pw)) return ct(lang, "err.pwRules");
  if (await isPwnedPassword(env, pw)) return ct(lang, "err.pwLeaked");
  return null;
}

export const HOUR_MS = 3_600_000;

/**
 * Names end up in emails sent from our domain, so they must not carry links or addresses (branded phishing):
 * no "/", ":" or "@" and nothing domain-like such as "evil.com".
 */
export function plainName(s: string): boolean {
  return !/[/:@]/.test(s) && !/[\p{L}\p{N}-]{2,}\.\p{L}{2,}/u.test(s);
}
