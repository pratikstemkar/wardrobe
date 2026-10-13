import {
  containRect,
  cropZoomLayout,
  imageRectToView,
  mapTouchToImage,
  resizeCropRect,
  viewRectToImage,
} from "@/files/imaging/coordinates";
import { renderCheckerOverlay } from "@/files/imaging/preview";
import type { MaskImage } from "@/files/imaging/types";

describe("coordinates", () => {
  it("fits a landscape image into a portrait container", () => {
    const layout = containRect(200, 100, 100, 100);
    expect(layout.scale).toBe(0.5);
    expect(layout.width).toBe(100);
    expect(layout.height).toBe(50);
    expect(layout.x).toBe(0);
    expect(layout.y).toBe(25);
  });

  it("maps a touch to image pixels and clamps out-of-bounds", () => {
    const layout = containRect(100, 100, 100, 100);
    expect(mapTouchToImage({ x: 10, y: 20 }, layout, 100, 100)).toEqual({ x: 10, y: 20 });
    expect(mapTouchToImage({ x: -50, y: 999 }, layout, 100, 100)).toEqual({ x: 0, y: 99 });
  });

  it("round-trips image rectangles through screen space", () => {
    const layout = containRect(200, 100, 100, 100); // scale 0.5, y offset 25
    const rect = { x: 20, y: 10, width: 40, height: 20 };
    const view = imageRectToView(rect, layout);
    expect(view).toEqual({ x: 10, y: 30, width: 20, height: 10 });
    expect(viewRectToImage(view, layout)).toEqual(rect);
  });

  it("degrades gracefully for empty inputs", () => {
    expect(containRect(0, 0, 100, 100)).toEqual({ x: 0, y: 0, width: 0, height: 0, scale: 1 });
  });

  it("zooms so the crop rectangle fills the container, centred", () => {
    const zoom = cropZoomLayout({ x: 25, y: 25, width: 50, height: 50 }, 100, 100, 100, 100);
    // 50px crop scaled x2 to fill 100px, centred → image offset -50.
    expect(zoom).toEqual({ x: -50, y: -50, width: 200, height: 200, scale: 2 });

    // A full-size crop is identical to a plain contain fit.
    expect(cropZoomLayout({ x: 0, y: 0, width: 100, height: 100 }, 100, 100, 100, 100)).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      scale: 1,
    });
  });

  it("returns null for an empty crop", () => {
    expect(cropZoomLayout({ x: 0, y: 0, width: 0, height: 0 }, 100, 100, 100, 100)).toBeNull();
  });

  it("translates a crop rectangle without leaving the image", () => {
    expect(resizeCropRect({ x: 10, y: 10, width: 20, height: 20 }, "move", 5, -50, 100, 100)).toEqual(
      { x: 15, y: 0, width: 20, height: 20 },
    );
    expect(resizeCropRect({ x: 10, y: 10, width: 20, height: 20 }, "move", 999, 0, 100, 100)).toEqual(
      { x: 80, y: 10, width: 20, height: 20 },
    );
  });

  it("resizes a crop rectangle from a corner with a minimum size", () => {
    const rect = { x: 20, y: 20, width: 40, height: 40 };
    expect(resizeCropRect(rect, "nw", 10, 10, 100, 100)).toEqual({
      x: 30,
      y: 30,
      width: 30,
      height: 30,
    });
    // Dragging the corner past the opposite edge stops at the minimum size.
    expect(resizeCropRect(rect, "nw", 999, 999, 100, 100)).toEqual({
      x: 36,
      y: 36,
      width: 24,
      height: 24,
    });
  });
});

describe("preview overlay", () => {
  it("paints removed pixels with checker colours and keeps others transparent", () => {
    const mask: MaskImage = { width: 2, height: 2, data: Uint8Array.from([0, 255, 0, 0]) };
    const overlay = renderCheckerOverlay(mask, { maxSize: 2, cell: 1 });
    expect(overlay.width).toBe(2);
    expect(overlay.height).toBe(2);
    // pixel 0 kept → transparent
    expect(overlay.data[3]).toBe(0);
    // pixel 1 removed → opaque checker colour
    expect(overlay.data[7]).toBe(255);
  });

  it("downscales the overlay to the preview cap", () => {
    const mask: MaskImage = { width: 100, height: 50, data: new Uint8Array(5000).fill(255) };
    const overlay = renderCheckerOverlay(mask, { maxSize: 50, cell: 4 });
    expect(overlay.width).toBe(50);
    expect(overlay.height).toBe(25);
  });
});
