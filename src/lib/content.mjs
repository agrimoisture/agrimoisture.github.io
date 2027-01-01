import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const contentRoot = join(root, "content");

export function loadSite() {
  return JSON.parse(readFileSync(join(contentRoot, "site.json"), "utf8"));
}

export function loadEpisodesFile() {
  return JSON.parse(readFileSync(join(contentRoot, "episodes.json"), "utf8"));
}

export function episodeSlug(n) {
  return `ep-${String(n).padStart(2, "0")}`;
}

export function episodePath(n) {
  return `/episodes/${episodeSlug(n)}/`;
}

export function expandEpisodeRange(range) {
  if (!Array.isArray(range) || range.length === 0) return [];
  if (range.length === 2 && range[1] >= range[0] && range[1] - range[0] > 0 && range.length === 2) {
    const [start, end] = range;
    const looksLikeRange = end - start >= 1 && range.length === 2;
    if (looksLikeRange && end - start < 20) {
      const nums = [];
      for (let n = start; n <= end; n += 1) nums.push(n);
      return nums;
    }
  }
  return [...range];
}

function asDateString(value) {
  if (!value) return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function readMarkdownDir(dir) {
  const folder = join(contentRoot, dir);
  return readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const raw = readFileSync(join(folder, name), "utf8");
      const parsed = matter(raw);
      return {
        file: `${dir}/${name}`,
        raw,
        data: {
        ...parsed.data,
        updated: asDateString(parsed.data.updated),
      },
        body: parsed.content,
      };
    })
    .sort((a, b) => String(a.data.slug).localeCompare(String(b.data.slug)));
}

export function loadDishes() {
  const site = loadSite();
  const files = readMarkdownDir("dishes");
  const bySlug = new Map(files.map((item) => [item.data.slug, item]));
  return site.encyclopedia_dishes.map((entry) => {
    const file = bySlug.get(entry.slug);
    if (!file) throw new Error(`Missing dishes/${entry.slug}.md`);
    return {
      ...entry,
      ...file.data,
      image: entry.image,
      episodes: expandEpisodeRange(entry.episodes),
      markdown: file,
    };
  });
}

export function loadEnglishDishes() {
  const dishes = loadDishes();
  const files = readMarkdownDir("en/dishes");
  const bySlug = new Map(files.map((item) => [item.data.slug, item]));
  return dishes.map((dish) => {
    const file = bySlug.get(dish.slug);
    if (!file) throw new Error(`Missing en/dishes/${dish.slug}.md`);
    return {
      ...dish,
      ...file.data,
      image: dish.image,
      markdown: file,
    };
  });
}

export function loadEnglishEpisodes() {
  return JSON.parse(readFileSync(join(contentRoot, "en/episodes.json"), "utf8"));
}

export function loadEnglishSite() {
  return JSON.parse(readFileSync(join(contentRoot, "en/site.json"), "utf8"));
}

export function loadTopics() {
  const site = loadSite();
  const files = readMarkdownDir("topics");
  const bySlug = new Map(files.map((item) => [item.data.slug, item]));
  return site.topic_pages.map((entry) => {
    const file = bySlug.get(entry.slug);
    if (!file) throw new Error(`Missing topics/${entry.slug}.md`);
    return {
      ...entry,
      ...file.data,
      markdown: file,
    };
  });
}

export function loadEpisodes() {
  const file = loadEpisodesFile();
  return file.episodes.map((episode) => ({
    ...episode,
    slug: episodeSlug(episode.episode),
    path: episodePath(episode.episode),
  }));
}

export function dishBySlug(slug) {
  return loadDishes().find((dish) => dish.slug === slug);
}

export function topicBySlug(slug) {
  return loadTopics().find((topic) => topic.slug === slug);
}

export function episodeByNumber(n) {
  return loadEpisodes().find((episode) => episode.episode === Number(n));
}

export function latestContentDate() {
  const dates = [
    loadSite().released_episodes_as_of,
    ...loadDishes().map((dish) => dish.updated),
    ...loadTopics().map((topic) => topic.updated),
    ...loadEpisodes().map((episode) => episode.release_date),
    "2027-01-01",
  ].filter(Boolean);
  return dates.sort().at(-1);
}

export function formatDuration(seconds) {
  const total = Number(seconds) || 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m} 分 ${String(s).padStart(2, "0")} 秒`;
}

export function isoDuration(seconds) {
  const total = Number(seconds) || 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `PT${h ? `${h}H` : ""}${m}M${s}S`;
}
