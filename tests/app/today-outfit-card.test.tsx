import { fireEvent, render } from "@testing-library/react-native";

import type { Recommendation } from "@/core/engine/types";
import { TodayOutfitCard } from "@/features/today/outfit-card";

import { makeItem } from "../core/engine/helpers";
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

// Keep the component test focused: no filesystem/Expo image access.
jest.mock("@/files/image-uri", () => ({
  imageSourceUri: () => undefined,
}));

const recommendation: Recommendation = {
  outfit: {
    items: [
      { role: "top", item: makeItem({ id: "top", category: "top", name: "Navy tee", primaryColor: "navy" }) },
      { role: "bottom", item: makeItem({ id: "bottom", category: "bottom", name: "Jeans", primaryColor: "denim" }) },
      { role: "footwear", item: makeItem({ id: "shoes", category: "footwear", name: "Sneakers" }) },
    ],
  },
  score: 0.82,
  breakdown: {
    color: 0.9,
    occasion: 0.8,
    style: 0.5,
    season: 1,
    variety: 1,
    learned: 0.5,
    patternClash: 0,
    recentWearMultiplier: 1,
    total: 0.82,
  },
  explanation: [
    { factor: "color", score: 0.9, weight: 0.3, message: "Navy and beige work well together." },
    { factor: "occasion", score: 0.8, weight: 0.2, message: "Fits a work setting." },
    { factor: "season", score: 1, weight: 0.15, message: "Every piece suits autumn." },
    { factor: "variety", score: 1, weight: 0.1, message: "You haven't worn this combination recently." },
  ],
};

type CardProps = Parameters<typeof TodayOutfitCard>[0];

function buildProps(overrides: Partial<CardProps> = {}): CardProps {
  return {
    index: 0,
    recommendation,
    saved: false,
    wornToday: false,
    pending: false,
    onOpen: jest.fn(),
    onSave: jest.fn(),
    onWear: jest.fn(),
    ...overrides,
  };
}

describe("TodayOutfitCard", () => {
  it("shows the match percentage and the look label", async () => {
    const { getByText } = await render(<TodayOutfitCard {...buildProps()} />);

    expect(getByText("82% match")).toBeTruthy();
    expect(getByText("LOOK 1")).toBeTruthy();
  });

  it("previews only the three strongest explanations", async () => {
    const { getByText, queryByText } = await render(<TodayOutfitCard {...buildProps()} />);

    expect(getByText("Navy and beige work well together.")).toBeTruthy();
    expect(getByText("Fits a work setting.")).toBeTruthy();
    expect(getByText("Every piece suits autumn.")).toBeTruthy();
    expect(queryByText("You haven't worn this combination recently.")).toBeNull();
  });

  it("fires the save, wear and details actions", async () => {
    const props = buildProps();
    const { getByText } = await render(<TodayOutfitCard {...props} />);

    await fireEvent.press(getByText("Save"));
    await fireEvent.press(getByText("Wear today"));
    await fireEvent.press(getByText("Details"));

    expect(props.onSave).toHaveBeenCalledTimes(1);
    expect(props.onWear).toHaveBeenCalledTimes(1);
    expect(props.onOpen).toHaveBeenCalledTimes(1);
  });

  it("marks the card as saved", async () => {
    const props = buildProps({ saved: true });
    const { getByText } = await render(<TodayOutfitCard {...props} />);

    expect(getByText("SAVED")).toBeTruthy();
    expect(getByText("Saved")).toBeTruthy();

    await fireEvent.press(getByText("Saved"));
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it("marks the card as worn and blocks wearing it again", async () => {
    const props = buildProps({ wornToday: true });
    const { getByText } = await render(<TodayOutfitCard {...props} />);

    expect(getByText("WORN TODAY")).toBeTruthy();
    expect(getByText("Worn today")).toBeTruthy();

    await fireEvent.press(getByText("Worn today"));
    expect(props.onWear).not.toHaveBeenCalled();
  });
});
