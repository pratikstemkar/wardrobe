import type { ItemFilter } from "@/core/types/clothing";
import type { OutfitSource } from "@/core/types/enums";
import type { HistoryFilter } from "@/core/types/history";
import type { ShoppingFilter } from "@/core/types/shopping";

/** Query keys for the local wardrobe data (all state lives on the device). */
export const itemKeys = {
  all: ["items"] as const,
  lists: () => [...itemKeys.all, "list"] as const,
  list: (filter?: ItemFilter) => [...itemKeys.lists(), filter ?? null] as const,
  counts: () => [...itemKeys.all, "counts"] as const,
  details: () => [...itemKeys.all, "detail"] as const,
  detail: (id: string) => [...itemKeys.details(), id] as const,
  usage: (id: string) => [...itemKeys.all, "usage", id] as const,
};

export const outfitKeys = {
  all: ["outfits"] as const,
  lists: () => [...outfitKeys.all, "list"] as const,
  list: (filter?: { source?: OutfitSource; favoriteOnly?: boolean }) =>
    [...outfitKeys.lists(), filter ?? null] as const,
  details: () => [...outfitKeys.all, "detail"] as const,
  detail: (id: string) => [...outfitKeys.details(), id] as const,
};

export const historyKeys = {
  all: ["history"] as const,
  list: (filter?: HistoryFilter) => [...historyKeys.all, "list", filter ?? null] as const,
  recent: (limit: number) => [...historyKeys.all, "recent", limit] as const,
  /** Wear count + last worn date for a single garment (item details). */
  itemStats: (id: string) => [...historyKeys.all, "item-stats", id] as const,
};

export const weightKeys = {
  all: ["weights"] as const,
};

export const settingsKeys = {
  all: ["settings"] as const,
  one: (key: string) => [...settingsKeys.all, key] as const,
};

/** Aggregated counts shown on the Profile hub. */
export const profileKeys = {
  all: ["profile"] as const,
  stats: () => [...profileKeys.all, "stats"] as const,
};

/** Recommendation results, keyed by the seed + occasion that produced them. */
export const recommendationKeys = {
  all: ["recommendations"] as const,
  for: (seed: string, occasion: string) =>
    [...recommendationKeys.all, seed, occasion] as const,
};

/** Shopping-list entries (wish list + purchases). */
export const shoppingKeys = {
  all: ["shopping"] as const,
  lists: () => [...shoppingKeys.all, "list"] as const,
  list: (filter?: ShoppingFilter) => [...shoppingKeys.lists(), filter ?? null] as const,
  details: () => [...shoppingKeys.all, "detail"] as const,
  detail: (id: string) => [...shoppingKeys.details(), id] as const,
};
