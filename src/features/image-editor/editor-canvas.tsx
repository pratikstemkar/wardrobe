import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  AlphaType,
  Canvas,
  Circle,
  ColorType,
  FilterMode,
  Group,
  Image,
  ImageShader,
  Path,
  Rect,
  Skia,
  type SkImage,
} from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useDerivedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { ContainLayout, Point } from "@/files/imaging";
import { EDITOR_COLORS, type EditorBackdrop } from "@/theme";

import type { EditorTool } from "./use-image-editor";

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;
const CHECKER_CELL = 10;

export interface EditorCanvasProps {
  width: number;
  height: number;
  /** Fit (or crop-zoom) layout of the image inside the canvas at zoom 1. */
  layout: ContainLayout;
  imageWidth: number;
  imageHeight: number;
  photo: SkImage;
  mask: SkImage | null;
  tool: EditorTool;
  /** Brush radius in image pixels. */
  brushSize: number;
  /** `false` while "Compare" is held: draw the untouched original. */
  showEdits: boolean;
  backdrop: EditorBackdrop;
  /** Gestures are live only when the editor is idle. */
  interactive: boolean;
  /** Bumped by the parent to animate the zoom back to fit. */
  resetZoomKey: number;
  onStroke: (buffer: number[], radius: number, mode: "erase" | "restore") => void;
  onWandTap: (point: Point) => void;
  onZoomedChange: (zoomed: boolean) => void;
}

/**
 * Skia canvas for the image editor.
 *
 * Everything that follows a finger runs on the UI thread: the live brush path,
 * the brush cursor and pinch-zoom are Reanimated shared values, so a drag
 * never re-renders React. The finished stroke is posted to JS once on release.
 *
 * Touch points come from Gesture Handler, which reports them relative to this
 * view even when the finger strays outside it — off-image points break the
 * stroke instead of being misread as a position near the top (the old
 * responder bug on Android).
 *
 * Drawing (inside one transformed group, in image-pixel space):
 *   backdrop → layer[ photo, mask (dstOut), strokes ] — so erased pixels show
 *   the real backdrop, exactly like the exported cut-out.
 */
