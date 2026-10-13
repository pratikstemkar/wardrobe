import type { BrushStroke, MaskImage, Point, RgbaImage } from "./types";

/** Allocates an empty mask (nothing removed). */
export function createMask(width: number, height: number): MaskImage {
  return { width, height, data: new Uint8Array(width * height) };
}

function stampDisc(
  mask: MaskImage,
  cx: number,
  cy: number,
  radius: number,
  changed: number[],
): void {
  const { width, height, data } = mask;
  const r = Math.max(0, radius);
  const minX = Math.max(0, Math.floor(cx - r));
  const maxX = Math.min(width - 1, Math.ceil(cx + r));
  const minY = Math.max(0, Math.floor(cy - r));
  const maxY = Math.min(height - 1, Math.ceil(cy + r));
  const r2 = r * r;

  for (let y = minY; y <= maxY; y += 1) {
    const dy = y - cy;
    const row = y * width;
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      if (dx * dx + dy * dy > r2) continue;
      const index = row + x;
      if (data[index] === 0) {
        data[index] = 255;
        changed.push(index);
      }
    }
  }
}

/**
 * Rasterises a brush drag onto the mask, returning the pixel offsets that
 * flipped from 0 → 255 (used for undo). Points are joined with interpolated
 * discs so fast drags don't leave gaps.
 */
export function stampBrush(mask: MaskImage, stroke: BrushStroke): Uint32Array {
  const { points, radius } = stroke;
  const changed: number[] = [];
  if (points.length === 0) return Uint32Array.from(changed);

  const step = Math.max(1, radius / 2);
  stampDisc(mask, points[0].x, points[0].y, radius, changed);

  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.hypot(dx, dy);
    const segments = Math.max(1, Math.ceil(distance / step));
    for (let s = 1; s <= segments; s += 1) {
      const t = s / segments;
      stampDisc(mask, from.x + dx * t, from.y + dy * t, radius, changed);
    }
  }

  return Uint32Array.from(changed);
}

function colorDistance(
  data: Uint8Array,
  a: number,
  b: number,
): number {
  const dr = Math.abs(data[a] - data[b]);
  const dg = Math.abs(data[a + 1] - data[b + 1]);
  const db = Math.abs(data[a + 2] - data[b + 2]);
  return Math.max(dr, dg, db);
}

/**
 * Contiguous colour-similar region growing from a seed pixel (the magic wand).
 * `tolerance` is the maximum per-channel difference (0–255) from the seed
 * colour. Returns a selection mask (1 = selected), ignoring alpha.
 */
export function floodSelect(
  image: RgbaImage,
  seedX: number,
  seedY: number,
  tolerance: number,
): Uint8Array {
  const { width, height, data } = image;
  const selection = new Uint8Array(width * height);
  const sx = Math.floor(seedX);
  const sy = Math.floor(seedY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return selection;

  const seed = (sy * width + sx) * 4;
  // Each pixel is marked selected before it is pushed, so the stack can never
  // hold more than `width * height` entries (no duplicates, no overflow). The
  // extra slot accounts for the write happening *after* the pointer increments.
  const stack = new Int32Array(width * height + 1);
  let top = 0;
  const seedIndex = sy * width + sx;
  selection[seedIndex] = 1;
  stack[top += 1] = seedIndex;

  // Neighbours are inlined rather than delegated to a closure: this runs once
  // per pixel and an allocation per iteration makes the wand visibly slow.
  while (top > 0) {
    const index = stack[top];
    top -= 1;
    const x = index % width;
    const y = (index - x) / width;

    if (x > 0) {
      const next = index - 1;
      if (selection[next] === 0 && colorDistance(data, next * 4, seed) <= tolerance) {
        selection[next] = 1;
        stack[top += 1] = next;
      }
    }
    if (x < width - 1) {
      const next = index + 1;
      if (selection[next] === 0 && colorDistance(data, next * 4, seed) <= tolerance) {
        selection[next] = 1;
        stack[top += 1] = next;
      }
    }
    if (y > 0) {
      const next = index - width;
      if (selection[next] === 0 && colorDistance(data, next * 4, seed) <= tolerance) {
        selection[next] = 1;
        stack[top += 1] = next;
      }
    }
    if (y < height - 1) {
      const next = index + width;
      if (selection[next] === 0 && colorDistance(data, next * 4, seed) <= tolerance) {
        selection[next] = 1;
        stack[top += 1] = next;
      }
    }
  }

  return selection;
}

/**
 * Nearest-neighbour upscale of a boolean selection mask. The wand runs on a
 * downscaled image for speed; this maps its result back to the working mask.
 */
export function upscaleSelection(
  selection: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): Uint8Array {
  if (sourceWidth === targetWidth && sourceHeight === targetHeight) return selection;
  const out = new Uint8Array(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y += 1) {
    const sy = Math.min(sourceHeight - 1, Math.floor((y * sourceHeight) / targetHeight));
    const srcRow = sy * sourceWidth;
    const dstRow = y * targetWidth;
    for (let x = 0; x < targetWidth; x += 1) {
      const sx = Math.min(sourceWidth - 1, Math.floor((x * sourceWidth) / targetWidth));
      out[dstRow + x] = selection[srcRow + sx];
    }
  }
  return out;
}

/**
 * Merges a wand selection into the mask, returning newly-removed pixel offsets.
 */
export function mergeSelection(mask: MaskImage, selection: Uint8Array): Uint32Array {
  if (selection.length !== mask.data.length) {
    throw new Error("mergeSelection: selection and mask dimensions differ");
  }
  const changed: number[] = [];
  for (let i = 0; i < selection.length; i += 1) {
    if (selection[i] !== 0 && mask.data[i] === 0) {
      mask.data[i] = 255;
      changed.push(i);
    }
  }
  return Uint32Array.from(changed);
}

/**
 * "Keep" wand: removes everything *except* the selection (cut out the subject).
 * Returns newly-removed pixel offsets.
 */
export function maskExceptSelection(mask: MaskImage, selection: Uint8Array): Uint32Array {
  if (selection.length !== mask.data.length) {
    throw new Error("maskExceptSelection: selection and mask dimensions differ");
  }
  const changed: number[] = [];
  for (let i = 0; i < selection.length; i += 1) {
    if (selection[i] === 0 && mask.data[i] === 0) {
      mask.data[i] = 255;
      changed.push(i);
    }
  }
  return Uint32Array.from(changed);
}

/** Sets mask pixels at the given offsets (undo → 0, redo → 255). */
export function setMaskValues(
  mask: MaskImage,
  indices: Uint32Array,
  value: number,
): void {
  const v = value === 0 ? 0 : 255;
  for (let i = 0; i < indices.length; i += 1) {
    mask.data[indices[i]] = v;
  }
}

/** True when at least one pixel has been removed. */
export function maskHasRemovals(mask: MaskImage): boolean {
  const { data } = mask;
  for (let i = 0; i < data.length; i += 1) {
    if (data[i] !== 0) return true;
  }
  return false;
}

/** Convenience type guard for point arrays coming from gesture handlers. */
export function isPoint(value: unknown): value is Point {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Point).x === "number" &&
    typeof (value as Point).y === "number"
  );
}
