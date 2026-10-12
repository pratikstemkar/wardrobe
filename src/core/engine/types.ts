import type { ClothingItem } from "../types/clothing";
import type { Occasion, OutfitRole, Season } from "../types/enums";
import type { ExplanationFactor } from "../types/outfit";
import type { SeasonPreferences, StylePreferences } from "../types/settings";

import type { Rng } from "./rng";

/** One garment in a candidate outfit. */
export interface OutfitPiece {
  role: OutfitRole;
  item: ClothingItem;
}

export interface OutfitCandidate {
  items: OutfitPiece[];
}

/** Combo key → last worn `YYYY-MM-DD`, and item id → last worn date. */
export interface RecentWearMap {
  combos: ReadonlyMap<string, string>;
  items: ReadonlyMap<string, string>;
}

/** Learned preference weights keyed by `color_pair:`, `category_pair:`, `item:`. */
export type LearnedWeightMap = ReadonlyMap<string, number>;

export interface WardrobeProvider {
  availableItems(): Promise<ClothingItem[]>;
  recentWear(): Promise<RecentWearMap>;
}

export interface PreferencesProvider {
  style(): Promise<StylePreferences>;
  season(): Promise<SeasonPreferences>;
  learnedWeights(): Promise<LearnedWeightMap>;
}

export interface Clock {
  todayLocal(): string;
}

export interface RecommendationInput {
  wardrobe: WardrobeProvider;
  preferences: PreferencesProvider;
  clock: Clock;
  /** Seeded generator — see `createSeededRng` + `recommendationSeed`. */
  rng: Rng;
  /** Target occasion; defaults to `casual`. */
  targetOccasion?: Occasion;
  /** How many outfits to return; defaults to 3. */
  limit?: number;
}

/** Per-factor scores, the penalties applied, and the final total. */
export interface ScoreBreakdown {
  color: number;
  occasion: number;
  style: number;
  season: number;
  variety: number;
  learned: number;
  /** Points removed for clashing patterns (0 when none). */
  patternClash: number;
  /** Multiplier applied for recently worn combinations (≤ 1). */
  recentWearMultiplier: number;
  total: number;
}

export interface Recommendation {
  outfit: OutfitCandidate;
  score: number;
  breakdown: ScoreBreakdown;
  explanation: ExplanationFactor[];
}

export interface ScoringContext {
  season: Season;
  targetOccasion: Occasion;
  stylePreferences: StylePreferences;
  learnedWeights: LearnedWeightMap;
  recentWear: RecentWearMap;
  todayLocal: string;
}