export function EditorCanvas({
  width,
  height,
  layout,
  imageWidth,
  imageHeight,
  photo,
  mask,
  tool,
  brushSize,
  showEdits,
  backdrop,
  interactive,
  resetZoomKey,
  onStroke,
  onWandTap,
  onZoomedChange,
}: EditorCanvasProps) {
  const zoom = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const pinchStart = useSharedValue({ zoom: 1, panX: 0, panY: 0, focalX: 0, focalY: 0 });

  // Live stroke (UI thread) + strokes awaiting their mask commit on JS. The
  // pending paths keep the erased area visible until the new mask image lands,
  // so released strokes never flicker back.
  // Skia paths are immutable: each is grown with a builder and re-snapshotted.
  const liveBuilder = useSharedValue(Skia.PathBuilder.Make());
  const eraseBuilder = useSharedValue(Skia.PathBuilder.Make());
  const restoreBuilder = useSharedValue(Skia.PathBuilder.Make());
  const livePath = useSharedValue(Skia.Path.Make());
  const pendingErase = useSharedValue(Skia.Path.Make());
  const pendingRestore = useSharedValue(Skia.Path.Make());
  const points = useSharedValue<number[]>([]);
  const penDown = useSharedValue(false);
  const segmentOpen = useSharedValue(false);
  const strokeCancelled = useSharedValue(false);
  const pinching = useSharedValue(false);
  const cursor = useSharedValue({ x: 0, y: 0, visible: false });

  const brushing = tool === "erase" || tool === "restore";
  const zoomEnabled = tool !== "crop";

  // A freshly committed mask already contains the pending strokes.
  useEffect(() => {
    eraseBuilder.get().reset();
    restoreBuilder.get().reset();
    pendingErase.set(Skia.Path.Make());
    pendingRestore.set(Skia.Path.Make());
  }, [mask, eraseBuilder, restoreBuilder, pendingErase, pendingRestore]);

  useEffect(() => {
    zoom.set(withTiming(1));
    panX.set(withTiming(0));
    panY.set(withTiming(0));
    onZoomedChange(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on explicit reset / tool switch to crop
  }, [resetZoomKey, zoomEnabled]);

  const checker = useMemo(() => makeChecker(), []);

  const gesture = useMemo(() => {
    const { x: lx, y: ly, scale: ls } = layout;
    const radius = brushSize;
    const mode: "erase" | "restore" = tool === "restore" ? "restore" : "erase";

    /** Canvas point → image pixels (accounts for pinch zoom). */
    const toImage = (cx: number, cy: number) => {
      "worklet";
      const ix = ((cx - panX.get()) / zoom.get() - lx) / ls;
      const iy = ((cy - panY.get()) / zoom.get() - ly) / ls;
      return { x: ix, y: iy };
    };
    const inside = (p: { x: number; y: number }) => {
      "worklet";
      return p.x >= 0 && p.y >= 0 && p.x <= imageWidth - 1 && p.y <= imageHeight - 1;
    };
    const addPoint = (cx: number, cy: number) => {
      "worklet";
      cursor.set({ x: cx, y: cy, visible: true });
      const p = toImage(cx, cy);
      if (!inside(p)) {
        if (segmentOpen.get()) {
          segmentOpen.set(false);
          points.get().push(Number.NaN, Number.NaN);
        }
        return;
      }
      points.get().push(p.x, p.y);
      const builder = liveBuilder.get();
      if (segmentOpen.get()) builder.lineTo(p.x, p.y);
      else builder.moveTo(p.x, p.y).lineTo(p.x + 0.01, p.y);
      livePath.set(builder.build());
      segmentOpen.set(true);
    };
    const cancelStroke = () => {
      "worklet";
      penDown.set(false);
      strokeCancelled.set(true);
      points.set([]);
      liveBuilder.get().reset();
      livePath.set(Skia.Path.Make());
      cursor.set({ x: 0, y: 0, visible: false });
    };

    const paint = Gesture.Pan()
      .enabled(interactive && brushing)
      .minDistance(0)
      .maxPointers(1)
      .onStart((event) => {
        "worklet";
        if (pinching.get()) return;
        penDown.set(true);
        strokeCancelled.set(false);
        segmentOpen.set(false);
        points.set([]);
        liveBuilder.get().reset();
        livePath.set(Skia.Path.Make());
        addPoint(event.x, event.y);
      })
      .onUpdate((event) => {
        "worklet";
        if (!penDown.get() || strokeCancelled.get()) return;
        if (event.numberOfPointers > 1) {
          cancelStroke();
          return;
        }
        addPoint(event.x, event.y);
      })
      .onFinalize(() => {
        "worklet";
        cursor.set({ x: 0, y: 0, visible: false });
        if (!penDown.get() || strokeCancelled.get()) {
          penDown.set(false);
          return;
        }
        penDown.set(false);
        const buffer = points.get().slice();
        points.set([]);
        const finished = livePath.get();
        const builder = mode === "erase" ? eraseBuilder.get() : restoreBuilder.get();
        builder.addPath(finished);
        if (mode === "erase") pendingErase.set(builder.build());
        else pendingRestore.set(builder.build());
        liveBuilder.get().reset();
        livePath.set(Skia.Path.Make());
        if (buffer.length > 0) scheduleOnRN(onStroke, buffer, radius, mode);
      });

    const wand = Gesture.Tap()
      .enabled(interactive && tool === "wand")
      .maxDistance(12)
      .onEnd((event, success) => {
        "worklet";
        if (!success) return;
        const p = toImage(event.x, event.y);
        if (!inside(p)) return;
        scheduleOnRN(onWandTap, { x: Math.round(p.x), y: Math.round(p.y) });
      });

    const pinch = Gesture.Pinch()
      .enabled(interactive && zoomEnabled)
      .onStart((event) => {
        "worklet";
        pinching.set(true);
        // A second finger means "zoom", not "paint": drop the half-drawn stroke.
        if (penDown.get()) cancelStroke();
        pinchStart.set({
          zoom: zoom.get(),
          panX: panX.get(),
          panY: panY.get(),
          focalX: event.focalX,
          focalY: event.focalY,
        });
      })
      .onUpdate((event) => {
        "worklet";
        const start = pinchStart.get();
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, start.zoom * event.scale));
        // Keep the content under the fingers fixed; moving the focal point pans.
        const contentX = (start.focalX - start.panX) / start.zoom;
        const contentY = (start.focalY - start.panY) / start.zoom;
        zoom.set(next);
        panX.set(clampPan(event.focalX - contentX * next, width, next));
        panY.set(clampPan(event.focalY - contentY * next, height, next));
      })
      .onFinalize(() => {
        "worklet";
        pinching.set(false);
        if (zoom.get() < 1.02) {
          zoom.set(withTiming(1));
          panX.set(withTiming(0));
          panY.set(withTiming(0));
        }
        scheduleOnRN(onZoomedChange, zoom.get() >= 1.02);
      });

    return Gesture.Simultaneous(paint, wand, pinch);
  }, [
    layout,
    brushSize,
    tool,
    brushing,
    interactive,
    zoomEnabled,
    imageWidth,
    imageHeight,
    width,
    height,
    onStroke,
    onWandTap,
    onZoomedChange,
    zoom,
    panX,
    panY,
    pinchStart,
    liveBuilder,
    eraseBuilder,
    restoreBuilder,
    livePath,
    pendingErase,
    pendingRestore,
    points,
    penDown,
    segmentOpen,
    strokeCancelled,
    pinching,
    cursor,
  ]);

  const zoomTransform = useDerivedValue(() => [
    { translateX: panX.get() },
    { translateY: panY.get() },
    { scale: zoom.get() },
  ]);
  const imageTransform = useMemo(
    () => [{ translateX: layout.x }, { translateY: layout.y }, { scale: layout.scale }],
    [layout],
  );
  const cursorX = useDerivedValue(() => cursor.get().x);
  const cursorY = useDerivedValue(() => cursor.get().y);
  const cursorRadius = useDerivedValue(() =>
    cursor.get().visible ? brushSize * layout.scale * zoom.get() : 0,
  );

  const strokeWidth = brushSize * 2;
  const liveIsRestore = tool === "restore";
  const imageRect = { x: 0, y: 0, width: imageWidth, height: imageHeight };

  return (
    <GestureDetector gesture={gesture}>
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} collapsable={false}>
        <Canvas style={{ width, height }}>
          <Group transform={zoomTransform}>
            <Group transform={imageTransform}>
              <Backdrop kind={backdrop} rect={imageRect} checker={checker} scale={layout.scale} />
              <Group layer>
                <Image image={photo} {...imageRect} fit="fill" />
                {showEdits && mask ? (
                  <Image image={mask} {...imageRect} fit="fill" blendMode="dstOut" />
                ) : null}
                {showEdits ? (
                  <>
                    <StrokePath path={pendingErase} width={strokeWidth} blendMode="dstOut" />
                    <RestoreStroke path={pendingRestore} width={strokeWidth} photo={photo} rect={imageRect} />
                    {liveIsRestore ? (
                      <RestoreStroke path={livePath} width={strokeWidth} photo={photo} rect={imageRect} />
                    ) : (
                      <StrokePath path={livePath} width={strokeWidth} blendMode="dstOut" />
                    )}
                  </>
                ) : null}
              </Group>
            </Group>
          </Group>
          {brushing ? (
            <>
              <Circle
                cx={cursorX}
                cy={cursorY}
                r={cursorRadius}
                style="stroke"
                strokeWidth={3}
                color={EDITOR_COLORS.cursorOuter}
                opacity={0.45}
              />
              <Circle
                cx={cursorX}
                cy={cursorY}
                r={cursorRadius}
                style="stroke"
                strokeWidth={1.5}
                color={EDITOR_COLORS.cursorInner}
              />
            </>
          ) : null}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

