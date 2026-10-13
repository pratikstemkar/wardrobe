import type { CropRect, Point } from "./types";

/** Placement of an image inside a container using `contentFit="contain"`. */
export interface ContainLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Screen pixels per image pixel. */
  scale: number;
}

export function containRect(
  imageWidth: number,
  imageHeight: number,
  containerWidth: number,
  containerHeight: number,
): ContainLayout {
  if (imageWidth <= 0 || imageHeight <= 0 || containerWidth <= 0 || containerHeight <= 0) {
    return { x: 0, y: 0, width: 0, height: 0, scale: 1 };
  }
  const scale = Math.min(containerWidth / imageWidth, containerHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    x: (containerWidth - width) / 2,
    y: (containerHeight - height) / 2,
    width,
    height,
    scale,
  };
}

/**
 * Zoom-to-crop layout: scales the image so the crop rectangle fills as much of
 * the container as possible, centred. Used by the crop tool's "Zoom" mode so the
 * kept region is shown large and the view re-fits as the crop is dragged.
 */
export function cropZoomLayout(
  crop: CropRect,
  imageWidth: number,
  imageHeight: number,
  containerWidth: number,
  containerHeight: number,
): ContainLayout | null {
  if (
    crop.width <= 0 ||
    crop.height <= 0 ||
    imageWidth <= 0 ||
    imageHeight <= 0 ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return null;
  }
  const scale = Math.min(containerWidth / crop.width, containerHeight / crop.height);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    x: (containerWidth - crop.width * scale) / 2 - crop.x * scale,
    y: (containerHeight - crop.height * scale) / 2 - crop.y * scale,
    width,
    height,
    scale,
  };
}

/** Screen point → image pixel coordinates (clamped to the image). */
export function mapTouchToImage(
  touch: Point,
  layout: ContainLayout,
  imageWidth: number,
  imageHeight: number,
): Point {
  const x = clamp(Math.round((touch.x - layout.x) / layout.scale), 0, imageWidth - 1);
  const y = clamp(Math.round((touch.y - layout.y) / layout.scale), 0, imageHeight - 1);
  return { x, y };
}

/** Image rectangle → screen rectangle (for drawing the crop overlay). */
export function imageRectToView(rect: CropRect, layout: ContainLayout): CropRect {
  return {
    x: layout.x + rect.x * layout.scale,
    y: layout.y + rect.y * layout.scale,
    width: rect.width * layout.scale,
    height: rect.height * layout.scale,
  };
}

/** Screen rectangle → image rectangle (for dragging crop handles). */
export function viewRectToImage(rect: CropRect, layout: ContainLayout): CropRect {
  return {
    x: Math.round((rect.x - layout.x) / layout.scale),
    y: Math.round((rect.y - layout.y) / layout.scale),
    width: Math.round(rect.width / layout.scale),
    height: Math.round(rect.height / layout.scale),
  };
}

export type CropHandle = "move" | "nw" | "ne" | "sw" | "se";

/**
 * Applies a drag to a crop rectangle in *image* coordinates. Corner handles move
 * their two adjacent edges (clamped to the image and a minimum size); `move`
 * translates the whole rectangle.
 */
export function resizeCropRect(
  rect: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  imageWidth: number,
  imageHeight: number,
  minSize = 24,
): CropRect {
  if (handle === "move") {
    return {
      x: Math.round(clamp(rect.x + dx, 0, Math.max(0, imageWidth - rect.width))),
      y: Math.round(clamp(rect.y + dy, 0, Math.max(0, imageHeight - rect.height))),
      width: rect.width,
      height: rect.height,
    };
  }

  let left = rect.x;
  let top = rect.y;
  let right = rect.x + rect.width;
  let bottom = rect.y + rect.height;

  if (handle === "nw" || handle === "sw") {
    left = clamp(rect.x + dx, 0, right - minSize);
  }
  if (handle === "ne" || handle === "se") {
    right = clamp(rect.x + rect.width + dx, left + minSize, imageWidth);
  }
  if (handle === "nw" || handle === "ne") {
    top = clamp(rect.y + dy, 0, bottom - minSize);
  }
  if (handle === "sw" || handle === "se") {
    bottom = clamp(rect.y + rect.height + dy, top + minSize, imageHeight);
  }

  return {
    x: Math.round(left),
    y: Math.round(top),
    width: Math.round(right - left),
    height: Math.round(bottom - top),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
