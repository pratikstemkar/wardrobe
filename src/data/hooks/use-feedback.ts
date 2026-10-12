import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ClothingItem } from "@/core/types/clothing";
import type { FeedbackSignal } from "@/core/types/enums";
import { LEARNING_STEP, outfitWeightKeys, signForSignal } from "@/core/learning";

import { useRepositories } from "../provider";
import type { LearnedWeightMap } from "@/core/engine/types";

import { recommendationKeys, weightKeys } from "./query-keys";

export function useLearnedWeights() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: weightKeys.all,
    queryFn: async (): Promise<LearnedWeightMap> => {
      const entries = await repositories.weights.getAll();
      return new Map(entries.map((entry) => [entry.key, entry.weight]));
    },
    initialData: new Map<string, number>(),
  });
}

export interface RecordFeedbackInput {
  outfitId: string;
  signal: FeedbackSignal;
  /** Items in the outfit — used to work out which weights to nudge. */
  items: readonly ClothingItem[];
}

/**
 * Records a feedback event and applies the learning step to every key the
 * outfit contributes to (±0.1, clamped). The engine reads these weights on the
 * next run, closing the feedback loop.
 */
export function useRecordFeedback() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ outfitId, signal, items }: RecordFeedbackInput) => {
      const feedback = await repositories.feedback.record({ outfitId, signal });

      const step = signForSignal(signal) * LEARNING_STEP;
      if (step !== 0 && items.length > 0) {
        for (const key of outfitWeightKeys(items)) {
          await repositories.weights.adjust(key, step);
        }
      }

      return feedback;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: weightKeys.all }),
        queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
      ]);
    },
  });
}

export function useOutfitFeedback(outfitId: string) {
  const repositories = useRepositories();
  return useQuery({
    queryKey: ["feedback", outfitId],
    queryFn: () => repositories.feedback.listByOutfit(outfitId),
    enabled: outfitId.length > 0,
    initialData: [],
  });
}
