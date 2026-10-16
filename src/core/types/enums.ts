import { z } from "zod";

/**
 * Domain enums. Kept as `as const` tuples so they can be reused for both
 * TypeScript types and Zod schemas (and, later, for UI option lists).
 */

export const CLOTHING_CATEGORIES = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "footwear",
  "accessory",
] as const;
export type ClothingCategory = (typeof CLOTHING_CATEGORIES)[number];

/** Structural roles an outfit can contain (mirrors categories). */
export const OUTFIT_ROLES = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "footwear",
  "accessory",
] as const;
export type OutfitRole = (typeof OUTFIT_ROLES)[number];

export const PATTERNS = [
  "solid",
  "striped",
  "checked",
  "plaid",
  "floral",
  "graphic",
  "dot",
  "other",
] as const;
export type Pattern = (typeof PATTERNS)[number];

export const SEASONS = ["spring", "summer", "autumn", "winter", "all"] as const;
export type Season = (typeof SEASONS)[number];

export const OCCASIONS = [
  "casual",
  "work",
  "formal",
  "sport",
  "party",
  "evening",
  "travel",
] as const;
export type Occasion = (typeof OCCASIONS)[number];

export const FITS = ["slim", "regular", "relaxed", "oversized"] as const;
export type Fit = (typeof FITS)[number];

export const ITEM_STATUSES = ["available", "laundry", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const OUTFIT_SOURCES = ["recommended", "custom"] as const;
export type OutfitSource = (typeof OUTFIT_SOURCES)[number];

/** Shopping-list lifecycle and metadata (DATA_MODEL §shopping). */
export const SHOPPING_STATUSES = ["to_buy", "bought", "skipped"] as const;
export type ShoppingStatus = (typeof SHOPPING_STATUSES)[number];

export const SHOPPING_PRIORITIES = ["low", "medium", "high"] as const;
export type ShoppingPriority = (typeof SHOPPING_PRIORITIES)[number];

export const SHOPPING_SOURCES = ["manual", "gap"] as const;
export type ShoppingSource = (typeof SHOPPING_SOURCES)[number];

export const FEEDBACK_SIGNALS = [
  "like",
  "dislike",
  "save",
  "worn",
  "regenerate",
] as const;
export type FeedbackSignal = (typeof FEEDBACK_SIGNALS)[number];

export const FORMALITY_MIN = 0;
export const FORMALITY_MAX = 4;

/** Labels for the numeric formality scale (0 very casual … 4 black tie). */
export const FORMALITY_LABELS = [
  "Very casual",
  "Casual",
  "Smart casual",
  "Semi-formal",
  "Formal",
] as const;

export const categorySchema = z.enum(CLOTHING_CATEGORIES);
export const outfitRoleSchema = z.enum(OUTFIT_ROLES);
export const patternSchema = z.enum(PATTERNS);
export const seasonSchema = z.enum(SEASONS);
export const occasionSchema = z.enum(OCCASIONS);
export const fitSchema = z.enum(FITS);
export const itemStatusSchema = z.enum(ITEM_STATUSES);
export const outfitSourceSchema = z.enum(OUTFIT_SOURCES);
export const feedbackSignalSchema = z.enum(FEEDBACK_SIGNALS);
export const shoppingStatusSchema = z.enum(SHOPPING_STATUSES);
export const shoppingPrioritySchema = z.enum(SHOPPING_PRIORITIES);
export const shoppingSourceSchema = z.enum(SHOPPING_SOURCES);

export const formalitySchema = z
  .number()
  .int()
  .min(FORMALITY_MIN)
  .max(FORMALITY_MAX);
