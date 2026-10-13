import { fireEvent, render } from "@testing-library/react-native";

import PreferencesScreen from "@/app/preferences";

const mockSaveStyle = jest.fn().mockResolvedValue(undefined);
const mockSaveSeason = jest.fn().mockResolvedValue(undefined);

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

jest.mock("react-native-safe-area-context", () =>
  require("./helpers/safe-area-mock").safeAreaMock,
);

jest.mock("@/theme", () => ({
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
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
    setPaletteId: jest.fn(),
  }),
}));

jest.mock("@/data/hooks", () => ({
  useStylePreferences: () => ({
    data: {
      preferredColors: [],
      dislikedColors: [],
      occasions: [],
      formalityBias: 0,
      preferredPatterns: [],
    },
    isFetched: true,
  }),
  useSeasonPreferences: () => ({
    data: { hemisphere: "north", mode: "auto" },
    isFetched: true,
  }),
  useSaveStylePreferences: () => ({ mutateAsync: mockSaveStyle, isPending: false }),
  useSaveSeasonPreferences: () => ({ mutateAsync: mockSaveSeason, isPending: false }),
}));

describe("PreferencesScreen", () => {
  beforeEach(() => {
    mockSaveStyle.mockClear();
    mockSaveSeason.mockClear();
  });

  it("renders the preference groups", async () => {
    const { getByText } = await render(<PreferencesScreen />);

    expect(getByText("Style preferences")).toBeTruthy();
    expect(getByText("Favourites")).toBeTruthy();
    expect(getByText("Common occasions")).toBeTruthy();
    expect(getByText("Hemisphere")).toBeTruthy();
  });

  it("saves the picked colours and season", async () => {
    const { getByText, getAllByLabelText } = await render(<PreferencesScreen />);

    await fireEvent.press(getAllByLabelText("Red")[0]); // favourites picker
    await fireEvent.press(getByText("Save preferences"));

    expect(mockSaveStyle).toHaveBeenCalledWith(
      expect.objectContaining({ preferredColors: ["red"] }),
    );
    expect(mockSaveSeason).toHaveBeenCalledWith({ hemisphere: "north", mode: "auto" });
  });

  it("keeps a colour out of both lists", async () => {
    const { getByText, getAllByLabelText } = await render(<PreferencesScreen />);

    await fireEvent.press(getAllByLabelText("Red")[0]); // add as a favourite
    await fireEvent.press(getAllByLabelText("Red")[1]); // then avoid it

    await fireEvent.press(getByText("Save preferences"));

    expect(mockSaveStyle).toHaveBeenCalledWith(
      expect.objectContaining({ preferredColors: [], dislikedColors: ["red"] }),
    );
  });
});
