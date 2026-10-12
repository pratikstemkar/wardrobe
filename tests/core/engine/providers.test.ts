import {
  buildRecentWearFromHistory,
  createStaticPreferencesProvider,
  createStaticWardrobeProvider,
  emptyRecentWear,
  fixedClock,
} from "@/core/engine/providers";
import { comboKey } from "@/core/learning";
import type { OutfitHistoryEntry } from "@/core/types/history";

import { makeItem } from "./helpers";

function entry(id: string, wornDate: string, itemIds: string[]): OutfitHistoryEntry {
  return {
    id,
    outfitId: `outfit-${id}`,
    wornDate,
    wornAt: `${wornDate}T09:00:00.000Z`,
    season: null,
    occasion: null,
    snapshot: itemIds.map((itemId) => ({
      id: itemId,
      name: itemId,
      category: "top" as const,
      primaryColor: "black" as const,
      imagePath: "",
    })),
  };
}

describe("recent wear from history", () => {
  it("records a combo key and the individual items", () => {
    const recent = buildRecentWearFromHistory([entry("a", "2026-10-01", ["t", "b", "s"])]);

    expect(recent.combos.get(comboKey(["t", "b", "s"]))).toBe("2026-10-01");
    expect(recent.items.get("t")).toBe("2026-10-01");
    expect(recent.items.get("b")).toBe("2026-10-01");
    expect(recent.items.get("s")).toBe("2026-10-01");
  });

  it("keeps the most recent date when a combo repeats", () => {
    const recent = buildRecentWearFromHistory([
      entry("a", "2026-10-01", ["t", "b"]),
      entry("b", "2026-10-05", ["t", "b"]),
      entry("c", "2026-09-20", ["t", "b"]),
    ]);

    expect(recent.combos.get(comboKey(["t", "b"]))).toBe("2026-10-05");
    expect(recent.items.get("t")).toBe("2026-10-05");
  });

  it("is order-independent for the same set of items", () => {
    const recent = buildRecentWearFromHistory([
      entry("a", "2026-10-01", ["t", "b"]),
      entry("b", "2026-10-02", ["b", "t"]),
    ]);

    expect(recent.combos.size).toBe(1);
    expect(recent.combos.get(comboKey(["b", "t"]))).toBe("2026-10-02");
  });

  it("ignores snapshots with no items", () => {
    const recent = buildRecentWearFromHistory([entry("a", "2026-10-01", [])]);
    expect(recent.combos.size).toBe(0);
    expect(recent.items.size).toBe(0);
  });

  it("starts empty", () => {
    const recent = emptyRecentWear();
    expect(recent.combos.size).toBe(0);
    expect(recent.items.size).toBe(0);
  });
});

describe("static providers", () => {
  it("exposes only available items", async () => {
    const provider = createStaticWardrobeProvider([
      makeItem({ id: "a", category: "top", status: "available" }),
      makeItem({ id: "b", category: "top", status: "laundry" }),
      makeItem({ id: "c", category: "top", status: "archived" }),
    ]);

    const items = await provider.availableItems();
    expect(items.map((item) => item.id)).toEqual(["a"]);
    expect((await provider.recentWear()).combos.size).toBe(0);
  });

  it("fills preference defaults and applies overrides", async () => {
    const provider = createStaticPreferencesProvider({ style: { preferredColors: ["navy"] } });

    const style = await provider.style();
    expect(style.preferredColors).toEqual(["navy"]);
    expect(style.formalityBias).toBe(0);

    const season = await provider.season();
    expect(season.hemisphere).toBe("north");
    expect(season.mode).toBe("auto");

    expect((await provider.learnedWeights()).size).toBe(0);
  });

  it("carries learned weights through", async () => {
    const provider = createStaticPreferencesProvider({
      learnedWeights: new Map([["item:x", 0.4]]),
    });
    expect((await provider.learnedWeights()).get("item:x")).toBe(0.4);
  });

  it("provides a fixed clock", () => {
    expect(fixedClock("2026-10-12").todayLocal()).toBe("2026-10-12");
  });
});
