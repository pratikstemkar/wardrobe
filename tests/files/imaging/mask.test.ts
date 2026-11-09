import {
  applyOperation,
  createMask,
  floodSelect,
  maskExceptSelection,
  maskHasRemovals,
  mergeSelection,
  revertOperation,
  setMaskValues,
  splitPointBuffer,
  stampBrush,
  stampSegments,
  upscaleSelection,
} from "@/files/imaging/mask";
import { createRgba } from "@/files/imaging/raster";

/** Fills an image with a colour and paints a rectangle of another colour. */
function paintRect(
  data: Uint8Array,
  width: number,
  rect: { x: number; y: number; width: number; height: number },
  rgba: [number, number, number, number],
) {
  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      const d = (y * width + x) * 4;
      data[d] = rgba[0];
      data[d + 1] = rgba[1];
      data[d + 2] = rgba[2];
      data[d + 3] = rgba[3];
    }
  }
}

describe("mask", () => {
  it("stamps a disc and returns the removed offsets", () => {
    const mask = createMask(10, 10);
    const changed = stampBrush(mask, { points: [{ x: 5, y: 5 }], radius: 1 });
    // radius 1 covers the centre and its 4 orthogonal neighbours.
    expect(changed.length).toBe(5);
    expect(mask.data[5 * 10 + 5]).toBe(255);
    expect(mask.data[0]).toBe(0);
  });

  it("joins distant points so a fast drag has no gaps", () => {
    const mask = createMask(20, 1);
    stampBrush(mask, {
      points: [
        { x: 1, y: 0 },
        { x: 18, y: 0 },
      ],
      radius: 0,
    });
    for (let x = 1; x <= 18; x += 1) {
      expect(mask.data[x]).toBe(255);
    }
    expect(mask.data[0]).toBe(0);
    expect(mask.data[19]).toBe(0);
  });

  it("only records pixels that were not already removed", () => {
    const mask = createMask(5, 5);
    const first = stampBrush(mask, { points: [{ x: 2, y: 2 }], radius: 1 });
    const second = stampBrush(mask, { points: [{ x: 2, y: 2 }], radius: 1 });
    expect(first.length).toBe(5);
    expect(second.length).toBe(0);
  });

  it("flood-selects a contiguous, colour-similar region", () => {
    const image = createRgba(4, 4);
    paintRect(image.data, 4, { x: 0, y: 0, width: 4, height: 4 }, [255, 255, 255, 255]);
    paintRect(image.data, 4, { x: 0, y: 0, width: 2, height: 2 }, [0, 0, 0, 255]);
    const selection = floodSelect(image, 0, 0, 10);
    expect(selection[0]).toBe(1);
    expect(selection[1]).toBe(1);
    expect(selection[4]).toBe(1);
    expect(selection[2]).toBe(0); // white area
  });

  it("respects tolerance", () => {
    const image = createRgba(2, 1);
    paintRect(image.data, 2, { x: 0, y: 0, width: 1, height: 1 }, [100, 100, 100, 255]);
    paintRect(image.data, 2, { x: 1, y: 0, width: 1, height: 1 }, [110, 110, 110, 255]);
    expect(floodSelect(image, 0, 0, 5)[1]).toBe(0);
    expect(floodSelect(image, 0, 0, 20)[1]).toBe(1);
  });

  it("selects a whole uniform image without overflowing the stack", () => {
    const size = 64;
    const image = createRgba(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = 200;
      image.data[i + 1] = 100;
      image.data[i + 2] = 50;
      image.data[i + 3] = 255;
    }
    const selection = floodSelect(image, size - 1, size - 1, 0);
    let selected = 0;
    for (let i = 0; i < selection.length; i += 1) if (selection[i]) selected += 1;
    expect(selected).toBe(size * size);
  });

  it("upscales a small selection back to the working mask", () => {
    // 2x2 selection → 4x4: each source pixel becomes a 2x2 block.
    const small = Uint8Array.from([1, 0, 0, 1]);
    const full = upscaleSelection(small, 2, 2, 4, 4);
    expect([...full]).toEqual([
      1, 1, 0, 0,
      1, 1, 0, 0,
      0, 0, 1, 1,
      0, 0, 1, 1,
    ]);
  });

  it("returns the selection unchanged when dimensions match", () => {
    const selection = Uint8Array.from([1, 0, 1]);
    expect(upscaleSelection(selection, 3, 1, 3, 1)).toBe(selection);
  });

  it("merges a selection into the mask and reports changes", () => {
    const mask = createMask(2, 1);
    const changed = mergeSelection(mask, Uint8Array.from([1, 0]));
    expect([...changed]).toEqual([0]);
    expect(mask.data[0]).toBe(255);
    expect(mask.data[1]).toBe(0);
  });

  it("keeps only the selection (removes everything else)", () => {
    const mask = createMask(3, 1);
    const changed = maskExceptSelection(mask, Uint8Array.from([1, 0, 0]));
    expect([...changed]).toEqual([1, 2]);
    expect([...mask.data]).toEqual([0, 255, 255]);
  });

  it("sets and clears mask values for undo/redo", () => {
    const mask = createMask(3, 1);
    const indices = Uint32Array.from([0, 2]);
    setMaskValues(mask, indices, 255);
    expect([...mask.data]).toEqual([255, 0, 255]);
    setMaskValues(mask, indices, 0);
    expect([...mask.data]).toEqual([0, 0, 0]);
  });

  it("reports whether anything was removed", () => {
    const mask = createMask(2, 2);
    expect(maskHasRemovals(mask)).toBe(false);
    mask.data[2] = 255;
    expect(maskHasRemovals(mask)).toBe(true);
  });
});

