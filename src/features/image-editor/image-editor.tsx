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

/**
 * Full-screen crop + manual background-removal editor (docs/IMAGE_EDITOR.md).
 * Gestures use React Native's raw responder props; the removed-background
 * preview is a checkerboard overlay image produced by the imaging core.
 */
export function ImageEditor({ source, onDone, onSkip, onDiscard }: ImageEditorProps) {
  const { colors } = useTheme();
  const editor = useImageEditor(source);
  const { dimensions, overlayUri, crop, tool, status } = editor;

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

  // Start of a crop drag (kept between grant and moves).
  const cropDragRef = useRef<{ x: number; y: number; rect: CropRect } | null>(null);

  const handleDone = useCallback(async () => {
    const result = await editor.finish();
    if (result) onDone(result);
  }, [editor, onDone]);

  if (status === "loading") {
    return (
      <Screen scroll={false}>
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={colors.primary} />
          <Text className="text-muted-foreground">Loading photo…</Text>
        </View>
      </Screen>
    );
  }

  if (!dimensions) {
    return (
      <Screen scroll={false}>
        <View className="flex-1 justify-center gap-4">
          <Text variant="title">Edit photo</Text>
          <Text className="text-destructive">{editor.error ?? "This photo could not be loaded."}</Text>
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

  const viewRect = layout ? imageRectToView(crop, layout) : null;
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
        <Text variant="caption">
          {tool === "brush"
            ? "Paint over the background"
            : tool === "wand"
              ? "Tap the background"
              : "Drag the corners to crop"}
        </Text>

        <View
          className="flex-1 overflow-hidden rounded-lg border border-border bg-muted"
          onLayout={onLayout}
        >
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
              <Image
                source={{ uri: source.uri }}
                style={{ width: "100%", height: "100%" }}
                contentFit="fill"
              />
              {overlayUri ? (
                <Image
                  source={{ uri: overlayUri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="fill"
                  cachePolicy="none"
                />
              ) : null}

              {tool === "crop" && viewRect ? (
                <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
                  <View
                    style={{
                      position: "absolute",
                      left: viewRect.x,
                      top: viewRect.y,
                      width: viewRect.width,
                      height: viewRect.height,
                      borderWidth: 2,
                      borderColor: colors.primary,
                      backgroundColor: `${colors.primary}1A`,
                    }}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(event) => beginCropDrag(event, crop)}
                    onResponderMove={(event) => moveCropDrag(event, "move")}
                  />
                  {CORNERS.map((corner) => {
                    const cx =
                      corner === "nw" || corner === "sw"
                        ? viewRect.x
                        : viewRect.x + viewRect.width;
                    const cy =
                      corner === "nw" || corner === "ne"
                        ? viewRect.y
                        : viewRect.y + viewRect.height;
                    return (
                      <View
                        key={corner}
                        style={{
                          position: "absolute",
                          left: cx - 18,
                          top: cy - 18,
                          width: 36,
                          height: 36,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        onStartShouldSetResponder={() => true}
                        onMoveShouldSetResponder={() => true}
                        onResponderGrant={(event) => beginCropDrag(event, crop)}
                        onResponderMove={(event) => moveCropDrag(event, corner)}
                      >
                        <View
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 9,
                            borderWidth: 2,
                            borderColor: colors.background,
                            backgroundColor: colors.primary,
                          }}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {tool === "brush" ? (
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
              {tool === "wand" ? (
                <View
                  style={StyleSheet.absoluteFill}
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={(event) => editor.wandAt(toImage(event))}
                />
              ) : null}
            </View>
          ) : null}
        </View>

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
            disabled={!editor.hasRemovals}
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
            disabled={status === "saving"}
            onPress={() => void handleDone()}
          />
        </View>
      </View>
    </Screen>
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