type PathValue = ReturnType<typeof useSharedValue<ReturnType<typeof Skia.Path.Make>>>;

function StrokePath({
  path,
  width,
  blendMode,
}: {
  path: PathValue;
  width: number;
  blendMode: "dstOut";
}) {
  return (
    <Path
      path={path}
      style="stroke"
      strokeWidth={width}
      strokeCap="round"
      strokeJoin="round"
      color="black"
      blendMode={blendMode}
    />
  );
}

/** Paints the original photo back inside the stroke (restore preview). */
function RestoreStroke({
  path,
  width,
  photo,
  rect,
}: {
  path: PathValue;
  width: number;
  photo: SkImage;
  rect: { x: number; y: number; width: number; height: number };
}) {
  return (
    <Group layer>
      <Path
        path={path}
        style="stroke"
        strokeWidth={width}
        strokeCap="round"
        strokeJoin="round"
        color="black"
      />
      <Image image={photo} {...rect} fit="fill" blendMode="srcIn" />
    </Group>
  );
}

function Backdrop({
  kind,
  rect,
  checker,
  scale,
}: {
  kind: EditorBackdrop;
  rect: { x: number; y: number; width: number; height: number };
  checker: SkImage | null;
  scale: number;
}) {
  if (kind === "checker" && checker) {
    // Cells are sized in screen points, so undo the image→screen scale.
    const cell = CHECKER_CELL / Math.max(scale, 0.0001);
    return (
      <Rect {...rect}>
        <ImageShader
          image={checker}
          tx="repeat"
          ty="repeat"
          fit="none"
          sampling={{ filter: FilterMode.Nearest }}
          transform={[{ scale: cell }]}
        />
      </Rect>
    );
  }
  return (
    <Rect
      {...rect}
      color={kind === "dark" ? EDITOR_COLORS.backdropDark : EDITOR_COLORS.backdropLight}
    />
  );
}

/** 2×2 checker tile; scaled up and repeated by the shader. */
function makeChecker(): SkImage | null {
  const light = hexToRgb(EDITOR_COLORS.checkerLight);
  const dark = hexToRgb(EDITOR_COLORS.checkerDark);
  const bytes = new Uint8Array([
    ...light, 255, ...dark, 255,
    ...dark, 255, ...light, 255,
  ]);
  return Skia.Image.MakeImage(
    { width: 2, height: 2, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul },
    Skia.Data.fromBytes(bytes),
    8,
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

/** Keeps a zoomed canvas covering the viewport (no empty gutters). */
function clampPan(value: number, size: number, zoom: number): number {
  "worklet";
  const min = size - size * zoom;
  return Math.min(0, Math.max(min, value));
}
