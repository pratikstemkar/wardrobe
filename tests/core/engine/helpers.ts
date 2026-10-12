import { colorHex, type ColorId } from "@/core/color/palette";
import type { ClothingItem } from "@/core/types/clothing";
import type { ClothingCategory } from "@/core/types/enums";
import type { OutfitCandidate } from "@/core/engine/types";

/**
 * Builders for engine tests. Only `id` and `category` are required — everything
 * else has a sensible default so individual tests stay focused.
 */
export function makeItem(
  overrides: Partial<ClothingItem> & { id: string; category: ClothingCategory },
): ClothingItem {
  const primaryColor: ColorId = overrides.primaryColor ?? "black";

  return {
    name: `Item ${overrides.id}`,
    subcategory: null,
    imagePath: `images/items/${overrides.id}.jpg`,
    thumbnailPath: null,
    primaryColorHex: colorHex(primaryColor),
    secondaryColors: [],
    pattern: "solid",
    formality: 2,
    seasons: ["all"],
    occasions: [],
    fit: null,
    material: null,
    status: "available",
    isFavorite: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
    primaryColor,
  };
}

export function candidateOf(...items: ClothingItem[]): OutfitCandidate {
  return { items: items.map((item) => ({ role: item.category, item })) };
}

/** A small but complete wardrobe: 3 tops, 2 bottoms, 2 shoes, 1 layer, 2 extras. */
export function sampleWardrobe(): ClothingItem[] {
  return [
    makeItem({ id: "top-navy", category: "top", primaryColor: "navy", formality: 2 }),
    makeItem({ id: "top-white", category: "top", primaryColor: "white", formality: 1 }),
    makeItem({ id: "top-olive", category: "top", primaryColor: "olive", formality: 1 }),
    makeItem({ id: "bottom-denim", category: "bottom", primaryColor: "denim", formality: 1 }),
    makeItem({ id: "bottom-charcoal", category: "bottom", primaryColor: "charcoal", formality: 2 }),
    makeItem({ id: "shoe-white", category: "footwear", primaryColor: "white", formality: 1 }),
    makeItem({ id: "shoe-brown", category: "footwear", primaryColor: "brown", formality: 2 }),
    makeItem({ id: "coat-beige", category: "outerwear", primaryColor: "beige", formality: 2 }),
    makeItem({ id: "acc-watch", category: "accessory", primaryColor: "black" }),
    makeItem({ id: "acc-belt", category: "accessory", primaryColor: "brown" }),
  ];
}
