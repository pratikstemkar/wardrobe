import { fireEvent, render } from "@testing-library/react-native";

import type { ShoppingItem } from "@/core/types/shopping";
import { ShoppingRow } from "@/features/shopping/shopping-row";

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

function item(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: "shop-1",
    name: "White oxford shirt",
    category: "top",
    colors: ["white"],
    pattern: null,
    formality: null,
    seasons: [],
    occasions: [],
    priority: "medium",
    priceEstimate: 35,
    pricePaid: null,
    status: "to_buy",
    source: "manual",
    reason: null,
    notes: null,
    itemId: null,
    createdAt: "2026-10-12T09:00:00.000Z",
    updatedAt: "2026-10-12T09:00:00.000Z",
    boughtAt: null,
    ...overrides,
  };
}

describe("ShoppingRow", () => {
  it("shows the name, category and target price", async () => {
    const { getByText } = await render(<ShoppingRow item={item()} />);

    expect(getByText("White oxford shirt")).toBeTruthy();
    expect(getByText("Tops · White")).toBeTruthy();
    expect(getByText("Around $35")).toBeTruthy();
  });

  it("records a purchase from the to-buy row", async () => {
    const onBought = jest.fn();
    const { getByText } = await render(<ShoppingRow item={item()} onBought={onBought} />);

    await fireEvent.press(getByText("Mark as bought"));

    expect(onBought).toHaveBeenCalledTimes(1);
  });

  it("offers to move a bought item into the wardrobe", async () => {
    const onMoveToWardrobe = jest.fn();
    const { getByText } = await render(
      <ShoppingRow
        item={item({ status: "bought", pricePaid: 29.5 })}
        onMoveToWardrobe={onMoveToWardrobe}
      />,
    );

    expect(getByText("$29.50")).toBeTruthy();
    await fireEvent.press(getByText("Add photo & save to wardrobe"));

    expect(onMoveToWardrobe).toHaveBeenCalledTimes(1);
  });
});
