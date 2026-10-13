import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import {
  loadForEditing,
  maskOverlayDataUri,
  saveEditedImage,
} from "@/files/expo-image-editor";
import type { ImageFormat } from "@/files/image-paths";
import {
  applyMask,
  clampRect,
  cloneRgba,
  contentBounds,
  cropRgba,
  createMask,
  downscale,
  floodSelect,
  hasTransparentPixel,
  maskExceptSelection,
  mergeSelection,
  setMaskValues,
  stampBrush,
  upscaleSelection,
  type BrushStroke,
  type CropRect,
  type MaskImage,
  type Point,
  type RemovalOperation,
  type RgbaImage,
} from "@/files/imaging";

export type EditorTool = "crop" | "brush" | "wand";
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

/**
 * The in-progress brush drag, rendered live as SVG. `segments` lets a stroke be
 * broken when the finger leaves the image, so re-entering elsewhere doesn't
 * paint a straight line across it.
 */
export interface LiveStroke {
  segments: Point[][];
  radius: number;
}

type Status = "loading" | "ready" | "saving" | "error";

const MIN_BRUSH = 6;
const MAX_BRUSH = 120;
const MIN_TOLERANCE = 0;
const MAX_TOLERANCE = 160;
/** The magic wand flood-fills this downscaled copy, then upscales the result. */
const WAND_MAX_SIZE = 384;

