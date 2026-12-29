import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

function normalize(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`SITE_URL is not a valid absolute URL: ${url}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`SITE_URL must be http(s): ${url}`);
  }
  return `${parsed.protocol}//${parsed.host}`;
}

function isLocal(origin) {
  const host = new URL(origin).hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
}

function isPlaceholder(origin) {
  const host = new URL(origin).hostname.toLowerCase();
  if (isLocal(origin)) return true;
  if (["example.com", "example.org", "example.net"].some((name) => host === name || host.endsWith(`.${name}`))) {
    return true;
  }
  if (host.endsWith(".example") || host.endsWith(".invalid") || host.endsWith(".test")) return true;
  if (host.includes("placeholder") || host.includes("your-domain") || host.includes("yourdomain")) {
    return true;
  }
  return false;
}

export function readSiteConfig() {
  return JSON.parse(readFileSync(join(root, "site.config.json"), "utf8"));
}

export function resolveSiteUrl({ allowLocalFallback = false, required = false } = {}) {
  const config = readSiteConfig();
  const chosen = normalize(process.env.SITE_URL || "") || normalize(config.siteUrl || "");
  const allowLocal = allowLocalFallback || process.env.SITE_URL_ALLOW_LOCAL === "1";

  if (chosen) {
    if (isPlaceholder(chosen) && !(allowLocal && isLocal(chosen))) {
      throw new Error(
        `Refusing placeholder SITE_URL (${chosen}). Set site.config.json siteUrl or SITE_URL to the real published origin.`,
      );
    }
    return chosen;
  }

  if (allowLocal) return "http://127.0.0.1:4321";

  if (required) {
    throw new Error(
      "SITE_URL is not set. Put the published origin in site.config.json siteUrl or the SITE_URL environment variable. Do not use a placeholder domain.",
    );
  }

  return "";
}

export function pagePath(path) {
  if (!path || path === "/") return "/";
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.endsWith("/") || /\.[a-zA-Z0-9]+$/.test(normalized)) return normalized;
  return `${normalized}/`;
}

export function absoluteUrl(siteUrl, path) {
  const withSlash = pagePath(path);
  if (!siteUrl) return withSlash;
  const origin = siteUrl.replace(/\/+$/, "");
  return `${origin}${withSlash}`;
}
