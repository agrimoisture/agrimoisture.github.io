export const ZH = "zh";
export const EN = "en";

export function isEnglishPath(path) {
  return path === "/en/" || path.startsWith("/en/");
}

export function zhPathFromEn(path) {
  if (path === "/en/" || path === "/en") return "/";
  if (path.startsWith("/en/")) return path.slice(3) || "/";
  return path;
}

export function enPathFromZh(path) {
  if (!path || path === "/") return "/en/";
  if (path.startsWith("/en/")) return path;
  return `/en${path.startsWith("/") ? path : `/${path}`}`;
}

const PAIRED_PREFIXES = ["/", "/dishes/", "/episodes/", "/crops/"];

export function hasEnglishAlternate(zhPath) {
  if (zhPath === "/") return true;
  if (zhPath === "/dishes/" || zhPath.startsWith("/dishes/")) return true;
  if (zhPath === "/episodes/") return true;
  if (zhPath === "/crops/" || zhPath.startsWith("/crops/")) return true;
  return false;
}

export function alternatePaths(path) {
  const english = isEnglishPath(path);
  const zhPath = english ? zhPathFromEn(path) : path;
  if (!hasEnglishAlternate(zhPath)) {
    return {
      zh: zhPath,
      en: "/en/",
      paired: false,
    };
  }
  return {
    zh: zhPath,
    en: enPathFromZh(zhPath),
    paired: true,
  };
}

export const ui = {
  zh: {
    htmlLang: "zh-Hant-TW",
    ogLocale: "zh_TW",
    skip: "跳到主要內容",
    navLabel: "主選單",
    langLabel: "語言",
    home: "首頁",
    episodes: "集數",
    dishes: "百科",
    crops: "作物",
    topics: "主題",
    about: "關於",
    crumbs: "Breadcrumbs",
    langZh: "中文",
    langEn: "English",
  },
  en: {
    htmlLang: "en",
    ogLocale: "en",
    skip: "Skip to main content",
    navLabel: "Primary",
    langLabel: "Language",
    home: "Home",
    episodes: "Episodes",
    dishes: "Dishes",
    crops: "Crops",
    topics: "Topics",
    about: "About",
    crumbs: "Breadcrumbs",
    langZh: "中文",
    langEn: "English",
  },
};
