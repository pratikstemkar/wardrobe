import type { OutfitCandidate, OutfitPiece } from "./types";

function itemIds(outfit: OutfitCandidate): Set<string> {
  return new Set(outfit.items.map((piece) => piece.item.id));
}

function hasSameItemForRole(a: OutfitCandidate, b: OutfitCandidate, role: string): boolean {
  const idsFor = (outfit: OutfitCandidate) =>
    new Set(
      outfit.items
        .filter((piece: OutfitPiece) => piece.role === role)
        .map((piece) => piece.item.id),
    );

  const left = idsFor(a);
  const right = idsFor(b);
  if (left.size === 0 || right.size === 0) return false;
  return [...left].some((id) => right.has(id));
}

function sharesEverything(a: OutfitCandidate, b: OutfitCandidate): boolean {
  const left = itemIds(a);
  const right = itemIds(b);
  if (left.size !== right.size) return false;
  return [...left].every((id) => right.has(id));
}

/**
 * Diversity rules applied in order of strictness (ARCHITECTURE §7.4):
 *  1. no shared one-piece or top, and not the same bottom *and* footwear
 *  2. no shared one-piece or top
 *  3. not identical
 * Each rule is relaxed only when the previous one yields fewer than `limit`.
 */
const DIVERSITY_RULES: ((a: OutfitCandidate, b: OutfitCandidate) => boolean)[] = [
  (a, b) =>
    hasSameItemForRole(a, b, "one_piece") ||
    hasSameItemForRole(a, b, "top") ||
    (hasSameItemForRole(a, b, "bottom") && hasSameItemForRole(a, b, "footwear")),
  (a, b) => hasSameItemForRole(a, b, "one_piece") || hasSameItemForRole(a, b, "top"),
  (a, b) => sharesEverything(a, b),
];

export function selectDiverse<T extends { outfit: OutfitCandidate }>(
  ranked: readonly T[],
  limit: number,
): T[] {
  const picked: T[] = [];

  for (const rule of DIVERSITY_RULES) {
    for (const entry of ranked) {
      if (picked.length >= limit) return picked;
      if (picked.includes(entry)) continue;
      const conflicts = picked.some((existing) => rule(existing.outfit, entry.outfit));
      if (!conflicts) picked.push(entry);
    }
    if (picked.length >= limit) return picked;
  }

  return picked;
}
