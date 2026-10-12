import {
  createSeededRng,
  hashString,
  mulberry32,
  recommendationSeed,
  shuffle,
} from "@/core/engine/rng";

function take(rng: () => number, count: number): number[] {
  return Array.from({ length: count }, () => rng());
}

describe("seeded randomness", () => {
  it("produces a reproducible sequence for a seed", () => {
    const first = take(mulberry32(12345), 5);
    const second = take(mulberry32(12345), 5);
    expect(first).toEqual(second);
  });

  it("produces different sequences for different seeds", () => {
    expect(take(mulberry32(1), 5)).not.toEqual(take(mulberry32(2), 5));
  });

  it("stays within [0, 1)", () => {
    const values = take(mulberry32(7), 200);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });

  it("hashes strings deterministically and distinctly", () => {
    expect(hashString("2026-10-12|abc|0")).toBe(hashString("2026-10-12|abc|0"));
    expect(hashString("a")).not.toBe(hashString("b"));
  });

  it("builds a reproducible generator from a seed string", () => {
    expect(take(createSeededRng("day-1"), 4)).toEqual(take(createSeededRng("day-1"), 4));
    expect(take(createSeededRng("day-1"), 4)).not.toEqual(take(createSeededRng("day-2"), 4));
  });

  it("formats a stable recommendation seed", () => {
    expect(
      recommendationSeed({ dateLocal: "2026-10-12", wardrobeHash: "w1", nonce: 0 }),
    ).toBe("2026-10-12|w1|0");
    expect(
      recommendationSeed({ dateLocal: "2026-10-12", wardrobeHash: "w1", nonce: 0 }),
    ).not.toBe(recommendationSeed({ dateLocal: "2026-10-12", wardrobeHash: "w1", nonce: 1 }));
  });

  it("shuffles deterministically without losing elements", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];

    const first = shuffle(items, createSeededRng("shuffle"));
    const second = shuffle(items, createSeededRng("shuffle"));

    expect(first).toEqual(second);
    expect([...first].sort((a, b) => a - b)).toEqual(items);
  });

  it("actually reorders when asked (over many attempts)", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const reordered = new Set<string>();

    for (let seed = 0; seed < 20; seed += 1) {
      reordered.add(shuffle(items, mulberry32(seed)).join(","));
    }

    expect(reordered.size).toBeGreaterThan(1);
  });
});
