import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

describe("shopping repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("creates an entry with defaults", async () => {
    const created = await db.repositories.shopping.create({
      name: "White oxford shirt",
      category: "top",
      colors: ["white"],
      priceEstimate: 35,
    });

    expect(created.id).toBe("id-001");
    expect(created.status).toBe("to_buy");
    expect(created.source).toBe("manual");
    expect(created.priority).toBe("medium");
    expect(created.colors).toEqual(["white"]);
    expect(created.seasons).toEqual([]);
    expect(created.occasions).toEqual([]);
    expect(created.priceEstimate).toBe(35);
    expect(created.pricePaid).toBeNull();
    expect(created.itemId).toBeNull();
    expect(created.createdAt).toBe("2026-10-12T09:00:00.000Z");
  });

  it("rejects an empty name", async () => {
    await expect(
      db.repositories.shopping.create({ name: "  ", category: "top" }),
    ).rejects.toThrow();
  });

  it("filters by status and category", async () => {
    await db.repositories.shopping.create({ name: "Shirt", category: "top" });
    await db.repositories.shopping.create({
      name: "Boots",
      category: "footwear",
      status: "bought",
    });

    expect((await db.repositories.shopping.list()).length).toBe(2);
    expect((await db.repositories.shopping.list({ status: "bought" })).map((i) => i.name)).toEqual([
      "Boots",
    ]);
    expect(
      (await db.repositories.shopping.list({ category: "top" })).map((i) => i.name),
    ).toEqual(["Shirt"]);
  });

  it("updates fields without touching the id or creation time", async () => {
    const created = await db.repositories.shopping.create({ name: "Shirt", category: "top" });

    const updated = await db.repositories.shopping.update(created.id, {
      priority: "high",
      notes: "Size M",
    });

    expect(updated.id).toBe(created.id);
    expect(updated.priority).toBe("high");
    expect(updated.notes).toBe("Size M");
    expect(updated.createdAt).toBe(created.createdAt);
  });

  it("marks an entry bought with the paid price and a wardrobe link", async () => {
    const item = await db.repositories.items.create({
      name: "Tee",
      category: "top",
      imagePath: "images/items/tee.jpg",
      primaryColor: "white",
    });
    const created = await db.repositories.shopping.create({
      name: "Shirt",
      category: "top",
      priceEstimate: 40,
    });

    const bought = await db.repositories.shopping.markBought(created.id, {
      pricePaid: 32.5,
      itemId: item.id,
      boughtAt: "2026-10-14T10:00:00.000Z",
    });

    expect(bought.status).toBe("bought");
    expect(bought.pricePaid).toBe(32.5);
    expect(bought.itemId).toBe(item.id);
    expect(bought.boughtAt).toBe("2026-10-14T10:00:00.000Z");
  });

  it("clears the wardrobe link when the item is deleted", async () => {
    const item = await db.repositories.items.create({
      name: "Tee",
      category: "top",
      imagePath: "images/items/tee.jpg",
      primaryColor: "white",
    });
    const created = await db.repositories.shopping.create({ name: "Shirt", category: "top" });
    await db.repositories.shopping.markBought(created.id, {
      itemId: item.id,
      boughtAt: "2026-10-14T10:00:00.000Z",
    });

    await db.repositories.items.remove(item.id);

    const reloaded = await db.repositories.shopping.getById(created.id);
    expect(reloaded?.itemId).toBeNull();
  });

  it("removes an entry", async () => {
    const created = await db.repositories.shopping.create({ name: "Shirt", category: "top" });
    await db.repositories.shopping.remove(created.id);

    expect(await db.repositories.shopping.getById(created.id)).toBeNull();
    expect(await db.repositories.shopping.list()).toHaveLength(0);
  });
});