/**
 * Editor state machine for crop + manual background removal
 * (docs/IMAGE_EDITOR.md). Pixel maths live in `src/files/imaging`; this hook
 * only orchestrates loading, the removal history and export.
 *
 * Performance notes:
 * - The source photo is laid out immediately from the picker dimensions; the
 *   pixel buffer loads in the background so the screen never blocks on a
 *   full-screen spinner.
 * - The checkerboard overlay is regenerated only on discrete changes (stroke
 *   end, wand, undo/redo), never per touch move; the live drag is an SVG path.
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
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [liveStroke, setLiveStroke] = useState<LiveStroke | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 0, height: 0 });

  const [tool, setTool] = useState<EditorTool>("brush");
  const [wandMode, setWandMode] = useState<WandMode>("keep");
  const [brushSize, setBrushSizeState] = useState(32);
  const [tolerance, setToleranceState] = useState(40);

  const [maskVersion, bumpMask] = useReducer((n: number) => n + 1, 0);
  const [historyState, setHistoryState] = useState({ index: 0, length: 0 });

  const baseRef = useRef<RgbaImage | null>(null);
  const baseSmallRef = useRef<RgbaImage | null>(null);
  const maskRef = useRef<MaskImage | null>(null);
  const historyRef = useRef<RemovalOperation[]>([]);
  const indexRef = useRef(0);
  const strokeRef = useRef<{ last: Point | null; changed: number[]; radius: number } | null>(
    null,
  );

  const canUndo = historyState.index > 0;
  const canRedo = historyState.index < historyState.length;
  const hasRemovals = historyState.index > 0;
  const ready = status === "ready";

  useEffect(() => {
    let cancelled = false;
    loadForEditing(source.uri, { width: source.width, height: source.height })
      .then((image) => {
        if (cancelled) return;
        baseRef.current = image;
        baseSmallRef.current = downscale(image, WAND_MAX_SIZE);
        maskRef.current = createMask(image.width, image.height);
        historyRef.current = [];
        indexRef.current = 0;
        setDimensions({ width: image.width, height: image.height });
        setCrop({ x: 0, y: 0, width: image.width, height: image.height });
        const minSide = Math.min(image.width, image.height);
        setBrushSizeState(clamp(Math.round(minSide * 0.05), MIN_BRUSH, MAX_BRUSH));
        setHistoryState({ index: 0, length: 0 });
        bumpMask();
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

  // Regenerate the checkerboard overlay on discrete mask changes only.
  useEffect(() => {
    const mask = maskRef.current;
    if (!mask || status !== "ready") return;
    let cancelled = false;
    void maskOverlayDataUri(mask).then((uri) => {
      if (!cancelled) setPreviewUri(uri);
    });
    return () => {
      cancelled = true;
    };
  }, [maskVersion, status]);

  // Auto-dismiss transient notices.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const commit = useCallback((operation: RemovalOperation) => {
    const history = historyRef.current;
    history.length = indexRef.current;
    history.push(operation);
    indexRef.current = history.length;
    setHistoryState({ index: indexRef.current, length: history.length });
    bumpMask();
  }, []);

  const beginStroke = useCallback(
    (point: Point) => {
      const mask = maskRef.current;
      if (!mask) return;
      const changed: number[] = [];
      stampBrush(mask, { points: [point], radius: brushSize }).forEach((index) =>
        changed.push(index),
      );
      strokeRef.current = { last: point, changed, radius: brushSize };
      setLiveStroke({ segments: [[point]], radius: brushSize });
    },
    [brushSize],
  );

  /**
   * Extends the live brush drag. A `null` point means the finger left the
   * image: the segment is broken so re-entering elsewhere does not draw a line
   * across the photo.
   */
  const extendStroke = useCallback((point: Point | null) => {
    const mask = maskRef.current;
    const stroke = strokeRef.current;
    if (!mask || !stroke) return;

    if (!point) {
      if (stroke.last) {
        stroke.last = null;
        setLiveStroke((current) =>
          current ? { ...current, segments: [...current.segments, []] } : current,
        );
      }
      return;
    }

    if (!stroke.last) {
      stampBrush(mask, { points: [point], radius: stroke.radius }).forEach((index) =>
        stroke.changed.push(index),
      );
      stroke.last = point;
      setLiveStroke((current) => {
        if (!current) return current;
        const segments = current.segments.slice();
        segments[segments.length - 1] = [point];
        return { ...current, segments };
      });
      return;
    }

    const strokePath: BrushStroke = { points: [stroke.last, point], radius: stroke.radius };
    stampBrush(mask, strokePath).forEach((index) => stroke.changed.push(index));
    stroke.last = point;
    setLiveStroke((current) => {
      if (!current) return current;
      const segments = current.segments.slice();
      const last = segments[segments.length - 1] ?? [];
      segments[segments.length - 1] = [...last, point];
      return { ...current, segments };
    });
  }, []);

  const endStroke = useCallback(() => {
    const stroke = strokeRef.current;
    strokeRef.current = null;
    setLiveStroke(null);
    if (!stroke || stroke.changed.length === 0) return;
    commit({ kind: "brush", indices: Uint32Array.from(stroke.changed) });
  }, [commit]);

  const wandAt = useCallback(
    (point: Point) => {
      const base = baseSmallRef.current;
      const mask = maskRef.current;
      if (!base || !mask) return;
      const mode = wandMode;
      // Yield once so the spinner paints before the (synchronous) flood fill.
      setBusy(true);
      setTimeout(() => {
        try {
          const scaleX = base.width / mask.width;
          const scaleY = base.height / mask.height;
          const selection = floodSelect(base, point.x * scaleX, point.y * scaleY, tolerance);
          const full = upscaleSelection(
            selection,
            base.width,
            base.height,
            mask.width,
            mask.height,
          );
          const changed =
            mode === "keep"
              ? maskExceptSelection(mask, full)
              : mergeSelection(mask, full);
          if (changed.length === 0) {
            setNotice(
              mode === "keep"
                ? "That tap didn't select a distinct area — try a lower tolerance."
                : "Nothing left to remove there — try a lower tolerance.",
            );
          } else {
            commit({ kind: "wand", indices: changed });
            if (mode === "keep") {
              setNotice("Kept the tapped area; everything else was removed.");
            }
          }
        } finally {
          setBusy(false);
        }
      }, 0);
    },
    [tolerance, wandMode, commit],
  );

  const undo = useCallback(() => {
    const mask = maskRef.current;
    if (!mask || indexRef.current === 0) return;
    const operation = historyRef.current[indexRef.current - 1];
    setMaskValues(mask, operation.indices, 0);
    indexRef.current -= 1;
    setHistoryState({ index: indexRef.current, length: historyRef.current.length });
    bumpMask();
  }, []);

  const redo = useCallback(() => {
    const mask = maskRef.current;
    if (!mask || indexRef.current >= historyRef.current.length) return;
    const operation = historyRef.current[indexRef.current];
    setMaskValues(mask, operation.indices, 255);
    indexRef.current += 1;
    setHistoryState({ index: indexRef.current, length: historyRef.current.length });
    bumpMask();
  }, []);

  const autoTrim = useCallback(() => {
    const mask = maskRef.current;
    if (!mask) return;
    const bounds = contentBounds(mask);
    if (!bounds) {
      setNotice("Nothing is left to keep.");
      return;
    }
    const isFull =
      bounds.x === 0 &&
      bounds.y === 0 &&
      bounds.width === mask.width &&
      bounds.height === mask.height;
    if (isFull) {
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
    setLiveStroke(null);
    setHistoryState({ index: 0, length: 0 });
    bumpMask();
    setNotice("Edits cleared.");
  }, []);

  const setBrushSize = useCallback(
    (value: number) => setBrushSizeState(clamp(value, MIN_BRUSH, MAX_BRUSH)),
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
      const composited = cloneRgba(base);
      applyMask(composited, mask);
      const clamped =
        clampRect(crop, base.width, base.height) ??
        ({ x: 0, y: 0, width: base.width, height: base.height } satisfies CropRect);
      const isFull =
        clamped.x === 0 &&
        clamped.y === 0 &&
        clamped.width === base.width &&
        clamped.height === base.height;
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

  return {
    status,
    ready,
    error,
    notice,
    busy,
    dimensions,
    previewUri,
    liveStroke,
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
    hasRemovals,
    beginStroke,
    extendStroke,
    endStroke,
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
