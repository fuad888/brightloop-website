// /api/chat (ported from the old api/chat.js) and /api/contact (lead form -> D1).
import Anthropic from "@anthropic-ai/sdk";
import { Hono, type Context } from "hono";
import type { AppEnv } from "../env";
import { isLang, t } from "../i18n/strings";
import { clientIp, sameOrigin } from "../lib/security";
import { isEmail, oneLine, str } from "../lib/validate";
import { cacheKey, cachedReply, storeReply } from "../models/chat";
import { buildSystemPrompt, loadContent, serviceOptions } from "../models/content";
import { tr } from "../models/db";
import { createLead } from "../models/leads";
import { hit } from "../models/ratelimit";
import { checkChatPass, issueChatPass, turnstileSiteKey, verifyTurnstile } from "../lib/turnstile";

const MODEL = "claude-opus-5-5";
const MAX_MESSAGES = 10;
const MAX_CHARS = 500;
const MAX_TOTAL_CHARS = 4000;
const RATE_LIMIT = 15;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_BODY_BYTES = 16 * 1024;

const LEAD_LIMIT = 5;
const LEAD_WINDOW_MS = 60 * 60 * 1000;

// Exact hosts only: a pattern like brightloop*.workers.dev would match other people's Workers.
// The Origin header stops other websites from embedding this endpoint; it does not stop scripts,
// which is why the rate limit and the spend cap on the Anthropic account still matter.
function allowedOrigins(c: Context<AppEnv>): Set<string> {
  const set = new Set(["https://brightloop.live", "https://www.brightloop.live"]);
  const preview = (c.env.PREVIEW_HOST || "").trim().toLowerCase();
  if (/^[a-z0-9.-]+\.workers\.dev$/.test(preview)) set.add(`https://${preview}`);
  // Local development (`wrangler dev`) only: the request itself is on localhost.
  const self = new URL(c.req.url);
  if (self.hostname === "localhost" || self.hostname === "127.0.0.1") set.add(self.origin);
  return set;
}

type ChatMessage = { role: "user" | "assistant"; content: string };

function cleanMessages(raw: unknown): ChatMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const messages: ChatMessage[] = raw.slice(-MAX_MESSAGES).map((m) => ({
    role: m && (m as { role?: unknown }).role === "assistant" ? "assistant" : "user",
    content: m && typeof (m as { content?: unknown }).content === "string" ? ((m as { content: string }).content).trim().slice(0, MAX_CHARS) : "",
  }));
  if (messages.some((m) => !m.content)) return null;
  let total = messages.reduce((sum, m) => sum + m.content.length, 0);
  while (messages.length > 1 && (total > MAX_TOTAL_CHARS || messages[0].role !== "user")) {
    total -= messages.shift()!.content.length;
  }
  if (messages[0].role !== "user" || messages[messages.length - 1].role !== "user") return null;
  return messages;
}

