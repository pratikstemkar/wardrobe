import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

async function seed(db: TestDatabase) {
  const top = await db.repositories.items.create({
    name: "Tee",
    category: "top",
    imagePath: "images/items/top.jpg",
    primaryColor: "white",
  });
  const shoes = await db.repositories.items.create({
    name: "Sneakers",
    category: "footwear",
    imagePath: "images/items/shoes.jpg",
    primaryColor: "black",
  });

  const outfit = await db.repositories.outfits.create({
    source: "custom",
    items: [
      { itemId: top.id, role: "top" },
      { itemId: shoes.id, role: "footwear" },
    ],
  });

  await db.repositories.history.record({
    outfitId: outfit.id,
    wornDate: "2026-10-12",
    wornAt: "2026-10-12T09:00:00.000Z",
    snapshot: [],
  });
  await db.repositories.feedback.record({ outfitId: outfit.id, signal: "like" });
  await db.repositories.weights.set("item:top", 0.4, 2);
  await db.repositories.settings.set("theme.mode", "dark");
  await db.repositories.shopping.create({
    name: "White tee",
    category: "top",
    colors: ["white"],
    priceEstimate: 20,
  });

  return { top, shoes, outfit };
}

describe("backup repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("dumps every table", async () => {
    await seed(db);

    const dump = await db.repositories.backup.dump();

    expect(dump.items).toHaveLength(2);
    expect(dump.outfits).toHaveLength(1);
    expect(dump.outfitItems).toHaveLength(2);
    expect(dump.history).toHaveLength(1);
    expect(dump.feedback).toHaveLength(1);
    expect(dump.weights).toHaveLength(1);
    expect(dump.settings.length).toBeGreaterThanOrEqual(1);
    expect(dump.shopping).toHaveLength(1);
  });

  it("restores a dump with replace", async () => {
    await seed(db);
    const dump = await db.repositories.backup.dump();

    await db.repositories.backup.wipe();
    expect(await db.repositories.items.list()).toHaveLength(0);
    expect(await db.repositories.outfits.list()).toHaveLength(0);
    expect(await db.repositories.history.list()).toHaveLength(0);
    expect(await db.repositories.settings.all()).toEqual({});

    const report = await db.repositories.backup.restore(dump, "replace");

    expect(report.inserted.items).toBe(2);
    expect(report.inserted.outfits).toBe(1);
    expect(report.skipped.items).toBe(0);
    expect(await db.repositories.items.list()).toHaveLength(2);
    expect(await db.repositories.history.list()).toHaveLength(1);
    expect(await db.repositories.shopping.list()).toHaveLength(1);
    expect(await db.repositories.weights.get("item:top")).toBeCloseTo(0.4);
    expect(await db.repositories.settings.get("theme.mode")).toBe("dark");
  });

  it("merge keeps existing rows and inserts new ones", async () => {
    const { top } = await seed(db);
    const dump = await db.repositories.backup.dump();

    // Wipe, then re-create only one of the two items before restoring.
    await db.repositories.backup.wipe();
    await db.repositories.items.create(
      {
        name: "Tee (renamed)",
        category: "top",
        imagePath: "images/items/top.jpg",
        primaryColor: "white",
      },
      { id: top.id },
    );

    const report = await db.repositories.backup.restore(dump, "merge");

    expect(report.skipped.items).toBe(1);
    expect(report.inserted.items).toBe(1);
    const items = await db.repositories.items.list();
    expect(items).toHaveLength(2);
    // The pre-existing row wins under merge.
    expect(items.find((item) => item.id === top.id)?.name).toBe("Tee (renamed)");
  });

  it("wipe clears every table", async () => {
    await seed(db);

    await db.repositories.backup.wipe();

    expect(await db.repositories.items.list()).toHaveLength(0);
    expect(await db.repositories.outfits.list()).toHaveLength(0);
    expect(await db.repositories.history.list()).toHaveLength(0);
    expect(await db.repositories.feedback.listSince("1970-01-01")).toHaveLength(0);
    expect(await db.repositories.weights.getAll()).toHaveLength(0);
    expect(await db.repositories.shopping.list()).toHaveLength(0);
    expect(await db.repositories.settings.all()).toEqual({});
  });
});
