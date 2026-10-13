import { z } from "zod";

import { colorIdSchema, type ColorId } from "../color/palette";
import {
  categorySchema,
  occasionSchema,
  seasonSchema,
  type ClothingCategory,
  type Occasion,
  type Season,
} from "./enums";

/** Denormalised item summary stored with each wear so history survives edits. */
export interface HistorySnapshotItem {
  id: string;
  name: string;
  category: ClothingCategory;
  primaryColor: ColorId;
  imagePath: string;
}

export const historySnapshotItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  category: categorySchema,
  primaryColor: colorIdSchema,
  imagePath: z.string(),
});

export interface OutfitHistoryEntry {
  id: string;
  outfitId: string;
  /** Local calendar date, `YYYY-MM-DD`, used for grouping and filters. */
  wornDate: string;
  /** Full ISO timestamp. */
  wornAt: string;
  season: Season | null;
  occasion: Occasion | null;
  snapshot: HistorySnapshotItem[];
}

/** Filter for reading the wear log (date range, occasion, page size). */
export interface HistoryFilter {
  /** Inclusive lower bound, `YYYY-MM-DD`. */
  from?: string;
  /** Inclusive upper bound, `YYYY-MM-DD`. */
  to?: string;
  occasion?: Occasion;
  limit?: number;
}

export const newOutfitHistorySchema = z.object({
  outfitId: z.string().min(1),
  wornDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
  wornAt: z.string().min(1),
  season: seasonSchema.nullish(),
  occasion: occasionSchema.nullish(),
  snapshot: z.array(historySnapshotItemSchema),
});

export type NewOutfitHistoryInput = z.input<typeof newOutfitHistorySchema>;
export type NewOutfitHistory = z.output<typeof newOutfitHistorySchema>;
