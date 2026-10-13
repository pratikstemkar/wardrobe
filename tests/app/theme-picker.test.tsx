import { fireEvent, render } from "@testing-library/react-native";

import { ThemePicker } from "@/ui/theme-picker";

const mockSetPaletteId = jest.fn();

jest.mock("@/theme", () => ({
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
    palette: { id: "warm", name: "Warm", family: "Wardrobe", appearance: "light" },
    colors: {
      background: "#FAF7F2",
      foreground: "#1C1917",
      card: "#FFFFFF",
      muted: "#F3EFE8",
      mutedForeground: "#6B6660",
      border: "#E5DFD5",
      primary: "#B98420",
      primaryForeground: "#FFFFFF",
      destructive: "#C2482F",
      success: "#4E7A3D",
    },
    vars: {},
    setPaletteId: mockSetPaletteId,
  }),
}));

describe("ThemePicker", () => {
  beforeEach(() => {
    mockSetPaletteId.mockClear();
  });

  it("renders the available schemes", async () => {
    const { getAllByText, getByLabelText } = await render(<ThemePicker />);

    expect(getAllByText("Catppuccin")).toHaveLength(4);
    expect(getByLabelText("Mocha")).toBeTruthy();
    expect(getByLabelText("Alucard")).toBeTruthy();
    expect(getByLabelText("Tokyo Night")).toBeTruthy();
  });

  it("marks the active palette as selected", async () => {
    const { getByLabelText } = await render(<ThemePicker />);

    expect(getByLabelText("Warm").props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText("Mocha").props.accessibilityState).toMatchObject({ selected: false });
  });

  it("applies a palette when tapped", async () => {
    const { getByLabelText } = await render(<ThemePicker />);

    await fireEvent.press(getByLabelText("Mocha"));

    expect(mockSetPaletteId).toHaveBeenCalledWith("catppuccin-mocha");
  });
});
