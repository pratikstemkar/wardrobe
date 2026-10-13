import { bytesToBase64 } from "@/files/imaging/base64";
import { pngToRgba, rgbaToPngInput } from "@/files/imaging/png";

describe("png normalisation", () => {
  it("expands RGB to RGBA with full alpha", () => {
    const image = pngToRgba({
      width: 1,
      height: 1,
      depth: 8,
      channels: 3,
      data: Uint8Array.from([10, 20, 30]),
    });
    expect([...image.data]).toEqual([10, 20, 30, 255]);
  });

  it("preserves an existing alpha channel", () => {
    const image = pngToRgba({
      width: 1,
      height: 1,
      depth: 8,
      channels: 4,
      data: Uint8Array.from([1, 2, 3, 4]),
    });
    expect([...image.data]).toEqual([1, 2, 3, 4]);
  });

  it("expands grayscale (+ alpha) to RGBA", () => {
    const gray = pngToRgba({
      width: 1,
      height: 1,
      depth: 8,
      channels: 1,
      data: Uint8Array.from([128]),
    });
    expect([...gray.data]).toEqual([128, 128, 128, 255]);

    const grayAlpha = pngToRgba({
      width: 1,
      height: 1,
      depth: 8,
      channels: 2,
      data: Uint8Array.from([200, 50]),
    });
    expect([...grayAlpha.data]).toEqual([200, 200, 200, 50]);
  });

  it("scales 16-bit samples down to 8 bits", () => {
    const image = pngToRgba({
      width: 1,
      height: 1,
      depth: 16,
      channels: 3,
      data: Uint16Array.from([65535, 0, 32768]),
    });
    expect(image.data[0]).toBe(255);
    expect(image.data[1]).toBe(0);
    expect(image.data[2]).toBe(128);
    expect(image.data[3]).toBe(255);
  });

  it("describes an RGBA raster for the encoder", () => {
    const input = rgbaToPngInput({ width: 2, height: 2, data: new Uint8Array(16) });
    expect(input).toMatchObject({ width: 2, height: 2, depth: 8, channels: 4 });
  });
});

describe("base64", () => {
  it("encodes bytes with padding", () => {
    expect(bytesToBase64(Uint8Array.from([77, 97, 110]))).toBe("TWFu");
    expect(bytesToBase64(Uint8Array.from([77, 97]))).toBe("TWE=");
    expect(bytesToBase64(Uint8Array.from([77]))).toBe("TQ==");
    expect(bytesToBase64(new Uint8Array())).toBe("");
  });
});
