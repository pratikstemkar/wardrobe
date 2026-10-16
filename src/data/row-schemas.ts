import { z } from "zod";

import { colorIdSchema } from "@/core/color/palette";
import {
  categorySchema,
  fitSchema,
  itemStatusSchema,
  occasionSchema,
  outfitRoleSchema,
  outfitSourceSchema,
  patternSchema,
  seasonSchema,
  feedbackSignalSchema,
  shoppingPrioritySchema,
  shoppingSourceSchema,
  shoppingStatusSchema,
} from "@/core/types/enums";
import { outfitExplanationSchema } from "@/core/types/outfit";
import { historySnapshotItemSchema } from "@/core/types/history";

/**
 * Zod schemas for raw SQLite rows. Repositories validate before mapping so
 * corruption surfaces at the boundary rather than deep inside the UI.
 *
 * JSON-encoded columns are decoded leniently: malformed values degrade to
 * their empty form instead of crashing a screen.
 */

function jsonArrayOf<T extends z.ZodType>(item: T) {
  return z.preprocess((raw) => {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string" && raw.trim() !== "") {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  }, z.array(item).catch([]));
}

function jsonValueOf<T extends z.ZodType>(schema: T) {
  return z.preprocess((raw) => {
    if (raw == null) return null;
    if (typeof raw === "string") {
      if (raw.trim() === "") return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return raw;
  }, schema.nullable().catch(null));
}

export const clothingItemRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  category: categorySchema,
  subcategory: z.string().nullable(),
  image_path: z.string(),
  thumbnail_path: z.string().nullable(),
  primary_color: colorIdSchema,
  primary_color_hex: z.string(),
  secondary_colors: jsonArrayOf(colorIdSchema),
  pattern: patternSchema,
  formality: z.number().int(),
  seasons: jsonArrayOf(seasonSchema),
  occasions: jsonArrayOf(occasionSchema),
  fit: fitSchema.nullable(),
  material: z.string().nullable(),
  status: itemStatusSchema,
  is_favorite: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type ClothingItemRow = z.infer<typeof clothingItemRowSchema>;

export const outfitRowSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  source: outfitSourceSchema,
  is_favorite: z.number().int(),
  explanation_json: jsonValueOf(outfitExplanationSchema),
  created_at: z.string(),
  updated_at: z.string(),
});
export type OutfitRow = z.infer<typeof outfitRowSchema>;

export const outfitItemRowSchema = z.object({
  outfit_id: z.string().min(1),
  item_id: z.string().min(1),
  role: outfitRoleSchema,
});
export type OutfitItemRow = z.infer<typeof outfitItemRowSchema>;

export const outfitHistoryRowSchema = z.object({
  id: z.string().min(1),
  outfit_id: z.string().min(1),
  worn_date: z.string(),
  worn_at: z.string(),
  season: seasonSchema.nullable(),
  occasion: occasionSchema.nullable(),
  snapshot_json: jsonArrayOf(historySnapshotItemSchema),
});
export type OutfitHistoryRow = z.infer<typeof outfitHistoryRowSchema>;

export const outfitFeedbackRowSchema = z.object({
  id: z.string().min(1),
  outfit_id: z.string().min(1),
  signal: feedbackSignalSchema,
  created_at: z.string(),
});
export type OutfitFeedbackRow = z.infer<typeof outfitFeedbackRowSchema>;

export const learnedWeightRowSchema = z.object({
  key: z.string().min(1),
  weight: z.number(),
  evidence_count: z.number().int(),
  updated_at: z.string(),
});
export type LearnedWeightRow = z.infer<typeof learnedWeightRowSchema>;

export const settingRowSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  updated_at: z.string(),
});
export type SettingRow = z.infer<typeof settingRowSchema>;

export const shoppingItemRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  category: categorySchema,
  colors: jsonArrayOf(colorIdSchema),
  pattern: patternSchema.nullable(),
  formality: z.number().int().nullable(),
  seasons: jsonArrayOf(seasonSchema),
  occasions: jsonArrayOf(occasionSchema),
  priority: shoppingPrioritySchema,
  price_estimate: z.number().nullable(),
  price_paid: z.number().nullable(),
  status: shoppingStatusSchema,
  source: shoppingSourceSchema,
  reason: z.string().nullable(),
  notes: z.string().nullable(),
  item_id: z.string().nullable(),
  bought_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type ShoppingItemRow = z.infer<typeof shoppingItemRowSchema>;
