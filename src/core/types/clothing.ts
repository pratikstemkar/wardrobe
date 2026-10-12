import { z } from "zod";

import { colorIdSchema, type ColorId } from "../color/palette";
import {
  categorySchema,
  fitSchema,
  formalitySchema,
  itemStatusSchema,
  occasionSchema,
  patternSchema,
  seasonSchema,
  type ClothingCategory,
  type Fit,
  type Occasion,
  type Pattern,
  type Season,
  type ItemStatus,
} from "./enums";

/** A wardrobe item as used by the app (arrays parsed, camelCase). */
export interface ClothingItem {
  id: string;
  name: string;
  category: ClothingCategory;
  subcategory: string | null;
  /** Relative path under the app-private document directory. */
  imagePath: string;
  thumbnailPath: string | null;
  primaryColor: ColorId;
  primaryColorHex: string;
  secondaryColors: ColorId[];
  pattern: Pattern;
  formality: number;
  seasons: Season[];
  occasions: Occasion[];
  fit: Fit | null;
  material: string | null;
  status: ItemStatus;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Validated shape for creating an item. The repository derives
 * `primaryColorHex`, timestamps and the id.
 */
export const newClothingItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: categorySchema,
  subcategory: z.string().trim().max(40).nullish(),
  imagePath: z.string().min(1),
  thumbnailPath: z.string().min(1).nullish(),
  primaryColor: colorIdSchema,
  secondaryColors: z.array(colorIdSchema).max(4).default([]),
  pattern: patternSchema.default("solid"),
  formality: formalitySchema.default(2),
  seasons: z.array(seasonSchema).min(1).default(["all"]),
  occasions: z.array(occasionSchema).default([]),
  fit: fitSchema.nullish(),
  material: z.string().trim().max(60).nullish(),
  status: itemStatusSchema.default("available"),
  isFavorite: z.boolean().default(false),
});

export type NewClothingItemInput = z.input<typeof newClothingItemSchema>;
export type NewClothingItem = z.output<typeof newClothingItemSchema>;

export const clothingItemPatchSchema = newClothingItemSchema.partial();
export type ClothingItemPatch = z.output<typeof clothingItemPatchSchema>;

export interface ItemFilter {
  category?: ClothingCategory;
  status?: ItemStatus;
  color?: ColorId;
  /** Case-insensitive substring match on the item name. */
  search?: string;
  season?: Season;
  occasion?: Occasion;
}
