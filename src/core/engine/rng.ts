/**
 * Deterministic pseudo-randomness (ARCHITECTURE §7, ADR-007).
 *
 * The engine never uses `Math.random`: a seeded generator keeps recommendations
 * stable for a given (date, wardrobe, nonce) and makes the test suite
 * reproducible.
 */

export type Rng = () => number;

/** mulberry32 — small, fast, good enough for tie-breaking/resampling. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a — stable string → 32-bit hash. */
export function hashString(value: string): number {
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRng(seed: string): Rng {
  return mulberry32(hashString(seed));
}

/**
 * Seed for a day's recommendations. Callers pass the same inputs to reproduce
 * the same outfits; "regenerate" increments the nonce.
 */
export function recommendationSeed(params: {
  dateLocal: string;
  wardrobeHash: string;
  nonce: number;
}): string {
  return `${params.dateLocal}|${params.wardrobeHash}|${params.nonce}`;
}

/** Fisher–Yates shuffle driven by the supplied generator. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(rng() * (index + 1));
    const temporary = result[index];
    result[index] = result[swapWith];
    result[swapWith] = temporary;
  }
  return result;
}
