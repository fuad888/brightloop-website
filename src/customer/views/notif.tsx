/** @jsxImportSource hono/jsx */
// Renders one stored notification in the customer's language from its kind + params.
import type { Child } from "hono/jsx";
import type { Lang } from "../../i18n/strings";
import { ct } from "../i18n";
import { NOTIF_KINDS } from "../notifications/kinds";
import type { NotificationItem } from "../notifications/store";
import { STATUS_KEY, type OrderStatus } from "../dashboard";
import { LocalTime, fill, money } from "./ui";

export function renderNotification(lang: Lang, n: NotificationItem): Child {
  if (!n.kind) return ct(lang, "nt.generic");
  const p = n.params;
  const str = (k: string) => (p[k] === undefined ? "" : String(p[k]));
  const nodes: Record<string, Child> = {
    order: str("order"),
    receipt: str("receipt"),
    form: str("form"),
    // `status` is a customer status code ("in_progress", ...) that is translated here; older rows may hold plain text.
    status: str("status") in STATUS_KEY ? ct(lang, STATUS_KEY[str("status") as OrderStatus]) : str("status"),
    subject: str("subject"),
    text: str("text"),
    amount: typeof p.amountCents === "number" ? money(lang, p.amountCents, str("currency") || "USD") : "",
    due: typeof p.dueAt === "number" ? <LocalTime ms={p.dueAt} lang={lang} kind="date" /> : "",
  };
  return fill(ct(lang, NOTIF_KINDS[n.kind].key), nodes);
}
