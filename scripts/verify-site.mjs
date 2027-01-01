import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadDishes,
  loadEpisodes,
  loadTopics,
} from "../src/lib/content.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

function pagePathFromFile(file) {
  const rel = relative(dist, file).replaceAll("\\", "/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return `/${rel}`;
}

function fileForPath(pathname) {
  if (pathname === "/") return join(dist, "index.html");
  if (pathname.endsWith("/")) return join(dist, pathname.slice(1), "index.html");
  return join(dist, pathname.slice(1));
}

const htmlFiles = walk(dist).filter((file) => {
  if (!file.endsWith(".html")) return false;
  return relative(dist, file).replaceAll("\\", "/") !== "googlec6949609bd9d5799.html";
});
const pages = new Map();
for (const file of htmlFiles) {
  pages.set(pagePathFromFile(file), readFileSync(file, "utf8"));
}

const errors = [];

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
}

function squash(text) {
  return text.replace(/\[\d+\]/g, "").replace(/\s+/g, "");
}

function plainMarkdown(markdown) {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[(\d+)\]/g, "")
    .replace(/[*_`>#|-]/g, " ")
    .replace(/\s+/g, " ");
}

function fail(message) {
  errors.push(message);
}

if (!pages.has("/")) fail("Missing homepage HTML");

for (const [path, html] of pages) {
  if (!html.includes("<html lang=\"zh-Hant-TW\">") && !html.includes("<html lang='zh-Hant-TW'>")) {
    // Astro may emit lang without forcing quote style; check loosely.
    if (!/lang=["']zh-Hant-TW["']/.test(html)) fail(`${path}: missing lang=zh-Hant-TW`);
  }
  const h1s = html.match(/<h1[\s>]/g) || [];
  if (path !== "/404.html" && h1s.length !== 1) fail(`${path}: expected one H1, found ${h1s.length}`);
  const titleText = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const h1Text = html.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1];
  if (titleText && h1Text && titleText !== h1Text) {
    fail(`${path}: title and H1 differ ("${titleText}" vs "${h1Text}")`);
  }
  if (!/<title>[^<]+<\/title>/.test(html)) fail(`${path}: missing title`);
  const canonical = html.match(/rel=["']canonical["'][^>]*href=["']([^"']+)["']/)?.[1]
    || html.match(/href=["']([^"']+)["'][^>]*rel=["']canonical["']/)?.[1];
  if (canonical && /example\.com|placeholder|your-domain|yourdomain/i.test(canonical)) {
    fail(`${path}: canonical uses a placeholder origin: ${canonical}`);
  }
  if (!/rel=["']canonical["']/.test(html)) fail(`${path}: missing canonical`);
  if (!/name=["']description["']/.test(html)) fail(`${path}: missing meta description`);
  if (/noindex/i.test(html)) fail(`${path}: contains noindex`);
  if (/<details[\s>]/.test(html)) fail(`${path}: contains collapsed details`);
}

const titles = new Map();
const descriptions = new Map();
for (const [path, html] of pages) {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  if (title) {
    if (titles.has(title)) fail(`Duplicate title "${title}" on ${titles.get(title)} and ${path}`);
    titles.set(title, path);
  }
  const description = html.match(/<meta name=["']description["'] content=["']([^"']+)["']/)?.[1];
  if (description) {
    if (descriptions.has(description)) {
      fail(`Duplicate description on ${descriptions.get(description)} and ${path}`);
    }
    descriptions.set(description, path);
  }
  if (!/property=["']og:title["']/.test(html)) fail(`${path}: missing og:title`);
  if (!/property=["']og:description["']/.test(html)) fail(`${path}: missing og:description`);
  if (!/property=["']og:url["']/.test(html)) fail(`${path}: missing og:url`);
  if (!/property=["']og:image["']/.test(html)) fail(`${path}: missing og:image`);
}

const homeHtml = pages.get("/") || "";
if (!homeHtml.includes('name="google-site-verification" content="epgF5SS78cnEhShlIfXWLrkm0svyISB4Y7fwRxRp-CI"')
  && !homeHtml.includes("name='google-site-verification' content='epgF5SS78cnEhShlIfXWLrkm0svyISB4Y7fwRxRp-CI'")) {
  fail("Homepage missing Google site verification meta tag");
}

const gscFile = join(dist, "googlec6949609bd9d5799.html");
const gscBody = readSafe(gscFile).replace(/\n$/, "");
if (gscBody !== "google-site-verification: googlec6949609bd9d5799.html") {
  fail("Google Search Console verification file missing or altered");
}

for (const dish of loadDishes()) {
  const path = `/dishes/${dish.slug}/`;
  const html = pages.get(path);
  if (!html) {
    fail(`Missing dish page ${path}`);
    continue;
  }
  const htmlText = squash(visibleText(html));
  const sentences = dish.markdown.body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !line.startsWith("|") && !line.startsWith("- ") && !line.startsWith("相關主題"))
    .map((line) => squash(plainMarkdown(line)))
    .filter((line) => line.length >= 12)
    .slice(0, 6);
  for (const sentence of sentences) {
    if (!htmlText.includes(sentence.slice(0, 16))) {
      fail(`${path}: body text missing from HTML: ${sentence.slice(0, 24)}`);
    }
  }
  if (dish.markdown.body.includes("【推論】") && !html.includes("【推論】")) {
    fail(`${path}: 【推論】 missing from HTML`);
  }
  const cites = [...dish.markdown.body.matchAll(/\[(\d+)\]/g)].map((match) => match[1]);
  for (const num of new Set(cites)) {
    if (!html.includes(`id="ref-${num}"`) && !html.includes(`id='ref-${num}'`)) {
      fail(`${path}: missing reference anchor ref-${num}`);
    }
    if (!html.includes(`href="#ref-${num}"`) && !html.includes(`href='#ref-${num}'`)) {
      fail(`${path}: citation [${num}] is not linked`);
    }
  }
  for (const n of dish.episodes) {
    const href = `/episodes/ep-${String(n).padStart(2, "0")}/`;
    if (!html.includes(`href="${href}"`)) fail(`${path}: missing episode link ${href}`);
  }
  for (const other of loadDishes()) {
    if (other.slug === dish.slug) continue;
    if (!html.includes(`href="/dishes/${other.slug}/"`)) {
      fail(`${path}: missing link to dish ${other.slug}`);
    }
  }
}

for (const topic of loadTopics()) {
  const path = `/topics/${topic.slug}/`;
  const html = pages.get(path);
  if (!html) {
    fail(`Missing topic page ${path}`);
    continue;
  }
  if (topic.markdown.body.includes("【推論】") && !html.includes("【推論】")) {
    fail(`${path}: 【推論】 missing from HTML`);
  }
  const topicText = squash(visibleText(html));
  const topicLines = topic.markdown.body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && !line.startsWith("|") && !line.startsWith("- "))
    .map((line) => squash(plainMarkdown(line)))
    .filter((line) => line.length >= 12)
    .slice(0, 4);
  for (const sentence of topicLines) {
    if (!topicText.includes(sentence.slice(0, 16))) {
      fail(`${path}: body text missing from HTML: ${sentence.slice(0, 24)}`);
    }
  }
  const cites = [...topic.markdown.body.matchAll(/\[(\d+)\]/g)].map((match) => match[1]);
  for (const num of new Set(cites)) {
    if (!html.includes(`id="ref-${num}"`)) fail(`${path}: missing reference anchor ref-${num}`);
    if (!html.includes(`href="#ref-${num}"`)) fail(`${path}: citation [${num}] is not linked`);
  }
}

for (const episode of loadEpisodes()) {
  const html = pages.get(episode.path);
  if (!html) {
    fail(`Missing episode page ${episode.path}`);
    continue;
  }
  const fragment = episode.description.slice(0, 24);
  if (!visibleText(html).includes(fragment)) fail(`${episode.path}: episode description missing from HTML`);
  if (episode.dish_page && !html.includes(`href="${episode.dish_page}"`)) {
    fail(`${episode.path}: missing dish encyclopedia link`);
  }
}

const hrefs = [];
for (const [path, html] of pages) {
  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    hrefs.push({ from: path, href: match[1] });
  }
  for (const match of html.matchAll(/id="([^"]+)"/g)) {
    // collected later per page
  }
}

for (const { from, href } of hrefs) {
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:")) continue;
  if (href.startsWith("#")) {
    const html = pages.get(from);
    if (!html.includes(`id="${href.slice(1)}"`)) fail(`${from}: citation/anchor ${href} does not resolve`);
    continue;
  }
  const url = new URL(href, "https://verify.local");
  const targetPath = url.pathname.endsWith("/") || url.pathname.includes(".") ? url.pathname : `${url.pathname}/`;
  if (url.hash) {
    const targetHtml = pages.get(targetPath) || (targetPath.endsWith(".html") ? readSafe(fileForPath(targetPath)) : null);
    if (!pages.has(targetPath) && !exists(fileForPath(targetPath))) {
      fail(`${from}: internal link ${href} does not resolve`);
      continue;
    }
    const html = pages.get(targetPath) || readFileSync(fileForPath(targetPath), "utf8");
    const id = url.hash.slice(1);
    if (!html.includes(`id="${id}"`)) fail(`${from}: ${href} anchor missing`);
    continue;
  }
  if (targetPath.startsWith("/images/") || targetPath.endsWith(".txt") || targetPath.endsWith(".xml") || targetPath.endsWith(".jpg")) {
    if (!exists(fileForPath(targetPath))) fail(`${from}: asset ${href} missing`);
    continue;
  }
  if (!pages.has(targetPath) && !exists(fileForPath(targetPath))) {
    fail(`${from}: internal link ${href} does not resolve`);
  }
}

function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

function readSafe(path) {
  return exists(path) ? readFileSync(path, "utf8") : "";
}

const robots = readSafe(join(dist, "robots.txt"));
if (!robots.includes("Allow: /")) fail("robots.txt does not allow crawlers");
if (!robots.includes("Sitemap:")) fail("robots.txt missing Sitemap");
if (/Disallow:\s*\//.test(robots)) fail("robots.txt disallows crawling");

const sitemap = readSafe(join(dist, "sitemap.xml"));
if (!sitemap.includes("<lastmod>")) fail("sitemap.xml missing lastmod");
for (const dish of loadDishes()) {
  if (!sitemap.includes(`/dishes/${dish.slug}/`)) fail(`sitemap missing dish ${dish.slug}`);
}
for (const episode of loadEpisodes()) {
  if (!sitemap.includes(episode.path)) fail(`sitemap missing ${episode.path}`);
}

if (errors.length) {
  console.error(`Verification failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Verified ${pages.size} HTML pages, ${hrefs.length} links, citations, and raw body text.`);
