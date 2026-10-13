import type { RgbaImage } from "./types";

/** The subset of a decoded PNG this module needs (keeps fast-png out of core). */
export interface DecodedPngLike {
  width: number;
  height: number;
  data: ArrayLike<number>;
  depth: number;
  channels: number;
}

/**
 * Normalises a decoded PNG (1–4 channels, 8- or 16-bit) into an RGBA raster.
 * Indexed/palette PNGs are not produced by `expo-image-manipulator`, so they are
 * out of scope here.
 */
export function pngToRgba(decoded: DecodedPngLike): RgbaImage {
  const { width, height, data, depth, channels } = decoded;
  const out = new Uint8Array(width * height * 4);
  const max = depth >= 16 ? 256 : 255 / ((1 << depth) - 1);
  const scale = (value: number) => {
    const scaled = Math.round(value / max);
    return scaled > 255 ? 255 : scaled < 0 ? 0 : scaled;
  };

  for (let i = 0, p = 0; i < width * height; i += 1, p += 4) {
    const s = i * channels;
    let r: number;
    let g: number;
    let b: number;
    let a: number;

    if (channels === 1) {
      r = g = b = scale(data[s]);
      a = 255;
    } else if (channels === 2) {
      r = g = b = scale(data[s]);
      a = scale(data[s + 1]);
    } else if (channels === 3) {
      r = scale(data[s]);
      g = scale(data[s + 1]);
      b = scale(data[s + 2]);
      a = 255;
    } else {
      r = scale(data[s]);
      g = scale(data[s + 1]);
      b = scale(data[s + 2]);
      a = scale(data[s + 3]);
    }

    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = a;
  }

  return { width, height, data: out };
}

/** Shape accepted by `fast-png`'s `encode` (8-bit RGBA). */
export function rgbaToPngInput(image: RgbaImage): {
  width: number;
  height: number;
  data: Uint8Array;
  depth: 8;
  channels: 4;
} {
  return {
    width: image.width,
    height: image.height,
    data: image.data,
    depth: 8,
    channels: 4,
  };
}
