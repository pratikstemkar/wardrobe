import { getSchemaVersion } from "@/data/migrations/runner";

import { createTestDatabase } from "./helpers/test-db";

const EXPECTED_TABLES = [
  "app_settings",
  "clothing_items",
  "learned_weights",
  "outfit_feedback",
  "outfit_history",
  "outfit_items",
  "outfits",
  "shopping_items",
];

const EXPECTED_INDEXES = [
  "idx_feedback_outfit",
  "idx_history_date",
  "idx_history_outfit",
  "idx_items_category_status",
  "idx_items_color",
  "idx_items_status",
  "idx_outfit_items_item",
  "idx_shopping_category",
  "idx_shopping_status",
  "uq_outfit_single_role",
];

describe("database migrations", () => {
  it("migrates a fresh database to the latest version", async () => {
    const db = await createTestDatabase({ migrate: false });

    expect(await getSchemaVersion(db.executor)).toBe(0);

    const version = await db.migrate();

    expect(version).toBe(2);
    expect(await getSchemaVersion(db.executor)).toBe(2);
  });

  it("creates every expected table", async () => {
    const db = await createTestDatabase();

    const rows = await db.executor.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );

    expect(rows.map((row) => row.name)).toEqual(EXPECTED_TABLES);
  });

  it("creates every expected index", async () => {
    const db = await createTestDatabase();

    const rows = await db.executor.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );

    expect(rows.map((row) => row.name)).toEqual(EXPECTED_INDEXES);
  });

  it("is idempotent when run again", async () => {
    const db = await createTestDatabase();

    expect(await db.migrate()).toBe(2);
    expect(await getSchemaVersion(db.executor)).toBe(2);
  });

  it("rejects a formality outside 0–4", async () => {
    const db = await createTestDatabase();

    await expect(
      db.executor.runAsync(
        "INSERT INTO clothing_items (id, name, category, image_path, primary_color, formality) VALUES (?,?,?,?,?,?)",
        ["bad-formality", "Bad", "top", "images/items/a.jpg", "black", 9],
      ),
    ).rejects.toThrow();
  });

  it("rejects an unknown category", async () => {
    const db = await createTestDatabase();

    await expect(
      db.executor.runAsync(
        "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
        ["bad-category", "Bad", "hat", "images/items/a.jpg", "black"],
      ),
    ).rejects.toThrow();
  });

  it("rejects a blank item name", async () => {
    const db = await createTestDatabase();

    await expect(
      db.executor.runAsync(
        "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
        ["blank-name", "   ", "top", "images/items/a.jpg", "black"],
      ),
    ).rejects.toThrow();
  });

  it("allows only one structural role per outfit", async () => {
    const db = await createTestDatabase();
    const { executor } = db;

    await executor.runAsync(
      "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
      ["item-a", "Tee", "top", "images/items/item-a.jpg", "white"],
    );
    await executor.runAsync(
      "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
      ["item-b", "Shirt", "top", "images/items/item-b.jpg", "navy"],
    );
    await executor.runAsync("INSERT INTO outfits (id, source) VALUES (?,?)", ["outfit-1", "custom"]);
    await executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
      "outfit-1",
      "item-a",
      "top",
    ]);

    await expect(
      executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
        "outfit-1",
        "item-b",
        "top",
      ]),
    ).rejects.toThrow();
  });

  it("allows multiple accessories in one outfit", async () => {
    const db = await createTestDatabase();
    const { executor } = db;

    for (const id of ["acc-1", "acc-2"]) {
      await executor.runAsync(
        "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
        [id, id, "accessory", `images/items/${id}.jpg`, "black"],
      );
    }
    await executor.runAsync("INSERT INTO outfits (id, source) VALUES (?,?)", ["outfit-2", "custom"]);

    await executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
      "outfit-2",
      "acc-1",
      "accessory",
    ]);
    await executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
      "outfit-2",
      "acc-2",
      "accessory",
    ]);

    const rows = await executor.getAllAsync("SELECT * FROM outfit_items WHERE outfit_id = ?", [
      "outfit-2",
    ]);
    expect(rows).toHaveLength(2);
  });

  it("cascades outfit_items when a clothing item is deleted", async () => {
    const db = await createTestDatabase();
    const { executor } = db;

    await executor.runAsync(
      "INSERT INTO clothing_items (id, name, category, image_path, primary_color) VALUES (?,?,?,?,?)",
      ["item-c", "Jeans", "bottom", "images/items/item-c.jpg", "denim"],
    );
    await executor.runAsync("INSERT INTO outfits (id, source) VALUES (?,?)", ["outfit-3", "custom"]);
    await executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
      "outfit-3",
      "item-c",
      "bottom",
    ]);

    await executor.runAsync("DELETE FROM clothing_items WHERE id = ?", ["item-c"]);

    const remaining = await executor.getAllAsync("SELECT * FROM outfit_items");
    expect(remaining).toHaveLength(0);
  });

  it("cascades history and feedback when an outfit is deleted", async () => {
    const db = await createTestDatabase();
    const { executor } = db;

    await executor.runAsync("INSERT INTO outfits (id, source) VALUES (?,?)", ["outfit-4", "custom"]);
    await executor.runAsync(
      "INSERT INTO outfit_history (id, outfit_id, worn_date, snapshot_json) VALUES (?,?,?,?)",
      ["hist-1", "outfit-4", "2026-10-12", "[]"],
    );
    await executor.runAsync("INSERT INTO outfit_feedback (id, outfit_id, signal) VALUES (?,?,?)", [
      "fb-1",
      "outfit-4",
      "like",
    ]);

    await executor.runAsync("DELETE FROM outfits WHERE id = ?", ["outfit-4"]);

    expect(await executor.getAllAsync("SELECT * FROM outfit_history")).toHaveLength(0);
    expect(await executor.getAllAsync("SELECT * FROM outfit_feedback")).toHaveLength(0);
  });

  it("rejects a row referencing a missing item", async () => {
    const db = await createTestDatabase();
    const { executor } = db;

    await executor.runAsync("INSERT INTO outfits (id, source) VALUES (?,?)", ["outfit-5", "custom"]);

    await expect(
      executor.runAsync("INSERT INTO outfit_items (outfit_id, item_id, role) VALUES (?,?,?)", [
        "outfit-5",
        "does-not-exist",
        "top",
      ]),
    ).rejects.toThrow();
  });
});
