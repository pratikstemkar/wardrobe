import {
  buildRecentWearFromHistory,
  createStaticPreferencesProvider,
  createStaticWardrobeProvider,
  fixedClock,
} from "@/core/engine/providers";
import { recommendOutfits } from "@/core/engine/recommend";
import { createSeededRng } from "@/core/engine/rng";
import type { Recommendation, RecommendationInput } from "@/core/engine/types";
import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitHistoryEntry } from "@/core/types/history";

import { makeItem, sampleWardrobe } from "./helpers";

const TODAY = "2026-10-12";

function buildInput(
  items: ClothingItem[],
  overrides: Partial<RecommendationInput> = {},
): RecommendationInput {
  return {
    wardrobe: createStaticWardrobeProvider(items),
    preferences: createStaticPreferencesProvider(),
    clock: fixedClock(TODAY),
    rng: createSeededRng("test-seed"),
    ...overrides,
  };
}

function signature(recommendation: Recommendation): string {
  return recommendation.outfit.items
    .map((piece) => piece.item.id)
    .sort()
    .join("|");
}

function bigWardrobe(): ClothingItem[] {
  const items: ClothingItem[] = [];
  for (let i = 0; i < 8; i += 1) items.push(makeItem({ id: `t${i}`, category: "top" }));
  for (let i = 0; i < 6; i += 1) items.push(makeItem({ id: `b${i}`, category: "bottom" }));
  for (let i = 0; i < 4; i += 1) items.push(makeItem({ id: `s${i}`, category: "footwear" }));
  return items;
}

function wearEntry(itemIds: string[], wornDate: string): OutfitHistoryEntry {
  return {
    id: `h-${wornDate}-${itemIds.join("-")}`,
    outfitId: `o-${itemIds.join("-")}`,
    wornDate,
    wornAt: `${wornDate}T09:00:00.000Z`,
    season: null,
    occasion: null,
    snapshot: itemIds.map((id) => ({
      id,
      name: id,
      category: "top" as const,
      primaryColor: "black" as const,
      imagePath: "",
    })),
  };
}

