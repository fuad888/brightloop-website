// Security headers carried over from the old vercel.json.
// connect-src no longer needs formsubmit.co: the contact form now posts to this Worker.
// challenges.cloudflare.com is Cloudflare Turnstile (script + its iframe).
// connect.facebook.net + www.facebook.com are the Meta Pixel; googletagmanager.com + google-analytics.com
// are GTM/GA4. Both load only after cookie consent, see consent.js.
// static.cloudflareinsights.com is Cloudflare's own first-party Web Analytics beacon (a zone-level
// setting, not something this app loads) — allowed so it isn't silently dropped by CSP.
export const CSP =
  "default-src 'self'; script-src 'self' https://challenges.cloudflare.com https://connect.facebook.net https://www.googletagmanager.com https://static.cloudflareinsights.com; " +
  "style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
  "img-src 'self' data: https://www.facebook.com https://www.google-analytics.com; " +
  "connect-src 'self' https://www.facebook.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://cloudflareinsights.com; " +
  "frame-src https://challenges.cloudflare.com; " +
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

export const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
};

export function applySecurityHeaders(h: Headers): void {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!h.has(k)) h.set(k, v);
}

/** JSON that is safe to place inside <script type="application/json">. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Client IP as set by Cloudflare. A client-sent X-Forwarded-For is never trusted. */
export function clientIp(req: Request): string {
  return req.headers.get("CF-Connecting-IP") || "unknown";
}

/** True when the request's Origin (or, failing that, Referer) is this same origin. */
export function sameOrigin(req: Request): boolean {
  const self = new URL(req.url).origin;
  const origin = req.headers.get("Origin");
  if (origin) return origin === self;
  const ref = req.headers.get("Referer");
  if (ref) {
    try {
      return new URL(ref).origin === self;
    } catch {
      return false;
    }
  }
  return false;
}