async function readJson(c: Context<AppEnv>): Promise<unknown> {
  const len = Number(c.req.header("Content-Length") || "0");
  if (len > MAX_BODY_BYTES) return null;
  const text = await c.req.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = new Hono<AppEnv>();

api.use("*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

api.get("/chat", (c) => c.json({ ready: Boolean(c.env.ANTHROPIC_API_KEY) }));

api.post("/chat", async (c) => {
  if (!c.env.ANTHROPIC_API_KEY) return c.json({ error: "not_configured" }, 503);
  if (!allowedOrigins(c).has(c.req.header("Origin") || "")) return c.json({ error: "forbidden_origin" }, 403);

  // Cloudflare sets CF-Connecting-IP to the connecting client; a client-sent value is not trusted.
  const count = await hit(c.env.DB, "chat", clientIp(c.req.raw), RATE_WINDOW_MS);
  if (count > RATE_LIMIT) return c.json({ error: "rate_limited" }, 429);

  const body = (await readJson(c)) as { messages?: unknown; turnstile?: unknown; pass?: unknown } | null;
  const messages = cleanMessages(body && body.messages);
  if (!messages) return c.json({ error: "invalid_messages" }, 400);

  // Turnstile: checked once per conversation; afterwards the signed pass is enough.
  let pass: string | undefined;
  if (turnstileSiteKey(c.env) && !(await checkChatPass(c.env, body?.pass))) {
    if (!(await verifyTurnstile(c.env, body?.turnstile, clientIp(c.req.raw), "chat"))) return c.json({ error: "captcha" }, 403);
    pass = await issueChatPass(c.env);
  }
  const json = (data: Record<string, unknown>, status: 200 | 429 | 500 | 502 = 200) => c.json(pass ? { ...data, pass } : data, status);

  const key = cacheKey(messages);
  const cached = await cachedReply(c.env.DB, key);
  if (cached) return json({ reply: cached, cached: true });

  const content = await loadContent(c.env.DB);
  const client = new Anthropic({ apiKey: c.env.ANTHROPIC_API_KEY, timeout: 60_000, maxRetries: 1 });

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 1500,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: buildSystemPrompt(content, { panelLive: c.env.CUSTOMER_LIVE === "true" }),
      messages,
    });

    if (response.stop_reason === "refusal") {
      return json({ reply: "I can't help with that here. For anything about BrightLoop's services, message us on WhatsApp: +994 50 442 22 24." });
    }

    // The widget shows replies as plain text, so markdown the model adds anyway
    // (bold, headings, inline code) would appear as literal ** and # characters.
    const reply = response.content
      .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .replace(/\*\*(.+?)\*\*/gs, "$1")
      .replace(/__(.+?)__/gs, "$1")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/`([^`\n]+)`/g, "$1")
      .trim();

    if (!reply) return json({ error: "empty_reply" }, 502);
    if (response.stop_reason === "end_turn") c.executionCtx.waitUntil(storeReply(c.env.DB, key, reply));
    return json({ reply });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: "rate_limited" }, 429);
    if (error instanceof Anthropic.APIError) {
      console.error("Anthropic API error", error.status, error.message);
      return json({ error: "upstream_error" }, 502);
    }
    console.error("Chat handler error", error);
    return json({ error: "server_error" }, 500);
  }
});

api.post("/contact", async (c) => {
  const type = c.req.header("Content-Type") || "";
  const isJson = type.startsWith("application/json");
  let data: Record<string, unknown> | null = null;
  if (isJson) {
    data = (await readJson(c)) as Record<string, unknown> | null;
  } else if (type.startsWith("application/x-www-form-urlencoded") || type.startsWith("multipart/form-data")) {
    if (Number(c.req.header("Content-Length") || "0") <= MAX_BODY_BYTES) {
      const form = await c.req.formData();
      data = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
    }
  }
  const langRaw = data && typeof data.language === "string" ? data.language : "en";
  const lang = isLang(langRaw) ? langRaw : "en";

  const fail = (status: 400 | 403 | 429, error: string, key: string) =>
    isJson ? c.json({ ok: false, error }, status) : c.text(t(lang, key), status);

  if (!sameOrigin(c.req.raw) && !allowedOrigins(c).has(c.req.header("Origin") || "")) return fail(403, "forbidden_origin", "form.failed");
  if (!data) return fail(400, "invalid", "form.invalid");

  const ok = () => (isJson ? c.json({ ok: true }) : c.redirect(`/${lang}/contact?sent=1#contact`, 303));

  // Bots that fill the hidden field get a normal-looking success and nothing is stored.
  if (str(data._honey, 100)) return ok();

  const name = oneLine(data.name, 100);
  const email = oneLine(data.email, 150);
  const message = str(data.message, 3000);
  const phone = oneLine(data.phone, 30);
  const callback = data.callback === "1";
  const serviceKey = oneLine(data.service, 80);
  const planSlug = oneLine(data.plan, 60);
  if (!name || !isEmail(email) || !message) return fail(400, "invalid", "form.invalid");

  // Turnstile (when configured). The JS form sends the token as `turnstile`.
  if (turnstileSiteKey(c.env) && !(await verifyTurnstile(c.env, data.turnstile ?? data["cf-turnstile-response"], clientIp(c.req.raw), "contact"))) {
    return fail(403, "captcha", "form.captcha");
  }

  const option = serviceOptions("en").find((o) => o.value === serviceKey);
  let service = option ? option.en : "Something else";
  // The dropdown no longer lists plans directly — a plan preselected via ?plan= on /contact
  // travels in this separate hidden field instead, so it isn't lost from the lead record.
  if (planSlug) {
    const content = await loadContent(c.env.DB);
    const price = content.prices.find((p) => p.slug === planSlug);
    if (price) service += ` (plan: ${tr(price, "name", "en")})`;
  }

  const count = await hit(c.env.DB, "lead", clientIp(c.req.raw), LEAD_WINDOW_MS);
  if (count > LEAD_LIMIT) return fail(429, "rate_limited", "form.failed");

  const contact = [phone && `Phone: ${phone}`, callback && "Call back requested"].filter(Boolean).join("\n");
  await createLead(c.env.DB, { name, email, service, message: contact ? `${message}\n\n${contact}` : message, language: lang });
  return ok();
});
