import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitFeedback, LearnedWeight } from "@/core/types/feedback";
import type { OutfitHistoryEntry, HistorySnapshotItem } from "@/core/types/history";
import type { Outfit, OutfitItemRef } from "@/core/types/outfit";
import type { ShoppingItem } from "@/core/types/shopping";

import {
  clothingItemRowSchema,
  learnedWeightRowSchema,
  outfitFeedbackRowSchema,
  outfitHistoryRowSchema,
  outfitItemRowSchema,
  outfitRowSchema,
  shoppingItemRowSchema,
  type ClothingItemRow,
  type LearnedWeightRow,
  type OutfitFeedbackRow,
  type OutfitHistoryRow,
  type OutfitItemRow,
  type OutfitRow,
  type ShoppingItemRow,
} from "./row-schemas";

/**
 * Row → domain mappers. Every raw row is validated first; a bad row throws with
 * a clear message rather than producing a half-populated domain object.
 */

export function rowToClothingItem(row: unknown): ClothingItem {
  const parsed: ClothingItemRow = clothingItemRowSchema.parse(row);
  return {
    id: parsed.id,
    name: parsed.name,
    category: parsed.category,
    subcategory: parsed.subcategory,
    imagePath: parsed.image_path,
    thumbnailPath: parsed.thumbnail_path,
    primaryColor: parsed.primary_color,
    primaryColorHex: parsed.primary_color_hex,
    secondaryColors: parsed.secondary_colors,
    pattern: parsed.pattern,
    formality: parsed.formality,
    seasons: parsed.seasons,
    occasions: parsed.occasions,
    fit: parsed.fit,
    material: parsed.material,
    status: parsed.status,
    isFavorite: parsed.is_favorite !== 0,
    createdAt: parsed.created_at,
    updatedAt: parsed.updated_at,
  };
}

export function rowToOutfit(row: unknown, items: OutfitItemRef[]): Outfit {
  const parsed: OutfitRow = outfitRowSchema.parse(row);
  return {
    id: parsed.id,
    name: parsed.name,
    source: parsed.source,
    isFavorite: parsed.is_favorite !== 0,
    explanation: parsed.explanation_json,
    createdAt: parsed.created_at,
    updatedAt: parsed.updated_at,
  };
}

export function rowToOutfitItemRef(row: unknown): OutfitItemRef {
  const parsed: OutfitItemRow = outfitItemRowSchema.parse(row);
  return { itemId: parsed.item_id, role: parsed.role };
}

export function rowToHistoryEntry(row: unknown): OutfitHistoryEntry {
  const parsed: OutfitHistoryRow = outfitHistoryRowSchema.parse(row);
  const snapshot: HistorySnapshotItem[] = parsed.snapshot_json;
  return {
    id: parsed.id,
    outfitId: parsed.outfit_id,
    wornDate: parsed.worn_date,
    wornAt: parsed.worn_at,
    season: parsed.season,
    occasion: parsed.occasion,
    snapshot,
  };
}

export function rowToFeedback(row: unknown): OutfitFeedback {
  const parsed: OutfitFeedbackRow = outfitFeedbackRowSchema.parse(row);
  return {
    id: parsed.id,
    outfitId: parsed.outfit_id,
    signal: parsed.signal,
    createdAt: parsed.created_at,
  };
}

export function rowToLearnedWeight(row: unknown): LearnedWeight {
  const parsed: LearnedWeightRow = learnedWeightRowSchema.parse(row);
  return {
    key: parsed.key,
    weight: parsed.weight,
    evidenceCount: parsed.evidence_count,
    updatedAt: parsed.updated_at,
  };
}

export function rowToShoppingItem(row: unknown): ShoppingItem {
  const parsed: ShoppingItemRow = shoppingItemRowSchema.parse(row);
  return {
    id: parsed.id,
    name: parsed.name,
    category: parsed.category,
    colors: parsed.colors,
    pattern: parsed.pattern,
    formality: parsed.formality,
    seasons: parsed.seasons,
    occasions: parsed.occasions,
    priority: parsed.priority,
    priceEstimate: parsed.price_estimate,
    pricePaid: parsed.price_paid,
    status: parsed.status,
    source: parsed.source,
    reason: parsed.reason,
    notes: parsed.notes,
    itemId: parsed.item_id,
    boughtAt: parsed.bought_at,
    createdAt: parsed.created_at,
    updatedAt: parsed.updated_at,
  };
}
