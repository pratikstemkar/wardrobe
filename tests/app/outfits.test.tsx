import { render } from "@testing-library/react-native";

import OutfitsScreen from "@/app/outfits";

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

jest.mock("@/files/image-uri", () => ({
  imageSourceUri: (path: string | null | undefined) =>
    path ? `file:///doc/${path}` : undefined,
}));

const mockOutfits = [
  {
    id: "o1",
    name: "Weekend",
    source: "custom",
    isFavorite: false,
    explanation: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    items: [{ itemId: "i1", role: "top" }],
  },
  {
    id: "o2",
    name: "Work look",
    source: "recommended",
    isFavorite: true,
    explanation: null,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    items: [
      { itemId: "i1", role: "top" },
      { itemId: "i2", role: "bottom" },
    ],
  },
];

const mockItem = {
  id: "i1",
  name: "Tee",
  category: "top",
  imagePath: "images/items/i1.jpg",
  thumbnailPath: null,
  primaryColor: "white",
};

let mockOutfitList = mockOutfits;

jest.mock("@/data/hooks", () => ({
  useOutfits: () => ({ data: mockOutfitList, isLoading: false }),
  useItems: () => ({ data: [mockItem], isLoading: false }),
}));

describe("OutfitsScreen", () => {
  afterEach(() => {
    mockOutfitList = mockOutfits;
  });

  it("lists every saved outfit with its source", async () => {
    const { getByText } = await render(<OutfitsScreen />);

    expect(getByText("My outfits")).toBeTruthy();
    expect(getByText("2 saved")).toBeTruthy();
    expect(getByText("Weekend")).toBeTruthy();
    expect(getByText("1 piece · Custom")).toBeTruthy();
    expect(getByText("Work look")).toBeTruthy();
    expect(getByText("2 pieces · Recommended")).toBeTruthy();
  });

  it("shows an empty state when nothing is saved", async () => {
    mockOutfitList = [];
    const { getByText } = await render(<OutfitsScreen />);

    expect(getByText("No saved outfits yet")).toBeTruthy();
  });
});
