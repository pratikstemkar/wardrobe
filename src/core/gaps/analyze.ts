import { colorCompatibility } from "../color/compatibility";
import { COLOR_DEFINITIONS, type ColorId } from "../color/palette";
import { canFormOutfit, bucketByRole, filterBySeason } from "../engine/roles";
import type { ClothingItem } from "../types/clothing";
import type { ClothingCategory, Occasion, Season, ShoppingPriority } from "../types/enums";
import { CATEGORY_LABELS, OCCASION_LABELS, SEASON_LABELS } from "../types/labels";

/**
 * Wardrobe gap analysis (ARCHITECTURE §7.6 / shop feature).
 *
 * Pure and deterministic: given the available items, the occasions the user
 * cares about, the current season and what is already on the shopping list, it
 * returns an ordered, explained list of things worth buying. No randomness and
 * no engine run, so it is cheap to compute on every render and easy to test.
 */

export type GapKind = "category" | "occasion" | "season" | "color";

export interface GapSuggestion {
  /** Stable key — safe as a React key and for de-duplication across renders. */
  id: string;
  kind: GapKind;
  title: string;
  reason: string;
  category: ClothingCategory;
  colors: ColorId[];
  priority: ShoppingPriority;
}

/** Minimal shape of an active list entry, used only to avoid duplicates. */
export interface PlannedEntry {
  category: ClothingCategory;
  colors: readonly ColorId[];
}

export interface GapAnalysisInput {
  /** Every wardrobe item; non-available items are ignored. */
  items: readonly ClothingItem[];
  /** Occasions the user cares about (style preferences). */
  occasions: readonly Occasion[];
  /** Season to check coverage for (usually the current one). */
  season: Season;
  /** Current to-buy entries, so we never suggest what's already planned. */
  planned?: readonly PlannedEntry[];
}

/** Roles that must exist for any outfit to be wearable, in priority order. */
const STRUCTURAL_ROLES: readonly { category: ClothingCategory; priority: ShoppingPriority }[] = [
  { category: "footwear", priority: "high" },
  { category: "top", priority: "high" },
  { category: "bottom", priority: "high" },
  { category: "one_piece", priority: "medium" },
  { category: "outerwear", priority: "medium" },
  { category: "accessory", priority: "low" },
];

/** The three roles a colour suggestion would most usefully fill. */
const CORE_ROLES: readonly ClothingCategory[] = ["top", "bottom", "footwear"];

const KIND_ORDER: Record<GapKind, number> = {
  category: 0,
  occasion: 1,
  season: 2,
  color: 3,
};

const PRIORITY_RANK: Record<ShoppingPriority, number> = { high: 0, medium: 1, low: 2 };

/** A colour suggestion must pair at least this well, on average, with the wardrobe. */
const COLOR_LEVERAGE_THRESHOLD = 0.82;
const COLOR_PAIR_SCORE_THRESHOLD = 0.9;
const MAX_COLOR_SUGGESTIONS = 2;

function countByCategory(items: readonly ClothingItem[]): Record<ClothingCategory, number> {
  const counts: Record<ClothingCategory, number> = {
    top: 0,
    bottom: 0,
    one_piece: 0,
    outerwear: 0,
    footwear: 0,
    accessory: 0,
  };
  for (const item of items) counts[item.category] += 1;
  return counts;
}

function leastStockedCoreRole(available: readonly ClothingItem[]): ClothingCategory {
  const counts = countByCategory(available);
  let best: ClothingCategory = CORE_ROLES[0];
  for (const role of CORE_ROLES) {
    if (counts[role] < counts[best]) best = role;
  }
  return best;
}

function categoryReason(category: ClothingCategory): string {
  switch (category) {
    case "top":
    case "bottom":
    case "footwear":
      return `You own no ${CATEGORY_LABELS[category].toLowerCase()}, so an outfit can't be completed without it.`;
    case "one_piece":
      return "A one-piece would give you a single-garment outfit option.";
    case "outerwear":
      return "An extra layer would carry your outfits into colder days.";
    case "accessory":
      return "An accessory would add a little variety to your outfits.";
  }
}

/**
 * The role that blocks a valid outfit within `items`: footwear first, then a
 * base (a top+bottom pair or a one-piece). Returns null when one is formable.
 */
