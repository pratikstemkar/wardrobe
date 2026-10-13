import {
  createStaticPreferencesProvider,
  createStaticWardrobeProvider,
  fixedClock,
} from "@/core/engine/providers";
import { recommendOutfits } from "@/core/engine/recommend";
import { createSeededRng } from "@/core/engine/rng";
import type { Recommendation, RecommendationInput } from "@/core/engine/types";
import type { ClothingItem } from "@/core/types/clothing";
import { defaultStylePreferences, type StylePreferences } from "@/core/types/settings";

import { makeItem } from "./helpers";

const TODAY = "2026-10-12";

/** Two tops (one red, one navy) sharing the same bottom and shoes. */
function wardrobe(): ClothingItem[] {
  return [
    makeItem({ id: "top-red", category: "top", primaryColor: "red" }),
    makeItem({ id: "top-navy", category: "top", primaryColor: "navy" }),
    makeItem({ id: "bottom-denim", category: "bottom", primaryColor: "denim" }),
    makeItem({ id: "shoe-white", category: "footwear", primaryColor: "white" }),
  ];
}

function recommend(style: StylePreferences): Promise<Recommendation[]> {
  const input: RecommendationInput = {
    wardrobe: createStaticWardrobeProvider(wardrobe()),
    preferences: createStaticPreferencesProvider({ style }),
    clock: fixedClock(TODAY),
    rng: createSeededRng("prefs-seed"),
    limit: 3,
  };
  return recommendOutfits(input);
}

function withTop(recommendations: Recommendation[], topId: string): Recommendation | undefined {
  return recommendations.find((recommendation) =>
    recommendation.outfit.items.some((piece) => piece.item.id === topId),
  );
}

describe("style preferences steer recommendations", () => {
  it("demotes a red outfit when red is disliked", async () => {
    const baseline = await recommend(defaultStylePreferences());
    const disliked = await recommend({
      ...defaultStylePreferences(),
      dislikedColors: ["red"],
    });

    const before = withTop(baseline, "top-red");
    const after = withTop(disliked, "top-red");

    expect(before).toBeDefined();
    expect(after).toBeDefined();
    expect(after!.score).toBeLessThan(before!.score);
  });

  it("leaves an unrelated outfit unchanged", async () => {
    const baseline = await recommend(defaultStylePreferences());
    const disliked = await recommend({
      ...defaultStylePreferences(),
      dislikedColors: ["red"],
    });

    const before = withTop(baseline, "top-navy");
    const after = withTop(disliked, "top-navy");

    expect(before).toBeDefined();
    expect(after).toBeDefined();
    expect(after!.score).toBeCloseTo(before!.score);
  });
});
