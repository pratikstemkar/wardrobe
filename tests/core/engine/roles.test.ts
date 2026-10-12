import { createSeededRng } from "@/core/engine/rng";
import {
  bucketByRole,
  canFormOutfit,
  enumerateCandidates,
  filterBySeason,
} from "@/core/engine/roles";
import type { ClothingItem } from "@/core/types/clothing";

import { makeItem, sampleWardrobe } from "./helpers";

describe("role bucketing", () => {
  it("groups items by category", () => {
    const buckets = bucketByRole(sampleWardrobe());

    expect(buckets.top).toHaveLength(3);
    expect(buckets.bottom).toHaveLength(2);
    expect(buckets.footwear).toHaveLength(2);
    expect(buckets.outerwear).toHaveLength(1);
    expect(buckets.accessory).toHaveLength(2);
    expect(buckets.one_piece).toHaveLength(0);
  });

  it("requires footwear plus either a top+bottom or a one-piece", () => {
    const short = (...items: ClothingItem[]) => canFormOutfit(bucketByRole(items));

    expect(short(makeItem({ id: "t", category: "top" }), makeItem({ id: "b", category: "bottom" }))).toBe(false);
    expect(short(makeItem({ id: "s", category: "footwear" }))).toBe(false);
    expect(short(makeItem({ id: "t", category: "top" }), makeItem({ id: "s", category: "footwear" }))).toBe(false);
    expect(
      short(
        makeItem({ id: "t", category: "top" }),
        makeItem({ id: "b", category: "bottom" }),
        makeItem({ id: "s", category: "footwear" }),
      ),
    ).toBe(true);
    expect(
      short(makeItem({ id: "d", category: "one_piece" }), makeItem({ id: "s", category: "footwear" })),
    ).toBe(true);
  });
});

describe("season filtering", () => {
  it("keeps 'all' and matching seasons, dropping the rest", () => {
    const buckets = bucketByRole([
      makeItem({ id: "a", category: "top", seasons: ["all"] }),
      makeItem({ id: "b", category: "top", seasons: ["summer"] }),
      makeItem({ id: "c", category: "top", seasons: ["winter", "autumn"] }),
    ]);

    expect(filterBySeason(buckets, "winter").top.map((item) => item.id).sort()).toEqual(["a", "c"]);
    expect(filterBySeason(buckets, "summer").top.map((item) => item.id).sort()).toEqual(["a", "b"]);
  });
});

describe("candidate generation", () => {
  it("only emits structurally valid outfits", () => {
    const candidates = enumerateCandidates(bucketByRole(sampleWardrobe()), createSeededRng("valid"));

    expect(candidates.length).toBeGreaterThan(0);

    for (const candidate of candidates) {
      const roles = candidate.items.map((piece) => piece.role);
      const twoPiece = roles.includes("top") && roles.includes("bottom");
      const onePiece = roles.includes("one_piece");

      expect(roles).toContain("footwear");
      expect(roles.filter((role) => role === "accessory").length).toBeLessThanOrEqual(2);
      expect(roles.filter((role) => role === "outerwear").length).toBeLessThanOrEqual(1);
      expect(twoPiece !== onePiece).toBe(true);
    }
  });

  it("supports one-piece outfits", () => {
    const candidates = enumerateCandidates(
      bucketByRole([
        makeItem({ id: "dress", category: "one_piece" }),
        makeItem({ id: "shoe", category: "footwear" }),
      ]),
      createSeededRng("dress"),
    );

    expect(candidates).toHaveLength(1);
    expect(candidates[0].items.map((piece) => piece.role).sort()).toEqual(["footwear", "one_piece"]);
  });

  it("treats outerwear as optional", () => {
    const candidates = enumerateCandidates(
      bucketByRole([
        makeItem({ id: "t", category: "top" }),
        makeItem({ id: "b", category: "bottom" }),
        makeItem({ id: "s", category: "footwear" }),
        makeItem({ id: "o", category: "outerwear" }),
      ]),
      createSeededRng("outer"),
    );

    expect(candidates.filter((c) => c.items.some((p) => p.role === "outerwear"))).toHaveLength(1);
    expect(candidates.filter((c) => !c.items.some((p) => p.role === "outerwear"))).toHaveLength(1);
  });

  it("enumerates fully when the space is small", () => {
    const candidates = enumerateCandidates(
      bucketByRole([
        makeItem({ id: "t", category: "top" }),
        makeItem({ id: "b", category: "bottom" }),
        makeItem({ id: "s", category: "footwear" }),
      ]),
      createSeededRng("small"),
    );

    expect(candidates).toHaveLength(1);
  });

  it("caps generation for large wardrobes", () => {
    const items = [
      ...Array.from({ length: 40 }, (_, i) => makeItem({ id: `t${i}`, category: "top" })),
      ...Array.from({ length: 40 }, (_, i) => makeItem({ id: `b${i}`, category: "bottom" })),
      ...Array.from({ length: 10 }, (_, i) => makeItem({ id: `s${i}`, category: "footwear" })),
      ...Array.from({ length: 12 }, (_, i) => makeItem({ id: `a${i}`, category: "accessory" })),
    ];

    const candidates = enumerateCandidates(bucketByRole(items), createSeededRng("cap"), 500);

    expect(candidates).toHaveLength(500);
  });

  it("produces nothing when footwear is missing", () => {
    expect(
      enumerateCandidates(
        bucketByRole([
          makeItem({ id: "t", category: "top" }),
          makeItem({ id: "b", category: "bottom" }),
        ]),
        createSeededRng("no-shoes"),
      ),
    ).toEqual([]);
  });

  it("is deterministic for a given seed", () => {
    const buckets = bucketByRole(sampleWardrobe());
    const describe = (seed: string) =>
      enumerateCandidates(buckets, createSeededRng(seed)).map((candidate) =>
        candidate.items.map((piece) => piece.item.id).join("|"),
      );

    expect(describe("same")).toEqual(describe("same"));
  });
});
