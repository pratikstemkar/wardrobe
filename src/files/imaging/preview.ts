import type { MaskImage, RgbaImage } from "./types";

export interface CheckerOptions {
  /** Longest edge of the rendered overlay (preview resolution). */
  maxSize: number;
  /** Checker square size in output pixels. */
  cell: number;
  /** RGB for the light squares. */
  light: readonly [number, number, number];
  /** RGB for the dark squares. */
  dark: readonly [number, number, number];
}

const DEFAULTS: CheckerOptions = {
  maxSize: 512,
  cell: 12,
  light: [235, 235, 235],
  dark: [205, 205, 205],
};

/**
 * Renders a low-resolution checkerboard PNG-ready raster that covers exactly the
 * *removed* pixels (alpha 255) and leaves everything else transparent.
 *
 * Displayed as an overlay on top of the photo, this makes the cut-out read as
 * transparency without any native masking support.
 */
export function renderCheckerOverlay(
  mask: MaskImage,
  options: Partial<CheckerOptions> = {},
): RgbaImage {
  const { maxSize, cell, light, dark } = { ...DEFAULTS, ...options };
  const longest = Math.max(mask.width, mask.height);
  const scale = longest > maxSize ? maxSize / longest : 1;
  const width = Math.max(1, Math.round(mask.width * scale));
  const height = Math.max(1, Math.round(mask.height * scale));
  const data = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(mask.height - 1, Math.floor((y * mask.height) / height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(mask.width - 1, Math.floor((x * mask.width) / width));
      if (mask.data[sy * mask.width + sx] === 0) continue;
      const square = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      const color = square ? light : dark;
      const d = (y * width + x) * 4;
      data[d] = color[0];
      data[d + 1] = color[1];
      data[d + 2] = color[2];
      data[d + 3] = 255;
    }
  }

  return { width, height, data };
}
