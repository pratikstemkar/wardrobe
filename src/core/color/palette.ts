import { z } from "zod";

/**
 * Named colour palette (DATA_MODEL §2, `clothing_items.primary_color`).
 * Ids are stored in SQLite; hex values are denormalised for swatch rendering.
 * The compatibility matrix lives in `src/core/color/` (Phase 4).
 */
export const COLOR_IDS = [
  "black",
  "charcoal",
  "grey",
  "white",
  "cream",
  "beige",
  "brown",
  "tan",
  "navy",
  "denim",
  "blue",
  "teal",
  "green",
  "olive",
  "yellow",
  "ochre",
  "orange",
  "red",
  "burgundy",
  "pink",
  "purple",
  "multi",
] as const;

export type ColorId = (typeof COLOR_IDS)[number];

export interface ColorDefinition {
  id: ColorId;
  label: string;
  hex: string;
  /** Neutrals pair with (almost) anything; used by the engine's colour score. */
  neutral: boolean;
}

export const COLOR_DEFINITIONS: readonly ColorDefinition[] = [
  { id: "black", label: "Black", hex: "#1C1917", neutral: true },
  { id: "charcoal", label: "Charcoal", hex: "#4A4440", neutral: true },
  { id: "grey", label: "Grey", hex: "#8A8580", neutral: true },
  { id: "white", label: "White", hex: "#F7F5F1", neutral: true },
  { id: "cream", label: "Cream", hex: "#EDE4D3", neutral: true },
  { id: "beige", label: "Beige", hex: "#D9C7A7", neutral: true },
  { id: "brown", label: "Brown", hex: "#7A5230", neutral: true },
  { id: "tan", label: "Tan", hex: "#B98B5E", neutral: true },
  { id: "navy", label: "Navy", hex: "#1F2A44", neutral: true },
  { id: "denim", label: "Denim", hex: "#41597A", neutral: false },
  { id: "blue", label: "Blue", hex: "#2F6FB0", neutral: false },
  { id: "teal", label: "Teal", hex: "#2E7D7B", neutral: false },
  { id: "green", label: "Green", hex: "#3E6B4F", neutral: false },
  { id: "olive", label: "Olive", hex: "#6B6B3A", neutral: false },
  { id: "yellow", label: "Yellow", hex: "#D9B23C", neutral: false },
  { id: "ochre", label: "Ochre", hex: "#C58A2E", neutral: false },
  { id: "orange", label: "Orange", hex: "#C4622D", neutral: false },
  { id: "red", label: "Red", hex: "#A8352B", neutral: false },
  { id: "burgundy", label: "Burgundy", hex: "#6E2433", neutral: false },
  { id: "pink", label: "Pink", hex: "#C97F92", neutral: false },
  { id: "purple", label: "Purple", hex: "#5B4B8A", neutral: false },
  { id: "multi", label: "Multi", hex: "#8A8580", neutral: false },
];

export const COLOR_BY_ID: Record<ColorId, ColorDefinition> = Object.fromEntries(
  COLOR_DEFINITIONS.map((color) => [color.id, color]),
) as Record<ColorId, ColorDefinition>;

export const colorIdSchema = z.enum(COLOR_IDS);

export function isColorId(value: unknown): value is ColorId {
  return typeof value === "string" && value in COLOR_BY_ID;
}

/** Hex used to render a swatch for a colour id. */
export function colorHex(id: ColorId): string {
  return COLOR_BY_ID[id].hex;
}

export function isNeutralColor(id: ColorId): boolean {
  return COLOR_BY_ID[id].neutral;
}
