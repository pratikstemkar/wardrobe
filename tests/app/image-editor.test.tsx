import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ImageEditor } from "@/features/image-editor/image-editor";

import { mockColors } from "./theme-mock";

jest.mock("@/theme", () => ({
  EDITOR_COLORS: jest.requireActual("@/theme/palettes").EDITOR_COLORS,
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
    colors: mockColors,
    vars: {},
    setPaletteId: jest.fn(),
  }),
}));

const mockStroke = { current: null as null | ((b: number[], r: number, m: "erase" | "restore") => void) };

// The Skia canvas needs native rendering; stand in a plain view that exposes
// its stroke callback so tests can drive edits through the real hook.
jest.mock("@/features/image-editor/editor-canvas", () => {
  const { View } = jest.requireActual("react-native");
  return {
    EditorCanvas: (props: { onStroke: typeof mockStroke.current; tool: string }) => {
      mockStroke.current = props.onStroke;
      return <View testID="editor-canvas" accessibilityLabel={`canvas-${props.tool}`} />;
    },
  };
});

jest.mock("@/files/expo-image-editor", () => ({
  EDITED_MAX_SIZE: 1080,
  loadForEditing: jest.fn(async () => {
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 3; i < data.length; i += 4) data[i] = 255; // opaque
    return {
      raster: { width: 4, height: 4, data },
      image: { width: () => 4, height: () => 4 },
      uri: "file:///cache/working.jpg",
    };
  }),
  maskToImage: jest.fn(() => ({ kind: "mask" })),
  saveEditedImage: jest.fn(async () => ({
    uri: "file:///cache/edited.png",
    width: 4,
    height: 4,
  })),
  saveCroppedImage: jest.fn(async () => ({
    uri: "file:///cache/cropped.jpg",
    width: 4,
    height: 2,
  })),
}));

const source = { uri: "file:///picked.jpg", width: 4, height: 4 };

const METRICS = {
  frame: { x: 0, y: 0, width: 320, height: 640 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function renderEditor(props: {
  onDone: (image: unknown) => void;
  onSkip: () => void;
  onDiscard?: () => void;
}) {
  return render(
    <GestureHandlerRootView>
      <SafeAreaProvider initialMetrics={METRICS}>
        <ImageEditor
          source={source}
          onDone={props.onDone as never}
          onSkip={props.onSkip}
          onDiscard={props.onDiscard}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>,
  );
}

/** Waits for the pixels, then gives the viewport a size so the canvas mounts. */
async function waitForEditor() {
  await waitFor(() => expect(screen.queryByText("Preparing photo…")).toBeNull());
  await fireEvent(screen.getByTestId("editor-viewport"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 300 } },
  });
}

describe("ImageEditor", () => {
  it("shows the tools once the photo loads and switches between them", async () => {
    await renderEditor({ onDone: jest.fn(), onSkip: jest.fn() });

    expect(await screen.findByText("Edit photo")).toBeTruthy();
    // The image is laid out immediately; the pixel buffer loads after.
    await waitForEditor();
    // Default tool is the eraser.
    expect(screen.getByText("Brush size")).toBeTruthy();
    expect(screen.getByLabelText("canvas-erase")).toBeTruthy();

    await fireEvent.press(screen.getByText("Restore"));
    expect(screen.getByLabelText("canvas-restore")).toBeTruthy();
    expect(screen.getByText("Brush size")).toBeTruthy();

    await fireEvent.press(screen.getByText("Wand"));
    expect(screen.getByText("Tolerance")).toBeTruthy();
    // Wand defaults to "keep the tapped area".
    expect(screen.getByText("Keep tapped")).toBeTruthy();

    await fireEvent.press(screen.getByText("Crop"));
    expect(screen.getByText("Trim to content")).toBeTruthy();
  });

  it("skips the edit and keeps the original pick", async () => {
    const onSkip = jest.fn();
    await renderEditor({ onDone: jest.fn(), onSkip });

    await fireEvent.press(await screen.findByText("Skip"));

    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("discards the photo entirely", async () => {
    const onDiscard = jest.fn();
    await renderEditor({ onDone: jest.fn(), onSkip: jest.fn(), onDiscard });

    await fireEvent.press(await screen.findByText("Discard"));

    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it("returns the working photo as a jpg when nothing was edited", async () => {
    const onDone = jest.fn();
    await renderEditor({ onDone, onSkip: jest.fn() });

    await waitForEditor();
    await fireEvent.press(screen.getByText("Use photo"));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone).toHaveBeenCalledWith({
      uri: "file:///cache/working.jpg",
      format: "jpg",
      hasTransparency: false,
      width: 4,
      height: 4,
    });
  });

  it("exports a transparent PNG after erasing, and undo/redo/restore track it", async () => {
    const onDone = jest.fn();
    await renderEditor({ onDone, onSkip: jest.fn() });
    await waitForEditor();

    const undo = () => screen.getByRole("button", { name: /Undo/ });
    expect(undo()).toBeDisabled();

    await act(async () => mockStroke.current?.([0, 0, 1, 0], 0.5, "erase"));
    expect(undo()).toBeEnabled();

    await fireEvent.press(undo());
    expect(undo()).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: /Redo/ }));
    expect(undo()).toBeEnabled();

    await fireEvent.press(screen.getByText("Use photo"));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone).toHaveBeenCalledWith(
      expect.objectContaining({ uri: "file:///cache/edited.png", format: "png", hasTransparency: true }),
    );
  });

  it("ignores strokes that leave the image entirely", async () => {
    await renderEditor({ onDone: jest.fn(), onSkip: jest.fn() });
    await waitForEditor();

    await act(async () => mockStroke.current?.([Number.NaN, Number.NaN], 1, "erase"));
    expect(screen.getByRole("button", { name: /Undo/ })).toBeDisabled();
  });

  it("offers compare and backdrop controls", async () => {
    await renderEditor({ onDone: jest.fn(), onSkip: jest.fn() });
    await waitForEditor();

    await fireEvent(screen.getByLabelText("Hold to compare with the original"), "pressIn");
    expect(screen.getByText("Original")).toBeTruthy();
    await fireEvent(screen.getByLabelText("Hold to compare with the original"), "pressOut");
    expect(screen.queryByText("Original")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Backdrop: checkerboard. Tap to change"));
    expect(screen.getByLabelText("Backdrop: white. Tap to change")).toBeTruthy();
  });
});
