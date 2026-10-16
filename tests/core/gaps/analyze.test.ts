import { analyzeGaps } from "@/core/gaps";

import { makeItem } from "../engine/helpers";

const pretty = (
  ids: readonly { id: string }[],
): string[] => ids.map((entry) => entry.id);

function ids(suggestions: ReturnType<typeof analyzeGaps>): string[] {
  return suggestions.map((suggestion) => suggestion.id);
}

describe("analyzeGaps", () => {
  it("returns nothing for an empty wardrobe", () => {
    expect(analyzeGaps({ items: [], occasions: [], season: "autumn" })).toEqual([]);
  });

  it("flags a wardrobe that cannot form an outfit, highest priority first", () => {
    const items = [
      makeItem({ id: "top", category: "top", primaryColor: "navy" }),
      makeItem({ id: "bottom", category: "bottom", primaryColor: "denim" }),
    ];

    const suggestions = analyzeGaps({ items, occasions: [], season: "autumn" });

    expect(suggestions[0].id).toBe("category:footwear");
    expect(suggestions[0].priority).toBe("high");
    expect(ids(suggestions)).toEqual(
      expect.arrayContaining([
        "category:footwear",
        "category:one_piece",
        "category:outerwear",
        "category:accessory",
      ]),
    );

    // Priorities are ordered high → low.
    const ranks = suggestions.map((s) => s.priority);
    expect(ranks).toEqual([...ranks].sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 } as const;
      return order[a] - order[b];
    }));
  });

  it("does not suggest a category that is already on the list", () => {
    const items = [
      makeItem({ id: "top", category: "top", primaryColor: "navy" }),
      makeItem({ id: "bottom", category: "bottom", primaryColor: "denim" }),
    ];

    const suggestions = analyzeGaps({
      items,
      occasions: [],
      season: "autumn",
      planned: [{ category: "footwear", colors: [] }],
    });

    expect(ids(suggestions)).not.toContain("category:footwear");
  });

  it("flags an occasion the wardrobe cannot dress for", () => {
    const items = [
      makeItem({ id: "top", category: "top", primaryColor: "navy", occasions: ["casual"] }),
      makeItem({ id: "bottom", category: "bottom", primaryColor: "denim", occasions: ["casual"] }),
      makeItem({ id: "shoe", category: "footwear", primaryColor: "white", occasions: ["casual"] }),
    ];

    const suggestions = analyzeGaps({ items, occasions: ["work"], season: "autumn" });

    const occasion = suggestions.find((suggestion) => suggestion.id === "occasion:work");
    expect(occasion).toBeDefined();
    expect(occasion?.category).toBe("footwear");
    expect(occasion?.reason).toMatch(/work/i);
  });

  it("suggests colours that pair broadly but are not owned", () => {
    const items = [
      makeItem({ id: "top", category: "top", primaryColor: "navy" }),
      makeItem({ id: "bottom", category: "bottom", primaryColor: "denim" }),
      makeItem({ id: "shoe", category: "footwear", primaryColor: "white" }),
      makeItem({ id: "coat", category: "outerwear", primaryColor: "beige" }),
    ];

    const suggestions = analyzeGaps({ items, occasions: [], season: "autumn" });
    const colorSuggestions = suggestions.filter((suggestion) => suggestion.kind === "color");

    expect(colorSuggestions.length).toBeGreaterThan(0);
    expect(colorSuggestions.length).toBeLessThanOrEqual(2);
    for (const suggestion of colorSuggestions) {
      expect(suggestion.colors).toHaveLength(1);
      expect(suggestion.reason).toMatch(/pairs with/);
    }
    expect(pretty(colorSuggestions)).toContain("color:black");
  });
});
