import { z } from "zod";

import {
  occasionSchema,
  outfitRoleSchema,
  outfitSourceSchema,
  seasonSchema,
  type Occasion,
  type OutfitRole,
  type OutfitSource,
  type Season,
} from "./enums";

/** One scoring factor behind a recommendation, rendered in the UI. */
export interface ExplanationFactor {
  factor: string;
  score: number;
  weight: number;
  message: string;
}

export interface OutfitExplanation {
  total: number;
  factors: ExplanationFactor[];
  /** What the score was computed against, so it can be re-scored later. */
  context?: {
    occasion: Occasion;
    season: Season;
  } | null;
}

export const explanationFactorSchema = z.object({
  factor: z.string(),
  score: z.number(),
  weight: z.number(),
  message: z.string(),
});

export const outfitExplanationSchema = z.object({
  total: z.number(),
  factors: z.array(explanationFactorSchema),
  context: z
    .object({
      occasion: occasionSchema,
      season: seasonSchema,
    })
    .nullish(),
});

export interface OutfitItemRef {
  itemId: string;
  role: OutfitRole;
}

export interface Outfit {
  id: string;
  name: string | null;
  source: OutfitSource;
  isFavorite: boolean;
  explanation: OutfitExplanation | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutfitWithItems extends Outfit {
  items: OutfitItemRef[];
}

export const outfitItemRefSchema = z.object({
  itemId: z.string().min(1),
  role: outfitRoleSchema,
});

export const newOutfitSchema = z.object({
  name: z.string().trim().max(80).nullish(),
  source: outfitSourceSchema.default("custom"),
  isFavorite: z.boolean().default(false),
  explanation: outfitExplanationSchema.nullish(),
  items: z.array(outfitItemRefSchema).min(1),
});

export type NewOutfitInput = z.input<typeof newOutfitSchema>;
export type NewOutfit = z.output<typeof newOutfitSchema>;
