import { createRgba } from "@/files/imaging/raster";
import { dominantColors } from "@/files/imaging/colors";

function imageFrom(pixels: [number, number, number, number][]): ReturnType<typeof createRgba> {
  const image = createRgba(pixels.length, 1);
  pixels.forEach((rgba, index) => {
    const offset = index * 4;
    image.data[offset] = rgba[0];
    image.data[offset + 1] = rgba[1];
    image.data[offset + 2] = rgba[2];
    image.data[offset + 3] = rgba[3];
  });
  return image;
}

describe("dominantColors", () => {
  it("maps a solid garment to its palette colour", () => {
    const image = imageFrom([
      [168, 53, 43, 255], // red
      [168, 53, 43, 255],
      [170, 55, 45, 255],
    ]);

    const detected = dominantColors(image);

    expect(detected[0].color).toBe("red");
    expect(detected[0].coverage).toBeCloseTo(1);
  });

  it("ignores the near-white backdrop", () => {
    const image = imageFrom([
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [31, 42, 68, 255], // navy
    ]);

    const detected = dominantColors(image);

    expect(detected.map((entry) => entry.color)).toEqual(["navy"]);
  });

  it("ignores fully transparent pixels", () => {
    const image = imageFrom([
      [0, 0, 0, 0],
      [31, 42, 68, 255], // navy
      [31, 42, 68, 255],
    ]);

    const detected = dominantColors(image);
    expect(detected[0].color).toBe("navy");
    expect(detected[0].coverage).toBeCloseTo(1);
  });

  it("ranks multiple colours by coverage", () => {
    const image = imageFrom([
      [31, 42, 68, 255], // navy
      [31, 42, 68, 255],
      [31, 42, 68, 255],
      [168, 53, 43, 255], // red
    ]);

    const detected = dominantColors(image);

    expect(detected[0].color).toBe("navy");
    expect(detected[0].coverage).toBeCloseTo(0.75);
    expect(detected[1].color).toBe("red");
  });

  it("returns nothing for a fully transparent image", () => {
    expect(dominantColors(imageFrom([[0, 0, 0, 0]]))).toEqual([]);
  });
});
