# Stabplast Chemo Industries — corporate website

Static marketing site for Stabplast Chemo Industries Pvt Ltd (PVC stabilizer
manufacturer, Amravati, India). Built with **Eleventy 3** (ESM), deployed to
**Netlify** (site `unique-hotteok-7bf2b2`) at the custom domain
**https://stabplast.com** (remote: `github.com/aryandaga/stabplast-website`,
branch `main` — Netlify CI builds directly from GitHub on every push).

## Stack

- **Eleventy ^3.0** (`"type": "module"` — all config/data files are ESM)
- **Nunjucks** templates (`.njk`), Markdown also wired through njk
- **@11ty/eleventy-img ^5** — responsive `{% image %}` shortcode (AVIF/WebP/JPEG)
- **html-minifier-terser** — HTML minified only when `ELEVENTY_RUN_MODE === "build"`
- Plain hand-written CSS (no framework/preprocessor) + one vanilla-JS
  progressive-enhancement file. No client framework, no bundler, no tests, no linter.
- npm is the package manager (`package-lock.json`).

## Commands

```
npm run dev     # eleventy --serve (localhost:8080)
npm start       # same, --quiet
npm run build   # eleventy → _site/ (minifies HTML)
npm run clean   # rimraf _site
```

Deploy = push to `main`; Netlify (build config in `netlify.toml`) runs
`npm run build` and publishes `_site/`. No manual deploy step. GitHub Pages is
retired; `.github/workflows/deploy.yml` was deleted.

## Layout

```
netlify.toml              Netlify build config + security headers (HSTS etc. — NOT the CSP) +
                          /api/contact → Netlify Function rewrite + long-cache headers
netlify/functions/contact.mjs  same-origin contact-form proxy (forwards to Apps Script
                          URL held in the FORM_ENDPOINT Netlify env var, not in repo)
.eleventy.js              config: HtmlBasePlugin, passthroughs, filters, collections,
                          dirs (src → _site) — no pathPrefix (root domain)
src/
  _config/image-shortcode.js   responsive <picture> shortcode (alt text REQUIRED — throws)
  _data/                  ALL site content lives here as JS modules:
    site.js               company facts, contact, SEO defaults, form endpoint,
                          Turnstile site key, buildId cache-buster  ← single source of truth
    nav.js                header nav; Products/Applications dropdowns derived from data below
    products.js           exports { categories, items } — 8 categories, product records
    applications.js       application records; `detail: true` ⇒ gets own page
    appDetails.js         = applications.filter(a => a.detail) (feeds pagination)
    home.js               homepage content: heroSlides, stats, services, sustainability
    csp.js                Content-Security-Policy strings: `site` + `admin` (see below)
  admin/                  Content Manager (Decap CMS): index.html + config.yml, copied
                          verbatim to /admin/ (never templated)
  articles/*.md           Knowledge Hub articles — written by hand OR by the owners via
                          the Content Manager (front matter: title, description, date,
                          image, imageAlt, draft)
  assets/uploads/         photos uploaded through the Content Manager
  headers.njk             generates Netlify `_headers` (per-section CSP)
  _includes/
    layouts/base.njk      HTML shell: SEO/OG/JSON-LD, fonts, CSS/JS with ?v=buildId,
                          WhatsApp float, to-top button
    partials/             header.njk (nav + dropdowns), footer.njk, product-card.njk
  index.njk               homepage (hero slider, stats band, categories, apps, services)
  about.njk, contact.njk, products.njk, applications.njk
  products-category.njk   paginates products.categories → /products/{categorySlug}/
  product.njk             paginates products.items (size 1) → /products/{slug}/
  application.njk         paginates appDetails → /applications/{slug}/
  sitemap.njk, robots.txt, favicon.svg
  styles/                 tokens.css (design tokens) → global.css → home.css
  assets/images/          source images consumed by the image shortcode
  assets/static/          passthrough-copied to /assets/ (logo.png, site.js)
chemid/                   ⚠ gitignored REFERENCE ONLY — premium "Chemid" WordPress theme
                          used as the visual reference. Do not edit, ship, or redistribute.
website/                  ⚠ gitignored original image dump from the old site. Reference only.
_site/                    build output (gitignored; CI rebuilds it)
```

## How it renders

Pure static SSG — no server, no client-side data fetching. Data-file JS modules
(`src/_data/*.js`) are evaluated at build time and exposed globally to Nunjucks
(`site`, `nav`, `products`, `applications`, `home`…). Detail pages are generated
with Eleventy pagination over those arrays. `src/assets/static/site.js` adds
progressive enhancement only (mobile nav, hero slider autoplay 4800 ms, overlay
header, count-up stats, to-top, contact-form submit); every page works without JS.

## URL rules

Deployed at the root of the custom domain (no pathPrefix), so:
- Templates use **root-relative URLs** (`/products/`, `/styles/global.css`);
  `HtmlBasePlugin` is kept as a safety net so these keep working if the site
  is ever served under a sub-path again.
- Absolute URLs (canonical, OG, JSON-LD, sitemap) are built with the custom
  `absoluteUrl` filter + `site.url` — it preserves any sub-path where
  `new URL()` would drop it.

## Conventions

- **Content lives in `_data`, not templates.** To change copy/products/nav,
  edit the JS data modules; templates are dumb renderers.
- Data files carry heavy doc comments explaining provenance; **`[verify]` /
  `[VERIFY]` markers = unconfirmed placeholder copy** — don't present those as
  fact or remove the markers without brand-owner confirmation.
  (`product.njk` strips ` [verify]` from rendered output.)
- Images go through `{% image %}` (never raw `<img>` for content images);
  alt text is mandatory (shortcode throws). Hero slide 1 loads eager +
  `fetchpriority=high` (LCP); everything else lazy.
