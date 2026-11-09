import { useCallback, useEffect, useRef, useState } from "react";
import type { SkImage } from "@shopify/react-native-skia";

import {
  loadForEditing,
  maskToImage,
  saveCroppedImage,
  saveEditedImage,
} from "@/files/expo-image-editor";
import type { ImageFormat } from "@/files/image-paths";
import {
  applyMask,
  applyOperation,
  clampRect,
  cloneRgba,
  contentBounds,
  cropRgba,
  createMask,
  downscale,
  floodSelect,
  hasTransparentPixel,
  maskExceptSelection,
  maskHasRemovals,
  mergeSelection,
  revertOperation,
  splitPointBuffer,
  stampSegments,
  upscaleSelection,
  type CropRect,
  type MaskImage,
  type Point,
  type RemovalOperation,
  type RgbaImage,
} from "@/files/imaging";

export type EditorTool = "erase" | "restore" | "wand" | "crop";
export type WandMode = "keep" | "remove";

export interface ImageEditorSource {
  uri: string;
  width: number;
  height: number;
}

export interface EditedImage {
  uri: string;
  format: ImageFormat;
  hasTransparency: boolean;
  width: number;
  height: number;
}

type Status = "loading" | "ready" | "saving" | "error";

export const MIN_BRUSH = 4;
export const MAX_BRUSH = 120;
const MIN_TOLERANCE = 0;
const MAX_TOLERANCE = 160;
/** The magic wand flood-fills this downscaled copy, then upscales the result. */
const WAND_MAX_SIZE = 384;

/** True when `rect` covers the whole image. */
export function isFullRect(rect: CropRect, width: number, height: number): boolean {
  return rect.x === 0 && rect.y === 0 && rect.width === width && rect.height === height;
}

/**
 * Editor state machine for crop + manual background removal
 * (docs/IMAGE_EDITOR.md). Pixel maths live in `src/files/imaging`; this hook
 * orchestrates loading, the edit history and export.
 *
 * Performance notes:
 * - Brush drags never touch React state: the canvas draws the live path on the
 *   UI thread and hands the whole stroke over once, on release
 *   (`commitStroke`), where it is stamped into the mask in a single pass.
 * - The mask is shown as an `Alpha_8` Skia image built directly from its bytes,
 *   so committing an edit costs a buffer copy, not a PNG encode.
 */
