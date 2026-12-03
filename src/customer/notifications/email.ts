// Email delivery. The rest of the customer module only knows the EmailSender interface, so the provider
// (Resend today) can be swapped without touching callers.
import type { Env } from "../../env";

/** What sending needs from a request: its URL (local-host check) and waitUntil. A Hono Context satisfies it; so does a plain object. */
export interface MailCtx {
  req: { url: string };
  executionCtx: { waitUntil(p: Promise<unknown>): void };
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  /** Resolves true when the provider accepted the message. Never throws. */
  send(msg: EmailMessage): Promise<boolean>;
}

class ResendSender implements EmailSender {
  constructor(private apiKey: string, private from: string) {}

  async send(msg: EmailMessage): Promise<boolean> {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html }),
        signal: AbortSignal.timeout(8000),
      });
      // Only the status is logged: the response body can echo the recipient address.
      if (!res.ok) console.error("Resend rejected an email, status", res.status);
      return res.ok;
    } catch (e) {
      console.error("Resend request failed", e instanceof Error ? e.name : "error");
      return false;
    }
  }
}

/** True for the hosts a developer machine serves from. Used for every local-only behaviour of the module. */
export function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * LOCAL TESTING ONLY (EMAIL_DEV_LOG="true"): prints the whole email, including links and codes, as one JSON line.
 * The guard lives here, not in the callers: unless the caller proved a local host, sending THROWS, so a future cron or
 * queue path (which has no request host) can never write tokens to production logs.
 */
class DevLogSender implements EmailSender {
  constructor(private isLocal: boolean) {}
  async send(msg: EmailMessage): Promise<boolean> {
    if (!this.isLocal) throw new Error("EMAIL_DEV_LOG is a local-testing switch and refuses to log emails outside a local host");
    console.log("[EMAIL-DEV] " + JSON.stringify({ to: msg.to, subject: msg.subject, text: msg.text }));
    // Test hook (local only, see the guard above): addresses starting with "sendfail" simulate a provider outage so the
    // retry queue can be exercised without a real provider.
    return !/^sendfail/i.test(msg.to);
  }
}

/** Used when no provider is configured: the email is dropped, nothing sensitive is logged. */
class NullSender implements EmailSender {
  async send(): Promise<boolean> {
    console.warn("Customer email not sent: no email provider configured (RESEND_API_KEY / EMAIL_FROM).");
    return false;
  }
}

/** `isLocal` must come from the request host (or be false when there is none, e.g. cron): see DevLogSender. */
export function getEmailSender(env: Env, isLocal: boolean): EmailSender {
  if (env.EMAIL_DEV_LOG === "true") return new DevLogSender(isLocal);
  const key = (env.RESEND_API_KEY || "").trim();
  const from = (env.EMAIL_FROM || "").trim();
  if (key && from) return new ResendSender(key, from);
  return new NullSender();
}

/** True when some provider will accept messages (Resend keys, or the local dev log). */
export function emailConfigured(env: Env): boolean {
  return env.EMAIL_DEV_LOG === "true" || !!((env.RESEND_API_KEY || "").trim() && (env.EMAIL_FROM || "").trim());
}

/** Sends after the response is returned, so response time does not depend on the email provider. */
export function sendLater(c: MailCtx, env: Env, msg: EmailMessage): void {
  const sender = getEmailSender(env, isLocalHost(new URL(c.req.url).hostname));
  c.executionCtx.waitUntil(
    sender.send(msg).then(
      () => undefined,
      (e) => console.error("Customer email not sent:", e instanceof Error ? e.message : "error"),
    ),
  );
}
