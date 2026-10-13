import { render } from "@testing-library/react-native";

import FavouritesScreen from "@/app/favourites";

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

const mockFavourite = {
  id: "o1",
  name: "Weekend",
  source: "custom",
  isFavorite: true,
  explanation: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  items: [{ itemId: "i1", role: "top" }],
};

const mockItem = {
  id: "i1",
  name: "Tee",
  category: "top",
  imagePath: "images/items/i1.jpg",
  thumbnailPath: null,
  primaryColor: "white",
};

let mockFavouriteList: (typeof mockFavourite)[] = [mockFavourite];

jest.mock("@/data/hooks", () => ({
  useOutfits: () => ({ data: mockFavouriteList, isLoading: false }),
  useItems: () => ({ data: [mockItem], isLoading: false }),
}));

describe("FavouritesScreen", () => {
  afterEach(() => {
    mockFavouriteList = [mockFavourite];
  });

  it("lists favourite outfits with their piece count", async () => {
    const { getByText } = await render(<FavouritesScreen />);

    expect(getByText("Weekend")).toBeTruthy();
    expect(getByText("1 piece · Custom")).toBeTruthy();
  });

  it("shows an empty state when nothing is favourited", async () => {
    mockFavouriteList = [];
    const { getByText } = await render(<FavouritesScreen />);

    expect(getByText("No favourites yet")).toBeTruthy();
  });
});
