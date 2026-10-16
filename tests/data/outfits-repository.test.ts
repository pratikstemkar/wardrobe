import type { NewClothingItemInput } from "@/core/types/clothing";

import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

async function seedWardrobe(db: TestDatabase) {
  const create = (overrides: Partial<NewClothingItemInput>) =>
    db.repositories.items.create({
      name: "Piece",
      category: "top",
      imagePath: "images/items/piece.jpg",
      primaryColor: "white",
      ...overrides,
    });

  const top = await create({ name: "Tee", category: "top" });
  const bottom = await create({ name: "Jeans", category: "bottom", primaryColor: "denim" });
  const shoes = await create({ name: "Sneakers", category: "footwear" });
  return { top, bottom, shoes };
}

describe("outfits repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("creates an outfit with its garments", async () => {
    const { top, bottom, shoes } = await seedWardrobe(db);

    const outfit = await db.repositories.outfits.create({
      source: "custom",
      items: [
        { itemId: top.id, role: "top" },
        { itemId: bottom.id, role: "bottom" },
        { itemId: shoes.id, role: "footwear" },
      ],
    });

    expect(outfit.source).toBe("custom");
    expect(outfit.items).toHaveLength(3);
    expect(outfit.items.map((i) => i.role).sort()).toEqual(["bottom", "footwear", "top"]);
    expect(outfit.isFavorite).toBe(false);
  });

  it("returns null for an unknown outfit", async () => {
    expect(await db.repositories.outfits.getById("missing")).toBeNull();
  });

  it("rejects two garments in the same structural role", async () => {
    const { top, shoes } = await seedWardrobe(db);
    const extraTop = await db.repositories.items.create({
      name: "Shirt",
      category: "top",
      imagePath: "images/items/shirt.jpg",
      primaryColor: "navy",
    });

    await expect(
      db.repositories.outfits.create({
        items: [
          { itemId: top.id, role: "top" },
          { itemId: extraTop.id, role: "top" },
          { itemId: shoes.id, role: "footwear" },
        ],
      }),
    ).rejects.toThrow();
  });

  it("rejects an outfit referencing a missing item", async () => {
    await expect(
      db.repositories.outfits.create({ items: [{ itemId: "ghost", role: "top" }] }),
    ).rejects.toThrow();
  });

  it("filters by source and favourites", async () => {
    const { top, shoes } = await seedWardrobe(db);
    const custom = await db.repositories.outfits.create({
      source: "custom",
      items: [{ itemId: top.id, role: "top" }],
    });
    const recommended = await db.repositories.outfits.create({
      source: "recommended",
      items: [{ itemId: shoes.id, role: "footwear" }],
    });

    expect((await db.repositories.outfits.list({ source: "custom" })).map((o) => o.id)).toEqual([
      custom.id,
    ]);

    await db.repositories.outfits.setFavorite(custom.id, true);
    expect((await db.repositories.outfits.list({ favoriteOnly: true })).map((o) => o.id)).toEqual([
      custom.id,
    ]);
    expect(recommended.id).not.toBe(custom.id);
  });

  it("lists non-empty outfit names", async () => {
    const { top } = await seedWardrobe(db);
    await db.repositories.outfits.create({
      name: "Casual look 1",
      items: [{ itemId: top.id, role: "top" }],
    });
    await db.repositories.outfits.create({ items: [{ itemId: top.id, role: "top" }] });

    expect(await db.repositories.outfits.listNames()).toEqual(["Casual look 1"]);
  });

  it("renames an outfit and can clear the name", async () => {
    const { top } = await seedWardrobe(db);
    const outfit = await db.repositories.outfits.create({
      name: "Old name",
      items: [{ itemId: top.id, role: "top" }],
    });

    await db.repositories.outfits.rename(outfit.id, "Evening look");
    expect((await db.repositories.outfits.getById(outfit.id))?.name).toBe("Evening look");

    await db.repositories.outfits.rename(outfit.id, null);
    expect((await db.repositories.outfits.getById(outfit.id))?.name).toBeNull();
  });

  it("round-trips an explanation snapshot", async () => {
    const { top } = await seedWardrobe(db);
    const outfit = await db.repositories.outfits.create({
      items: [{ itemId: top.id, role: "top" }],
    });

    const explanation = {
      total: 0.82,
      factors: [
        { factor: "color", score: 0.9, weight: 0.3, message: "Navy and beige pair well." },
      ],
    };

    await db.repositories.outfits.setExplanation(outfit.id, explanation);

    const reloaded = await db.repositories.outfits.getById(outfit.id);
    expect(reloaded?.explanation).toEqual(explanation);
  });

  it("replaces garments atomically", async () => {
    const { top, bottom, shoes } = await seedWardrobe(db);
    const outfit = await db.repositories.outfits.create({
      items: [
        { itemId: top.id, role: "top" },
        { itemId: bottom.id, role: "bottom" },
      ],
    });

    await db.repositories.outfits.replaceItems(outfit.id, [
      { itemId: top.id, role: "top" },
      { itemId: shoes.id, role: "footwear" },
    ]);

    const reloaded = await db.repositories.outfits.getById(outfit.id);
    expect(reloaded?.items.map((i) => i.itemId).sort()).toEqual([top.id, shoes.id].sort());
  });

  it("cascades history and feedback when an outfit is deleted", async () => {
    const { top } = await seedWardrobe(db);
    const outfit = await db.repositories.outfits.create({
      items: [{ itemId: top.id, role: "top" }],
    });

    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-12",
      wornAt: "2026-10-12T09:00:00.000Z",
      snapshot: [],
    });
    await db.repositories.feedback.record({ outfitId: outfit.id, signal: "like" });

    await db.repositories.outfits.remove(outfit.id);

    expect(await db.repositories.history.list()).toHaveLength(0);
    expect(await db.repositories.feedback.listByOutfit(outfit.id)).toHaveLength(0);
  });

  it("counts how many outfits use an item", async () => {
    const { top, bottom, shoes } = await seedWardrobe(db);

    await db.repositories.outfits.create({
      items: [
        { itemId: top.id, role: "top" },
        { itemId: shoes.id, role: "footwear" },
      ],
    });
    await db.repositories.outfits.create({
      items: [
        { itemId: top.id, role: "top" },
        { itemId: bottom.id, role: "bottom" },
      ],
    });

    expect(await db.repositories.outfits.countUsingItem(top.id)).toBe(2);
    expect(await db.repositories.outfits.countUsingItem(bottom.id)).toBe(1);
    expect(await db.repositories.outfits.countUsingItem("never-used")).toBe(0);
  });

  it("finds an outfit by its exact garment set", async () => {
    const { top, bottom, shoes } = await seedWardrobe(db);

    const outfit = await db.repositories.outfits.create({
      source: "recommended",
      items: [
        { itemId: top.id, role: "top" },
        { itemId: bottom.id, role: "bottom" },
        { itemId: shoes.id, role: "footwear" },
      ],
    });

    const found = await db.repositories.outfits.findByItemIds(
      [shoes.id, top.id, bottom.id],
      "recommended",
    );
    expect(found?.id).toBe(outfit.id);

    // A subset or a superset must not match.
    expect(
      await db.repositories.outfits.findByItemIds([top.id, bottom.id], "recommended"),
    ).toBeNull();

    const extra = await db.repositories.items.create({
      name: "Cap",
      category: "accessory",
      imagePath: "images/items/cap.jpg",
      primaryColor: "black",
    });
    expect(
      await db.repositories.outfits.findByItemIds(
        [top.id, bottom.id, shoes.id, extra.id],
        "recommended",
      ),
    ).toBeNull();

    expect(await db.repositories.outfits.findByItemIds([], "recommended")).toBeNull();
  });

  it("respects the source filter when matching garments", async () => {
    const { top, bottom, shoes } = await seedWardrobe(db);
    const refs = [
      { itemId: top.id, role: "top" as const },
      { itemId: bottom.id, role: "bottom" as const },
      { itemId: shoes.id, role: "footwear" as const },
    ];
    await db.repositories.outfits.create({ source: "custom", items: refs });

    expect(
      await db.repositories.outfits.findByItemIds([top.id, bottom.id, shoes.id], "recommended"),
    ).toBeNull();
    expect(
      await db.repositories.outfits.findByItemIds([top.id, bottom.id, shoes.id], "custom"),
    ).not.toBeNull();
    expect(
      await db.repositories.outfits.findByItemIds([top.id, bottom.id, shoes.id]),
    ).not.toBeNull();
  });
});
