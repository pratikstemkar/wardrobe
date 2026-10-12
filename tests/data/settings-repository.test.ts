import { z } from "zod";

import { SETTINGS_KEYS, stylePreferencesSchema } from "@/core/types/settings";

import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

describe("settings repository", () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("round-trips a JSON value", async () => {
    await db.repositories.settings.set(SETTINGS_KEYS.themeMode, "dark");
    expect(await db.repositories.settings.get(SETTINGS_KEYS.themeMode)).toBe("dark");
  });

  it("returns null for a missing key", async () => {
    expect(await db.repositories.settings.get(SETTINGS_KEYS.themeMode)).toBeNull();
  });

  it("overwrites an existing key", async () => {
    await db.repositories.settings.set(SETTINGS_KEYS.themeMode, "light");
    await db.repositories.settings.set(SETTINGS_KEYS.themeMode, "system");
    expect(await db.repositories.settings.get(SETTINGS_KEYS.themeMode)).toBe("system");
  });

  it("validates with a schema and fills defaults", async () => {
    await db.repositories.settings.set(SETTINGS_KEYS.stylePreferences, { preferredColors: ["navy"] });

    const prefs = await db.repositories.settings.get(
      SETTINGS_KEYS.stylePreferences,
      stylePreferencesSchema,
    );

    expect(prefs?.preferredColors).toEqual(["navy"]);
    expect(prefs?.formalityBias).toBe(0);
    expect(prefs?.occasions).toEqual([]);
  });

  it("returns null when stored data fails schema validation", async () => {
    await db.repositories.settings.set("prefs.style", { preferredColors: "not-an-array" });

    const prefs = await db.repositories.settings.get("prefs.style", stylePreferencesSchema);
    expect(prefs).toBeNull();
  });

  it("returns null when stored data is not valid JSON", async () => {
    await db.executor.runAsync("INSERT INTO app_settings (key, value) VALUES (?,?)", [
      "broken",
      "{not json",
    ]);

    expect(await db.repositories.settings.get("broken")).toBeNull();
  });

  it("removes a key", async () => {
    await db.repositories.settings.set("temp", { a: 1 });
    await db.repositories.settings.remove("temp");
    expect(await db.repositories.settings.get("temp")).toBeNull();
  });

  it("decodes all settings into a record, skipping invalid rows", async () => {
    await db.repositories.settings.set("one", 1);
    await db.repositories.settings.set("two", { nested: true });
    await db.executor.runAsync("INSERT INTO app_settings (key, value) VALUES (?,?)", [
      "bad",
      "nope",
    ]);

    const all = await db.repositories.settings.all();
    expect(all).toEqual({ one: 1, two: { nested: true } });
  });

  it("supports arbitrary schemas for domain values", async () => {
    const schema = z.object({ count: z.number().int().min(0) });
    await db.repositories.settings.set("counter", { count: 3 });

    expect(await db.repositories.settings.get("counter", schema)).toEqual({ count: 3 });
  });
});