- CSS: BEM-ish naming (`block__element--modifier`), design tokens only from
  `tokens.css` (`--color-*`, `--space-*`, `--fs-*`). Comment-banner section
  headers in CSS and templates.
- Client JS: single IIFE, `data-*` attribute hooks (`[data-nav]`,
  `[data-slider]`…), respects `prefers-reduced-motion`, a11y attributes
  maintained (aria-expanded, roles on carousel/tabs).
- Accessibility is deliberate: skip-link, aria-current nav, breadcrumbs,
  form `aria-live` status. Keep it that way.
- Commits: conventional (`feat:`, `fix:`, `chore:`).

## Content Manager (owners publish articles + photos)

- `/admin/` = **Decap CMS 3** (npm devDependency, self-hosted: `.eleventy.js`
  passthrough-copies `decap-cms.js` + its `*.decap-cms.js` chunks + `*.wasm`
  and the `netlify-identity-widget` into `_site/admin/`). One collection,
  `articles` → `src/articles/*.md`. Config: `src/admin/config.yml`.
- **Login:** Netlify Identity (invite-only) + **Git Gateway**, which commits the
  owner's article/photo straight to `main` → normal Netlify rebuild → live in
  ~1–2 min. Owners need no GitHub account. Invite/password-reset emails land on
  the site root with `#…_token=`; an inline script in `base.njk` forwards them
  to `/admin/`.
- **Photos:** uploads go to `src/assets/uploads/` (public `/assets/uploads/`).
  The `imgPath` filter maps that public path to the file on disk; uploads get
  their own derivative folder `/assets/img/blog/` (shortcode `subdir`) so a
  same-named upload can't overwrite a product image's derivatives. Photos the
  owners place inside an article body are plain Markdown `<img>`; the
  `articleImages` transform swaps them for the responsive `<picture>` (alt falls
  back to the article title).
- **Drafts:** `draft: true` → excluded from production builds by an Eleventy
  preprocessor (no page, listing or sitemap entry). Still renders in `npm run dev`.
- **Local testing:** `npx decap-server` (port 8081) + serve `_site`, then open
  `/admin/` on localhost — Decap's `local_backend` writes to the working tree.

## Content-Security-Policy

Lives in `src/_data/csp.js`, emitted per section into `_site/_headers` by
`src/headers.njk` — **not** in `netlify.toml`. Netlify combines every header
rule matching a path and the browser enforces all of them, so a strict `"/*"`
CSP would also bind `/admin/`, and Decap needs `'unsafe-eval'`. So `csp.site`
is applied to `/` and each top-level section that has pages (derived from
`collections.all`, so new sections are covered automatically), and `csp.admin`
only to `/admin/*`. Adding a third-party origin → edit `csp.js`.

## External services

- **Contact form** → browser POSTs same-origin to `/api/contact`, which Netlify
  rewrites (200, not a redirect) to the `contact` Netlify Function
  (`netlify/functions/contact.mjs`). The function forwards server-side to a
  Google Apps Script web app (URL held in the `FORM_ENDPOINT` Netlify env var,
  not in this repo), which appends to a Google Sheet + emails a notification.
  The Apps Script URL never appears in HTML/page source — this same-origin
  proxy replaced a direct client-side POST that had been flagged as a
  phishing signature. Turnstile SECRET also lives outside this repo.
- **Cloudflare Turnstile** — public site key in `site.forms.turnstileSiteKey`;
  honeypot field `_gotcha` as backup.
- **Google Maps** keyless embed; **Google Fonts** (Inter); **wa.me** WhatsApp link.
- **Google Analytics 4** (`G-5KV1PL166S`) and **Microsoft Clarity**
  (`xjsl0jjhhr`) — both loaded from `base.njk`, both allowed in `csp.js`.
  Together ~211 KB of third-party JS against ~17 KB of first-party CSS+JS, so
  they are the dominant main-thread cost on every page; Clarity's session
  recording largely duplicates GA4's behavioural data if one ever needs cutting.
- **IndexNow** — `npm run seo:ping` pushes the sitemap's URLs to Bing, Yandex,
  Seznam and Naver. Public key in `src/_data/indexnow.js`, served at
  `/<key>.txt` by `src/indexnow-key.njk`. No account or verification token
  needed. Run it after a deploy that adds or materially changes pages.
- **Netlify Identity + Git Gateway** — logins for the `/admin/` Content Manager
  (enabled in the Netlify dashboard, not in this repo).
- Site email is `ankit@stabplastchemo.in` (Zoho); the `stabplastchemo.com`
  identity domain still exists for mail only.
- Nothing is required locally beyond `npm install` — form/captcha degrade gracefully.
  Netlify env vars (e.g. `FORM_ENDPOINT`) are only needed for the deployed function.

## Product catalog status (as of 2026-11)

**Complete.** All 8 categories have product records — 26 products, each with
its own page, description, applications/forms/packaging, and a branded card
image (Shaurya's 2026-09 image set). No `[verify]` markers remain in
`products.js`.

- Spec tables are intentionally **not rendered** on product pages (removed in
  `e1676c9`, 2026-07). `specTables` data is still kept for 10 products
  (`dataStatus` `full`/`msds`); the other 16 are `described` only. Re-showing
  specs would need TDS sheets for those 16.
- Product `Product` JSON-LD was removed on purpose (2026-09, `13bd3d2`): Google
  requires `offers`/`review`/`aggregateRating`, and this is a quote-on-request
  catalog. Don't re-add it without real price or review data.

## Known gaps / debt

- `site.js`: social links empty and default OG image still `[VERIFY]`.
- No tests, no linting/formatting config.
