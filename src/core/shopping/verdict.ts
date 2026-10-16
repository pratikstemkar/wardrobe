import { colorCompatibility } from "../color/compatibility";
import type { ColorId } from "../color/palette";
import type { ClothingItem } from "../types/clothing";
import type { ClothingCategory, Season } from "../types/enums";
import type { StylePreferences } from "../types/settings";

/**
 * In-store verdict: how well a candidate garment fits the wardrobe the user
 * already owns. Pure and synchronous so the store screen can recompute it on
 * every colour tap, and so it can be unit tested without the engine.
 */

export interface CandidateDraft {
  category: ClothingCategory;
  /** Target colours; the first is treated as primary. */
  colors: readonly ColorId[];
  seasons?: readonly Season[];
  formality?: number | null;
}

export interface CandidateVerdict {
  /** 0–1: share of the other available pieces this candidate coordinates with. */
  versatility: number;
  /** Pieces it coordinates with, best pairing first. */
  matches: ClothingItem[];
  /** Existing items that look like the same thing (same category + colour). */
  duplicates: ClothingItem[];
  /** Warnings derived from the user's style preferences. */
  flags: string[];
}

/** Colour score at or above this counts as "coordinates well". */
const MATCH_THRESHOLD = 0.8;
/** When no colour is known, assume it pairs like a neutral so the count still helps. */
const UNKNOWN_COLOR_SCORE = 0.9;

function seasonsOverlap(a: readonly Season[], b: readonly Season[]): boolean {
  if (a.length === 0 || b.length === 0) return true;
  if (a.includes("all") || b.includes("all")) return true;
  return a.some((season) => b.includes(season));
}

export function evaluateCandidate(
  draft: CandidateDraft,
  items: readonly ClothingItem[],
  preferences?: StylePreferences,
): CandidateVerdict {
  const available = items.filter((item) => item.status === "available");
  const others = available.filter((item) => item.category !== draft.category);

  const scored = others
    .map((item) => {
      const colorScore =
        draft.colors.length === 0
          ? UNKNOWN_COLOR_SCORE
          : Math.max(...draft.colors.map((color) => colorCompatibility(color, item.primaryColor)));
      return { item, colorScore };
    })
    .filter(({ item, colorScore }) => {
      if (colorScore < MATCH_THRESHOLD) return false;
      return draft.seasons ? seasonsOverlap(draft.seasons, item.seasons) : true;
    })
    .sort((a, b) => b.colorScore - a.colorScore || a.item.id.localeCompare(b.item.id));

  const duplicates = available.filter(
    (item) =>
      item.category === draft.category &&
      draft.colors.some(
        (color) => color === item.primaryColor || item.secondaryColors.includes(color),
      ),
  );

  const flags: string[] = [];
  if (preferences) {
    const avoided = draft.colors.filter((color) => preferences.dislikedColors.includes(color));
    if (avoided.length > 0) flags.push("Uses a colour on your avoid list.");
  }
  if (duplicates.length > 0) {
    flags.push(
      duplicates.length === 1
        ? "You already own something very similar."
        : `You already own ${duplicates.length} similar pieces.`,
    );
  }

  const versatility = others.length === 0 ? 0 : scored.length / others.length;

  return {
    versatility,
    matches: scored.map(({ item }) => item),
    duplicates,
    flags,
  };
}
