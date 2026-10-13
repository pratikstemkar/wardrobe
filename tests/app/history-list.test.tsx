import { fireEvent, render } from "@testing-library/react-native";

import { groupByDate } from "@/core/history";
import type { HistorySnapshotItem, OutfitHistoryEntry } from "@/core/types/history";
import { HistoryList } from "@/features/history/history-list";
import { Text } from "@/ui";

import { mockColors } from "./theme-mock";

jest.mock("@/theme", () => ({
  useTheme: () => ({
    mode: "system",
    scheme: "light",
    colors: mockColors,
    vars: {},
    setMode: jest.fn(),
  }),
}));

// Focus the list: no filesystem access for thumbnails.
jest.mock("@/files/image-uri", () => ({
  imageSourceUri: () => undefined,
}));

const today = "2026-10-13";

function snapshot(id: string, name: string): HistorySnapshotItem {
  return { id, name, category: "top", primaryColor: "navy", imagePath: `images/items/${id}.jpg` };
}

function entry(
  id: string,
  wornDate: string,
  name: string,
  occasion: OutfitHistoryEntry["occasion"] = null,
): OutfitHistoryEntry {
  return {
    id,
    outfitId: `outfit-${id}`,
    wornDate,
    wornAt: `${wornDate}T08:00:00.000Z`,
    season: null,
    occasion,
    snapshot: [snapshot(`item-${id}`, name)],
  };
}

const sections = groupByDate([
  entry("h1", today, "Navy tee", "work"),
  entry("h2", "2026-10-12", "Olive chinos"),
]);

describe("HistoryList", () => {
  it("renders section labels and garment names", async () => {
    const { getByText } = await render(
      <HistoryList sections={sections} today={today} onOpen={jest.fn()} onDelete={jest.fn()} />,
    );

    expect(getByText("Today")).toBeTruthy();
    expect(getByText("Yesterday")).toBeTruthy();
    expect(getByText("Navy tee")).toBeTruthy();
    expect(getByText("Olive chinos")).toBeTruthy();
    expect(getByText(/Work/)).toBeTruthy();
  });

  it("opens and deletes the pressed entry", async () => {
    const onOpen = jest.fn();
    const onDelete = jest.fn();
    const { getAllByLabelText } = await render(
      <HistoryList sections={sections} today={today} onOpen={onOpen} onDelete={onDelete} />,
    );

    await fireEvent.press(getAllByLabelText("Open Navy tee")[0]);
    expect(onOpen).toHaveBeenCalledWith(sections[0].entries[0]);

    await fireEvent.press(getAllByLabelText("Delete wear entry")[0]);
    expect(onDelete).toHaveBeenCalledWith(sections[0].entries[0]);
  });

  it("renders the header and empty content when the log is empty", async () => {
    const { getByText } = await render(
      <HistoryList
        sections={[]}
        today={today}
        header={<Text>Header</Text>}
        empty={<Text>Nothing here</Text>}
        onOpen={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(getByText("Header")).toBeTruthy();
    expect(getByText("Nothing here")).toBeTruthy();
  });
});
