import type { ClothingItem } from "./types/clothing";
import type { ColorId } from "./color/palette";

/**
 * Preference-learning helpers (ARCHITECTURE §7.6).
 *
 * Pure and deterministic: the engine (Phase 4) turns feedback events into
 * weight adjustments, and the `learned_weights` table persists the result.
 */

export const LEARNING_STEP = 0.1;
export const LEARNING_MIN = -1;
export const LEARNING_MAX = 1;

export function clampWeight(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(LEARNING_MAX, Math.max(LEARNING_MIN, value));
}

/** Feedback that increases a preference. */
export const POSITIVE_SIGNALS = ["like", "save", "worn"] as const;
/** Feedback that decreases a preference. */
export const NEGATIVE_SIGNALS = ["dislike", "regenerate"] as const;

export function signForSignal(signal: string): -1 | 0 | 1 {
  if ((POSITIVE_SIGNALS as readonly string[]).includes(signal)) return 1;
  if ((NEGATIVE_SIGNALS as readonly string[]).includes(signal)) return -1;
  return 0;
}

export function colorPairKey(a: ColorId, b: ColorId): string {
  const [first, second] = [a, b].sort();
  return `color_pair:${first}|${second}`;
}

export function categoryPairKey(a: string, b: string): string {
  const [first, second] = [a, b].sort();
  return `category_pair:${first}|${second}`;
}

export function itemKey(itemId: string): string {
  return `item:${itemId}`;
}

/** Stable key identifying a specific set of garments, order-independent. */
export function comboKey(itemIds: readonly string[]): string {
  return [...itemIds].sort().join("+");
}

/** Decay applied to learned weights so old feedback fades (ARCHITECTURE §7.6). */
export const LEARNING_DECAY = 0.98;

/** Applies a feedback signal to a weight, clamped to [-1, 1]. */
export function weightForSignal(
  current: number,
  signal: string,
  step: number = LEARNING_STEP,
): number {
  return clampWeight(current + signForSignal(signal) * step);
}

/** Multiplies a weight towards zero (lazy decay). */
export function decayWeight(current: number, factor: number = LEARNING_DECAY): number {
  return clampWeight(current * factor);
}

/** Every learned-weight key an outfit contributes feedback to. */
export function outfitWeightKeys(items: readonly ClothingItem[]): string[] {
  const keys = new Set<string>();

  for (const item of items) {
    keys.add(itemKey(item.id));
  }

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      keys.add(colorPairKey(items[i].primaryColor, items[j].primaryColor));
      keys.add(categoryPairKey(items[i].category, items[j].category));
    }
  }

  return [...keys];
}
