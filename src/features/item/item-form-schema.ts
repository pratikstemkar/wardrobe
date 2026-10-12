import { z } from "zod";

import { colorIdSchema } from "@/core/color/palette";
import type { ClothingItem, NewClothingItemInput } from "@/core/types/clothing";
import {
  categorySchema,
  fitSchema,
  formalitySchema,
  occasionSchema,
  patternSchema,
  seasonSchema,
} from "@/core/types/enums";
import { FIT_UNSPECIFIED } from "@/core/types/labels";

/**
 * Form-level schema (image handled separately). Kept pure so validation is unit
 * tested in Node as well as through the rendered form.
 */
export const itemFormSchema = z.object({
  name: z.string().trim().min(1, "Give this item a name").max(80, "Keep the name under 80 characters"),
  category: categorySchema,
  subcategory: z.string().trim().max(40, "Keep it under 40 characters").optional(),
  primaryColor: colorIdSchema,
  secondaryColors: z.array(colorIdSchema).max(4, "Up to four extra colours"),
  pattern: patternSchema,
  formality: formalitySchema,
  seasons: z.array(seasonSchema).min(1, "Pick at least one season"),
  occasions: z.array(occasionSchema),
  fit: z.union([fitSchema, z.literal(FIT_UNSPECIFIED)]),
  material: z.string().trim().max(60, "Keep it under 60 characters").optional(),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export const defaultItemFormValues: ItemFormValues = {
  name: "",
  category: "top",
  subcategory: "",
  primaryColor: "black",
  secondaryColors: [],
  pattern: "solid",
  formality: 2,
  seasons: ["all"],
  occasions: [],
  fit: FIT_UNSPECIFIED,
  material: "",
};

export interface ItemImagePaths {
  imagePath: string;
  thumbnailPath: string | null;
}

/** Maps validated form values (+ stored image paths) to a repository input. */
export function toItemInput(values: ItemFormValues, image: ItemImagePaths): NewClothingItemInput {
  return {
    name: values.name,
    category: values.category,
    subcategory: values.subcategory?.trim() ? values.subcategory : null,
    imagePath: image.imagePath,
    thumbnailPath: image.thumbnailPath,
    primaryColor: values.primaryColor,
    secondaryColors: values.secondaryColors,
    pattern: values.pattern,
    formality: values.formality,
    seasons: values.seasons,
    occasions: values.occasions,
    fit: values.fit === FIT_UNSPECIFIED ? null : values.fit,
    material: values.material?.trim() ? values.material : null,
  };
}

/** Maps a stored item back into editable form values. */
export function toItemFormValues(item: ClothingItem): ItemFormValues {
  return {
    name: item.name,
    category: item.category,
    subcategory: item.subcategory ?? "",
    primaryColor: item.primaryColor,
    secondaryColors: item.secondaryColors,
    pattern: item.pattern,
    formality: item.formality,
    seasons: item.seasons,
    occasions: item.occasions,
    fit: item.fit ?? FIT_UNSPECIFIED,
    material: item.material ?? "",
  };
}
