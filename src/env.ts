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
}

export type Vars = {
  lang: Lang;
  user: AdminUser;
  session: Session;
};

export type AppEnv = { Bindings: Env; Variables: Vars };
