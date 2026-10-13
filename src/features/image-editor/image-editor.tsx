import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import { Image } from "expo-image";
import { Minus, Plus, Redo2, RotateCcw, Undo2 } from "lucide-react-native";
import Svg, { Path } from "react-native-svg";

import {
  containRect,
  cropZoomLayout,
  imageRectToView,
  resizeCropRect,
  type ContainLayout,
  type CropHandle,
  type CropRect,
  type Point,
} from "@/files/imaging";
import { useTheme } from "@/theme";
import { Button, Screen, SegmentedControl, Text } from "@/ui";

import {
  useImageEditor,
  type EditedImage,
  type EditorTool,
  type ImageEditorSource,
  type WandMode,
} from "./use-image-editor";

export interface ImageEditorProps {
  source: ImageEditorSource;
  /** Called with the processed image (PNG when transparent). */
  onDone: (image: EditedImage) => void;
  /** Keep the original pick, applying no edits. */
  onSkip: () => void;
  /** Abandon the pick entirely (no image is used). */
  onDiscard?: () => void;
}

const TOOL_OPTIONS: readonly { value: EditorTool; label: string }[] = [
  { value: "brush", label: "Erase" },
  { value: "wand", label: "Wand" },
  { value: "crop", label: "Crop" },
];

const WAND_OPTIONS: readonly { value: WandMode; label: string }[] = [
  { value: "keep", label: "Keep tapped" },
  { value: "remove", label: "Remove tapped" },
];

const CORNERS: readonly CropHandle[] = ["nw", "ne", "sw", "se"];
const HANDLE = 44;
const LIVE_STROKE_COLOR = "#e6e6e6";

/**
 * Full-screen crop + manual background-removal editor (docs/IMAGE_EDITOR.md).
 * Gestures use React Native's raw responder props; committed removals are shown
 * with a checkerboard overlay image, the in-progress brush drag is drawn live
 * with `react-native-svg`, and the crop tool can zoom to fill the viewport.
 */
