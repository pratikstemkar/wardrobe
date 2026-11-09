import { COLOR_DEFINITIONS, type ColorId } from "@/core/color/palette";

import type { RgbaImage } from "./types";

/**
 * Dominant-colour extraction for the in-store assistant.
 *
 * A photo of a garment is reduced to the named palette by bucketing its pixels
 * (4 bits per channel), ignoring transparent pixels and the near-white studio
 * background, then mapping each bucket to its closest palette entry. The result
 * is ranked by coverage so the UI can offer the top colours as an editable
 * guess. Pure and platform-free so it can be unit tested with synthetic rasters.
 */

export interface DetectedColor {
  color: ColorId;
  /** Share of counted pixels (0–1). */
  coverage: number;
}

const BUCKET_BITS = 4;
const BUCKET_SIZE = 256 >> BUCKET_BITS;
const ALPHA_THRESHOLD = 32;
/** Pixels brighter than this on every channel are treated as a white backdrop. */
const WHITE_CUTOFF = 245;
const MIN_COVERAGE = 0.05;

interface PaletteEntry {
  id: ColorId;
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

const PALETTE: readonly PaletteEntry[] = COLOR_DEFINITIONS.filter(
  (definition) => definition.id !== "multi",
).map((definition) => {
  const [r, g, b] = hexToRgb(definition.hex);
  return { id: definition.id, r, g, b };
});

function nearestColor(r: number, g: number, b: number): ColorId {
  let best = PALETTE[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const entry of PALETTE) {
    const dr = r - entry.r;
    const dg = g - entry.g;
    const db = b - entry.b;
    const distance = dr * dr + dg * dg + db * db;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry;
    }
  }
  return best.id;
}

function countBuckets(image: RgbaImage, skipWhite: boolean): { buckets: Map<number, number>; kept: number } {
  const { data } = image;
  const buckets = new Map<number, number>();
  let kept = 0;

  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] < ALPHA_THRESHOLD) continue;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    if (skipWhite && r > WHITE_CUTOFF && g > WHITE_CUTOFF && b > WHITE_CUTOFF) continue;

    kept += 1;
    const key = ((r >> BUCKET_BITS) << 8) | ((g >> BUCKET_BITS) << 4) | (b >> BUCKET_BITS);
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  return { buckets, kept };
}

export function dominantColors(image: RgbaImage, limit = 4): DetectedColor[] {
  // Prefer the version with the white backdrop removed; fall back to every
  // opaque pixel when that would leave nothing (e.g. a white garment on white).
  let { buckets, kept } = countBuckets(image, true);
  if (kept === 0) {
    ({ buckets, kept } = countBuckets(image, false));
  }
  if (kept === 0) return [];

  const byColor = new Map<ColorId, number>();
  for (const [key, count] of buckets) {
    const r = (((key >> 8) & 0xf) << BUCKET_BITS) + BUCKET_SIZE / 2;
    const g = (((key >> 4) & 0xf) << BUCKET_BITS) + BUCKET_SIZE / 2;
    const b = ((key & 0xf) << BUCKET_BITS) + BUCKET_SIZE / 2;
    const color = nearestColor(r, g, b);
    byColor.set(color, (byColor.get(color) ?? 0) + count);
  }

  return [...byColor.entries()]
    .map(([color, count]) => ({ color, coverage: count / kept }))
    .filter((entry) => entry.coverage >= MIN_COVERAGE)
    .sort((a, b) => b.coverage - a.coverage || a.color.localeCompare(b.color))
    .slice(0, limit);
}
