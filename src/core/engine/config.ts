import type { Pattern } from "../types/enums";

/**
 * Tunable constants for the recommendation engine (ARCHITECTURE §7.3).
 *
 * These are initial heuristics, not objective fashion rules — kept in one place
 * so they can be tuned without touching the scoring logic.
 */
export const ENGINE_CONFIG = {
  /** Factor weights; must sum to 1. */
  weights: {
    color: 0.3,
    occasion: 0.2,
    style: 0.15,
    season: 0.15,
    variety: 0.1,
    learned: 0.1,
  },

  /** Maximum candidates enumerated for large wardrobes (bounded generation). */
  candidateCap: 2000,

  /** Accessories considered for pairing: pool size and per-outfit maximum. */
  accessoryPoolLimit: 10,
  maxAccessories: 2,

  /** Applied when two "loud" patterns appear together. */
  patternClashPenalty: 0.15,

  /** Tie-break jitter (≤2%) so equal scores don't always resolve the same way. */
  tieBreakJitter: 0.02,

  /** Score used when an attribute is missing — neutral rather than failing. */
  neutralFactor: 0.5,

  /** Recent-wear penalty tiers, by days since last worn (ascending). */
  recentWearTiers: [
    { withinDays: 3, multiplier: 0.5 },
    { withinDays: 7, multiplier: 0.8 },
    { withinDays: 14, multiplier: 0.9 },
    { withinDays: 21, multiplier: 1.0 },
  ],
  recentWearDefaultMultiplier: 1.0,

  /** Variety score by days since the combination was last worn (ascending). */
  varietyTiers: [
    { withinDays: 3, score: 0.1 },
    { withinDays: 7, score: 0.35 },
    { withinDays: 14, score: 0.6 },
    { withinDays: 21, score: 0.8 },
  ],
  varietyDefaultScore: 1.0,

  /** Patterns that fight each other when combined. */
  loudPatterns: ["floral", "graphic", "plaid", "checked"] as readonly Pattern[],

  /** Expected formality level (0–4) for each occasion. */
  occasionFormality: {
    casual: 1,
    sport: 0,
    travel: 1,
    work: 2.5,
    party: 2.5,
    evening: 3,
    formal: 4,
  },

  /** Style-preference adjustments. */
  style: {
    preferredColorBonus: 0.25,
    dislikedColorPenalty: 0.4,
    preferredPatternBonus: 0.15,
    preferredOccasionBonus: 0.1,
  },
} as const;

export type EngineWeights = typeof ENGINE_CONFIG.weights;
