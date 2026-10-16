import { fireEvent, render } from "@testing-library/react-native";

import type { GapSuggestion } from "@/core/gaps";
import { GapSuggestionCard } from "@/features/shopping/gap-suggestion-card";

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

const suggestion: GapSuggestion = {
  id: "color:black",
  kind: "color",
  title: "Add a black piece",
  reason: "Black pairs with 4 of your 4 available pieces, and you don't own any yet.",
  category: "top",
  colors: ["black"],
  priority: "medium",
};

describe("GapSuggestionCard", () => {
  it("renders the suggestion and its reason", async () => {
    const { getByText } = await render(
      <GapSuggestionCard suggestion={suggestion} onAdd={jest.fn()} />,
    );

    expect(getByText("Add a black piece")).toBeTruthy();
    expect(getByText(suggestion.reason)).toBeTruthy();
    expect(getByText("Black")).toBeTruthy();
    expect(getByText("Tops")).toBeTruthy();
  });

  it("adds the suggestion to the list", async () => {
    const onAdd = jest.fn();
    const { getByText } = await render(
      <GapSuggestionCard suggestion={suggestion} onAdd={onAdd} />,
    );

    await fireEvent.press(getByText("Add to list"));

    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
