import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const MAX_MESSAGES = 10;
const MAX_CHARS = 500;
const MAX_TOTAL_CHARS = 4000;
const RATE_LIMIT = 15;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED_IPS = 5000;

// Exact hosts only: a pattern like brightloop*.vercel.app would match other people's Vercel projects.
// The Origin header stops other websites from embedding this endpoint; it does not stop scripts,
// which is why the rate limit and the spend cap on the Anthropic account still matter.
const ALLOWED_ORIGINS = new Set([
  "https://brightloop.live",
  "https://www.brightloop.live",
  "https://brightloop-red.vercel.app",
]);

const SYSTEM = `You are the website assistant for BrightLoop, a small agency that builds websites, AI chatbots, and business automation for local (Azerbaijan) and international clients. You are also a live demo of the chatbots BrightLoop builds, so be helpful, warm, and concise.

Facts you can rely on:
- Services: (1) Web development: custom, fast, SEO-ready websites and landing pages, mobile-first, e-commerce and booking ready, multilingual (EN/AZ). (2) AI chatbots for websites, WhatsApp, and Instagram DM that answer from the client's prices, menu, or FAQ, hand over to a human when needed, and capture leads and bookings, 24/7 in any language. (3) Business automation: connecting tools, e.g. new lead to a CRM or Google Sheets with an instant alert, automatic replies and follow-ups, scheduled invoices, reports, and reminders, custom API integrations.
- Pricing (one-time projects, USD): Starter $450 (1 landing page or site, up to 5 sections, basic SEO, email support). Growth $1,350, most popular (full multi-page website, AI chatbot integration, core automation workflows, 30 days of support). Enterprise: custom quote (multiple sites or apps, advanced AI and automation, dedicated integration work, priority support).
- Timelines: most websites launch in 1-2 weeks; chatbots and automations usually take 1-3 weeks.
- Process: Discover, Design & Build, Launch, Grow & Support.
- Payments: milestones, typically 50% upfront and 50% on delivery. Two rounds of revisions per stage. The client owns the site, code, domain, and content after final payment.
- Running costs: a domain (about $10-20 a year) and hosting, free or low-cost for most sites; chatbots have a usage fee based on message volume, estimated with the client upfront.
- Contact: WhatsApp +994 50 442 22 24, email office@brightloop.live, Instagram @brightloop, or the contact form on this page. The team replies within 24 hours.

How to answer:
- Reply in the language the visitor writes in (Azerbaijani, English, Russian, Turkish, or other).
- Keep replies short: 1-4 sentences, plain text, no markdown headings or tables.
- Only state facts listed above. For anything else (exact quotes for custom work, availability, technical specifics you are unsure of), say the team will confirm and suggest WhatsApp or the contact form.
- When a visitor shows interest in a project, ask one short question about their business or goal, then invite them to message on WhatsApp or use the contact form.
- Stay on topic: BrightLoop, its services, and how they could help the visitor's business. Politely decline unrelated requests.`;

const hits = new Map();

// Replies to a conversation's first question, reused when someone asks the same thing.
// Only first questions are cached: later answers depend on the earlier conversation.
// Lives in this function instance's memory, so it resets when Vercel starts a new instance.
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHED = 500;
const replies = new Map();

function cacheKey(messages) {
  if (messages.length !== 1) return null;
  const key = messages[0].content
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  return key && key.length <= 200 ? key : null;
}

function cachedReply(key) {
  const entry = key && replies.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    replies.delete(key);
    return null;
  }
  return entry.reply;
}

function storeReply(key, reply) {
  if (!key) return;
  replies.delete(key);
  replies.set(key, { reply, at: Date.now() });
  while (replies.size > MAX_CACHED) replies.delete(replies.keys().next().value);
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.delete(ip);
  hits.set(ip, recent);
  // Map keeps insertion order, so the first keys are the least recently seen IPs.
  while (hits.size > MAX_TRACKED_IPS) hits.delete(hits.keys().next().value);
  return recent.length > RATE_LIMIT;
}

function cleanMessages(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const messages = raw.slice(-MAX_MESSAGES).map((m) => ({
    role: m && m.role === "assistant" ? "assistant" : "user",
    content: m && typeof m.content === "string" ? m.content.trim().slice(0, MAX_CHARS) : "",
  }));
  if (messages.some((m) => !m.content)) return null;
  let total = messages.reduce((sum, m) => sum + m.content.length, 0);
  while (messages.length > 1 && (total > MAX_TOTAL_CHARS || messages[0].role !== "user")) {
    total -= messages.shift().content.length;
  }
  if (messages[0].role !== "user" || messages[messages.length - 1].role !== "user") return null;
  return messages;
}

export default async function handler(req, res) {
  const configured = Boolean(process.env.ANTHROPIC_API_KEY);

  if (req.method === "GET") {
    res.status(200).json({ ready: configured });
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }
  if (!configured) {
    res.status(503).json({ error: "not_configured" });
    return;
  }

  if (!ALLOWED_ORIGINS.has(req.headers.origin || "")) {
    res.status(403).json({ error: "forbidden_origin" });
    return;
  }

  // Vercel sets x-real-ip to the connecting client; a client-sent value is not trusted.
  const ip = String(req.headers["x-real-ip"] || "unknown");
  if (rateLimited(ip)) {
    res.status(429).json({ error: "rate_limited" });
    return;
  }

  const messages = cleanMessages(req.body && req.body.messages);
  if (!messages) {
    res.status(400).json({ error: "invalid_messages" });
    return;
  }

  const key = cacheKey(messages);
  const cached = cachedReply(key);
  if (cached) {
    res.status(200).json({ reply: cached, cached: true });
    return;
  }

  const client = new Anthropic();

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 1500,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: SYSTEM,
      messages,
    });

    if (response.stop_reason === "refusal") {
      res.status(200).json({ reply: "I can't help with that here. For anything about BrightLoop's services, message us on WhatsApp: +994 50 442 22 24." });
      return;
    }

    const reply = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();

    if (!reply) {
      res.status(502).json({ error: "empty_reply" });
      return;
    }
    if (response.stop_reason === "end_turn") storeReply(key, reply);
    res.status(200).json({ reply });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      res.status(429).json({ error: "rate_limited" });
    } else if (error instanceof Anthropic.APIError) {
      console.error("Anthropic API error", error.status, error.message);
      res.status(502).json({ error: "upstream_error" });
    } else {
      console.error("Chat handler error", error);
      res.status(500).json({ error: "server_error" });
    }
  }
}
