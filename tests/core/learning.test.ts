import {
  clampWeight,
  decayWeight,
  LEARNING_DECAY,
  outfitWeightKeys,
  weightForSignal,
} from "@/core/learning";

import { makeItem } from "./engine/helpers";

describe("weightForSignal", () => {
  it("raises the weight for positive signals", () => {
    expect(weightForSignal(0, "like")).toBeCloseTo(0.1);
    expect(weightForSignal(0.1, "save")).toBeCloseTo(0.2);
    expect(weightForSignal(0, "worn")).toBeCloseTo(0.1);
  });

  it("lowers the weight for negative signals", () => {
    expect(weightForSignal(0, "dislike")).toBeCloseTo(-0.1);
    expect(weightForSignal(0, "regenerate")).toBeCloseTo(-0.1);
  });

  it("ignores unknown signals", () => {
    expect(weightForSignal(0.3, "mystery")).toBeCloseTo(0.3);
  });

  it("clamps at both ends", () => {
    expect(weightForSignal(1, "like")).toBe(1);
    expect(weightForSignal(-1, "dislike")).toBe(-1);
  });

  it("accepts a custom step", () => {
    expect(weightForSignal(0, "like", 0.25)).toBeCloseTo(0.25);
  });
});

describe("decayWeight", () => {
  it("fades a weight towards zero", () => {
    expect(decayWeight(1)).toBeCloseTo(LEARNING_DECAY);
    expect(decayWeight(-1)).toBeCloseTo(-LEARNING_DECAY);
  });

  it("never exceeds the clamp range", () => {
    expect(decayWeight(1, 1.5)).toBe(clampWeight(1.5));
  });
});

describe("outfitWeightKeys", () => {
  const items = [
    makeItem({ id: "top", category: "top", primaryColor: "navy" }),
    makeItem({ id: "bottom", category: "bottom", primaryColor: "beige" }),
    makeItem({ id: "shoes", category: "footwear", primaryColor: "white" }),
  ];

  it("includes an item key per garment", () => {
    const keys = outfitWeightKeys(items);
    expect(keys).toContain("item:top");
    expect(keys).toContain("item:bottom");
    expect(keys).toContain("item:shoes");
  });

  it("includes every unordered colour and category pair", () => {
    const keys = outfitWeightKeys(items);
    expect(keys).toContain("color_pair:beige|navy");
    expect(keys).toContain("color_pair:navy|white");
    expect(keys).toContain("color_pair:beige|white");
    expect(keys).toContain("category_pair:bottom|top");
    expect(keys).toContain("category_pair:footwear|top");
  });

  it("does not duplicate keys", () => {
    const keys = outfitWeightKeys(items);
    expect(new Set(keys).size).toBe(keys.length);
    // 3 items + 3 colour pairs + 3 category pairs
    expect(keys).toHaveLength(9);
  });

  it("handles a single garment", () => {
    expect(outfitWeightKeys([items[0]])).toEqual(["item:top"]);
  });
});
