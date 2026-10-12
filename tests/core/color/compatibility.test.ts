import {
  averageColorCompatibility,
  colorCompatibility,
  DEFAULT_FAMILY_PAIR_SCORE,
  isLoudPattern,
  MULTI_COLOR_SCORE,
  NEUTRAL_PAIR_SCORE,
  patternClashPenalty,
  SAME_COLOR_SCORE,
  SAME_FAMILY_SCORE,
} from "@/core/color/compatibility";
import { ENGINE_CONFIG } from "@/core/engine/config";

describe("colour compatibility", () => {
  it("scores identical colours as safe but not perfect", () => {
    expect(colorCompatibility("navy", "navy")).toBe(SAME_COLOR_SCORE);
  });

  it("pairs neutrals broadly", () => {
    expect(colorCompatibility("black", "red")).toBe(NEUTRAL_PAIR_SCORE);
    expect(colorCompatibility("beige", "green")).toBe(NEUTRAL_PAIR_SCORE);
    expect(colorCompatibility("white", "purple")).toBe(NEUTRAL_PAIR_SCORE);
  });

  it("rewards colours in the same family", () => {
    expect(colorCompatibility("denim", "blue")).toBe(SAME_FAMILY_SCORE);
    expect(colorCompatibility("orange", "ochre")).toBe(SAME_FAMILY_SCORE);
  });

  it("uses the family pair table for cross-family pairs", () => {
    expect(colorCompatibility("orange", "red")).toBe(0.8);
    expect(colorCompatibility("green", "red")).toBe(0.62);
    expect(colorCompatibility("teal", "orange")).toBe(0.72);
  });

  it("is symmetric", () => {
    expect(colorCompatibility("blue", "red")).toBe(colorCompatibility("red", "blue"));
    expect(colorCompatibility("green", "purple")).toBe(colorCompatibility("purple", "green"));
  });

  it("treats multi as a deliberate mismatch", () => {
    expect(colorCompatibility("multi", "blue")).toBe(MULTI_COLOR_SCORE);
  });

  it("falls back to a default for unknown family pairs", () => {
    expect(colorCompatibility("teal", "purple")).toBe(0.78);
    expect(DEFAULT_FAMILY_PAIR_SCORE).toBeLessThan(NEUTRAL_PAIR_SCORE);
  });

  it("averages across every pair", () => {
    expect(averageColorCompatibility(["navy"])).toBe(NEUTRAL_PAIR_SCORE);
    const average = averageColorCompatibility(["black", "white", "navy"]);
    expect(average).toBe(NEUTRAL_PAIR_SCORE);
  });
});

describe("pattern compatibility", () => {
  it("flags only the loud patterns", () => {
    expect(isLoudPattern("floral", ENGINE_CONFIG.loudPatterns)).toBe(true);
    expect(isLoudPattern("checked", ENGINE_CONFIG.loudPatterns)).toBe(true);
    expect(isLoudPattern("solid", ENGINE_CONFIG.loudPatterns)).toBe(false);
    expect(isLoudPattern("striped", ENGINE_CONFIG.loudPatterns)).toBe(false);
  });

  it("penalises only when two loud patterns meet", () => {
    const penalty = ENGINE_CONFIG.patternClashPenalty;
    expect(patternClashPenalty(["solid", "solid"], ENGINE_CONFIG.loudPatterns, penalty)).toBe(0);
    expect(patternClashPenalty(["floral", "solid"], ENGINE_CONFIG.loudPatterns, penalty)).toBe(0);
    expect(patternClashPenalty(["floral", "checked"], ENGINE_CONFIG.loudPatterns, penalty)).toBe(
      penalty,
    );
    expect(
      patternClashPenalty(["floral", "checked", "plaid"], ENGINE_CONFIG.loudPatterns, penalty),
    ).toBe(penalty);
  });
});
