import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { nextOutfitName } from "@/core/outfit-naming";
import type {
  NewOutfitInput,
  OutfitExplanation,
  OutfitItemRef,
} from "@/core/types/outfit";

import { useRepositories } from "../provider";
import { itemKeys, outfitKeys } from "./query-keys";

export function useOutfit(id: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: outfitKeys.detail(id),
    queryFn: () => repositories.outfits.getById(id),
    enabled: id.length > 0,
  });
}

export function useOutfits(filter?: { source?: "recommended" | "custom"; favoriteOnly?: boolean }) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: outfitKeys.list(filter),
    queryFn: () => repositories.outfits.list(filter),
    initialData: [],
  });
}

export interface SaveOutfitVariables {
  input: NewOutfitInput;
  /** Base for the generated name when `input.name` is blank (e.g. "Casual look"). */
  nameBase?: string;
}

export function useSaveOutfit() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ input, nameBase }: SaveOutfitVariables) => {
      const provided = input.name?.trim();
      const name =
        provided && provided.length > 0
          ? provided
          : nameBase
            ? nextOutfitName(nameBase, await repositories.outfits.listNames())
            : null;
      return repositories.outfits.create({ ...input, name });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
  });
}

export function useRenameOutfit() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string | null }) =>
      repositories.outfits.rename(id, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
  });
}

export function useSetOutfitFavorite() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      repositories.outfits.setFavorite(id, isFavorite),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
  });
}

export function useReplaceOutfitItems() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, items }: { id: string; items: OutfitItemRef[] }) =>
      repositories.outfits.replaceItems(id, items),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
  });
}

export function useSetOutfitExplanation() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, explanation }: { id: string; explanation: OutfitExplanation | null }) =>
      repositories.outfits.setExplanation(id, explanation),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
  });
}

export function useDeleteOutfit() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => repositories.outfits.remove(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
        queryClient.invalidateQueries({ queryKey: itemKeys.all }),
      ]);
    },
  });
}
