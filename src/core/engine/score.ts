import { averageColorCompatibility, patternClashPenalty } from "../color/compatibility";
import { colorPairKey, comboKey, itemKey } from "../learning";
import type { ClothingItem } from "../types/clothing";
import type { Occasion } from "../types/enums";

import { ENGINE_CONFIG } from "./config";
import type { OutfitCandidate, ScoreBreakdown, ScoringContext } from "./types";

/** Whole days between two `YYYY-MM-DD` strings (negative when `to` is earlier). */
export function daysBetween(fromDate: string, toDate: string): number {
  const from = Date.UTC(
    Number(fromDate.slice(0, 4)),
    Number(fromDate.slice(5, 7)) - 1,
    Number(fromDate.slice(8, 10)),
  );
  const to = Date.UTC(
    Number(toDate.slice(0, 4)),
    Number(toDate.slice(5, 7)) - 1,
    Number(toDate.slice(8, 10)),
  );
  return Math.round((to - from) / 86_400_000);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

interface Tier<T> {
  withinDays: number;
  value: T;
}

/** First tier whose threshold is above `days`, else the fallback. */
function lookupTier<T>(days: number, tiers: readonly Tier<T>[], fallback: T): T {
  for (const tier of tiers) {
    if (days < tier.withinDays) return tier.value;
  }
  return fallback;
}

const RECENT_WEAR_TIERS: readonly Tier<number>[] = ENGINE_CONFIG.recentWearTiers.map((tier) => ({
  withinDays: tier.withinDays,
  value: tier.multiplier,
}));

const VARIETY_TIERS: readonly Tier<number>[] = ENGINE_CONFIG.varietyTiers.map((tier) => ({
  withinDays: tier.withinDays,
  value: tier.score,
}));

export function colorFactor(candidate: OutfitCandidate): number {
  return averageColorCompatibility(candidate.items.map((piece) => piece.item.primaryColor));
}

function itemOccasionFit(item: ClothingItem, target: Occasion): number {
  if (item.occasions.length === 0) return ENGINE_CONFIG.neutralFactor;
  return item.occasions.includes(target) ? 1 : 0.15;
}

export function occasionFactor(candidate: OutfitCandidate, context: ScoringContext): number {
  const items = candidate.items.map((piece) => piece.item);
  const match = mean(items.map((item) => itemOccasionFit(item, context.targetOccasion)));

  const target =
    ENGINE_CONFIG.occasionFormality[context.targetOccasion] +
    context.stylePreferences.formalityBias * 0.5;

  const formalities = items.map((item) => item.formality);
  const formalityMean = mean(formalities);
  const spread = Math.max(...formalities) - Math.min(...formalities);
  const formalityScore = clamp01(1 - Math.abs(formalityMean - target) / 4 - spread * 0.1);

  return clamp01(0.6 * match + 0.4 * formalityScore);
}

export function styleFactor(candidate: OutfitCandidate, context: ScoringContext): number {
  const preferences = context.stylePreferences;
  const hasPreferences =
    preferences.preferredColors.length > 0 ||
    preferences.dislikedColors.length > 0 ||
    preferences.preferredPatterns.length > 0 ||
    preferences.occasions.length > 0;

  if (!hasPreferences) return ENGINE_CONFIG.neutralFactor;

  const usedColors = new Set(
    candidate.items.flatMap((piece) => [piece.item.primaryColor, ...piece.item.secondaryColors]),
  );
  const patterns = candidate.items.map((piece) => piece.item.pattern);

  let delta = 0;
  if (preferences.preferredColors.some((color) => usedColors.has(color))) {
    delta += ENGINE_CONFIG.style.preferredColorBonus;
  }
  if (preferences.dislikedColors.some((color) => usedColors.has(color))) {
    delta -= ENGINE_CONFIG.style.dislikedColorPenalty;
  }
  if (preferences.preferredPatterns.some((pattern) => patterns.includes(pattern))) {
    delta += ENGINE_CONFIG.style.preferredPatternBonus;
  }
  if (preferences.occasions.includes(context.targetOccasion)) {
    delta += ENGINE_CONFIG.style.preferredOccasionBonus;
  }

  return clamp01(ENGINE_CONFIG.neutralFactor + delta);
}

export function seasonFactor(candidate: OutfitCandidate, context: ScoringContext): number {
  return mean(
    candidate.items.map((piece) => {
      const seasons = piece.item.seasons;
      if (seasons.length === 0 || seasons.includes("all") || seasons.includes(context.season)) {
        return 1;
      }
      return 0.35;
    }),
  );
}

export function varietyFactor(candidate: OutfitCandidate, context: ScoringContext): number {
  const lastWorn = context.recentWear.combos.get(
    comboKey(candidate.items.map((piece) => piece.item.id)),
  );
  if (!lastWorn) return ENGINE_CONFIG.varietyDefaultScore;

  const days = Math.max(0, daysBetween(lastWorn, context.todayLocal));
  return lookupTier(days, VARIETY_TIERS, ENGINE_CONFIG.varietyDefaultScore);
}

export function learnedFactor(
  candidate: OutfitCandidate,
  learnedWeights: ScoringContext["learnedWeights"],
): number {
  const items = candidate.items.map((piece) => piece.item);

  const keys = new Set<string>();
  for (const item of items) keys.add(itemKey(item.id));
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      keys.add(colorPairKey(items[i].primaryColor, items[j].primaryColor));
    }
  }

  const average = mean([...keys].map((key) => learnedWeights.get(key) ?? 0));
  // [-1, 1] → [0, 1]; no evidence at all lands on the neutral 0.5.
  return clamp01((average + 1) / 2);
}