describe("restore brush", () => {
  it("paints removed pixels back and reports only those that changed", () => {
    const mask = createMask(10, 10);
    stampBrush(mask, { points: [{ x: 5, y: 5 }], radius: 2 });
    const removed = mask.data.reduce((n, v) => n + (v ? 1 : 0), 0);

    const restored = stampBrush(mask, { points: [{ x: 5, y: 5 }], radius: 1 }, 0);
    expect(restored.length).toBeGreaterThan(0);
    expect(restored.length).toBeLessThan(removed);
    expect(mask.data[5 * 10 + 5]).toBe(0);

    // Restoring an untouched area changes nothing.
    expect(stampBrush(mask, { points: [{ x: 0, y: 9 }], radius: 0 }, 0)).toHaveLength(0);
  });

  it("undo and redo round-trip erase and restore operations", () => {
    const mask = createMask(8, 8);
    const erase = { kind: "brush" as const, value: 255 as const, indices: stampBrush(mask, { points: [{ x: 4, y: 4 }], radius: 2 }) };
    const afterErase = Uint8Array.from(mask.data);
    const restore = {
      kind: "restore" as const,
      value: 0 as const,
      indices: stampBrush(mask, { points: [{ x: 4, y: 4 }], radius: 1 }, 0),
    };
    const afterRestore = Uint8Array.from(mask.data);

    revertOperation(mask, restore);
    expect(mask.data).toEqual(afterErase);
    revertOperation(mask, erase);
    expect(mask.data.every((v) => v === 0)).toBe(true);

    applyOperation(mask, erase);
    applyOperation(mask, restore);
    expect(mask.data).toEqual(afterRestore);
  });
});

describe("stroke segments", () => {
  it("splits a UI-thread point buffer at NaN breaks", () => {
    expect(splitPointBuffer([1, 1, 2, 2, NaN, NaN, NaN, NaN, 8, 8])).toEqual([
      [
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ],
      [{ x: 8, y: 8 }],
    ]);
    expect(splitPointBuffer([NaN, NaN])).toEqual([]);
  });

  it("does not paint across a break where the finger left the image", () => {
    const mask = createMask(20, 3);
    const segments = splitPointBuffer([1, 1, NaN, NaN, 18, 1]);
    stampSegments(mask, segments, 0);
    expect(mask.data[1 * 20 + 1]).toBe(255);
    expect(mask.data[1 * 20 + 18]).toBe(255);
    // Nothing in between was touched.
    for (let x = 3; x < 17; x += 1) expect(mask.data[1 * 20 + x]).toBe(0);
  });

  it("records a pixel only once when segments overlap", () => {
    const mask = createMask(10, 10);
    const changed = stampSegments(mask, [[{ x: 5, y: 5 }], [{ x: 5, y: 5 }]], 1);
    expect(new Set(changed).size).toBe(changed.length);
  });
});
