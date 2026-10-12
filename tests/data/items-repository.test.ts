import type { NewClothingItemInput } from "@/core/types/clothing";

import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

function item(overrides: Partial<NewClothingItemInput> = {}): NewClothingItemInput {
  return {
    name: "Oxford shirt",
    category: "top",
    imagePath: "images/items/item-001.jpg",
    thumbnailPath: "images/items/item-001.thumb.jpg",
    primaryColor: "navy",
    ...overrides,
  };
}

describe("items repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("creates an item with defaults and a derived colour hex", async () => {
    const created = await db.repositories.items.create(item());

    expect(created.id).toBe("id-001");
    expect(created.name).toBe("Oxford shirt");
    expect(created.category).toBe("top");
    expect(created.primaryColor).toBe("navy");
    expect(created.primaryColorHex).toBe("#1F2A44");
    expect(created.pattern).toBe("solid");
    expect(created.formality).toBe(2);
    expect(created.seasons).toEqual(["all"]);
    expect(created.occasions).toEqual([]);
    expect(created.secondaryColors).toEqual([]);
    expect(created.status).toBe("available");
    expect(created.isFavorite).toBe(false);
    expect(created.createdAt).toBe("2026-10-12T09:00:00.000Z");
  });

  it("returns null for an unknown id", async () => {
    expect(await db.repositories.items.getById("nope")).toBeNull();
  });

  it("rejects an invalid input via Zod", async () => {
    await expect(
      db.repositories.items.create(item({ name: "" })),
    ).rejects.toThrow();
  });

  it("filters by status, category, colour and name", async () => {
    await db.repositories.items.create(item({ name: "Navy tee", category: "top", primaryColor: "navy" }));
    await db.repositories.items.create(item({ name: "Black jeans", category: "bottom", primaryColor: "black" }));
    await db.repositories.items.create(
      item({ name: "Archived coat", category: "outerwear", primaryColor: "olive", status: "archived" }),
    );

    expect((await db.repositories.items.list()).length).toBe(3);
    expect((await db.repositories.items.list({ category: "bottom" })).map((i) => i.name)).toEqual([
      "Black jeans",
    ]);
    expect((await db.repositories.items.list({ status: "archived" })).map((i) => i.name)).toEqual([
      "Archived coat",
    ]);
    expect((await db.repositories.items.list({ color: "navy" })).map((i) => i.name)).toEqual([
      "Navy tee",
    ]);
    expect((await db.repositories.items.list({ search: "jeans" })).map((i) => i.name)).toEqual([
      "Black jeans",
    ]);
  });

  it("treats 'all' seasons as matching any season and excludes explicit mismatches", async () => {
    await db.repositories.items.create(item({ name: "All-season tee", seasons: ["all"] }));
    await db.repositories.items.create(item({ name: "Summer shorts", seasons: ["summer"] }));

    const winter = await db.repositories.items.list({ season: "winter" });
    expect(winter.map((i) => i.name)).toEqual(["All-season tee"]);

    const summer = await db.repositories.items.list({ season: "summer" });
    expect(summer.map((i) => i.name).sort()).toEqual(["All-season tee", "Summer shorts"]);
  });

  it("treats an item with no occasions as broadly wearable", async () => {
    await db.repositories.items.create(item({ name: "Plain tee", occasions: [] }));
    await db.repositories.items.create(item({ name: "Work blazer", occasions: ["work"] }));

    const party = await db.repositories.items.list({ occasion: "party" });
    expect(party.map((i) => i.name)).toEqual(["Plain tee"]);
  });

  it("merges patches and can clear a nullable field explicitly", async () => {
    const created = await db.repositories.items.create(item({ subcategory: "oxford", material: "cotton" }));

    const renamed = await db.repositories.items.update(created.id, { name: "Formal shirt" });
    expect(renamed.name).toBe("Formal shirt");
    expect(renamed.subcategory).toBe("oxford");
    expect(renamed.material).toBe("cotton");

    const cleared = await db.repositories.items.update(created.id, { subcategory: null });
    expect(cleared.subcategory).toBeNull();
    expect(cleared.name).toBe("Formal shirt");
  });

  it("throws when updating a missing item", async () => {
    await expect(db.repositories.items.update("missing", { name: "x" })).rejects.toThrow();
  });

  it("moves items between statuses and toggles favourites", async () => {
    const created = await db.repositories.items.create(item());

    const laundry = await db.repositories.items.setStatus(created.id, "laundry");
    expect(laundry.status).toBe("laundry");

    const favourite = await db.repositories.items.setFavorite(created.id, true);
    expect(favourite.isFavorite).toBe(true);
  });

  it("cascades outfit_items but keeps the outfit when an item is removed", async () => {
    const top = await db.repositories.items.create(item({ name: "Tee", category: "top" }));
    const bottom = await db.repositories.items.create(
      item({ name: "Jeans", category: "bottom", primaryColor: "denim" }),
    );
    const outfit = await db.repositories.outfits.create({
      items: [
        { itemId: top.id, role: "top" },
        { itemId: bottom.id, role: "bottom" },
      ],
    });

    await db.repositories.items.remove(top.id);

    const after = await db.repositories.outfits.getById(outfit.id);
    expect(after).not.toBeNull();
    expect(after?.items.map((i) => i.itemId)).toEqual([bottom.id]);

    const orphanRows = await db.executor.getAllAsync("SELECT * FROM outfit_items WHERE item_id = ?", [
      top.id,
    ]);
    expect(orphanRows).toHaveLength(0);
  });

  it("counts items per status", async () => {
    await db.repositories.items.create(item({ name: "A" }));
    await db.repositories.items.create(item({ name: "B", status: "laundry" }));
    await db.repositories.items.create(item({ name: "C", status: "archived" }));

    expect(await db.repositories.items.countByStatus()).toEqual({
      available: 1,
      laundry: 1,
      archived: 1,
    });
  });

  it("lists every referenced image path including thumbnails", async () => {
    await db.repositories.items.create(
      item({ imagePath: "images/items/a.jpg", thumbnailPath: "images/items/a.thumb.jpg" }),
    );
    await db.repositories.items.create(item({ imagePath: "images/items/b.jpg", thumbnailPath: null }));

    const paths = await db.repositories.items.listReferencedImagePaths();
    expect(paths.sort()).toEqual([
      "images/items/a.jpg",
      "images/items/a.thumb.jpg",
      "images/items/b.jpg",
    ]);
  });

  it("honours a caller-supplied id so it can match the image file name", async () => {
    const created = await db.repositories.items.create(item(), { id: "img-42" });

    expect(created.id).toBe("img-42");
    expect(await db.repositories.items.getById("img-42")).not.toBeNull();
  });
});
