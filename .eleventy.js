import { minify } from "html-minifier-terser";
import { HtmlBasePlugin } from "@11ty/eleventy";
import imageShortcode from "./src/_config/image-shortcode.js";

// "/assets/uploads/x.jpg" (public URL of a Content Manager upload) →
// "src/assets/uploads/x.jpg" (file on disk). Anything else passes through.
const toSourcePath = (p) => {
  const s = String(p || "");
  return s.startsWith("/assets/uploads/") ? `src${s}` : s.replace(/^\/+/, "");
};

const unescapeHtml = (s) =>
  String(s)
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

export default function (eleventyConfig) {
  // ---- URL rewriting ----
  // Hosted on Netlify at the root of https://stabplast.com (no pathPrefix).
  // HtmlBasePlugin is kept so root-relative URLs keep working if the site is
  // ever served under a sub-path again. Absolute URLs (canonical/OG/JSON-LD)
  // are built via the `absoluteUrl` filter + site.url.
  eleventyConfig.addPlugin(HtmlBasePlugin);

  // ---- Passthrough copy: static assets served as-is ----
  eleventyConfig.addPassthroughCopy({ "src/styles": "styles" });
  eleventyConfig.addPassthroughCopy({ "src/assets/static": "assets" });
  eleventyConfig.addPassthroughCopy({ "src/favicon.svg": "favicon.svg" });

  // ---- Content Manager (Decap CMS) at /admin/ ----
  // src/admin/ (index.html + config.yml) is copied verbatim, never templated.
  // The CMS bundle + its lazy-loaded chunks and the Netlify Identity widget are
  // self-hosted from node_modules so the site-wide CSP (script-src 'self') holds.
  eleventyConfig.ignores.add("src/admin/**");
  eleventyConfig.addPassthroughCopy({ "src/admin": "admin" });
  eleventyConfig.addPassthroughCopy({
    "node_modules/decap-cms/dist/decap-cms.js": "admin/decap-cms.js",
    "node_modules/decap-cms/dist/*.decap-cms.js": "admin",
    "node_modules/decap-cms/dist/*.wasm": "admin",
    "node_modules/netlify-identity-widget/build/netlify-identity-widget.js":
      "admin/netlify-identity-widget.js",
  });
  // Owner-uploaded photos (from the Content Manager). Pages use optimised
  // derivatives in /assets/img/blog/; originals are copied too as a fallback.
  eleventyConfig.addPassthroughCopy({ "src/assets/uploads": "assets/uploads" });

  // ---- Drafts ----
  // `draft: true` (the Content Manager's Draft switch) keeps a page out of
  // production builds entirely — no page, no listing, no sitemap entry.
  // Drafts still render under `npm run dev` for local review.
  eleventyConfig.addPreprocessor("drafts", "*", (data) => {
    if (data.draft && process.env.ELEVENTY_RUN_MODE === "build") return false;
  });

  // ---- Responsive image shortcode (AVIF/WebP/fallback + srcset) ----
  eleventyConfig.addNunjucksAsyncShortcode("image", imageShortcode);

  // Map an image reference to a file path the image pipeline can read.
  // Content Manager uploads are stored as "/assets/uploads/x.jpg" (their public
  // URL); hand-written articles use "src/assets/images/…". Both resolve.
  eleventyConfig.addFilter("imgPath", toSourcePath);
  // Owner uploads get their own output folder (see image-shortcode `subdir`).
  eleventyConfig.addFilter("imgSubdir", (p) =>
    String(p || "").includes("assets/uploads/") ? "blog" : ""
  );

  // ---- Optimise photos inside article bodies ----
  // Markdown images (inserted via the Content Manager) render as plain <img>.
  // On article pages, swap each local upload for the same responsive <picture>
  // the {% image %} shortcode produces. Alt text falls back to the article
  // title so no image is ever emitted without one.
  eleventyConfig.addTransform("articleImages", async function (content) {
    const out = this.page.outputPath || "";
    if (!out.endsWith(".html") || !this.page.url?.startsWith("/articles/")) return content;

    const imgTag = /<img\s+([^>]*?)\/?>/g;
    const matches = [...content.matchAll(imgTag)].filter((m) =>
      /src="\/assets\/uploads\//.test(m[1])
    );
    if (!matches.length) return content;

    const h1 = content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    const title = h1 ? unescapeHtml(h1[1].replace(/<[^>]+>/g, "").trim()) : "Stabplast article photo";
    let result = content;
    for (const [tag, attrs] of matches) {
      const src = decodeURIComponent(attrs.match(/src="([^"]+)"/)[1]);
      const alt = (attrs.match(/alt="([^"]*)"/) || [])[1]?.trim() || title;
      const html = await imageShortcode(
        toSourcePath(src),
        unescapeHtml(alt),
        "(max-width: 768px) 100vw, 760px",
        { subdir: "blog", widths: [400, 800, 1200] }
      );
      result = result.replace(tag, html);
    }
    return result;
  });

  // ---- Collections ----
  eleventyConfig.addCollection("products", (api) =>
    api.getAll().filter((item) => item.data.type === "product")
  );
  // Technical articles (markdown in src/articles/), newest first
  eleventyConfig.addCollection("articles", (api) =>
    api.getFilteredByGlob("src/articles/*.md").sort((a, b) => b.date - a.date)
  );

  // ---- Filters ----
  eleventyConfig.addFilter("byCategory", (items, slug) =>
    (items || []).filter((i) => i.categorySlug === slug)
  );
  eleventyConfig.addFilter("bySlug", (items, slug) =>
    (items || []).find((i) => i.slug === slug)
  );
  eleventyConfig.addFilter("bySlugs", (items, slugs) =>
    (slugs || []).map((s) => (items || []).find((i) => i.slug === s)).filter(Boolean)
  );
  // Build an absolute URL that PRESERVES any sub-path in `base` (e.g. a project
  // site served under /stabplast-website/). A plain `new URL("/x", base)` would
  // drop the sub-path, so we join a de-slashed path onto a trailing-slash base.
  eleventyConfig.addFilter("absoluteUrl", (p, base) => {
    try {
      const b = String(base).endsWith("/") ? String(base) : `${base}/`;
      const rel = String(p).replace(/^\/+/, "");
      return new URL(rel, b).toString();
    } catch {
      return p;
    }
  });

  // ---- Minify HTML output in production builds ----
  eleventyConfig.addTransform("htmlmin", async (content, path) => {
    if (process.env.ELEVENTY_RUN_MODE === "build" && path && path.endsWith(".html")) {
      return await minify(content, {
        collapseWhitespace: true,
        removeComments: true,
        minifyCSS: true,
        minifyJS: true,
        useShortDoctype: true,
      });
    }
    return content;
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    templateFormats: ["njk", "md", "html"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
