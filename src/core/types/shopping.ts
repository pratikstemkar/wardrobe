import { z } from "zod";

import { colorIdSchema, type ColorId } from "../color/palette";
import {
  categorySchema,
  formalitySchema,
  occasionSchema,
  patternSchema,
  seasonSchema,
  shoppingPrioritySchema,
  shoppingSourceSchema,
  shoppingStatusSchema,
  type ClothingCategory,
  type Occasion,
  type Pattern,
  type Season,
  type ShoppingPriority,
  type ShoppingSource,
  type ShoppingStatus,
} from "./enums";

/**
 * A shopping-list entry: something the user plans to buy (or already bought).
 * Deliberately lighter than a `ClothingItem` — no photo or status, just what is
 * needed to shop for it and, later, to seed a real wardrobe item.
 */
export interface ShoppingItem {
  id: string;
  name: string;
  category: ClothingCategory;
  /** Target colours; the first is treated as primary. */
  colors: ColorId[];
  pattern: Pattern | null;
  formality: number | null;
  seasons: Season[];
  occasions: Occasion[];
  priority: ShoppingPriority;
  priceEstimate: number | null;
  pricePaid: number | null;
  status: ShoppingStatus;
  /** Whether the user added it, or the gap analysis suggested it. */
  source: ShoppingSource;
  /** Why it is on the list (gap reason, or the user's own note). */
  reason: string | null;
  notes: string | null;
  /** Wardrobe item it became after purchase, when converted. */
  itemId: string | null;
  createdAt: string;
  updatedAt: string;
  boughtAt: string | null;
}

const priceSchema = z.number().min(0).max(1_000_000);

export const newShoppingItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: categorySchema,
  colors: z.array(colorIdSchema).max(4).default([]),
  pattern: patternSchema.nullish(),
  formality: formalitySchema.nullish(),
  seasons: z.array(seasonSchema).default([]),
  occasions: z.array(occasionSchema).default([]),
  priority: shoppingPrioritySchema.default("medium"),
  priceEstimate: priceSchema.nullish(),
  pricePaid: priceSchema.nullish(),
  status: shoppingStatusSchema.default("to_buy"),
  source: shoppingSourceSchema.default("manual"),
  reason: z.string().trim().max(200).nullish(),
  notes: z.string().trim().max(280).nullish(),
  itemId: z.string().min(1).nullish(),
});

export type NewShoppingItemInput = z.input<typeof newShoppingItemSchema>;
export type NewShoppingItem = z.output<typeof newShoppingItemSchema>;

export const shoppingItemPatchSchema = newShoppingItemSchema.partial();
export type ShoppingItemPatch = z.output<typeof shoppingItemPatchSchema>;

export interface ShoppingFilter {
  status?: ShoppingStatus;
  category?: ClothingCategory;
}

/** Total planned (to-buy) and spent (bought) amounts for the budget summary. */
export interface ShoppingBudget {
  planned: number;
  plannedCount: number;
  spent: number;
  boughtCount: number;
}

export function shoppingBudget(items: readonly ShoppingItem[]): ShoppingBudget {
  let planned = 0;
  let plannedCount = 0;
  let spent = 0;
  let boughtCount = 0;

  for (const item of items) {
    if (item.status === "to_buy") {
      plannedCount += 1;
      planned += item.priceEstimate ?? 0;
    } else if (item.status === "bought") {
      boughtCount += 1;
      spent += item.pricePaid ?? item.priceEstimate ?? 0;
    }
  }

  return { planned, plannedCount, spent, boughtCount };
}
