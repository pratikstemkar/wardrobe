import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ImageEditor } from "@/features/image-editor/image-editor";

import { mockColors } from "./theme-mock";

jest.mock("@/theme", () => ({
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
    colors: mockColors,
    vars: {},
    setPaletteId: jest.fn(),
  }),
}));

jest.mock("@/files/expo-image-editor", () => ({
  EDITED_MAX_SIZE: 1600,
  loadForEditing: jest.fn(async () => {
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 3; i < data.length; i += 4) data[i] = 255; // opaque
    return { width: 4, height: 4, data };
  }),
  saveEditedImage: jest.fn(async () => ({
    uri: "file:///cache/edited.png",
    width: 4,
    height: 4,
  })),
  maskOverlayDataUri: jest.fn(async () => "data:image/png;base64,AAAA"),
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
    <SafeAreaProvider initialMetrics={METRICS}>
      <ImageEditor
        source={source}
        onDone={props.onDone as never}
        onSkip={props.onSkip}
        onDiscard={props.onDiscard}
      />
    </SafeAreaProvider>,
  );
}

describe("ImageEditor", () => {
  it("shows the tools once the photo loads and switches between them", async () => {
    await renderEditor({ onDone: jest.fn(), onSkip: jest.fn() });

    expect(await screen.findByText("Edit photo")).toBeTruthy();
    // The image is laid out immediately; the pixel buffer loads after.
    await waitFor(() => expect(screen.queryByText("Preparing photo…")).toBeNull());
    // Default tool is the brush.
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

  it("returns the processed image without changes as a jpg", async () => {
    const onDone = jest.fn();
    await renderEditor({ onDone, onSkip: jest.fn() });

    await waitFor(() => expect(screen.queryByText("Preparing photo…")).toBeNull());
    await fireEvent.press(screen.getByText("Use photo"));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone).toHaveBeenCalledWith({
      uri: "file:///cache/edited.png",
      format: "jpg",
      hasTransparency: false,
      width: 4,
      height: 4,
    });
  });
});
