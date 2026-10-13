import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { itemWearStats, type ItemWearStats } from "@/core/history";
import type { HistoryFilter, NewOutfitHistoryInput } from "@/core/types/history";

import { useRepositories } from "../provider";
import { historyKeys, itemKeys, recommendationKeys, weightKeys } from "./query-keys";

/** Safety bound for the per-garment stats scan (see IMPLEMENTATION notes). */
const ITEM_STATS_LIMIT = 1000;

/**
 * Any change to the wear log shifts the recommendation seed, the variety
 * penalty and the per-item counts, so refresh all of them together.
 */
function useInvalidateHistory() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: historyKeys.all }),
      queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
      queryClient.invalidateQueries({ queryKey: itemKeys.all }),
      queryClient.invalidateQueries({ queryKey: weightKeys.all }),
    ]);
  }, [queryClient]);
}

export function useRecentHistory(limit = 60) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: historyKeys.recent(limit),
    queryFn: () => repositories.history.listRecent(limit),
    initialData: [],
  });
}

/** Full wear log, filtered by date range / occasion (History screen). */
export function useHistory(filter?: HistoryFilter) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: historyKeys.list(filter),
    queryFn: () => repositories.history.list(filter),
  });
}

/** Wear count + last worn date for one garment, derived from the snapshot log. */
export function useItemWearStats(id: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: historyKeys.itemStats(id),
    queryFn: async (): Promise<ItemWearStats> => {
      const entries = await repositories.history.list({ limit: ITEM_STATS_LIMIT });
      return itemWearStats(entries, id);
    },
    enabled: id.length > 0,
    initialData: { count: 0, lastWornDate: null } satisfies ItemWearStats,
  });
}

export function useRecordWear() {
  const repositories = useRepositories();
  const invalidate = useInvalidateHistory();

  return useMutation({
    mutationFn: (input: NewOutfitHistoryInput) => repositories.history.record(input),
    onSuccess: invalidate,
  });
}

export function useDeleteHistoryEntry() {
  const repositories = useRepositories();
  const invalidate = useInvalidateHistory();

  return useMutation({
    mutationFn: (id: string) => repositories.history.remove(id),
    onSuccess: invalidate,
  });
}

export function useClearHistory() {
  const repositories = useRepositories();
  const invalidate = useInvalidateHistory();

  return useMutation({
    mutationFn: () => repositories.history.clear(),
    onSuccess: invalidate,
  });
}
