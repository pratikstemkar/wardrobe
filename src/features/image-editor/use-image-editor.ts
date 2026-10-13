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
  floodSelect,
  hasTransparentPixel,
  mergeSelection,
  setMaskValues,
  stampBrush,
  type BrushStroke,
  type CropRect,
  type MaskImage,
  type Point,
  type RemovalOperation,
  type RgbaImage,
} from "@/files/imaging";

export type EditorTool = "crop" | "brush" | "wand";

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

const MIN_BRUSH = 6;
const MAX_BRUSH = 120;
const MIN_TOLERANCE = 0;
const MAX_TOLERANCE = 160;

/**
 * Editor state machine for crop + manual background removal
 * (docs/IMAGE_EDITOR.md). Pixel maths live in `src/files/imaging`; this hook
 * only orchestrates loading, the removal history and export.
 */
export function useImageEditor(source: ImageEditorSource) {
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [overlayUri, setOverlayUri] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, width: 0, height: 0 });

  const [tool, setTool] = useState<EditorTool>("brush");
  const [brushSize, setBrushSizeState] = useState(32);
  const [tolerance, setToleranceState] = useState(40);

  // Mask changes are frequent during a drag; a version counter drives the
  // (debounced) preview overlay without copying the mask into state.
  const [maskVersion, bumpMask] = useReducer((n: number) => n + 1, 0);
  // Mirror of the removal history used purely to derive render flags.
  const [historyState, setHistoryState] = useState({ index: 0, length: 0 });

  const baseRef = useRef<RgbaImage | null>(null);
  const maskRef = useRef<MaskImage | null>(null);
  const historyRef = useRef<RemovalOperation[]>([]);
  const indexRef = useRef(0);
  const strokeRef = useRef<{ last: Point; changed: number[]; radius: number } | null>(null);

  const canUndo = historyState.index > 0;
  const canRedo = historyState.index < historyState.length;
  const hasRemovals = historyState.index > 0;

  useEffect(() => {
    let cancelled = false;
    loadForEditing(source.uri, { width: source.width, height: source.height })
      .then((image) => {
        if (cancelled) return;
        baseRef.current = image;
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

  useEffect(() => {
    const mask = maskRef.current;
    if (!mask || status !== "ready") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void maskOverlayDataUri(mask).then((uri) => {
        if (!cancelled) setOverlayUri(uri);
      });
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [maskVersion, status]);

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
      bumpMask();
    },
    [brushSize],
  );

  const extendStroke = useCallback((point: Point) => {
    const mask = maskRef.current;
    const stroke = strokeRef.current;
    if (!mask || !stroke) return;
    const strokePath: BrushStroke = { points: [stroke.last, point], radius: stroke.radius };
    stampBrush(mask, strokePath).forEach((index) => stroke.changed.push(index));
    stroke.last = point;
    bumpMask();
  }, []);

  const endStroke = useCallback(() => {
    const stroke = strokeRef.current;
    strokeRef.current = null;
    if (!stroke || stroke.changed.length === 0) return;
    commit({ kind: "brush", indices: Uint32Array.from(stroke.changed) });
  }, [commit]);

  const wandAt = useCallback(
    (point: Point) => {
      const base = baseRef.current;
      const mask = maskRef.current;
      if (!base || !mask) return;
      const selection = floodSelect(base, point.x, point.y, tolerance);
      const changed = mergeSelection(mask, selection);
      if (changed.length === 0) return;
      commit({ kind: "wand", indices: changed });
    },
    [tolerance, commit],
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
    if (bounds) setCrop(bounds);
  }, []);

  const resetEdits = useCallback(() => {
    const mask = maskRef.current;
    if (!mask) return;
    mask.data.fill(0);
    historyRef.current = [];
    indexRef.current = 0;
    setCrop({ x: 0, y: 0, width: mask.width, height: mask.height });
    setHistoryState({ index: 0, length: 0 });
    bumpMask();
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
    error,
    dimensions,
    overlayUri,
    crop,
    setCrop,
    tool,
    setTool,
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
