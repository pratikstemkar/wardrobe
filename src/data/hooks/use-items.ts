import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import type {
  ClothingItemPatch,
  ItemFilter,
  NewClothingItemInput,
} from "@/core/types/clothing";
import type { ItemStatus } from "@/core/types/enums";

import { useRepositories } from "../provider";
import { itemKeys, outfitKeys } from "./query-keys";

export function useItems(filter?: ItemFilter) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: itemKeys.list(filter),
    queryFn: () => repositories.items.list(filter),
  });
}

export function useItem(id: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: itemKeys.detail(id),
    queryFn: () => repositories.items.getById(id),
    enabled: id.length > 0,
  });
}

export function useItemCounts() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: itemKeys.counts(),
    queryFn: () => repositories.items.countByStatus(),
  });
}

/** Number of saved outfits that include this item (delete-impact warning). */
export function useItemOutfitUsage(id: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: itemKeys.usage(id),
    queryFn: () => repositories.outfits.countUsingItem(id),
    enabled: id.length > 0,
  });
}

/** Wardrobe changes can affect saved outfits (cascade), so invalidate both. */
function useInvalidateWardrobe() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: itemKeys.all }),
      queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
    ]);
  }, [queryClient]);
}

export function useCreateItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateWardrobe();

  return useMutation({
    mutationFn: ({ input, id }: { input: NewClothingItemInput; id?: string }) =>
      repositories.items.create(input, id ? { id } : undefined),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateWardrobe();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ClothingItemPatch }) =>
      repositories.items.update(id, patch),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useSetItemStatus() {
  const repositories = useRepositories();
  const invalidate = useInvalidateWardrobe();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ItemStatus }) =>
      repositories.items.setStatus(id, status),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useSetItemFavorite() {
  const repositories = useRepositories();
  const invalidate = useInvalidateWardrobe();

  return useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      repositories.items.setFavorite(id, isFavorite),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateWardrobe();

  return useMutation({
    mutationFn: (id: string) => repositories.items.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