describe("recommendOutfits", () => {
  it("returns three distinct outfits for a normal wardrobe", async () => {
    const results = await recommendOutfits(buildInput(sampleWardrobe()));

    expect(results).toHaveLength(3);
    expect(new Set(results.map(signature)).size).toBe(3);

    for (const recommendation of results) {
      expect(recommendation.outfit.items.some((piece) => piece.role === "footwear")).toBe(true);
      expect(recommendation.score).toBeGreaterThan(0);
      expect(recommendation.score).toBeLessThanOrEqual(1);
      expect(recommendation.explanation.length).toBeGreaterThan(0);
    }
  });

  it("is deterministic for the same seed", async () => {
    const first = await recommendOutfits(buildInput(sampleWardrobe()));
    const second = await recommendOutfits(buildInput(sampleWardrobe()));

    expect(first.map(signature)).toEqual(second.map(signature));
    expect(first.map((entry) => entry.score)).toEqual(second.map((entry) => entry.score));
  });

  it("varies when the seed changes (regenerate)", async () => {
    const items = bigWardrobe();
    const topPicks = new Set<string>();

    for (const seed of ["a", "b", "c", "d", "e"]) {
      const results = await recommendOutfits(buildInput(items, { rng: createSeededRng(seed) }));
      topPicks.add(signature(results[0]));
    }

    expect(topPicks.size).toBeGreaterThan(1);
  });

  it("returns nothing for an empty wardrobe", async () => {
    expect(await recommendOutfits(buildInput([]))).toEqual([]);
  });

  it("returns nothing when footwear is missing", async () => {
    const items = [
      makeItem({ id: "t", category: "top" }),
      makeItem({ id: "b", category: "bottom" }),
    ];
    expect(await recommendOutfits(buildInput(items))).toEqual([]);
  });

  it("recommends one-piece outfits", async () => {
    const items = [
      makeItem({ id: "dress", category: "one_piece" }),
      makeItem({ id: "shoe", category: "footwear" }),
    ];

    const results = await recommendOutfits(buildInput(items));

    expect(results).toHaveLength(1);
    expect(results[0].outfit.items.map((piece) => piece.role).sort()).toEqual([
      "footwear",
      "one_piece",
    ]);
  });

  it("excludes laundry and archived items", async () => {
    const items = [
      makeItem({ id: "t", category: "top", status: "laundry" }),
      makeItem({ id: "b", category: "bottom", status: "archived" }),
      makeItem({ id: "s", category: "footwear", status: "laundry" }),
    ];

    expect(await recommendOutfits(buildInput(items))).toEqual([]);
  });

  it("drops items that do not suit the current season", async () => {
    const items = [
      makeItem({ id: "t", category: "top", seasons: ["summer"] }),
      makeItem({ id: "b", category: "bottom", seasons: ["summer"] }),
      makeItem({ id: "s", category: "footwear", seasons: ["summer"] }),
    ];

    // TODAY is autumn in the northern hemisphere.
    expect(await recommendOutfits(buildInput(items))).toEqual([]);
  });

  it("keeps all-season items available all year", async () => {
    const items = [
      makeItem({ id: "t", category: "top", seasons: ["all"] }),
      makeItem({ id: "b", category: "bottom", seasons: ["autumn", "winter"] }),
      makeItem({ id: "s", category: "footwear", seasons: ["all"] }),
    ];

    expect(await recommendOutfits(buildInput(items))).toHaveLength(1);
  });

  it("ranks a recently worn combination lower", async () => {
    const items = [
      makeItem({ id: "t", category: "top" }),
      makeItem({ id: "b1", category: "bottom" }),
      makeItem({ id: "b2", category: "bottom" }),
      makeItem({ id: "s", category: "footwear" }),
    ];

    const recentlyWorn: ClothingItem[] = items;
    const recentWear = buildRecentWearFromHistory([wearEntry(["t", "b1", "s"], TODAY)]);

    const results = await recommendOutfits(
      buildInput(recentlyWorn, { wardrobe: createStaticWardrobeProvider(items, recentWear) }),
    );

    expect(results).toHaveLength(2);
    const firstBottom = results[0].outfit.items.find((piece) => piece.role === "bottom")?.item.id;
    expect(firstBottom).toBe("b2");
  });

  it("respects a custom limit", async () => {
    const results = await recommendOutfits(buildInput(sampleWardrobe(), { limit: 2 }));
    expect(results).toHaveLength(2);
  });

  it("returns fewer outfits than the limit when the wardrobe is small", async () => {
    const items = [
      makeItem({ id: "t", category: "top" }),
      makeItem({ id: "b", category: "bottom" }),
      makeItem({ id: "s", category: "footwear" }),
    ];

    const results = await recommendOutfits(buildInput(items, { limit: 3 }));
    expect(results).toHaveLength(1);
  });

  it("explains each recommendation using real wardrobe data", async () => {
    const results = await recommendOutfits(
      buildInput(sampleWardrobe(), { targetOccasion: "work" }),
    );

    const factors = results[0].explanation;
    expect(factors.some((entry) => entry.factor === "color")).toBe(true);
    expect(factors.some((entry) => entry.factor === "season")).toBe(true);

    const occasionMessage = factors.find((entry) => entry.factor === "occasion")?.message ?? "";
    expect(occasionMessage.toLowerCase()).toContain("work");
  });

  it("prefers a colour the user likes", async () => {
    const items = [
      makeItem({ id: "t-navy", category: "top", primaryColor: "navy" }),
      makeItem({ id: "t-green", category: "top", primaryColor: "green" }),
      makeItem({ id: "b", category: "bottom", primaryColor: "beige" }),
      makeItem({ id: "s", category: "footwear", primaryColor: "white" }),
    ];

    const results = await recommendOutfits(
      buildInput(items, {
        preferences: createStaticPreferencesProvider({ style: { preferredColors: ["navy"] } }),
      }),
    );

    const firstTop = results[0].outfit.items.find((piece) => piece.role === "top")?.item.id;
    expect(firstTop).toBe("t-navy");
  });

  it("uses the target occasion from preferences when none is passed", async () => {
    const items = [
      makeItem({ id: "formal", category: "top", occasions: ["formal"], formality: 4 }),
      makeItem({ id: "casual", category: "top", occasions: ["casual"], formality: 0 }),
      makeItem({ id: "b", category: "bottom", occasions: ["formal"], formality: 4 }),
      makeItem({ id: "s", category: "footwear", occasions: ["formal"], formality: 4 }),
    ];

    const results = await recommendOutfits(buildInput(items, { targetOccasion: "formal" }));
    const firstTop = results[0].outfit.items.find((piece) => piece.role === "top")?.item.id;

    expect(firstTop).toBe("formal");
  });
});
