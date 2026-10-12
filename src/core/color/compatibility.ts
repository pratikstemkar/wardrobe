import { isNeutralColor, type ColorId } from "./palette";
import type { Pattern } from "../types/enums";

/**
 * Colour + pattern compatibility heuristics (ARCHITECTURE §7.3).
 *
 * Neutrals pair broadly; non-neutrals are grouped into families with a small,
 * explainable score table. These are starting heuristics, not colour science.
 */

type ColorFamily = "blue" | "green" | "warm" | "red" | "purple";

const COLOR_FAMILY: Partial<Record<ColorId, ColorFamily>> = {
  denim: "blue",
  blue: "blue",
  teal: "blue",
  green: "green",
  olive: "green",
  yellow: "warm",
  ochre: "warm",
  orange: "warm",
  red: "red",
  burgundy: "red",
  pink: "red",
  purple: "purple",
};

/** Unordered family pairs (keys sorted alphabetically); unlisted pairs use the default. */
const FAMILY_PAIR_SCORES: Record<string, number> = {
  "blue|green": 0.7,
  "blue|purple": 0.78,
  "blue|red": 0.75,
  "blue|warm": 0.72,
  "green|purple": 0.68,
  "green|red": 0.62,
  "green|warm": 0.68,
  "purple|red": 0.78,
  "purple|warm": 0.7,
  "red|warm": 0.8,
};

export const DEFAULT_FAMILY_PAIR_SCORE = 0.65;
export const SAME_COLOR_SCORE = 0.8;
export const NEUTRAL_PAIR_SCORE = 0.9;
export const SAME_FAMILY_SCORE = 0.85;
export const MULTI_COLOR_SCORE = 0.6;

/** 0–1 compatibility for two primary colours. */
export function colorCompatibility(a: ColorId, b: ColorId): number {
  if (a === b) return SAME_COLOR_SCORE;
  if (a === "multi" || b === "multi") return MULTI_COLOR_SCORE;
  if (isNeutralColor(a) || isNeutralColor(b)) return NEUTRAL_PAIR_SCORE;

  const familyA = COLOR_FAMILY[a];
  const familyB = COLOR_FAMILY[b];
  if (!familyA || !familyB) return DEFAULT_FAMILY_PAIR_SCORE;
  if (familyA === familyB) return SAME_FAMILY_SCORE;

  return FAMILY_PAIR_SCORES[[familyA, familyB].sort().join("|")] ?? DEFAULT_FAMILY_PAIR_SCORE;
}

/** Average compatibility across every unordered pair of colours. */
export function averageColorCompatibility(colors: readonly ColorId[]): number {
  if (colors.length < 2) return NEUTRAL_PAIR_SCORE;

  let total = 0;
  let pairs = 0;
  for (let i = 0; i < colors.length; i += 1) {
    for (let j = i + 1; j < colors.length; j += 1) {
      total += colorCompatibility(colors[i], colors[j]);
      pairs += 1;
    }
  }
  return pairs === 0 ? NEUTRAL_PAIR_SCORE : total / pairs;
}

export function isLoudPattern(pattern: Pattern, loudPatterns: readonly Pattern[]): boolean {
  return loudPatterns.includes(pattern);
}

/** 0 when at most one loud pattern is present, otherwise a fixed penalty. */
export function patternClashPenalty(
  patterns: readonly Pattern[],
  loudPatterns: readonly Pattern[],
  penalty: number,
): number {
  const loudCount = patterns.filter((pattern) => isLoudPattern(pattern, loudPatterns)).length;
  return loudCount >= 2 ? penalty : 0;
}
