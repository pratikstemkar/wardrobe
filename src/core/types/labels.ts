import {
  CLOTHING_CATEGORIES,
  FITS,
  FORMALITY_LABELS,
  ITEM_STATUSES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SHOPPING_PRIORITIES,
  SHOPPING_STATUSES,
  type ClothingCategory,
  type Fit,
  type ItemStatus,
  type Occasion,
  type Pattern,
  type Season,
  type ShoppingPriority,
  type ShoppingStatus,
} from "./enums";

/** UI vocabulary for domain enums. Pure data — reusable by the engine's explanations. */

export interface LabeledOption<T extends string | number> {
  value: T;
  label: string;
}

export const CATEGORY_LABELS: Record<ClothingCategory, string> = {
  top: "Tops",
  bottom: "Bottoms",
  one_piece: "One-piece",
  outerwear: "Outerwear",
  footwear: "Footwear",
  accessory: "Accessories",
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: "Spring",
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  all: "All seasons",
};

export const PATTERN_LABELS: Record<Pattern, string> = {
  solid: "Solid",
  striped: "Striped",
  checked: "Checked",
  plaid: "Plaid",
  floral: "Floral",
  graphic: "Graphic",
  dot: "Polka dot",
  other: "Other",
};

export const OCCASION_LABELS: Record<Occasion, string> = {
  casual: "Casual",
  work: "Work",
  formal: "Formal",
  sport: "Sport",
  party: "Party",
  evening: "Evening",
  travel: "Travel",
};

export const FIT_LABELS: Record<Fit, string> = {
  slim: "Slim",
  regular: "Regular",
  relaxed: "Relaxed",
  oversized: "Oversized",
};

export const STATUS_LABELS: Record<ItemStatus, string> = {
  available: "Available",
  laundry: "Laundry",
  archived: "Archived",
};

export const SHOPPING_STATUS_LABELS: Record<ShoppingStatus, string> = {
  to_buy: "To buy",
  bought: "Bought",
  skipped: "Skipped",
};

export const SHOPPING_PRIORITY_LABELS: Record<ShoppingPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** Ordering used when sorting the shopping list (high first). */
export const SHOPPING_PRIORITY_RANK: Record<ShoppingPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/** Form value for fit: allows an explicit "not set" choice. */
export const FIT_UNSPECIFIED = "unspecified";
export type FitFormValue = Fit | typeof FIT_UNSPECIFIED;

export const CATEGORY_OPTIONS: readonly LabeledOption<ClothingCategory>[] =
  CLOTHING_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

export const SEASON_OPTIONS: readonly LabeledOption<Season>[] = SEASONS.map((value) => ({
  value,
  label: SEASON_LABELS[value],
}));

export const PATTERN_OPTIONS: readonly LabeledOption<Pattern>[] = PATTERNS.map((value) => ({
  value,
  label: PATTERN_LABELS[value],
}));

export const OCCASION_OPTIONS: readonly LabeledOption<Occasion>[] = OCCASIONS.map((value) => ({
  value,
  label: OCCASION_LABELS[value],
}));

export const FIT_OPTIONS: readonly LabeledOption<FitFormValue>[] = [
  ...FITS.map((value) => ({ value, label: FIT_LABELS[value] })),
  { value: FIT_UNSPECIFIED, label: "Not set" },
];

export const FORMALITY_OPTIONS: readonly LabeledOption<number>[] = FORMALITY_LABELS.map(
  (label, value) => ({ value, label }),
);

export const STATUS_OPTIONS: readonly LabeledOption<ItemStatus>[] = ITEM_STATUSES.map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));

export const SHOPPING_STATUS_OPTIONS: readonly LabeledOption<ShoppingStatus>[] =
  SHOPPING_STATUSES.map((value) => ({ value, label: SHOPPING_STATUS_LABELS[value] }));

export const SHOPPING_PRIORITY_OPTIONS: readonly LabeledOption<ShoppingPriority>[] =
  SHOPPING_PRIORITIES.map((value) => ({ value, label: SHOPPING_PRIORITY_LABELS[value] }));

export function categoryLabel(category: ClothingCategory): string {
  return CATEGORY_LABELS[category];
}

export function formalityLabel(value: number): string {
  return FORMALITY_LABELS[value] ?? `Level ${value}`;
}
