import { fireEvent, render } from "@testing-library/react-native";

import ProfileScreen from "@/app/(tabs)/profile";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useFocusEffect: jest.fn(),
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

jest.mock("@/lib/app-version", () => ({ appVersionLabel: () => "v1.0.0" }));

jest.mock("@/data/hooks", () => ({
  useProfileStats: () => ({
    data: { items: 12, outfits: 5, favourites: 2, wears: 8 },
    refetch: jest.fn(),
  }),
}));

describe("ProfileScreen", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("shows the wardrobe stats", async () => {
    const { getByText } = await render(<ProfileScreen />);

    expect(getByText("12")).toBeTruthy();
    expect(getByText("5")).toBeTruthy();
    expect(getByText("2")).toBeTruthy();
    expect(getByText("8")).toBeTruthy();
  });

  it("links to preferences, favourites and settings", async () => {
    const { getByText } = await render(<ProfileScreen />);

    await fireEvent.press(getByText("Preferred colours, occasions, patterns and season"));
    expect(mockPush).toHaveBeenCalledWith("/preferences");

    await fireEvent.press(getByText("Outfits you've marked to keep"));
    expect(mockPush).toHaveBeenCalledWith("/favourites");

    await fireEvent.press(getByText("Appearance, backup, restore and data management"));
    expect(mockPush).toHaveBeenCalledWith("/settings");
  });
});
