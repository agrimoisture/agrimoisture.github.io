import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(root, "site.config.json"), "utf8"));

mkdirSync(join(root, "public/images"), { recursive: true });
cpSync(join(root, "content/images"), join(root, "public/images"), { recursive: true });

const key = config.indexNowKey;
if (!key || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
  throw new Error("site.config.json indexNowKey is missing or invalid");
}
writeFileSync(join(root, `public/${key}.txt`), `${key}\n`);
