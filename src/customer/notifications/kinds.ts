// Notification kinds: which translated text a stored notification uses and which filter group it belongs to.
// Notification rows store only `kind` + a small params object (order number, amount in cents, due date, ...), so no free
// personal text sits in the table and the text always follows the customer's current language.
import type { CKey } from "../i18n";

export type NotifCategory = "payment" | "support" | "order" | "account" | "news" | "receipt";

export const NOTIF_KINDS = {
  "account.password_changed": { category: "account", key: "n.account.password_changed" },
  "account.mfa_on": { category: "account", key: "n.account.mfa_on" },
  "account.mfa_off": { category: "account", key: "n.account.mfa_off" },
  // Used by the order / payment / support / news stages (texts come from the approved prototype).
  "payment.final_requested": { category: "payment", key: "n.payment.final_requested" },
  "payment.deposit_due": { category: "payment", key: "n.payment.deposit_due" },
  "payment.reported": { category: "payment", key: "n.payment.reported" },
  "payment.rejected": { category: "payment", key: "n.payment.rejected" },
  "payment.request": { category: "payment", key: "n.payment.request" },
  "subscription.paused": { category: "payment", key: "n.subscription.paused" },
  "order.cancelled": { category: "order", key: "n.order.cancelled" },
  "order.refund_proposed": { category: "order", key: "n.order.refund_proposed" },
  "order.cancel_requested": { category: "order", key: "n.order.cancel_requested" },
  "order.cancel_rejected": { category: "order", key: "n.order.cancel_rejected" },
  "order.handover": { category: "order", key: "n.order.handover" },
  "order.handover_removed": { category: "order", key: "n.order.handover_removed" },
  "order.seller_changed": { category: "order", key: "n.order.seller_changed" },
  "order.reminder": { category: "order", key: "n.order.reminder" },
  "receipt.payment_received": { category: "receipt", key: "n.receipt.payment_received" },
  "order.form_new": { category: "order", key: "n.order.form_new" },
  "order.form_changes": { category: "order", key: "n.order.form_changes" },
  "order.status_changed": { category: "order", key: "n.order.status_changed" },
  "support.replied": { category: "support", key: "n.support.replied" },
  "news.post": { category: "news", key: "n.news.post" },
} as const satisfies Record<string, { category: NotifCategory; key: CKey }>;

export type NotifKind = keyof typeof NOTIF_KINDS;

export const isNotifKind = (k: string): k is NotifKind => Object.prototype.hasOwnProperty.call(NOTIF_KINDS, k);

/** Params: strings and numbers only. `amountCents` + `currency` and `dueAt` (epoch ms) are formatted when displayed. */
export type NotifParams = Record<string, string | number>;

/** Filter chips group "receipt" with "payment". */
export const FILTERS = ["all", "unread", "payment", "support", "order", "account", "news"] as const;
export type NotifFilter = (typeof FILTERS)[number];
export const isFilter = (f: unknown): f is NotifFilter => typeof f === "string" && (FILTERS as readonly string[]).includes(f);
