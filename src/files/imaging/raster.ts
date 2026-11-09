import type { CropRect, MaskImage, RgbaImage } from "./types";

/** Allocates a transparent RGBA raster. */
export function createRgba(width: number, height: number): RgbaImage {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

/** Clamps a rectangle to an image, returning `null` when nothing remains. */
export function clampRect(
  rect: CropRect,
  width: number,
  height: number,
): CropRect | null {
  const x = Math.max(0, Math.min(Math.round(rect.x), width));
  const y = Math.max(0, Math.min(Math.round(rect.y), height));
  const right = Math.max(x, Math.min(Math.round(rect.x + rect.width), width));
  const bottom = Math.max(y, Math.min(Math.round(rect.y + rect.height), height));
  const w = right - x;
  const h = bottom - y;
  if (w <= 0 || h <= 0) return null;
  return { x, y, width: w, height: h };
}

/**
 * Zeroes the alpha channel wherever the mask is non-zero, producing a cut-out.
 * Mutates and returns `image`.
 */
export function applyMask(image: RgbaImage, mask: MaskImage): RgbaImage {
  if (image.width !== mask.width || image.height !== mask.height) {
    throw new Error("applyMask: mask and image dimensions differ");
  }
  const { data } = image;
  const m = mask.data;
  for (let i = 0, p = 3; i < m.length; i += 1, p += 4) {
    if (m[i] !== 0) data[p] = 0;
  }
  return image;
}

/**
 * Bounding box of the *kept* pixels (mask === 0).
 * Returns the full image when nothing was removed, and `null` when everything
 * was removed.
 */
export function contentBounds(mask: MaskImage): CropRect | null {
  const { width, height, data } = mask;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      if (data[row + x] === 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** Copies a rectangular region out of an image. */
export function cropRgba(image: RgbaImage, rect: CropRect): RgbaImage {
  const clamped = clampRect(rect, image.width, image.height);
  if (!clamped) throw new Error("cropRgba: empty crop rectangle");
  const out = createRgba(clamped.width, clamped.height);
  const src = image.data;
  const dst = out.data;
  const rowBytes = clamped.width * 4;
  for (let y = 0; y < clamped.height; y += 1) {
    const srcStart = ((y + clamped.y) * image.width + clamped.x) * 4;
    dst.set(src.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
  }
  return out;
}

/** True when at least one pixel is fully transparent. */
export function hasTransparentPixel(image: RgbaImage): boolean {
  const { data } = image;
  for (let p = 3; p < data.length; p += 4) {
    if (data[p] === 0) return true;
  }
  return false;
}

/** Copies an image so compositing never mutates the original. */
export function cloneRgba(image: RgbaImage): RgbaImage {
  return { width: image.width, height: image.height, data: new Uint8Array(image.data) };
}

/**
 * Nearest-neighbour downscale so the long edge is at most `maxSize`.
 * Returns the image unchanged when it already fits.
 */
export function downscale(image: RgbaImage, maxSize: number): RgbaImage {
  const longest = Math.max(image.width, image.height);
  if (longest <= maxSize) return image;
  const scale = maxSize / longest;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const out = createRgba(width, height);
  const src = image.data;
  const dst = out.data;
  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(image.height - 1, Math.floor((y * image.height) / height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(image.width - 1, Math.floor((x * image.width) / width));
      const s = (sy * image.width + sx) * 4;
      const d = (y * width + x) * 4;
      dst[d] = src[s];
      dst[d + 1] = src[s + 1];
      dst[d + 2] = src[s + 2];
      dst[d + 3] = src[s + 3];
    }
  }
  return out;
}

/**
 * Target size for scaling an image so its long edge is at most `maxSize`.
 * Returns `null` when the image already fits — callers never upscale.
 */
export function resizeToLongEdge(
  width: number,
  height: number,
  maxSize: number,
): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (width <= 0 || height <= 0 || longest <= maxSize) return null;
  const scale = maxSize / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
