import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { bytesToBase64 } from "./imaging/base64";
import { pngToRgba, rgbaToPngInput } from "./imaging/png";
import { renderCheckerOverlay, type CheckerOptions } from "./imaging/preview";
import { ensureTextEncoding } from "./imaging/text-encoding";
import type { MaskImage, RgbaImage } from "./imaging/types";

/**
 * Expo adapter for the pure-JS image editor (docs/IMAGE_EDITOR.md).
 *
 * Loading goes through `expo-image-manipulator` (decode, EXIF orientation,
 * downscale, PNG encode) and `fast-png` for RGBA pixel access. Saving writes a
 * transparent PNG into the cache directory, ready for `imageStore.importFrom`.
 * `fast-png` is imported lazily, after installing the TextEncoder polyfill that
 * its dependency (`iobuffer`) needs at module load.
 */

/**
 * Long edge of the editable working image. Deliberately below the stored cap
 * (`FULL_MAX_SIZE` 1600): decoding/encoding a large PNG in JS is the main cost
 * on the editor's opening and save, and 1080px is ample for a wardrobe photo.
 */
export const EDITED_MAX_SIZE = 1080;

export interface ImageSize {
  width: number;
  height: number;
}

let fileCounter = 0;
let pngModule: Promise<typeof import("fast-png")> | undefined;

function loadPng(): Promise<typeof import("fast-png")> {
  ensureTextEncoding();
  pngModule ??= import("fast-png");
  return pngModule;
}

/** Decodes a source image into an editable RGBA raster (≤ `maxSize` long edge). */
export async function loadForEditing(
  uri: string,
  size: ImageSize,
  maxSize: number = EDITED_MAX_SIZE,
): Promise<RgbaImage> {
  const context = ImageManipulator.manipulate(uri);
  if (size.width >= size.height) {
    if (size.width > maxSize) context.resize({ width: maxSize, height: null });
  } else if (size.height > maxSize) {
    context.resize({ width: null, height: maxSize });
  }

  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.PNG });
  const bytes = await new File(saved.uri).bytes();
  const { decode } = await loadPng();
  return pngToRgba(decode(bytes));
}

/** Encodes an RGBA raster to a transparent PNG in the cache directory. */
export async function saveEditedImage(
  image: RgbaImage,
): Promise<{ uri: string; width: number; height: number }> {
  const { encode } = await loadPng();
  const bytes = encode(rgbaToPngInput(image));
  fileCounter += 1;
  const file = new File(Paths.cache, `wardrobe-edit-${Date.now()}-${fileCounter}.png`);
  if (file.exists) file.delete();
  file.create({ overwrite: true, intermediates: true });
  file.write(bytes);
  return { uri: file.uri, width: image.width, height: image.height };
}

/**
 * Renders the mask as a checkerboard overlay `data:` URI. Drawn on top of the
 * photo it shows the removed pixels as transparency.
 */
export async function maskOverlayDataUri(
  mask: MaskImage,
  options?: Partial<CheckerOptions>,
): Promise<string> {
  const { encode } = await loadPng();
  const overlay = renderCheckerOverlay(mask, options);
  const bytes = encode(rgbaToPngInput(overlay));
  return `data:image/png;base64,${bytesToBase64(bytes)}`;
}
