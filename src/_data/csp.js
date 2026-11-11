/**
 * Content-Security-Policy — single source of truth.
 * Emitted into the generated Netlify `_headers` file by src/headers.njk.
 *
 * WHY NOT netlify.toml: Netlify combines every header rule that matches a path,
 * and the browser then enforces ALL resulting policies. A strict "/*" CSP would
 * therefore also bind /admin/, whose Content Manager (Decap CMS) needs
 * 'unsafe-eval'. Instead, `site` is applied to each public section by name
 * (derived from the built pages, so new sections are covered automatically)
 * and `admin` to /admin/* only — the two never overlap.
 *
 * `site` = the policy enforced since 2026-07-09, plus (2026-11) the Microsoft
 * Clarity hosts it was missing: Clarity's loader (www.clarity.ms/tag/…) pulls
 * its real script from scripts.clarity.ms and beacons via c.clarity.ms/c.gif +
 * c.bing.com — all three were being blocked, so Clarity never recorded.
 * Covers Google Fonts, GA4 / Tag Manager, Cloudflare Turnstile, the Google Maps
 * iframe and Microsoft Clarity.
 * If a new external origin is added, update this list or the browser blocks it.
 */
const join = (directives) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

export default {
  site: join({
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "https://www.googletagmanager.com",
      "https://challenges.cloudflare.com",
      "https://www.clarity.ms",
      "https://scripts.clarity.ms",
    ],
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "https://fonts.gstatic.com"],
    "img-src": [
      "'self'",
      "data:",
      "https://www.googletagmanager.com",
      "https://www.google-analytics.com",
      "https://*.clarity.ms",
      "https://c.bing.com",
    ],
    "frame-src": ["https://www.google.com", "https://challenges.cloudflare.com"],
    "connect-src": [
      "'self'",
      "https://www.google-analytics.com",
      "https://www.googletagmanager.com",
      "https://region1.google-analytics.com",
      "https://*.clarity.ms",
      "https://c.bing.com",
    ],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
    "frame-ancestors": ["'self'"],
  }),

  // Content Manager (/admin/*). Everything is self-hosted and every API call
  // (Netlify Identity /.netlify/identity, Git Gateway /.netlify/git) is
  // same-origin. Decap needs 'unsafe-eval' (its config validator compiles
  // schemas at runtime) and blob: for photo previews before upload.
  admin: join({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "font-src": ["'self'", "data:"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'", "blob:"],
    "frame-src": ["'self'", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "connect-src": ["'self'", "blob:"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
    "frame-ancestors": ["'none'"],
  }),
};
