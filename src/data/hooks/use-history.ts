import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { NewOutfitHistoryInput } from "@/core/types/history";

import { useRepositories } from "../provider";
import { historyKeys, itemKeys, recommendationKeys } from "./query-keys";

export function useRecentHistory(limit = 60) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: historyKeys.recent(limit),
    queryFn: () => repositories.history.listRecent(limit),
    initialData: [],
  });
}

export function useRecordWear() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: NewOutfitHistoryInput) => repositories.history.record(input),
    onSuccess: async () => {
      // Recent wear feeds the recommendation engine, so refresh both.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: historyKeys.all }),
        queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
        queryClient.invalidateQueries({ queryKey: itemKeys.all }),
      ]);
    },
  });
}
