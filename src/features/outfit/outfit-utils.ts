import type { ClothingItem } from "@/core/types/clothing";
import type { HistorySnapshotItem } from "@/core/types/history";
import type { OutfitItemRef, OutfitWithItems } from "@/core/types/outfit";
import { comboKey } from "@/core/learning";

/** Denormalised snapshot stored with each wear (survives item deletion). */
export function snapshotFromItems(items: readonly ClothingItem[]): HistorySnapshotItem[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    primaryColor: item.primaryColor,
    imagePath: item.imagePath,
  }));
}

/** Order-independent identity for an outfit's garment set. */
export function outfitSignature(itemIds: readonly string[]): string {
  return comboKey(itemIds);
}

export function refsOf(outfit: OutfitWithItems): OutfitItemRef[] {
  return outfit.items.map((item) => ({ itemId: item.itemId, role: item.role }));
}