export function useImageEditor(source: ImageEditorSource) {
  const validSourceSize = source.width > 0 && source.height > 0;

  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    validSourceSize ? { width: source.width, height: source.height } : null,
  );
  const [photo, setPhoto] = useState<SkImage | null>(null);
  const [maskImage, setMaskImage] = useState<SkImage | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 0, height: 0 });

  const [tool, setTool] = useState<EditorTool>("erase");
  const [wandMode, setWandMode] = useState<WandMode>("keep");
  const [brushSize, setBrushSizeState] = useState(32);
  const [tolerance, setToleranceState] = useState(40);

  const [historyState, setHistoryState] = useState({ index: 0, length: 0 });

  const baseRef = useRef<RgbaImage | null>(null);
  const baseSmallRef = useRef<RgbaImage | null>(null);
  const workingUriRef = useRef<string | null>(null);
  const maskRef = useRef<MaskImage | null>(null);
  const historyRef = useRef<RemovalOperation[]>([]);
  const indexRef = useRef(0);
  const busyRef = useRef(false);

  const canUndo = historyState.index > 0;
  const canRedo = historyState.index < historyState.length;
  const ready = status === "ready";

  const refreshMask = useCallback(() => {
    const mask = maskRef.current;
    setMaskImage(mask ? maskToImage(mask) : null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadForEditing(source.uri, { width: source.width, height: source.height })
      .then(({ raster, image, uri }) => {
        if (cancelled) return;
        baseRef.current = raster;
        baseSmallRef.current = downscale(raster, WAND_MAX_SIZE);
        workingUriRef.current = uri;
        maskRef.current = createMask(raster.width, raster.height);
        historyRef.current = [];
        indexRef.current = 0;
        setPhoto(image);
        setDimensions({ width: raster.width, height: raster.height });
        setCrop({ x: 0, y: 0, width: raster.width, height: raster.height });
        const minSide = Math.min(raster.width, raster.height);
        setBrushSizeState(clamp(Math.round(minSide * 0.04), MIN_BRUSH, MAX_BRUSH));
        setHistoryState({ index: 0, length: 0 });
        setMaskImage(null);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setError("Could not open this photo. Try another one.");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [source.uri, source.width, source.height]);

  // Auto-dismiss transient notices.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const commit = useCallback(
    (operation: RemovalOperation) => {
      const history = historyRef.current;
      history.length = indexRef.current;
      history.push(operation);
      indexRef.current = history.length;
      setHistoryState({ index: indexRef.current, length: history.length });
      refreshMask();
    },
    [refreshMask],
  );

  /**
   * Stamps a finished brush drag. `buffer` is a flat `[x, y, …]` list in image
   * pixels, with `NaN` pairs where the finger left the image.
   */
  const commitStroke = useCallback(
    (buffer: number[], radius: number, mode: "erase" | "restore") => {
      const mask = maskRef.current;
      if (!mask) return;
      const value = mode === "erase" ? 255 : 0;
      const changed = stampSegments(mask, splitPointBuffer(buffer), radius, value);
      if (changed.length === 0) return;
      commit({ kind: mode === "erase" ? "brush" : "restore", indices: changed, value });
    },
    [commit],
  );

  const wandAt = useCallback(
    (point: Point) => {
      const base = baseSmallRef.current;
      const mask = maskRef.current;
      // One fill at a time — rapid taps used to queue several.
      if (!base || !mask || busyRef.current) return;
      const mode = wandMode;
      busyRef.current = true;
      setBusy(true);
      // Yield once so the spinner paints before the (synchronous) flood fill.
      setTimeout(() => {
        try {
          const scaleX = base.width / mask.width;
          const scaleY = base.height / mask.height;
          const selection = floodSelect(base, point.x * scaleX, point.y * scaleY, tolerance);
          const full = upscaleSelection(selection, base.width, base.height, mask.width, mask.height);
          const changed =
            mode === "keep" ? maskExceptSelection(mask, full) : mergeSelection(mask, full);
          if (changed.length === 0) {
            setNotice(
              mode === "keep"
                ? "That tap didn't select a distinct area — try a lower tolerance."
                : "Nothing left to remove there — try a lower tolerance.",
            );
          } else {
            commit({ kind: "wand", indices: changed, value: 255 });
            if (mode === "keep") {
              setNotice("Kept the tapped area; everything else was removed.");
            }
          }
        } finally {
          busyRef.current = false;
          setBusy(false);
        }
      }, 0);
    },
    [tolerance, wandMode, commit],
  );

  const undo = useCallback(() => {
    const mask = maskRef.current;
    if (!mask || indexRef.current === 0) return;
    revertOperation(mask, historyRef.current[indexRef.current - 1]);
    indexRef.current -= 1;
    setHistoryState({ index: indexRef.current, length: historyRef.current.length });
    refreshMask();
  }, [refreshMask]);

  const redo = useCallback(() => {
    const mask = maskRef.current;
    if (!mask || indexRef.current >= historyRef.current.length) return;
    applyOperation(mask, historyRef.current[indexRef.current]);
    indexRef.current += 1;
    setHistoryState({ index: indexRef.current, length: historyRef.current.length });
    refreshMask();
  }, [refreshMask]);

  const autoTrim = useCallback(() => {
    const mask = maskRef.current;
    if (!mask) return;
    const bounds = contentBounds(mask);
    if (!bounds) {
      setNotice("Nothing is left to keep.");
      return;
    }
    if (isFullRect(bounds, mask.width, mask.height)) {
      setNotice("Nothing to trim yet — remove the background first.");
      return;
    }
    setCrop(bounds);
    setTool("crop");
    setNotice("Trimmed to the item. Drag corners to fine-tune.");
  }, []);

  const resetEdits = useCallback(() => {
    const mask = maskRef.current;
    if (!mask) return;
    mask.data.fill(0);
    historyRef.current = [];
    indexRef.current = 0;
    setCrop({ x: 0, y: 0, width: mask.width, height: mask.height });
    setHistoryState({ index: 0, length: 0 });
    refreshMask();
    setNotice("Edits cleared.");
  }, [refreshMask]);

  const setBrushSize = useCallback(
    (value: number) => setBrushSizeState(clamp(Math.round(value), MIN_BRUSH, MAX_BRUSH)),
    [],
  );
  const setTolerance = useCallback(
    (value: number) => setToleranceState(clamp(value, MIN_TOLERANCE, MAX_TOLERANCE)),
    [],
  );

  const finish = useCallback(async (): Promise<EditedImage | null> => {
    const base = baseRef.current;
    const mask = maskRef.current;
    if (!base || !mask) return null;
    setStatus("saving");
    try {
      const clamped =
        clampRect(crop, base.width, base.height) ??
        ({ x: 0, y: 0, width: base.width, height: base.height } satisfies CropRect);
      const isFull = isFullRect(clamped, base.width, base.height);
      const workingUri = workingUriRef.current;

      // Nothing erased: no alpha to keep, so skip the pixel round-trip and let
      // the native side crop the working JPEG (or hand it over as-is).
      if (workingUri && !maskHasRemovals(mask)) {
        const saved = isFull
          ? { uri: workingUri, width: base.width, height: base.height }
          : await saveCroppedImage(workingUri, clamped);
        return { ...saved, format: "jpg", hasTransparency: false };
      }

      const composited = applyMask(cloneRgba(base), mask);
      const final = isFull ? composited : cropRgba(composited, clamped);
      const hasTransparency = hasTransparentPixel(final);
      const saved = await saveEditedImage(final);
      return {
        uri: saved.uri,
        format: hasTransparency ? "png" : "jpg",
        hasTransparency,
        width: saved.width,
        height: saved.height,
      };
    } catch {
      setError("Could not save the edited photo. Please try again.");
      setStatus("ready");
      return null;
    }
  }, [crop]);

  const hasEdits =
    historyState.index > 0 ||
    (dimensions !== null && crop.width > 0 && !isFullRect(crop, dimensions.width, dimensions.height));

  return {
    status,
    ready,
    error,
    notice,
    busy,
    dimensions,
    photo,
    maskImage,
    crop,
    setCrop,
    tool,
    setTool,
    wandMode,
    setWandMode,
    brushSize,
    setBrushSize,
    tolerance,
    setTolerance,
    canUndo,
    canRedo,
    hasEdits,
    commitStroke,
    wandAt,
    undo,
    redo,
    autoTrim,
    resetEdits,
    finish,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
