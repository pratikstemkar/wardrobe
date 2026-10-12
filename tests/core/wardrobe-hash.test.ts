import { wardrobeHash } from "@/features/engine/wardrobe-hash";

import { makeItem, sampleWardrobe } from "./engine/helpers";

describe("wardrobe hash", () => {
  it("is stable for the same wardrobe", () => {
    expect(wardrobeHash(sampleWardrobe())).toBe(wardrobeHash(sampleWardrobe()));
  });

  it("does not depend on item order", () => {
    const items = sampleWardrobe();
    expect(wardrobeHash(items)).toBe(wardrobeHash([...items].reverse()));
  });

  it("changes when an item is added", () => {
    const items = sampleWardrobe();
    const withExtra = [...items, makeItem({ id: "new", category: "top" })];
    expect(wardrobeHash(withExtra)).not.toBe(wardrobeHash(items));
  });

  it("changes when an item is edited", () => {
    const items = sampleWardrobe();
    const edited = items.map((item) =>
      item.id === "top-navy" ? { ...item, updatedAt: "2026-11-01T00:00:00.000Z" } : item,
    );
    expect(wardrobeHash(edited)).not.toBe(wardrobeHash(items));
  });

  it("changes when an item's status changes", () => {
    const items = sampleWardrobe();
    const laundry = items.map((item) =>
      item.id === "top-navy" ? { ...item, status: "laundry" as const } : item,
    );
    expect(wardrobeHash(laundry)).not.toBe(wardrobeHash(items));
  });

  it("is a short stable string", () => {
    const hash = wardrobeHash(sampleWardrobe());
    expect(hash).toMatch(/^[0-9a-z]+$/);
    expect(hash.length).toBeLessThanOrEqual(8);
  });

  it("handles an empty wardrobe", () => {
    expect(wardrobeHash([])).toBe(wardrobeHash([]));
  });
});
