import type { Lang } from "./i18n/strings";
import type { AdminUser, Session } from "./models/users";

export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  SITE_URL: string;
  PREVIEW_HOST?: string;
  ANTHROPIC_API_KEY?: string;
  SETUP_TOKEN?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  MCP_TOKEN?: string;
  ABOUT_LIVE?: string;
  /** Customer module switch: "true" opens /account/*, anything else = 404. */
  CUSTOMER_LIVE?: string;
  /** Sender address for customer emails, e.g. "BrightLoop <noreply@brightloop.live>" (Resend). */
  EMAIL_FROM?: string;
  /** Secret: Resend API key. Without it (and without EMAIL_DEV_LOG) customer emails are not sent. */
  RESEND_API_KEY?: string;
  /** Secret: base64 of 32 random bytes. Encrypts phone/VOEN/TOTP secrets and keys the code/recovery hashes. */
  CUSTOMER_DATA_KEY?: string;
  /** LOCAL TESTING ONLY ("true" logs customer emails incl. links/codes). Never set outside .dev.vars. */
  EMAIL_DEV_LOG?: string;
  /** LOCAL TESTING ONLY ("off" or "mock" replaces the MX/HIBP network checks). Never set outside .dev.vars. */
  CUSTOMER_NET_CHECKS?: string;
  /** Online payments switch ("true" only when the payments module is ready; Release 1 has none). */
  PAYMENTS_LIVE?: string;
  /** Payment provider name ("payriff", or "fake" locally). Unused in Release 1 (manual payments only). */
  PAYMENT_PROVIDER?: string;
  /** Address that gets the superadmin emails (new order, payment reported). Without it only the admin bell is used. */
  ADMIN_NOTIFY_EMAIL?: string;
}

export type Vars = {
  lang: Lang;
  user: AdminUser;
  session: Session;
  /** Superadmin bell (customer module): unread admin notifications. Undefined when the customer module is off. */
  adminBell?: { unread: number };
};

export type AppEnv = { Bindings: Env; Variables: Vars };
