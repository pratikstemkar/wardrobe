import {
  applyMask,
  clampRect,
  cloneRgba,
  contentBounds,
  createRgba,
  cropRgba,
  downscale,
  hasTransparentPixel,
  resizeToLongEdge,
} from "@/files/imaging/raster";
import type { MaskImage } from "@/files/imaging/types";

function solid(width: number, height: number, rgba: [number, number, number, number]) {
  const image = createRgba(width, height);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = rgba[0];
    image.data[i + 1] = rgba[1];
    image.data[i + 2] = rgba[2];
    image.data[i + 3] = rgba[3];
  }
  return image;
}

function maskFrom(width: number, height: number, removed: number[]) {
  const mask: MaskImage = { width, height, data: new Uint8Array(width * height) };
  for (const index of removed) mask.data[index] = 255;
  return mask;
}

describe("raster", () => {
  it("zeroes alpha where the mask is set", () => {
    const image = solid(2, 2, [10, 20, 30, 255]);
    applyMask(image, maskFrom(2, 2, [0, 3]));
    expect(image.data[3]).toBe(0); // pixel 0 alpha
    expect(image.data[7]).toBe(255); // pixel 1 alpha
    expect(image.data[11]).toBe(255); // pixel 2 alpha
    expect(image.data[15]).toBe(0); // pixel 3 alpha
  });

  it("rejects mismatched dimensions", () => {
    const image = solid(2, 2, [0, 0, 0, 255]);
    expect(() => applyMask(image, maskFrom(3, 3, []))).toThrow();
  });

  it("returns the full image bounds when nothing was removed", () => {
    expect(contentBounds(maskFrom(4, 3, []))).toEqual({
      x: 0,
      y: 0,
      width: 4,
      height: 3,
    });
  });

  it("finds the bounding box of kept pixels", () => {
    // 3x3, remove the border ring, keep the centre (index 4).
    const removed = [0, 1, 2, 3, 5, 6, 7, 8];
    expect(contentBounds(maskFrom(3, 3, removed))).toEqual({
      x: 1,
      y: 1,
      width: 1,
      height: 1,
    });
  });

  it("returns null when everything is removed", () => {
    expect(contentBounds(maskFrom(2, 2, [0, 1, 2, 3]))).toBeNull();
  });

  it("clamps crop rectangles to the image", () => {
    expect(clampRect({ x: -2, y: 1, width: 10, height: 10 }, 4, 4)).toEqual({
      x: 0,
      y: 1,
      width: 4,
      height: 3,
    });
    expect(clampRect({ x: 4, y: 4, width: 2, height: 2 }, 4, 4)).toBeNull();
  });

  it("crops a rectangle out of an image", () => {
    const image = createRgba(3, 3);
    // Tag each pixel with its x coordinate in the red channel.
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        image.data[(y * 3 + x) * 4] = x;
        image.data[(y * 3 + x) * 4 + 3] = 255;
      }
    }
    const cropped = cropRgba(image, { x: 1, y: 1, width: 2, height: 2 });
    expect(cropped.width).toBe(2);
    expect(cropped.height).toBe(2);
    expect([...cropped.data.filter((_, i) => i % 4 === 0)]).toEqual([1, 2, 1, 2]);
  });

  it("downscales only when the image is larger than the cap", () => {
    const image = solid(100, 50, [1, 2, 3, 255]);
    expect(downscale(image, 200)).toBe(image);
    const small = downscale(image, 50);
    expect(small.width).toBe(50);
    expect(small.height).toBe(25);
  });

  it("clones without sharing the backing buffer", () => {
    const image = solid(1, 1, [1, 2, 3, 255]);
    const copy = cloneRgba(image);
    copy.data[0] = 99;
    expect(image.data[0]).toBe(1);
    expect(copy.data[0]).toBe(99);
  });

  it("detects any fully transparent pixel", () => {
    const opaque = solid(1, 1, [1, 2, 3, 255]);
    expect(hasTransparentPixel(opaque)).toBe(false);
    opaque.data[3] = 0;
    expect(hasTransparentPixel(opaque)).toBe(true);
  });
});

describe("resizeToLongEdge", () => {
  it("never upscales an image that already fits", () => {
    expect(resizeToLongEdge(1080, 810, 1600)).toBeNull();
    expect(resizeToLongEdge(1600, 1200, 1600)).toBeNull();
  });

  it("caps the long edge of a landscape image", () => {
    expect(resizeToLongEdge(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  });

  it("caps the height (not the width) of a portrait image", () => {
    expect(resizeToLongEdge(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(resizeToLongEdge(3000, 4000, 512)).toEqual({ width: 384, height: 512 });
  });

  it("ignores empty sizes", () => {
    expect(resizeToLongEdge(0, 0, 512)).toBeNull();
  });
});
