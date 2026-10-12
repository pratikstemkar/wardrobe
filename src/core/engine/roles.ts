import type { ClothingItem } from "../types/clothing";
import type { ClothingCategory, OutfitRole, Season } from "../types/enums";

import { ENGINE_CONFIG } from "./config";
import { shuffle, type Rng } from "./rng";
import type { OutfitCandidate, OutfitPiece } from "./types";

export type RoleBuckets = Record<OutfitRole, ClothingItem[]>;

export function bucketByRole(items: readonly ClothingItem[]): RoleBuckets {
  const buckets: RoleBuckets = {
    top: [],
    bottom: [],
    one_piece: [],
    outerwear: [],
    footwear: [],
    accessory: [],
  };

  for (const item of items) {
    buckets[item.category].push(item);
  }

  return buckets;
}

export function categoryToRole(category: ClothingCategory): OutfitRole {
  return category;
}

/** A wearable outfit needs footwear plus either a top+bottom or a one-piece. */
export function canFormOutfit(buckets: RoleBuckets): boolean {
  const hasFootwear = buckets.footwear.length > 0;
  const hasTwoPiece = buckets.top.length > 0 && buckets.bottom.length > 0;
  const hasOnePiece = buckets.one_piece.length > 0;
  return hasFootwear && (hasTwoPiece || hasOnePiece);
}

/** Drops items that explicitly do not suit the season (`all` always passes). */
export function filterBySeason(buckets: RoleBuckets, season: Season): RoleBuckets {
  const keep = (item: ClothingItem) =>
    item.seasons.length === 0 || item.seasons.includes("all") || item.seasons.includes(season);

  return {
    top: buckets.top.filter(keep),
    bottom: buckets.bottom.filter(keep),
    one_piece: buckets.one_piece.filter(keep),
    outerwear: buckets.outerwear.filter(keep),
    footwear: buckets.footwear.filter(keep),
    accessory: buckets.accessory.filter(keep),
  };
}

function buildBases(buckets: RoleBuckets): OutfitPiece[][] {
  const bases: OutfitPiece[][] = [];

  for (const top of buckets.top) {
    for (const bottom of buckets.bottom) {
      bases.push([
        { role: "top", item: top },
        { role: "bottom", item: bottom },
      ]);
    }
  }

  for (const piece of buckets.one_piece) {
    bases.push([{ role: "one_piece", item: piece }]);
  }

  return bases;
}

function buildAccessoryOptions(accessories: readonly ClothingItem[]): OutfitPiece[][] {
  const pool = [...accessories]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, ENGINE_CONFIG.accessoryPoolLimit);

  const options: OutfitPiece[][] = [[]];
  for (const item of pool) {
    options.push([{ role: "accessory", item }]);
  }

  if (ENGINE_CONFIG.maxAccessories >= 2) {
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        options.push([
          { role: "accessory", item: pool[i] },
          { role: "accessory", item: pool[j] },
        ]);
      }
    }
  }

  return options;
}

/**
 * Bounded candidate generation (ARCHITECTURE §7.2).
 *
 * Enumerates every valid combination when the space is small; for larger
 * wardrobes it produces at most `cap` candidates by walking a seeded shuffle,
 * so results stay deterministic and generation cannot explode.
 */
export function enumerateCandidates(
  buckets: RoleBuckets,
  rng: Rng,
  cap: number = ENGINE_CONFIG.candidateCap,
): OutfitCandidate[] {
  const bases = buildBases(buckets);
  if (bases.length === 0 || buckets.footwear.length === 0) return [];

  const outerwearOptions: (OutfitPiece | null)[] = [
    null,
    ...buckets.outerwear.map((item) => ({ role: "outerwear" as const, item })),
  ];
  const accessoryOptions = buildAccessoryOptions(buckets.accessory);

  const candidates: OutfitCandidate[] = [];

  for (const base of shuffle(bases, rng)) {
    const footwear = shuffle(buckets.footwear, rng);
    const layers = shuffle(outerwearOptions, rng);
    const extras = shuffle(accessoryOptions, rng);

    for (const shoe of footwear) {
      for (const layer of layers) {
        for (const extra of extras) {
          const items: OutfitPiece[] = [...base, { role: "footwear", item: shoe }];
          if (layer) items.push(layer);
          items.push(...extra);

          candidates.push({ items });
          if (candidates.length >= cap) return candidates;
        }
      }
    }
  }

  return candidates;
}
