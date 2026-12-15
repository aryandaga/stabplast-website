#!/usr/bin/env node
/**
 * Submit this site's URLs to IndexNow (Bing, Yandex, Seznam, Naver).
 * ==================================================================
 *
 *   npm run seo:ping            submit every URL in the built sitemap
 *   npm run seo:ping -- --dry   print what would be sent, send nothing
 *   npm run seo:ping -- /products/calcium-stearate/ /about/
 *                               submit only the paths given
 *
 * Requires `npm run build` to have been run first — the URL list is read from
 * _site/sitemap.xml, so whatever the sitemap covers is what gets submitted.
 *
 * Safe to re-run. IndexNow is idempotent; resubmitting an unchanged URL is
 * ignored rather than penalised. Still, submit when something has actually
 * changed rather than on a timer — spamming the endpoint is what gets a host
 * rate-limited.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------------------
// Config — read straight from the Eleventy data files so there is one source
// of truth for the key and the site URL.
// ---------------------------------------------------------------------------
const { default: indexnow } = await import(
  path.join(ROOT, "src/_data/indexnow.js")
);
const { default: site } = await import(path.join(ROOT, "src/_data/site.js"));

const SITE_URL = (site.url || "").replace(/\/$/, "");
if (!SITE_URL) {
  console.error("✗ site.url is empty in src/_data/site.js — cannot submit.");
  process.exit(1);
}
const HOST = new URL(SITE_URL).host;

// ---------------------------------------------------------------------------
// Work out which URLs to send
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
const dryRun = args.includes("--dry");
const explicitPaths = args.filter((a) => !a.startsWith("--"));

let urlList;

if (explicitPaths.length) {
  urlList = explicitPaths.map((p) =>
    p.startsWith("http") ? p : SITE_URL + (p.startsWith("/") ? p : "/" + p),
  );
} else {
  const sitemapPath = path.join(ROOT, "_site/sitemap.xml");
  if (!fs.existsSync(sitemapPath)) {
    console.error(
      "✗ _site/sitemap.xml not found. Run `npm run build` first, then retry.",
    );
    process.exit(1);
  }
  const xml = fs.readFileSync(sitemapPath, "utf8");
  urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

// IndexNow rejects the whole batch if any URL is on a different host.
const offHost = urlList.filter((u) => {
  try {
    return new URL(u).host !== HOST;
  } catch {
    return true;
  }
});
if (offHost.length) {
  console.error(`✗ ${offHost.length} URL(s) are not on ${HOST}:`);
  offHost.slice(0, 5).forEach((u) => console.error("   " + u));
  process.exit(1);
}

if (!urlList.length) {
  console.error("✗ No URLs to submit.");
  process.exit(1);
}
if (urlList.length > 10000) {
  console.error(`✗ ${urlList.length} URLs exceeds the 10,000 per-request cap.`);
  process.exit(1);
}

const payload = {
  host: HOST,
  key: indexnow.key,
  keyLocation: `${SITE_URL}/${indexnow.key}.txt`,
  urlList,
};

console.log(`IndexNow → ${indexnow.endpoint}`);
console.log(`  host        ${payload.host}`);
console.log(`  keyLocation ${payload.keyLocation}`);
console.log(`  urls        ${urlList.length}`);

if (dryRun) {
  console.log("\n--dry: nothing sent. URLs that would be submitted:\n");
  urlList.forEach((u) => console.log("  " + u));
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Submit
// ---------------------------------------------------------------------------
// The key file must be publicly reachable before the engines will trust the
// submission, so check it rather than letting a 403 be the first sign.
process.stdout.write("\nVerifying key file is live… ");
try {
  const probe = await fetch(payload.keyLocation, { redirect: "follow" });
  const body = (await probe.text()).trim();
  if (!probe.ok) {
    console.log(`HTTP ${probe.status}`);
    console.error(
      `✗ ${payload.keyLocation} is not reachable. Deploy the site before submitting.`,
    );
    process.exit(1);
  }
  if (body !== indexnow.key) {
    console.log("mismatch");
    console.error(
      `✗ Key file served "${body.slice(0, 40)}" but expected "${indexnow.key}".`,
    );
    process.exit(1);
  }
  console.log("ok");
} catch (err) {
  console.log("failed");
  console.error(`✗ Could not fetch the key file: ${err.message}`);
  process.exit(1);
}

process.stdout.write("Submitting… ");
const res = await fetch(indexnow.endpoint, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(payload),
});

// Response codes per the IndexNow specification.
const MEANING = {
  200: "OK — URLs accepted.",
  202: "Accepted — URLs received, key validation still pending.",
  400: "Bad request — malformed payload.",
  403: "Forbidden — key not valid or not retrievable at keyLocation.",
  422: "Unprocessable — URLs do not belong to the host, or the key does not match.",
  429: "Too many requests — slow down; you are being rate-limited.",
};

console.log(`HTTP ${res.status}`);
console.log(MEANING[res.status] || "Unexpected status.");

if (res.status === 200 || res.status === 202) {
  console.log(`\n✓ Submitted ${urlList.length} URLs.`);
  process.exit(0);
}

const text = await res.text().catch(() => "");
if (text) console.error("\nResponse body:\n" + text.slice(0, 500));
process.exit(1);
