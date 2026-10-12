import type { ItemFilter } from "@/core/types/clothing";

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
};
