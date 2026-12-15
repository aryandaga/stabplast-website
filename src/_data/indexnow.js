/**
 * IndexNow — instant URL submission to Bing, Yandex, Seznam, Naver.
 * =================================================================
 *
 * IndexNow lets a site PUSH changed URLs to participating search engines
 * instead of waiting to be crawled. Unlike Bing Webmaster Tools it needs no
 * account, no login and no verification token — ownership is proved by
 * hosting a key file at the site root.
 *
 * Why this matters here: Bing's index also feeds ChatGPT search, Microsoft
 * Copilot and DuckDuckGo, so this is the cheapest route into AI-assisted
 * discovery for a B2B supplier being researched by procurement teams.
 *
 * HOW IT WORKS
 *   1. `key` below is a public, randomly-generated identifier. It is NOT a
 *      secret — it is deliberately served to the whole world at
 *      https://stabplast.com/<key>.txt (see src/indexnow-key.njk). Anyone can
 *      read it; that is the design. It proves only that whoever submits URLs
 *      can write files to this domain.
 *   2. `npm run seo:ping` (scripts/submit-indexnow.mjs) reads the built
 *      sitemap and POSTs the URL list to the IndexNow API.
 *
 * ROTATING THE KEY
 *   Generate a new one with:
 *     node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
 *   Replace `key` below and redeploy. The old key file disappears with the
 *   next build, which invalidates it. There is no need to rotate routinely —
 *   only if you want to revoke a third party's ability to submit on your
 *   behalf.
 *
 * CONSTRAINTS (from the IndexNow spec)
 *   - key must be 8–128 characters, hexadecimal only.
 *   - the key file must be plain text containing ONLY the key.
 *   - submitted URLs must all be on the same host as the key file.
 *   - at most 10,000 URLs per request.
 */

export default {
  /** Public key. Served at /<key>.txt — not a secret. */
  key: "888ec373dc31db263220da4a5cbedc74",

  /**
   * IndexNow endpoint. Submitting to any one participating engine shares the
   * submission with all of them, so a single generic endpoint is enough.
   */
  endpoint: "https://api.indexnow.org/indexnow",
};