/**
 * Multiplier for recently worn combinations. The whole combination is penalised
 * firmly; individual items only gently (floor 0.85) so a favourite piece stays
 * usable.
 */
export function recentWearMultiplier(
  candidate: OutfitCandidate,
  context: ScoringContext,
): number {
  const itemIds = candidate.items.map((piece) => piece.item.id);

  const comboLastWorn = context.recentWear.combos.get(comboKey(itemIds));
  const comboMultiplier = comboLastWorn
    ? lookupTier(
        Math.max(0, daysBetween(comboLastWorn, context.todayLocal)),
        RECENT_WEAR_TIERS,
        ENGINE_CONFIG.recentWearDefaultMultiplier,
      )
    : ENGINE_CONFIG.recentWearDefaultMultiplier;

  const itemDays = itemIds
    .map((id) => context.recentWear.items.get(id))
    .filter((date): date is string => Boolean(date))
    .map((date) => Math.max(0, daysBetween(date, context.todayLocal)));

  const itemMultiplier =
    itemDays.length === 0
      ? ENGINE_CONFIG.recentWearDefaultMultiplier
      : Math.max(
          0.85,
          lookupTier(
            Math.min(...itemDays),
            RECENT_WEAR_TIERS,
            ENGINE_CONFIG.recentWearDefaultMultiplier,
          ),
        );

  return Math.min(comboMultiplier, itemMultiplier);
}

export function scoreCandidate(
  candidate: OutfitCandidate,
  context: ScoringContext,
): { breakdown: ScoreBreakdown; total: number } {
  const color = colorFactor(candidate);
  const occasion = occasionFactor(candidate, context);
  const style = styleFactor(candidate, context);
  const season = seasonFactor(candidate, context);
  const variety = varietyFactor(candidate, context);
  const learned = learnedFactor(candidate, context.learnedWeights);

  const patternClash = patternClashPenalty(
    candidate.items.map((piece) => piece.item.pattern),
    ENGINE_CONFIG.loudPatterns,
    ENGINE_CONFIG.patternClashPenalty,
  );

  const weights = ENGINE_CONFIG.weights;
  const weighted =
    color * weights.color +
    occasion * weights.occasion +
    style * weights.style +
    season * weights.season +
    variety * weights.variety +
    learned * weights.learned;

  const recentWear = recentWearMultiplier(candidate, context);
  const total = clamp01((weighted - patternClash) * recentWear);

  return {
    breakdown: {
      color,
      occasion,
      style,
      season,
      variety,
      learned,
      patternClash,
      recentWearMultiplier: recentWear,
      total,
    },
    total,
  };
}
