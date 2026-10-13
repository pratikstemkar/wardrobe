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
import Svg, { Polyline } from "react-native-svg";

import {
  containRect,
  imageRectToView,
  mapTouchToImage,
  resizeCropRect,
  type ContainLayout,
  type CropHandle,
  type CropRect,
} from "@/files/imaging";
import { useTheme } from "@/theme";
import { Button, Screen, SegmentedControl, Text } from "@/ui";

import {
  useImageEditor,
  type EditedImage,
  type EditorTool,
  type ImageEditorSource,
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

const CORNERS: readonly CropHandle[] = ["nw", "ne", "sw", "se"];
const HANDLE = 44;
const LIVE_STROKE_COLOR = "#e6e6e6";

/**
 * Full-screen crop + manual background-removal editor (docs/IMAGE_EDITOR.md).
 * Gestures use React Native's raw responder props; the removed-background
 * preview is a checkerboard overlay image produced by the imaging core, and the
 * in-progress brush drag is drawn live with `react-native-svg`.
 */
export function ImageEditor({ source, onDone, onSkip, onDiscard }: ImageEditorProps) {
  const { colors } = useTheme();
  const editor = useImageEditor(source);
  const { dimensions, previewUri, liveStroke, crop, tool, status, ready, busy } = editor;

  const [container, setContainer] = useState({ width: 0, height: 0 });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainer({ width, height });
  };

  const layout = useMemo<ContainLayout | null>(
    () =>
      dimensions
        ? containRect(dimensions.width, dimensions.height, container.width, container.height)
        : null,
    [dimensions, container],
  );

  const cropDragRef = useRef<{ x: number; y: number; rect: CropRect } | null>(null);

  const handleDone = useCallback(async () => {
    const result = await editor.finish();
    if (result) onDone(result);
  }, [editor, onDone]);

  if (!dimensions && status === "loading") {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={colors.primary} />
          <Text className="text-muted-foreground">Preparing photo…</Text>
        </View>
      </Screen>
    );
  }

  if (!dimensions) {
    return (
      <Screen scroll={false}>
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

  const viewRect = layout
    ? imageRectToView(crop, { ...layout, x: 0, y: 0 })
    : null;
  const scale = layout?.scale ?? 1;

  const toImage = (event: GestureResponderEvent) =>
    layout
      ? mapTouchToImage(
          { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY },
          { ...layout, x: 0, y: 0 },
          dimensions.width,
          dimensions.height,
        )
      : { x: 0, y: 0 };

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

  const hint =
    tool === "brush"
      ? "Paint over the background to erase it"
      : tool === "wand"
        ? "Tap a background area to remove it"
        : "Drag the corners to crop";

  return (
    <Screen scroll={false} contentContainerClassName="py-2">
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
            <View
              style={{
                position: "absolute",
                left: layout.x,
                top: layout.y,
                width: layout.width,
                height: layout.height,
              }}
            >
              <View style={{ flex: 1, overflow: "hidden", borderRadius: 12 }}>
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
              </View>

              {liveStroke && liveStroke.points.length > 0 ? (
                <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Polyline
                    points={liveStroke.points
                      .map((point) => `${point.x * scale},${point.y * scale}`)
                      .join(" ")}
                    fill="none"
                    stroke={LIVE_STROKE_COLOR}
                    strokeOpacity={0.9}
                    strokeWidth={liveStroke.radius * 2 * scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              ) : null}

              {ready && tool === "crop" && viewRect ? (
                <CropOverlay
                  layout={layout}
                  rect={viewRect}
                  color={colors.primary}
                  onBegin={beginCropDrag}
                  onMove={moveCropDrag}
                  crop={crop}
                />
              ) : null}

              {ready && tool === "brush" ? (
                <View
                  style={StyleSheet.absoluteFill}
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderGrant={(event) => editor.beginStroke(toImage(event))}
                  onResponderMove={(event) => editor.extendStroke(toImage(event))}
                  onResponderRelease={() => editor.endStroke()}
                  onResponderTerminate={() => editor.endStroke()}
                />
              ) : null}
              {ready && tool === "wand" ? (
                <View
                  style={StyleSheet.absoluteFill}
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={(event) => editor.wandAt(toImage(event))}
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
            </View>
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

        <SegmentedControl options={TOOL_OPTIONS} value={tool} onChange={editor.setTool} />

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
          <Stepper
            label="Tolerance"
            value={editor.tolerance}
            step={5}
            min={0}
            max={160}
            onChange={editor.setTolerance}
          />
        ) : null}
        {tool === "crop" ? (
          <Button
            variant="outline"
            block
            label="Trim to content"
            onPress={editor.autoTrim}
          />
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
  layout,
  rect,
  color,
  crop,
  onBegin,
  onMove,
}: {
  layout: ContainLayout;
  rect: CropRect;
  color: string;
  crop: CropRect;
  onBegin: (event: GestureResponderEvent, rect: CropRect) => void;
  onMove: (event: GestureResponderEvent, handle: CropHandle) => void;
}) {
  const width = layout.width;
  const height = layout.height;
  const right = Math.max(0, width - (rect.x + rect.width));
  const bottom = Math.max(0, height - (rect.y + rect.height));

  const dim = { backgroundColor: "rgba(0,0,0,0.45)" } as const;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View style={[dim, { position: "absolute", left: 0, top: 0, width, height: rect.y }]} />
      <View
        style={[dim, { position: "absolute", left: 0, top: rect.y + rect.height, width, height: bottom }]}
      />
      <View style={[dim, { position: "absolute", left: 0, top: rect.y, width: rect.x, height: rect.height }]} />
      <View
        style={[
          dim,
          { position: "absolute", left: rect.x + rect.width, top: rect.y, width: right, height: rect.height },
        ]}
      />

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
