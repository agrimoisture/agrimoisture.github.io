import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadDishes } from "./content.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

export const CROPS_AS_OF = "2027-01-01";

export function loadCropExport() {
  return JSON.parse(readFileSync(join(root, "content/crops.json"), "utf8"));
}

export function loadCropEnglish() {
  return JSON.parse(readFileSync(join(root, "content/en/crops.json"), "utf8"));
}

export function cropPath(cropKey, lang = "zh") {
  const slug = String(cropKey).replaceAll("_", "-");
  return lang === "en" ? `/en/crops/${slug}/` : `/crops/${slug}/`;
}

export function cropKeyFromSlug(slug) {
  return String(slug).replaceAll("-", "_");
}

function parseSourceIds(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function siteDishByName() {
  return new Map(loadDishes().map((dish) => [dish.name, dish]));
}

export function loadCrops() {
  const data = loadCropExport();
  const dishesBySlug = new Map(data.dishes.map((dish) => [dish.dish_slug, dish]));
  const siteByName = siteDishByName();

  return data.crops.map((crop) => {
    const links = data.dish_crop
      .filter((row) => row.crop_key === crop.crop_key)
      .map((row) => {
        const exportDish = dishesBySlug.get(row.dish_slug);
        const dishName = exportDish?.dish_name || "";
        const siteDish = siteByName.get(dishName) || null;
        return {
          dish_slug: row.dish_slug,
          dish_name: dishName,
          role: row.role,
          note: row.note || "",
          source_ids: parseSourceIds(row.source_ids),
          siteDish,
        };
      });

    const regions = data.crop_region
      .filter((row) => row.crop_key === crop.crop_key)
      .map((row) => ({
        id: row.id,
        regions: row.regions || "",
        claim: row.claim || "",
        source_ids: parseSourceIds(row.source_ids),
      }));

    return {
      ...crop,
      slug: crop.crop_key.replaceAll("_", "-"),
      path: cropPath(crop.crop_key, "zh"),
      enPath: cropPath(crop.crop_key, "en"),
      aliases: crop.aliases
        ? crop.aliases.split("、").map((item) => item.trim()).filter(Boolean)
        : [],
      links,
      siteLinks: links.filter((link) => link.siteDish),
      otherLinks: links.filter((link) => !link.siteDish),
      regions,
    };
  });
}

export function cropBySlug(slug) {
  const key = cropKeyFromSlug(slug);
  return loadCrops().find((crop) => crop.crop_key === key || crop.slug === slug);
}

export function cropsForSiteDish(dishName) {
  const data = loadCropExport();
  const exportDish = data.dishes.find((dish) => dish.dish_name === dishName);
  if (!exportDish) return [];
  const crops = new Map(loadCrops().map((crop) => [crop.crop_key, crop]));
  return data.dish_crop
    .filter((row) => row.dish_slug === exportDish.dish_slug)
    .map((row) => {
      const crop = crops.get(row.crop_key);
      return {
        crop,
        dish_slug: row.dish_slug,
        role: row.role,
        note: row.note || "",
        source_ids: parseSourceIds(row.source_ids),
      };
    })
    .filter((row) => row.crop);
}

export function dishRegionForSiteDish(dishName) {
  const data = loadCropExport();
  const exportDish = data.dishes.find((dish) => dish.dish_name === dishName);
  if (!exportDish) return null;
  const row = data.dish_region.find((item) => item.dish_slug === exportDish.dish_slug);
  if (!row) return null;
  return {
    regions: row.regions || "",
    claim: row.claim || "",
    source_ids: parseSourceIds(row.source_ids),
  };
}

export function englishCrop(cropKey) {
  const english = loadCropEnglish();
  return english.crops[cropKey] || null;
}

export function englishDishCropNote(dishSlug, cropKey) {
  const english = loadCropEnglish();
  return english.notes?.[`${dishSlug}:${cropKey}`] || "";
}

export function englishRegionClaim(regionId) {
  const english = loadCropEnglish();
  return english.region_claims?.[String(regionId)] || "";
}

export function englishRegions(text) {
  if (!text) return "";
  const english = loadCropEnglish();
  return text
    .split("、")
    .map((part) => english.places?.[part] || part)
    .join(", ");
}
