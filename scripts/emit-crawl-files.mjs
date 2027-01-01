import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  latestContentDate,
  loadDishes,
  loadEpisodes,
  loadTopics,
} from "../src/lib/content.mjs";
import { loadCrops } from "../src/lib/crops.mjs";
import { absoluteUrl, readSiteConfig, resolveSiteUrl } from "../src/lib/site-url.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const allowLocal = process.env.SITE_URL_ALLOW_LOCAL === "1";
const siteUrl = resolveSiteUrl({ allowLocalFallback: allowLocal, required: false });
const config = readSiteConfig();
const latest = latestContentDate();

const pages = [
  { path: "/", lastmod: latest },
  { path: "/episodes/", lastmod: latest },
  { path: "/dishes/", lastmod: latest },
  { path: "/topics/", lastmod: latest },
  { path: "/about/", lastmod: latest },
  { path: "/crops/", lastmod: latest },
  { path: "/en/", lastmod: latest },
  { path: "/en/episodes/", lastmod: latest },
  { path: "/en/dishes/", lastmod: latest },
  { path: "/en/crops/", lastmod: latest },
  ...loadEpisodes().map((episode) => ({ path: episode.path, lastmod: episode.release_date })),
  ...loadDishes().map((dish) => ({ path: `/dishes/${dish.slug}/`, lastmod: dish.updated })),
  ...loadDishes().map((dish) => ({ path: `/en/dishes/${dish.slug}/`, lastmod: dish.updated })),
  ...loadTopics().map((topic) => ({ path: `/topics/${topic.slug}/`, lastmod: topic.updated })),
  ...loadCrops().map((crop) => ({ path: crop.path, lastmod: latest })),
  ...loadCrops().map((crop) => ({ path: crop.enPath, lastmod: latest })),
];

const robots = `User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: *
Allow: /

Sitemap: ${siteUrl ? absoluteUrl(siteUrl, "/sitemap.xml") : "/sitemap.xml"}
`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (page) => `  <url>
    <loc>${absoluteUrl(siteUrl, page.path)}</loc>
    <lastmod>${page.lastmod}</lastmod>
  </url>`,
  )
  .join("\n")}
</urlset>
`;

mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, "robots.txt"), robots);
writeFileSync(join(dist, "sitemap.xml"), sitemap);
writeFileSync(join(dist, `${config.indexNowKey}.txt`), `${config.indexNowKey}\n`);
writeFileSync(join(root, "public/robots.txt"), robots);
writeFileSync(join(root, "public/sitemap.xml"), sitemap);

console.log(`Wrote robots.txt and sitemap.xml for ${siteUrl || "relative paths; set siteUrl after the published origin is known"} (${pages.length} URLs)`);
