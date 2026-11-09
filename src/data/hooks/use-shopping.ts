import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  NewShoppingItemInput,
  ShoppingFilter,
  ShoppingItemPatch,
} from "@/core/types/shopping";

import { useRepositories } from "../provider";
import { shoppingKeys } from "./query-keys";

export function useShoppingItems(filter?: ShoppingFilter) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: shoppingKeys.list(filter),
    queryFn: () => repositories.shopping.list(filter),
  });
}

export function useShoppingItem(id: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: shoppingKeys.detail(id),
    queryFn: () => repositories.shopping.getById(id),
    enabled: id.length > 0,
  });
}

function useInvalidateShopping() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: shoppingKeys.all });
}

export function useCreateShoppingItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateShopping();

  return useMutation({
    mutationFn: (input: NewShoppingItemInput) => repositories.shopping.create(input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateShoppingItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateShopping();

  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ShoppingItemPatch }) =>
      repositories.shopping.update(id, patch),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useMarkShoppingBought() {
  const repositories = useRepositories();
  const invalidate = useInvalidateShopping();

  return useMutation({
    mutationFn: ({
      id,
      pricePaid,
      itemId,
      boughtAt,
    }: {
      id: string;
      pricePaid?: number | null;
      itemId?: string | null;
      boughtAt: string;
    }) => repositories.shopping.markBought(id, { pricePaid, itemId, boughtAt }),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteShoppingItem() {
  const repositories = useRepositories();
  const invalidate = useInvalidateShopping();

  return useMutation({
    mutationFn: (id: string) => repositories.shopping.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
