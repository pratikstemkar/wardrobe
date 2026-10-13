/**
 * Shared types for the pure-JS imaging core.
 *
 * These modules are platform-free (no Expo/React Native imports) so the raster
 * maths can be unit tested in the `core` jest project — see docs/IMAGE_EDITOR.md.
 */

/** Row-major RGBA raster; `data.length === width * height * 4`. */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** One byte per pixel: `0` keeps the pixel, non-zero removes it. */
export interface MaskImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Pixel rectangle; `x`/`y` are the top-left corner. */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** A single continuous brush drag. */
export interface BrushStroke {
  points: Point[];
  radius: number;
}

export type RemovalKind = "brush" | "wand";

/** An undoable removal; `indices` are pixel offsets that flipped 0 → 255. */
export interface RemovalOperation {
  kind: RemovalKind;
  indices: Uint32Array;
}
