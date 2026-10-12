import { hashString } from "@/core/engine/rng";
import type { ClothingItem } from "@/core/types/clothing";

/**
 * Stable fingerprint of the wardrobe. Recommendations are seeded from
 * (date, wardrobeHash, nonce): adding, editing or removing an item changes the
 * hash and therefore the suggestions, while relaunching the app does not.
 */
export function wardrobeHash(items: readonly ClothingItem[]): string {
  const signature = items
    .map((item) => `${item.id}:${item.updatedAt}:${item.status}`)
    .sort()
    .join("|");

  return hashString(signature).toString(36);
}