export function ImageEditor({ source, onDone, onSkip, onDiscard }: ImageEditorProps) {
  const { colors } = useTheme();
  const editor = useImageEditor(source);
  const { dimensions, previewUri, liveStroke, crop, tool, status, ready, busy, wandMode } = editor;

  const [container, setContainer] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(false);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainer({ width, height });
  };

  const fitLayout = useMemo<ContainLayout | null>(
    () =>
      dimensions
        ? containRect(dimensions.width, dimensions.height, container.width, container.height)
        : null,
    [dimensions, container],
  );
  const zoomLayout = useMemo<ContainLayout | null>(
    () =>
      dimensions && crop.width > 0
        ? cropZoomLayout(crop, dimensions.width, dimensions.height, container.width, container.height)
        : null,
    [dimensions, crop, container],
  );
  const layout = zoom && tool === "crop" ? (zoomLayout ?? fitLayout) : fitLayout;

  const cropDragRef = useRef<{ x: number; y: number; rect: CropRect } | null>(null);

  const changeTool = useCallback(
    (next: EditorTool) => {
      editor.setTool(next);
      if (next !== "crop") setZoom(false);
    },
    [editor],
  );

  const handleDone = useCallback(async () => {
    const result = await editor.finish();
    if (result) onDone(result);
  }, [editor, onDone]);

  if (!dimensions && status === "loading") {
    return (
      <Screen scroll={false} bottomSpace="safe-area">
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={colors.primary} />
          <Text className="text-muted-foreground">Preparing photo…</Text>
        </View>
      </Screen>
    );
  }

  if (!dimensions) {
    return (
      <Screen scroll={false} bottomSpace="safe-area">
        <View className="flex-1 justify-center gap-4">
          <Text variant="title">Edit photo</Text>
          <Text className="text-destructive">
            {editor.error ?? "This photo could not be loaded."}
          </Text>
          <View className="flex-row gap-3">
            {onDiscard ? (
              <Button variant="ghost" className="flex-1" label="Discard" onPress={onDiscard} />
            ) : null}
            <Button variant="outline" className="flex-1" label="Use original" onPress={onSkip} />
          </View>
        </View>
      </Screen>
    );
  }

  const scale = layout?.scale ?? 1;
  const cropRect = layout ? imageRectToView(crop, layout) : null;

  /** Touch (relative to the image) → image pixels, or `null` when outside. */
  const toImage = (event: GestureResponderEvent): Point | null => {
    if (!layout) return null;
    const x = event.nativeEvent.locationX / layout.scale;
    const y = event.nativeEvent.locationY / layout.scale;
    if (x < 0 || y < 0 || x > dimensions.width - 1 || y > dimensions.height - 1) return null;
    return { x: Math.round(x), y: Math.round(y) };
  };

  const beginCropDrag = (event: GestureResponderEvent, rect: CropRect) => {
    cropDragRef.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, rect };
  };

  const moveCropDrag = (event: GestureResponderEvent, handle: CropHandle) => {
    const start = cropDragRef.current;
    if (!start || !layout) return;
    editor.setCrop(
      resizeCropRect(
        start.rect,
        handle,
        (event.nativeEvent.pageX - start.x) / layout.scale,
        (event.nativeEvent.pageY - start.y) / layout.scale,
        dimensions.width,
        dimensions.height,
      ),
    );
  };

  const strokePath = liveStroke
    ? liveStroke.segments
        .filter((segment) => segment.length > 0)
        .map((segment) => `M ${segment.map((p) => `${p.x * scale},${p.y * scale}`).join(" L ")}`)
        .join(" ")
    : "";

  const hint =
    tool === "brush"
      ? "Paint over the background to erase it"
      : tool === "wand"
        ? wandMode === "keep"
          ? "Tap the item you want to keep"
          : "Tap a background area to remove"
        : zoom
          ? "Drag the edges to adjust the crop"
          : "Drag the corners to crop";

  return (
    <Screen scroll={false} bottomSpace="safe-area" contentContainerClassName="py-2">
      <View className="flex-1 gap-3">
        <View className="flex-row items-center justify-between">
          <Text variant="heading">Edit photo</Text>
          {onDiscard ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Discard photo"
              onPress={onDiscard}
              className="px-2 py-1 active:opacity-70"
            >
              <Text variant="label" className="text-destructive">
                Discard
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Text variant="caption">{hint}</Text>

        <View className="flex-1 items-center justify-center" onLayout={onLayout}>
          {layout ? (
            <>
              {/* Clipped image layer (handles live above it so they are never cut off). */}
              <View
                style={[StyleSheet.absoluteFill, { overflow: "hidden", borderRadius: 12 }]}
              >
                <View
                  style={{
                    position: "absolute",
                    left: layout.x,
                    top: layout.y,
                    width: layout.width,
                    height: layout.height,
                  }}
                >
                  <Image
                    source={{ uri: source.uri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="fill"
                  />
                  {previewUri ? (
                    <Image
                      source={{ uri: previewUri }}
                      style={StyleSheet.absoluteFill}
                      contentFit="fill"
                      cachePolicy="none"
                    />
                  ) : null}

                  {strokePath ? (
                    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Path
                        d={strokePath}
                        fill="none"
                        stroke={LIVE_STROKE_COLOR}
                        strokeOpacity={0.9}
                        strokeWidth={(liveStroke?.radius ?? 0) * 2 * scale}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  ) : null}

                  {ready && tool === "brush" ? (
                    <View
                      style={StyleSheet.absoluteFill}
                      onStartShouldSetResponder={() => true}
                      onMoveShouldSetResponder={() => true}
                      onResponderGrant={(event) => {
                        const point = toImage(event);
                        if (point) editor.beginStroke(point);
                      }}
                      onResponderMove={(event) => editor.extendStroke(toImage(event))}
                      onResponderRelease={() => editor.endStroke()}
                      onResponderTerminate={() => editor.endStroke()}
                    />
                  ) : null}
                  {ready && tool === "wand" ? (
                    <View
                      style={StyleSheet.absoluteFill}
                      onStartShouldSetResponder={() => true}
                      onResponderGrant={(event) => {
                        const point = toImage(event);
                        if (point) editor.wandAt(point);
                      }}
                    />
                  ) : null}
                </View>
              </View>

              {ready && tool === "crop" && cropRect ? (
                <CropOverlay
                  width={container.width}
                  height={container.height}
                  rect={cropRect}
                  color={colors.primary}
                  crop={crop}
                  zoomed={zoom}
                  onBegin={beginCropDrag}
                  onMove={moveCropDrag}
                />
              ) : null}

              {(busy || status === "saving") && (
                <View
                  style={StyleSheet.absoluteFill}
                  className="items-center justify-center bg-black/35"
                >
                  <ActivityIndicator color="#ffffff" />
                </View>
              )}
            </>
          ) : null}

          {!ready && status === "loading" ? (
            <View className="items-center gap-2">
              <ActivityIndicator color={colors.primary} />
              <Text variant="caption">Preparing photo…</Text>
            </View>
          ) : null}
        </View>

        {editor.notice ? (
          <Text variant="caption" className="text-center">
            {editor.notice}
          </Text>
        ) : null}

        <SegmentedControl options={TOOL_OPTIONS} value={tool} onChange={changeTool} />

        {tool === "brush" ? (
          <Stepper
            label="Brush size"
            value={editor.brushSize}
            step={4}
            min={6}
            max={120}
            onChange={editor.setBrushSize}
          />
        ) : null}
        {tool === "wand" ? (
          <>
            <SegmentedControl options={WAND_OPTIONS} value={wandMode} onChange={editor.setWandMode} />
            <Stepper
              label="Tolerance"
              value={editor.tolerance}
              step={5}
              min={0}
              max={160}
              onChange={editor.setTolerance}
            />
          </>
        ) : null}
        {tool === "crop" ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              label="Trim to content"
              onPress={editor.autoTrim}
            />
            <Button
              variant={zoom ? "primary" : "outline"}
              className="flex-1"
              label={zoom ? "Fit image" : "Zoom to crop"}
              onPress={() => setZoom((value) => !value)}
            />
          </View>
        ) : null}

        <View className="flex-row gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            label="Undo"
            icon={<Undo2 size={16} color={colors.foreground} />}
            disabled={!editor.canUndo}
            onPress={editor.undo}
          />
          <Button
            variant="secondary"
            className="flex-1"
            label="Redo"
            icon={<Redo2 size={16} color={colors.foreground} />}
            disabled={!editor.canRedo}
            onPress={editor.redo}
          />
          <Button
            variant="ghost"
            label="Reset"
            icon={<RotateCcw size={16} color={colors.foreground} />}
            disabled={!editor.hasRemovals && crop.width === dimensions.width}
            onPress={editor.resetEdits}
          />
        </View>

        {editor.error ? <Text className="text-destructive">{editor.error}</Text> : null}

        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" label="Skip" onPress={onSkip} />
          <Button
            className="flex-1"
            label="Use photo"
            loading={status === "saving"}
            disabled={status === "saving" || !ready}
            onPress={() => void handleDone()}
          />
        </View>
      </View>
    </Screen>
  );
}

function CropOverlay({
  width,
  height,
  rect,
  color,
  crop,
  zoomed,
  onBegin,
  onMove,
}: {
  width: number;
  height: number;
  rect: CropRect;
  color: string;
  crop: CropRect;
  zoomed: boolean;
  onBegin: (event: GestureResponderEvent, rect: CropRect) => void;
  onMove: (event: GestureResponderEvent, handle: CropHandle) => void;
}) {
  const right = Math.max(0, width - (rect.x + rect.width));
  const bottom = Math.max(0, height - (rect.y + rect.height));
  const dim = { backgroundColor: "rgba(0,0,0,0.45)" } as const;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {!zoomed ? (
        <>
          <View style={[dim, { position: "absolute", left: 0, top: 0, width, height: Math.max(0, rect.y) }]} />
          <View
            style={[
              dim,
              { position: "absolute", left: 0, top: rect.y + rect.height, width, height: bottom },
            ]}
          />
          <View
            style={[dim, { position: "absolute", left: 0, top: rect.y, width: Math.max(0, rect.x), height: rect.height }]}
          />
          <View
            style={[
              dim,
              { position: "absolute", left: rect.x + rect.width, top: rect.y, width: right, height: rect.height },
            ]}
          />
        </>
      ) : null}

      <View
        style={{
          position: "absolute",
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          borderWidth: 2,
          borderColor: color,
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => onBegin(event, crop)}
        onResponderMove={(event) => onMove(event, "move")}
      />

      {CORNERS.map((corner) => {
        const cx = corner === "nw" || corner === "sw" ? rect.x : rect.x + rect.width;
        const cy = corner === "nw" || corner === "ne" ? rect.y : rect.y + rect.height;
        return (
          <View
            key={corner}
            style={{
              position: "absolute",
              left: cx - HANDLE / 2,
              top: cy - HANDLE / 2,
              width: HANDLE,
              height: HANDLE,
              alignItems: "center",
              justifyContent: "center",
            }}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={(event) => onBegin(event, crop)}
            onResponderMove={(event) => onMove(event, corner)}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                borderWidth: 3,
                borderColor: "#ffffff",
                backgroundColor: color,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

function Stepper({
  label,
  value,
  step,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center justify-between rounded-md border border-border bg-muted px-4 py-2">
      <Text variant="label">{label}</Text>
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          disabled={value <= min}
          onPress={() => onChange(value - step)}
          className="h-8 w-8 items-center justify-center rounded-md bg-card active:opacity-70"
        >
          <Minus size={16} color={colors.foreground} />
        </Pressable>
        <Text variant="label" className="w-10 text-center">
          {value}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          disabled={value >= max}
          onPress={() => onChange(value + step)}
          className="h-8 w-8 items-center justify-center rounded-md bg-card active:opacity-70"
        >
          <Plus size={16} color={colors.foreground} />
        </Pressable>
      </View>
    </View>
  );
}
