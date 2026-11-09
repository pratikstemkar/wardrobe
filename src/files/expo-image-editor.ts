import {
  AlphaType,
  ColorType,
  ImageFormat,
  Skia,
  type SkImage,
} from "@shopify/react-native-skia";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { resizeToLongEdge } from "./imaging/raster";
import type { CropRect, MaskImage, RgbaImage } from "./imaging/types";

/**
 * Expo/Skia adapter for the image editor (docs/IMAGE_EDITOR.md).
 *
 * All encoding and decoding is native: `expo-image-manipulator` decodes the
 * pick (applying EXIF orientation) and downscales it, Skia decodes that into
 * RGBA pixels for the editor maths and encodes the final cut-out PNG. The mask
 * is handed to the canvas as an `Alpha_8` image straight from its bytes — no
 * PNG/base64 round-trip per edit.
 */

/**
 * Long edge of the editable working image. Deliberately below the stored cap
 * (`FULL_MAX_SIZE` 1600): the editor works on ~1 MP so brush/wand maths stay
 * instant, and 1080px is ample for a wardrobe photo.
 */
export const EDITED_MAX_SIZE = 1080;

export interface ImageSize {
  width: number;
  height: number;
}

/** A photo prepared for editing. */
export interface EditableImage {
  /** RGBA pixels for the pure-JS imaging core. */
  raster: RgbaImage;
  /** The same pixels as a GPU-drawable Skia image. */
  image: SkImage;
  /** JPEG of the working image on disk (used for crop-only saves). */
  uri: string;
}

let fileCounter = 0;

function cacheFile(extension: "png" | "jpg"): File {
  fileCounter += 1;
  const file = new File(Paths.cache, `wardrobe-edit-${Date.now()}-${fileCounter}.${extension}`);
  if (file.exists) file.delete();
  return file;
}

/**
 * Decode-time downsampling hint. Generous (both edges get the long-edge cap ×2)
 * so it never undershoots, whatever the picker reported about orientation.
 */
function hintFor(size: ImageSize, maxSize: number): { maxWidth?: number; maxHeight?: number } {
  if (Math.max(size.width, size.height) <= maxSize * 2) return {};
  return { maxWidth: maxSize * 2, maxHeight: maxSize * 2 };
}

/** Decodes a source image into an editable raster (≤ `maxSize` long edge). */
export async function loadForEditing(
  uri: string,
  size: ImageSize,
  maxSize: number = EDITED_MAX_SIZE,
): Promise<EditableImage> {
  // Size from the decoded image, not the picker: Android can report the
  // pre-rotation (EXIF) dimensions. A hint keeps the first decode small.
  const decoded = await ImageManipulator.manipulate(uri, hintFor(size, maxSize)).renderAsync();
  const target = resizeToLongEdge(decoded.width, decoded.height, maxSize);
  const rendered = target
    ? await ImageManipulator.manipulate(decoded).resize(target).renderAsync()
    : decoded;
  // JPEG is far cheaper to write than PNG and the source has no alpha anyway.
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });

  const data = await Skia.Data.fromURI(saved.uri);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error("loadForEditing: could not decode image");
  const width = image.width();
  const height = image.height();
  const pixels = image.readPixels(0, 0, {
    width,
    height,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!(pixels instanceof Uint8Array)) throw new Error("loadForEditing: could not read pixels");

  return { raster: { width, height, data: pixels }, image, uri: saved.uri };
}

/** Decodes a photo into a small RGBA raster (colour detection). */
export async function loadRaster(
  uri: string,
  size: ImageSize,
  maxSize: number,
): Promise<RgbaImage> {
  return (await loadForEditing(uri, size, maxSize)).raster;
}

/**
 * Wraps the mask as an `Alpha_8` Skia image (removed pixels opaque). Drawn
 * with `dstOut` over the photo it punches out the removed area.
 */
export function maskToImage(mask: MaskImage): SkImage | null {
  return Skia.Image.MakeImage(
    {
      width: mask.width,
      height: mask.height,
      colorType: ColorType.Alpha_8,
      alphaType: AlphaType.Premul,
    },
    Skia.Data.fromBytes(mask.data),
    mask.width,
  );
}

/** Encodes an RGBA raster to a transparent PNG in the cache directory. */
export async function saveEditedImage(
  image: RgbaImage,
): Promise<{ uri: string; width: number; height: number }> {
  const skImage = Skia.Image.MakeImage(
    {
      width: image.width,
      height: image.height,
      colorType: ColorType.RGBA_8888,
      alphaType: AlphaType.Unpremul,
    },
    Skia.Data.fromBytes(image.data),
    image.width * 4,
  );
  if (!skImage) throw new Error("saveEditedImage: could not create image");
  const bytes = skImage.encodeToBytes(ImageFormat.PNG, 100);
  const file = cacheFile("png");
  file.create({ overwrite: true, intermediates: true });
  file.write(bytes);
  return { uri: file.uri, width: image.width, height: image.height };
}

/**
 * Crop-only fast path (nothing erased): crops the working JPEG natively, with
 * no pixel round-trip through JS.
 */
export async function saveCroppedImage(
  uri: string,
  rect: CropRect,
): Promise<{ uri: string; width: number; height: number }> {
  const rendered = await ImageManipulator.manipulate(uri)
    .crop({ originX: rect.x, originY: rect.y, width: rect.width, height: rect.height })
    .renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
