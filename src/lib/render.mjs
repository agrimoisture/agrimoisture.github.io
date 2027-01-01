import { marked } from "marked";
import { loadDishes, loadEpisodes, loadTopics, episodePath } from "./content.mjs";
import { loadCropExport, cropPath } from "./crops.mjs";

marked.setOptions({
  gfm: true,
  breaks: false,
});

function knownPaths() {
  const paths = new Set([
    "/",
    "/episodes/",
    "/dishes/",
    "/topics/",
    "/about/",
    "/crops/",
    "/en/",
    "/en/episodes/",
    "/en/dishes/",
    "/en/crops/",
  ]);
  for (const dish of loadDishes()) {
    paths.add(`/dishes/${dish.slug}/`);
    paths.add(`/en/dishes/${dish.slug}/`);
  }
  for (const topic of loadTopics()) paths.add(`/topics/${topic.slug}/`);
  for (const episode of loadEpisodes()) paths.add(episode.path);
  for (const crop of loadCropExport().crops) {
    paths.add(cropPath(crop.crop_key, "zh"));
    paths.add(cropPath(crop.crop_key, "en"));
  }
  return paths;
}

function dishSlugs() {
  return new Set(loadDishes().map((dish) => dish.slug));
}

export function normalizeInternalHref(href, paths = knownPaths(), dishes = dishSlugs()) {
  if (!href || href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:")) {
    return href;
  }
  if (href.startsWith("#")) return href;
  const [rawPath, hash] = href.split("#");
  let path = rawPath || "/";
  if (!path.startsWith("/")) return href;
  if (!path.endsWith("/") && !/\.[a-zA-Z0-9]+$/.test(path)) path = `${path}/`;
  if (!paths.has(path)) {
    const topicAsDish = path.match(/^\/topics\/([^/]+)\/$/);
    if (topicAsDish && dishes.has(topicAsDish[1])) {
      path = `/dishes/${topicAsDish[1]}/`;
    }
  }
  return hash ? `${path}#${hash}` : path;
}

function stripLeadingH1(markdown) {
  return markdown.replace(/^\s*#\s+[^\n]+\n+/, "");
}

function linkEpisodeItems(markdown) {
  return markdown.replace(/^- (EP(\d+)\b[^\n]*)$/gm, (_, line, num) => {
    const n = Number(num);
    return `- [${line}](${episodePath(n)})`;
  });
}

function linkCitations(html) {
  const splitAt = html.search(/<h2[^>]*>\s*(參考文獻|References)\s*<\/h2>/);
  const body = splitAt === -1 ? html : html.slice(0, splitAt);
  const refs = splitAt === -1 ? "" : html.slice(splitAt);

  const linkedBody = body.replace(/\[(\d+)\]/g, (match, num, offset, source) => {
    const before = source.slice(Math.max(0, offset - 80), offset);
    if (/<a\b[^>]*$/i.test(before) || /href="[^"]*$/i.test(before)) return match;
    return `<a class="cite" href="#ref-${num}">[${num}]</a>`;
  });

  return linkedBody + decorateReferences(refs);
}

function decorateReferences(refsHtml) {
  if (!refsHtml) return refsHtml;
  let index = 0;
  return refsHtml.replace(/<li>([\s\S]*?)<\/li>/g, (_, inner) => {
    index += 1;
    const withLinks = linkifyBareUrls(inner);
    return `<li id="ref-${index}">${withLinks}</li>`;
  });
}

function linkifyBareUrls(html) {
  return html.replace(/(^|[^"'>])(https?:\/\/[^\s<]+)/g, (match, prefix, raw) => {
    let url = raw;
    let trailing = "";
    while (/[。．，、；;）)\]]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    return `${prefix}<a href="${url}" rel="noopener noreferrer">${url}</a>${trailing}`;
  });
}

function rewriteInternalLinks(html) {
  const paths = knownPaths();
  const dishes = dishSlugs();
  return html.replace(/href="(\/[^"]*)"/g, (_, href) => `href="${normalizeInternalHref(href, paths, dishes)}"`);
}

function enhanceTables(html) {
  let tableIndex = 0;
  return html.replace(/<table>([\s\S]*?)<\/table>/g, (_, inner) => {
    tableIndex += 1;
    const id = `table-${tableIndex}`;
    const enhanced = inner
      .replace(/<thead>([\s\S]*?)<\/thead>/, (thead) => thead.replace(/<th>/g, '<th scope="col">'))
      .replace(/<tbody>([\s\S]*?)<\/tbody>/, (tbody) =>
        tbody.replace(/<tr>\s*<td>([\s\S]*?)<\/td>/g, '<tr><th scope="row">$1</th>'),
      );
    return `<div class="table-block"><p class="table-hint">左右滑動可看完整表格</p><div class="table-wrap" tabindex="0" role="region" aria-labelledby="${id}"><table aria-labelledby="${id}"><caption id="${id}" class="visually-hidden">資料表</caption>${enhanced}</table></div></div>`;
  });
}

function wrapInference(html) {
  return html
    .replace(/【推論】/g, '<span class="inference">【推論】</span>')
    .replace(/\[Inference\]/g, '<span class="inference">[Inference]</span>');
}

export function renderMarkdown(markdown) {
  const prepared = linkEpisodeItems(stripLeadingH1(markdown));
  const raw = marked.parse(prepared);
  return wrapInference(enhanceTables(rewriteInternalLinks(linkCitations(raw))));
}

export function plainTextFromMarkdown(markdown) {
  return stripLeadingH1(markdown)
    .replace(/^---[\s\S]*?---/, "")
    .replace(/[#>*_`]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
