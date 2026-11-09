import { evaluateCandidate } from "@/core/shopping";
import { defaultStylePreferences } from "@/core/types/settings";

import { makeItem } from "../engine/helpers";

describe("evaluateCandidate", () => {
  const wardrobe = [
    makeItem({ id: "top-navy", category: "top", primaryColor: "navy" }),
    makeItem({ id: "bottom-denim", category: "bottom", primaryColor: "denim" }),
    makeItem({ id: "shoe-white", category: "footwear", primaryColor: "white" }),
    makeItem({ id: "belt-black", category: "accessory", primaryColor: "black" }),
  ];

  it("counts how many other pieces a candidate coordinates with", () => {
    const verdict = evaluateCandidate({ category: "top", colors: ["white"] }, wardrobe);

    expect(verdict.matches.map((item) => item.id).sort()).toEqual([
      "belt-black",
      "bottom-denim",
      "shoe-white",
    ]);
    expect(verdict.versatility).toBe(1);
    expect(verdict.duplicates).toEqual([]);
  });

  it("assumes a neutral pairing when no colour is chosen", () => {
    const verdict = evaluateCandidate({ category: "top", colors: [] }, wardrobe);
    expect(verdict.matches).toHaveLength(3);
  });

  it("flags duplicates of the same category and colour", () => {
    const withWhiteTop = [
      ...wardrobe,
      makeItem({ id: "top-white", category: "top", primaryColor: "white" }),
    ];

    const verdict = evaluateCandidate({ category: "top", colors: ["white"] }, withWhiteTop);

    expect(verdict.duplicates.map((item) => item.id)).toEqual(["top-white"]);
    expect(verdict.flags.join(" ")).toMatch(/similar/i);
  });

  it("warns when a colour is on the avoid list", () => {
    const preferences = { ...defaultStylePreferences(), dislikedColors: ["white" as const] };
    const verdict = evaluateCandidate({ category: "top", colors: ["white"] }, wardrobe, preferences);

    expect(verdict.flags).toContain("Uses a colour on your avoid list.");
  });

  it("ignores items outside the season when seasons are given", () => {
    const seasonal = [
      makeItem({ id: "bottom-summer", category: "bottom", primaryColor: "white", seasons: ["summer"] }),
      makeItem({ id: "bottom-winter", category: "bottom", primaryColor: "white", seasons: ["winter"] }),
    ];

    const verdict = evaluateCandidate(
      { category: "top", colors: ["white"], seasons: ["winter"] },
      seasonal,
    );

    expect(verdict.matches.map((item) => item.id)).toEqual(["bottom-winter"]);
  });
});
