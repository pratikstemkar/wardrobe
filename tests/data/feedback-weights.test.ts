import { clampWeight, colorPairKey, comboKey, signForSignal } from "@/core/learning";

import { createTestDatabase, type TestDatabase } from "./helpers/test-db";

describe("feedback and learned weights", () => {
  let db: TestDatabase;

  async function seedOutfit() {
    const item = await db.repositories.items.create({
      name: "Tee",
      category: "top",
      imagePath: "images/items/tee.jpg",
      primaryColor: "white",
    });
    return db.repositories.outfits.create({ items: [{ itemId: item.id, role: "top" }] });
  }

  beforeEach(async () => {
    db = await createTestDatabase();
  });

  it("records feedback and lists it for an outfit", async () => {
    const outfit = await seedOutfit();

    const feedback = await db.repositories.feedback.record({ outfitId: outfit.id, signal: "like" });

    expect(feedback.signal).toBe("like");
    expect(feedback.createdAt).toBe("2026-10-12T09:00:00.000Z");

    const listed = await db.repositories.feedback.listByOutfit(outfit.id);
    expect(listed.map((f) => f.signal)).toEqual(["like"]);
  });

  it("filters feedback by timestamp", async () => {
    const outfit = await seedOutfit();
    await db.repositories.feedback.record({ outfitId: outfit.id, signal: "worn" });

    expect(await db.repositories.feedback.listSince("2026-10-01T00:00:00.000Z")).toHaveLength(1);
    expect(await db.repositories.feedback.listSince("2027-01-01T00:00:00.000Z")).toHaveLength(0);
  });

  it("defaults a learned weight to zero", async () => {
    expect(await db.repositories.weights.get("color_pair:navy|beige")).toBe(0);
    expect(await db.repositories.weights.getEntry("color_pair:navy|beige")).toBeNull();
  });

  it("accumulates adjustments and counts evidence", async () => {
    const key = colorPairKey("beige", "navy");

    await db.repositories.weights.adjust(key, 0.1);
    const second = await db.repositories.weights.adjust(key, 0.1);

    expect(key).toBe("color_pair:beige|navy");
    expect(second.weight).toBeCloseTo(0.2);
    expect(second.evidenceCount).toBe(2);
  });

  it("clamps weights to the [-1, 1] range in both directions", async () => {
    const key = "item:abc";

    for (let i = 0; i < 20; i += 1) {
      await db.repositories.weights.adjust(key, 0.2);
    }
    expect(await db.repositories.weights.get(key)).toBe(1);

    for (let i = 0; i < 40; i += 1) {
      await db.repositories.weights.adjust(key, -0.2);
    }
    expect(await db.repositories.weights.get(key)).toBe(-1);
  });

  it("upserts rather than duplicating keys", async () => {
    await db.repositories.weights.set("item:xyz", 0.5, 3);
    await db.repositories.weights.set("item:xyz", -0.25, 4);

    const all = await db.repositories.weights.getAll();
    expect(all).toHaveLength(1);
    expect(all[0].weight).toBeCloseTo(-0.25);
    expect(all[0].evidenceCount).toBe(4);
  });

  it("derives a stable combo key regardless of order", () => {
    expect(comboKey(["b", "a", "c"])).toBe(comboKey(["c", "a", "b"]));
  });

  it("maps feedback signals to a learning direction", () => {
    expect(signForSignal("like")).toBe(1);
    expect(signForSignal("worn")).toBe(1);
    expect(signForSignal("dislike")).toBe(-1);
    expect(signForSignal("unknown")).toBe(0);
  });

  it("clamps non-finite weights to zero", () => {
    expect(clampWeight(Number.NaN)).toBe(0);
    expect(clampWeight(2)).toBe(1);
    expect(clampWeight(-5)).toBe(-1);
  });
});
