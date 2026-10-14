import { fireEvent, render } from "@testing-library/react-native";

import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitWithItems } from "@/core/types/outfit";
import { SavedOutfitsSection } from "@/features/today/saved-outfits";

jest.mock("@/theme", () => ({
  useTheme: () => ({
    colors: { primary: "#B98420", mutedForeground: "#6B6660" },
  }),
}));

jest.mock("@/files/image-uri", () => ({
  imageSourceUri: (path: string | null | undefined) =>
    path ? `file:///doc/${path}` : undefined,
}));

const outfit = (id: string, name: string, source: "custom" | "recommended"): OutfitWithItems =>
  ({
    id,
    name,
    source,
    isFavorite: false,
    explanation: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    items: [{ itemId: "i1", role: "top" }],
  }) as OutfitWithItems;

const itemsById = new Map<string, ClothingItem>(
  [
    [
      "i1",
      {
        id: "i1",
        name: "Tee",
        category: "top",
        primaryColor: "white",
        imagePath: "images/items/i1.jpg",
        thumbnailPath: null,
      } as unknown as ClothingItem,
    ],
  ],
);

describe("SavedOutfitsSection", () => {
  it("labels the section and tags each outfit", async () => {
    const { getByText } = await render(
      <SavedOutfitsSection
        outfits={[outfit("o1", "Weekend", "custom")]}
        itemsById={itemsById}
        onOpen={jest.fn()}
        onViewAll={jest.fn()}
      />,
    );

    expect(getByText("Saved outfits")).toBeTruthy();
    expect(getByText("Weekend")).toBeTruthy();
    expect(getByText("Custom · 1 piece")).toBeTruthy();
  });

  it("opens an outfit and links to the full list", async () => {
    const onOpen = jest.fn();
    const onViewAll = jest.fn();
    const { getByLabelText, getByText } = await render(
      <SavedOutfitsSection
        outfits={[outfit("o1", "Weekend", "custom")]}
        itemsById={itemsById}
        onOpen={onOpen}
        onViewAll={onViewAll}
      />,
    );

    await fireEvent.press(getByText("Weekend"));
    expect(onOpen).toHaveBeenCalledWith("o1");

    await fireEvent.press(getByLabelText("View all saved outfits"));
    expect(onViewAll).toHaveBeenCalled();
  });
});
