import { defineConfig } from "astro/config";
import { resolveSiteUrl } from "./src/lib/site-url.mjs";

const allowLocal =
  process.env.SITE_URL_ALLOW_LOCAL === "1" || process.argv.includes("dev");

const site = resolveSiteUrl({ allowLocalFallback: allowLocal, required: false });

export default defineConfig({
  site: site || undefined,
  output: "static",
  trailingSlash: "always",
  build: {
    format: "directory",
    inlineStylesheets: "auto",
  },
  compressHTML: true,
});
