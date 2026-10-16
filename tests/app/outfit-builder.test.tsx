import { fireEvent, render } from "@testing-library/react-native";

import OutfitBuilderScreen from "@/app/outfit/builder";

const mockReplace = jest.fn();
const mockSave = jest.fn().mockResolvedValue({ id: "new-outfit" });

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: jest.fn() }),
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

jest.mock("@/files/image-uri", () => ({
  imageSourceUri: (path: string | null | undefined) =>
    path ? `file:///doc/${path}` : undefined,
}));

jest.mock("@/features/engine/use-scoring-context", () => ({
  useScoringContext: () => ({
    season: "autumn",
    targetOccasion: "casual",
    stylePreferences: {
      preferredColors: [],
      dislikedColors: [],
      occasions: [],
      formalityBias: 0,
      preferredPatterns: [],
    },
    learnedWeights: new Map(),
    recentWear: { combos: new Map(), items: new Map() },
    todayLocal: "2026-10-14",
  }),
}));

const item = (
  id: string,
  name: string,
  category: string,
  primaryColor: string,
) => ({
  id,
  name,
  category,
  primaryColor,
  primaryColorHex: "#000000",
  secondaryColors: [],
  pattern: "solid",
  formality: 2,
  seasons: ["all"],
  occasions: [],
  imagePath: `images/items/${id}.jpg`,
  thumbnailPath: null,
});

const mockItems = [
  item("i-top", "White tee", "top", "white"),
  item("i-bottom", "Blue jeans", "bottom", "denim"),
  item("i-shoe", "White sneakers", "footwear", "white"),
  item("i-hat", "Black cap", "accessory", "black"),
  item("i-belt", "Brown belt", "accessory", "brown"),
];

jest.mock("@/data/hooks", () => ({
  useItems: () => ({ data: mockItems, isLoading: false }),
  useSeasonPreferences: () => ({ data: { hemisphere: "north", mode: "auto" } }),
  useSaveOutfit: () => ({ mutateAsync: mockSave, isPending: false }),
}));

describe("OutfitBuilderScreen", () => {
  beforeEach(() => {
    mockSave.mockClear();
    mockReplace.mockClear();
  });

  it("prompts for the missing pieces and blocks save", async () => {
    const { getByText, queryByText } = await render(<OutfitBuilderScreen />);

    expect(getByText("Finish the look")).toBeTruthy();
    expect(getByText("Add footwear to complete the outfit.")).toBeTruthy();
    expect(queryByText("Match preview")).toBeNull();

    await fireEvent.press(getByText("Save outfit"));
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("scores a completed outfit and saves it", async () => {
    const { getByText, getByLabelText } = await render(<OutfitBuilderScreen />);

    await fireEvent.press(getByLabelText("Add Tops"));
    await fireEvent.press(getByText("White tee"));
    await fireEvent.press(getByLabelText("Add Bottoms"));
    await fireEvent.press(getByText("Blue jeans"));
    await fireEvent.press(getByLabelText("Add Footwear"));
    await fireEvent.press(getByText("White sneakers"));

    expect(getByText("Match preview")).toBeTruthy();

    await fireEvent.press(getByText("Save outfit"));

    expect(mockSave).toHaveBeenCalledTimes(1);
    const variables = mockSave.mock.calls[0][0];
    expect(variables.nameBase).toBe("Casual look");
    expect(variables.input).toEqual(
      expect.objectContaining({ source: "custom", explanation: expect.any(Object) }),
    );
    expect(variables.input.items).toHaveLength(3);
    expect(mockReplace).toHaveBeenCalledWith(
      expect.objectContaining({ params: { id: "new-outfit" } }),
    );
  });

  it("switches between two-piece and one-piece bases", async () => {
    const { getByText, queryByText } = await render(<OutfitBuilderScreen />);

    expect(queryByText("Tops")).toBeTruthy();
    expect(queryByText("Bottoms")).toBeTruthy();

    await fireEvent.press(getByText("One-piece"));

    expect(queryByText("Tops")).toBeNull();
    expect(queryByText("Bottoms")).toBeNull();
  });

  it("allows up to two accessories", async () => {
    const { getByText, getByLabelText, queryByText } = await render(<OutfitBuilderScreen />);

    await fireEvent.press(getByLabelText("Add accessory"));
    await fireEvent.press(getByText("Black cap"));
    await fireEvent.press(getByText("Brown belt"));

    expect(queryByText("Add accessory")).toBeNull();
  });
});
