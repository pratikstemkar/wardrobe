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
import { Eye, Layers, Minimize2, Minus, Plus, Redo2, RotateCcw, Undo2 } from "lucide-react-native";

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
import { EDITOR_COLORS, useTheme, type EditorBackdrop } from "@/theme";
import { Button, Screen, SegmentedControl, Text } from "@/ui";

import { BrushSizeSlider } from "./brush-size-slider";
import { EditorCanvas } from "./editor-canvas";
import {
  MAX_BRUSH,
  MIN_BRUSH,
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
  { value: "erase", label: "Erase" },
  { value: "restore", label: "Restore" },
  { value: "wand", label: "Wand" },
  { value: "crop", label: "Crop" },
];

const WAND_OPTIONS: readonly { value: WandMode; label: string }[] = [
  { value: "keep", label: "Keep tapped" },
  { value: "remove", label: "Remove tapped" },
];

const BACKDROPS: readonly EditorBackdrop[] = ["checker", "light", "dark"];
const BACKDROP_LABEL: Record<EditorBackdrop, string> = {
  checker: "checkerboard",
  light: "white",
  dark: "dark",
};

const CORNERS: readonly CropHandle[] = ["nw", "ne", "sw", "se"];
const HANDLE = 44;

/**
 * Full-screen crop + manual background-removal editor (docs/IMAGE_EDITOR.md).
 * The photo, mask and live strokes are drawn by a Skia canvas (`EditorCanvas`)
 * whose gestures run on the UI thread; the crop handles sit on top as plain
 * views.
 */
export function ImageEditor({ source, onDone, onSkip, onDiscard }: ImageEditorProps) {
  const { colors } = useTheme();
  const editor = useImageEditor(source);
  const { dimensions, photo, maskImage, crop, tool, status, ready, busy, wandMode } = editor;

  const [container, setContainer] = useState({ width: 0, height: 0 });
  const [cropZoom, setCropZoom] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [backdrop, setBackdrop] = useState<EditorBackdrop>("checker");
  const [zoomed, setZoomed] = useState(false);
  const [resetZoomKey, setResetZoomKey] = useState(0);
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
  const layout = cropZoom && tool === "crop" ? (zoomLayout ?? fitLayout) : fitLayout;

  const cropDragRef = useRef<{ x: number; y: number; rect: CropRect } | null>(null);

  const changeTool = useCallback(
    (next: EditorTool) => {
      editor.setTool(next);
      if (next !== "crop") setCropZoom(false);
    },
    [editor],
  );

  const handleDone = useCallback(async () => {
    const result = await editor.finish();
    if (result) onDone(result);
  }, [editor, onDone]);

  const { commitStroke, wandAt } = editor;
  const onStroke = useCallback(
    (buffer: number[], radius: number, mode: "erase" | "restore") =>
      commitStroke(buffer, radius, mode),
    [commitStroke],
  );
  const onWandTap = useCallback((point: Point) => wandAt(point), [wandAt]);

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

  const cropRect = layout ? imageRectToView(crop, layout) : null;
  const brushing = tool === "erase" || tool === "restore";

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
    tool === "erase"
      ? "Paint over the background to erase it · pinch to zoom"
      : tool === "restore"
        ? "Paint to bring back erased parts · pinch to zoom"
        : tool === "wand"
          ? wandMode === "keep"
            ? "Tap the item you want to keep"
            : "Tap a background area to remove"
          : cropZoom
            ? "Drag the edges to adjust the crop"
            : "Drag the corners to crop";

  const cycleBackdrop = () =>
    setBackdrop((current) => BACKDROPS[(BACKDROPS.indexOf(current) + 1) % BACKDROPS.length]);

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

        <View
          testID="editor-viewport"
          className="flex-1 items-center justify-center"
          onLayout={onLayout}
        >
          {layout ? (
            <>
              <View style={[StyleSheet.absoluteFill, { overflow: "hidden", borderRadius: 12 }]}>
                {photo && container.width > 0 ? (
                  <EditorCanvas
                    width={container.width}
                    height={container.height}
                    layout={layout}
                    imageWidth={dimensions.width}
                    imageHeight={dimensions.height}
                    photo={photo}
                    mask={maskImage}
                    tool={tool}
                    brushSize={editor.brushSize}
                    showEdits={!comparing}
                    backdrop={backdrop}
                    interactive={ready && !busy}
                    resetZoomKey={resetZoomKey}
                    onStroke={onStroke}
                    onWandTap={onWandTap}
                    onZoomedChange={setZoomed}
                  />
                ) : (
                  // Shown from the picker dimensions while the pixels decode.
                  <View
                    style={{
                      position: "absolute",
                      left: layout.x,
                      top: layout.y,
                      width: layout.width,
                      height: layout.height,
                    }}
                  >
                    <Image source={{ uri: source.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
                  </View>
                )}
              </View>

              {ready && tool === "crop" && cropRect ? (
                <CropOverlay
                  width={container.width}
                  height={container.height}
                  rect={cropRect}
                  color={colors.primary}
                  crop={crop}
                  zoomed={cropZoom}
                  onBegin={beginCropDrag}
                  onMove={moveCropDrag}
                />
              ) : null}

              {ready && tool !== "crop" ? (
                <View className="absolute right-2 top-2 gap-2">
                  <OverlayButton
                    label="Hold to compare with the original"
                    onPressIn={() => setComparing(true)}
                    onPressOut={() => setComparing(false)}
                  >
                    <Eye size={18} color={colors.foreground} />
                  </OverlayButton>
                  <OverlayButton
                    label={`Backdrop: ${BACKDROP_LABEL[backdrop]}. Tap to change`}
                    onPress={cycleBackdrop}
                  >
                    <Layers size={18} color={colors.foreground} />
                  </OverlayButton>
                  {zoomed ? (
                    <OverlayButton
                      label="Reset zoom"
                      onPress={() => setResetZoomKey((key) => key + 1)}
                    >
                      <Minimize2 size={18} color={colors.foreground} />
                    </OverlayButton>
                  ) : null}
                </View>
              ) : null}

              {comparing ? (
                <View className="absolute left-2 top-2 rounded-full bg-card px-3 py-1">
                  <Text variant="caption">Original</Text>
                </View>
              ) : null}

              {(busy || status === "saving") && (
                <View
                  style={[StyleSheet.absoluteFill, { backgroundColor: EDITOR_COLORS.scrim }]}
                  className="items-center justify-center"
                >
                  <ActivityIndicator color={EDITOR_COLORS.handleOutline} />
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

        {brushing ? (
          <BrushSizeSlider
            value={editor.brushSize}
            min={MIN_BRUSH}
            max={MAX_BRUSH}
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
              variant={cropZoom ? "primary" : "outline"}
              className="flex-1"
              label={cropZoom ? "Fit image" : "Zoom to crop"}
              onPress={() => setCropZoom((value) => !value)}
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
            disabled={!editor.hasEdits}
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

function OverlayButton({
  label,
  children,
  onPress,
  onPressIn,
  onPressOut,
}: {
  label: string;
  children: React.ReactNode;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={6}
      className="h-10 w-10 items-center justify-center rounded-full border border-border bg-card active:opacity-70"
    >
      {children}
    </Pressable>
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
  const dim = { backgroundColor: EDITOR_COLORS.cropDim } as const;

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
                borderColor: EDITOR_COLORS.handleOutline,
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
