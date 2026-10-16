import { loadForEditing, type ImageSize } from "./expo-image-editor";
import { dominantColors, type DetectedColor } from "./imaging";

/**
 * Long edge used for detection. Small on purpose: colour counting only needs a
 * rough histogram, and a tiny decode keeps the store flow snappy.
 */
const DETECT_MAX_SIZE = 160;

/** Decodes a photo and returns its dominant palette colours, best first. */
export async function detectColorsFromUri(
  uri: string,
  size: ImageSize,
): Promise<DetectedColor[]> {
  const image = await loadForEditing(uri, size, DETECT_MAX_SIZE);
  return dominantColors(image);
}
