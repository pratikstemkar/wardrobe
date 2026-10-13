import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

async function seedOutfit(db: TestDatabase) {
  const item = await db.repositories.items.create({
    name: "Tee",
    category: "top",
    imagePath: "images/items/tee.jpg",
    primaryColor: "white",
  });

  const outfit = await db.repositories.outfits.create({
    items: [{ itemId: item.id, role: "top" }],
  });

  const snapshot = [
    {
      id: item.id,
      name: item.name,
      category: item.category,
      primaryColor: item.primaryColor,
      imagePath: item.imagePath,
    },
  ];

  return { item, outfit, snapshot };
}

describe("history repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("records a wear with its snapshot", async () => {
    const { outfit, snapshot } = await seedOutfit(db);

    const entry = await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-12",
      wornAt: "2026-10-12T09:00:00.000Z",
      occasion: "work",
      snapshot,
    });

    expect(entry.outfitId).toBe(outfit.id);
    expect(entry.wornDate).toBe("2026-10-12");
    expect(entry.occasion).toBe("work");
    expect(entry.snapshot).toEqual(snapshot);
  });

  it("rejects a malformed worn date", async () => {
    const { outfit, snapshot } = await seedOutfit(db);

    await expect(
      db.repositories.history.record({
        outfitId: outfit.id,
        wornDate: "12/10/2026",
        wornAt: "2026-10-12T09:00:00.000Z",
        snapshot,
      }),
    ).rejects.toThrow();
  });

  it("lists entries by date range (inclusive) and most recent first", async () => {
    const { outfit, snapshot } = await seedOutfit(db);
    const record = (wornDate: string, wornAt: string) =>
      db.repositories.history.record({ outfitId: outfit.id, wornDate, wornAt, snapshot });

    await record("2026-10-01", "2026-10-01T08:00:00.000Z");
    await record("2026-10-05", "2026-10-05T08:00:00.000Z");
    await record("2026-10-10", "2026-10-10T08:00:00.000Z");

    const range = await db.repositories.history.list({ from: "2026-10-05", to: "2026-10-10" });
    expect(range.map((e) => e.wornDate)).toEqual(["2026-10-10", "2026-10-05"]);

    const recent = await db.repositories.history.listRecent(2);
    expect(recent.map((e) => e.wornDate)).toEqual(["2026-10-10", "2026-10-05"]);
  });

  it("reports the last worn timestamp and wear count per outfit", async () => {
    const { outfit, snapshot } = await seedOutfit(db);

    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-01",
      wornAt: "2026-10-01T08:00:00.000Z",
      snapshot,
    });
    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-09",
      wornAt: "2026-10-09T18:00:00.000Z",
      snapshot,
    });

    expect(await db.repositories.history.lastWornAt(outfit.id)).toBe("2026-10-09T18:00:00.000Z");
    expect(await db.repositories.history.countWorn(outfit.id)).toBe(2);
    expect(await db.repositories.history.lastWornAt("never-worn")).toBeNull();
  });

  it("keeps history displayable after the source item is deleted", async () => {
    const { item, outfit, snapshot } = await seedOutfit(db);

    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-12",
      wornAt: "2026-10-12T09:00:00.000Z",
      snapshot,
    });

    await db.repositories.items.remove(item.id);

    const entries = await db.repositories.history.list();
    expect(entries).toHaveLength(1);
    expect(entries[0].snapshot).toEqual(snapshot);
    expect(entries[0].snapshot[0].name).toBe("Tee");
  });

  it("filters by occasion", async () => {
    const { outfit, snapshot } = await seedOutfit(db);
    const record = (occasion: "work" | "casual", wornDate: string) =>
      db.repositories.history.record({
        outfitId: outfit.id,
        wornDate,
        wornAt: `${wornDate}T08:00:00.000Z`,
        occasion,
        snapshot,
      });

    await record("work", "2026-10-01");
    await record("casual", "2026-10-02");
    await record("work", "2026-10-03");

    const work = await db.repositories.history.list({ occasion: "work" });
    expect(work).toHaveLength(2);
    expect(work.every((entry) => entry.occasion === "work")).toBe(true);
  });

  it("orders newest local date first, then newest timestamp", async () => {
    const { outfit, snapshot } = await seedOutfit(db);
    const record = (wornDate: string) =>
      db.repositories.history.record({
        outfitId: outfit.id,
        wornDate,
        wornAt: `${wornDate}T08:00:00.000Z`,
        snapshot,
      });

    await record("2026-10-01");
    await record("2026-10-05");
    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-05",
      wornAt: "2026-10-05T21:00:00.000Z",
      snapshot,
    });

    const entries = await db.repositories.history.list();
    expect(entries.map((entry) => entry.wornAt)).toEqual([
      "2026-10-05T21:00:00.000Z",
      "2026-10-05T08:00:00.000Z",
      "2026-10-01T08:00:00.000Z",
    ]);
  });

  it("removes a single entry and clears the whole log", async () => {
    const { outfit, snapshot } = await seedOutfit(db);
    const first = await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-01",
      wornAt: "2026-10-01T08:00:00.000Z",
      snapshot,
    });
    const second = await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-02",
      wornAt: "2026-10-02T08:00:00.000Z",
      snapshot,
    });

    await db.repositories.history.remove(first.id);
    const remaining = await db.repositories.history.list();
    expect(remaining.map((entry) => entry.id)).toEqual([second.id]);

    await db.repositories.history.clear();
    expect(await db.repositories.history.list()).toEqual([]);
  });
});