function blockingRole(items: readonly ClothingItem[]): ClothingCategory | null {
  if (canFormOutfit(bucketByRole(items))) return null;
  const counts = countByCategory(items);
  if (counts.footwear === 0) return "footwear";
  if (counts.one_piece === 0) {
    if (counts.top === 0) return "top";
    if (counts.bottom === 0) return "bottom";
  }
  // A base exists but the combination still fails; nudge the emptiest of the trio.
  return leastStockedCoreRole(items);
}

export function analyzeGaps(input: GapAnalysisInput): GapSuggestion[] {
  const available = input.items.filter((item) => item.status === "available");
  if (available.length === 0) return [];

  const counts = countByCategory(available);
  const planned = input.planned ?? [];
  const plannedCategories = new Set(planned.map((entry) => entry.category));
  const plannedColors = new Set(planned.flatMap((entry) => entry.colors));
  const suggestions: GapSuggestion[] = [];
  /** Categories already covered (category/occasion/season), to avoid repeats. */
  const covered = new Set<ClothingCategory>();

  // 1. Structural coverage — a category with nothing available.
  for (const { category, priority } of STRUCTURAL_ROLES) {
    if (counts[category] > 0 || plannedCategories.has(category)) continue;
    covered.add(category);
    suggestions.push({
      id: `category:${category}`,
      kind: "category",
      title: `Add ${CATEGORY_LABELS[category].toLowerCase()}`,
      reason: categoryReason(category),
      category,
      colors: [],
      priority,
    });
  }

  // 2. Occasion coverage — nothing wearable for an occasion the user cares about.
  for (const occasion of input.occasions) {
    const matching = available.filter(
      (item) => item.occasions.length === 0 || item.occasions.includes(occasion),
    );
    const role = blockingRole(matching);
    if (!role || covered.has(role) || plannedCategories.has(role)) continue;
    covered.add(role);
    suggestions.push({
      id: `occasion:${occasion}`,
      kind: "occasion",
      title: `Something for ${OCCASION_LABELS[occasion].toLowerCase()}`,
      reason: `You have nothing that suits ${OCCASION_LABELS[occasion].toLowerCase()} — a ${CATEGORY_LABELS[role].toLowerCase()} piece would unlock those outfits.`,
      category: role,
      colors: [],
      priority: "medium",
    });
  }

  // 3. Season coverage — nothing wearable in the current season.
  {
    const inSeason = Object.values(filterBySeason(bucketByRole(available), input.season)).flat();
    const role = blockingRole(inSeason);
    if (role && !covered.has(role) && !plannedCategories.has(role)) {
      covered.add(role);
      suggestions.push({
        id: `season:${input.season}`,
        kind: "season",
        title: `Layer up for ${SEASON_LABELS[input.season].toLowerCase()}`,
        reason: `Nothing you own really suits ${SEASON_LABELS[input.season].toLowerCase()} — a ${CATEGORY_LABELS[role].toLowerCase()} piece would cover it.`,
        category: role,
        colors: [],
        priority: "medium",
      });
    }
  }

  // 4. Colour leverage — colours that pair broadly with what is owned but are
  //    absent from the wardrobe.
  const ownedColors = available.map((item) => item.primaryColor);
  if (ownedColors.length >= 3) {
    const ownedSet = new Set(ownedColors);
    const targetCategory = leastStockedCoreRole(available);

    const ranked = COLOR_DEFINITIONS.filter((definition) => definition.id !== "multi")
      .map((definition) => {
        const color = definition.id;
        const average =
          ownedColors.reduce((total, owned) => total + colorCompatibility(color, owned), 0) /
          ownedColors.length;
        const pairs = ownedColors.filter(
          (owned) => colorCompatibility(color, owned) >= COLOR_PAIR_SCORE_THRESHOLD,
        ).length;
        return { color, label: definition.label, average, pairs };
      })
      .filter(
        (entry) =>
          !ownedSet.has(entry.color) &&
          !plannedColors.has(entry.color) &&
          entry.average >= COLOR_LEVERAGE_THRESHOLD,
      )
      .sort((a, b) => b.average - a.average || a.color.localeCompare(b.color))
      .slice(0, MAX_COLOR_SUGGESTIONS);

    for (const entry of ranked) {
      suggestions.push({
        id: `color:${entry.color}`,
        kind: "color",
        title: `Add a ${entry.label.toLowerCase()} piece`,
        reason: `${entry.label} pairs with ${entry.pairs} of your ${ownedColors.length} available pieces, and you don't own any yet.`,
        category: targetCategory,
        colors: [entry.color],
        priority: "medium",
      });
    }
  }

  return suggestions.sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      a.title.localeCompare(b.title),
  );
}
