import {
  groupByDate,
  historySummary,
  itemWearStats,
  wearCountsByOutfit,
  wearStatsByItem,
} from "@/core/history";
import type { HistorySnapshotItem, OutfitHistoryEntry } from "@/core/types/history";

function snapshot(id: string, name = `Item ${id}`): HistorySnapshotItem {
  return { id, name, category: "top", primaryColor: "navy", imagePath: `images/items/${id}.jpg` };
}

function entry(
  overrides: Partial<OutfitHistoryEntry> & { id: string; wornDate: string; wornAt: string },
): OutfitHistoryEntry {
  return {
    outfitId: "outfit-1",
    season: null,
    occasion: null,
    snapshot: [snapshot("top", "Navy tee")],
    ...overrides,
  };
}

describe("groupByDate", () => {
  it("groups into calendar-day sections, newest first", async () => {
    const sections = groupByDate([
      entry({ id: "c", wornDate: "2026-10-01", wornAt: "2026-10-01T08:00:00.000Z" }),
      entry({ id: "a", wornDate: "2026-10-05", wornAt: "2026-10-05T09:00:00.000Z" }),
      entry({ id: "d", wornDate: "2026-10-05", wornAt: "2026-10-05T20:00:00.000Z" }),
      entry({ id: "b", wornDate: "2026-10-01", wornAt: "2026-10-01T18:00:00.000Z" }),
    ]);

    expect(sections.map((section) => section.date)).toEqual(["2026-10-05", "2026-10-01"]);
    expect(sections[0].entries.map((item) => item.id)).toEqual(["d", "a"]);
    expect(sections[1].entries.map((item) => item.id)).toEqual(["b", "c"]);
  });

  it("returns no sections for an empty log", async () => {
    expect(groupByDate([])).toEqual([]);
  });
});

describe("item wear stats", () => {
  it("counts wears per garment from the snapshots", async () => {
    const entries = [
      entry({
        id: "h1",
        wornDate: "2026-10-01",
        wornAt: "2026-10-01T08:00:00.000Z",
        snapshot: [snapshot("tee", "Navy tee"), snapshot("jeans", "Jeans")],
      }),
      entry({
        id: "h2",
        wornDate: "2026-10-09",
        wornAt: "2026-10-09T08:00:00.000Z",
        snapshot: [snapshot("tee", "Navy tee")],
      }),
    ];

    const stats = wearStatsByItem(entries);
    expect(stats.get("tee")).toMatchObject({ count: 2, lastWornDate: "2026-10-09", name: "Navy tee" });
    expect(stats.get("jeans")).toMatchObject({ count: 1, lastWornDate: "2026-10-01" });
    expect(itemWearStats(entries, "tee")).toEqual({ count: 2, lastWornDate: "2026-10-09" });
    expect(itemWearStats(entries, "missing")).toEqual({ count: 0, lastWornDate: null });
  });

  it("counts a garment once when it appears twice in one entry", async () => {
    const stats = wearStatsByItem([
      entry({
        id: "h1",
        wornDate: "2026-10-01",
        wornAt: "2026-10-01T08:00:00.000Z",
        snapshot: [snapshot("tee"), snapshot("tee")],
      }),
    ]);

    expect(stats.get("tee")?.count).toBe(1);
  });

  it("counts wears per outfit", async () => {
    const counts = wearCountsByOutfit([
      entry({ id: "h1", outfitId: "o1", wornDate: "2026-10-01", wornAt: "2026-10-01T08:00:00.000Z" }),
      entry({ id: "h2", outfitId: "o1", wornDate: "2026-10-02", wornAt: "2026-10-02T08:00:00.000Z" }),
      entry({ id: "h3", outfitId: "o2", wornDate: "2026-10-03", wornAt: "2026-10-03T08:00:00.000Z" }),
    ]);

    expect(counts.get("o1")).toBe(2);
    expect(counts.get("o2")).toBe(1);
  });
});

describe("historySummary", () => {
  const days = (dates: string[]) =>
    dates.map((date, index) =>
      entry({ id: `h${index}`, wornDate: date, wornAt: `${date}T08:00:00.000Z` }),
    );

  it("counts total wears, distinct days and the current streak ending today", async () => {
    const summary = historySummary(
      days(["2026-10-13", "2026-10-12", "2026-10-11", "2026-10-09"]),
      "2026-10-13",
    );

    expect(summary.totalWears).toBe(4);
    expect(summary.daysWorn).toBe(4);
    expect(summary.currentStreak).toBe(3);
  });

  it("anchors the streak on yesterday when today has no wear", async () => {
    const summary = historySummary(days(["2026-10-12", "2026-10-11"]), "2026-10-13");
    expect(summary.currentStreak).toBe(2);
  });

  it("reports no streak when neither today nor yesterday was worn", async () => {
    const summary = historySummary(days(["2026-10-09", "2026-10-08"]), "2026-10-13");
    expect(summary.currentStreak).toBe(0);
  });

  it("crosses month boundaries", async () => {
    const summary = historySummary(days(["2026-03-01", "2026-02-28", "2026-02-27"]), "2026-03-01");
    expect(summary.currentStreak).toBe(3);
  });

  it("picks the most-worn garment, breaking ties by name", async () => {
    const entries = [
      entry({
        id: "h1",
        wornDate: "2026-10-01",
        wornAt: "2026-10-01T08:00:00.000Z",
        snapshot: [snapshot("a", "Beige coat"), snapshot("b", "Navy tee")],
      }),
      entry({
        id: "h2",
        wornDate: "2026-10-02",
        wornAt: "2026-10-02T08:00:00.000Z",
        snapshot: [snapshot("a", "Beige coat")],
      }),
    ];

    expect(historySummary(entries, "2026-10-13").mostWornItem?.id).toBe("a");
    // Both worn once → alphabetical name wins.
    expect(historySummary(entries.slice(0, 1), "2026-10-13").mostWornItem?.name).toBe("Beige coat");
    expect(historySummary([], "2026-10-13").mostWornItem).toBeNull();
  });
});
