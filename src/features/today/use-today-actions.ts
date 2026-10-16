import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { resolveSeason } from "@/core/engine/season";
import type { Recommendation } from "@/core/engine/types";
import { LEARNING_STEP, outfitWeightKeys } from "@/core/learning";
import { nextOutfitName } from "@/core/outfit-naming";
import type { Occasion } from "@/core/types/enums";
import { OCCASION_LABELS } from "@/core/types/labels";
import type { OutfitWithItems } from "@/core/types/outfit";
import {
  historyKeys,
  outfitKeys,
  recommendationKeys,
  useSeasonPreferences,
  weightKeys,
} from "@/data/hooks";
import { useRepositories } from "@/data/provider";
import { nowIso, todayLocal } from "@/lib/dates";

import { snapshotFromItems } from "@/features/outfit/outfit-utils";

function signatureOf(recommendation: Recommendation): string {
  return recommendation.outfit.items
    .map((piece) => piece.item.id)
    .sort()
    .join("+");
}

export interface TodayActions {
  /** Key of the recommendation currently being saved/worn. */
  pendingKey: string | null;
  error: string | null;
  clearError: () => void;
  signatureOf: (recommendation: Recommendation) => string;
  /** Persists the outfit (idempotently) and returns it, or null on failure. */
  saveRecommendation: (
    recommendation: Recommendation,
    occasion: Occasion,
  ) => Promise<OutfitWithItems | null>;
  wearRecommendation: (
    recommendation: Recommendation,
    occasion: Occasion,
  ) => Promise<OutfitWithItems | null>;
}

/**
 * Persists a recommendation (idempotently) and, for "wear", records the
 * history entry plus a feedback signal that nudges the learned weights.
 */
export function useTodayActions(): TodayActions {
  const repositories = useRepositories();
  const seasonPreferences = useSeasonPreferences();
  const queryClient = useQueryClient();
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: outfitKeys.all }),
      queryClient.invalidateQueries({ queryKey: historyKeys.all }),
      queryClient.invalidateQueries({ queryKey: weightKeys.all }),
      queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
    ]);
  }, [queryClient]);

  const persist = useCallback(
    async (recommendation: Recommendation, occasion: Occasion): Promise<OutfitWithItems> => {
      const itemIds = recommendation.outfit.items.map((piece) => piece.item.id);

      const existing = await repositories.outfits.findByItemIds(itemIds, "recommended");
      if (existing) return existing;

      const name = nextOutfitName(
        `${OCCASION_LABELS[occasion]} look`,
        await repositories.outfits.listNames(),
      );

      return repositories.outfits.create({
        name,
        source: "recommended",
        explanation: {
          total: recommendation.score,
          factors: recommendation.explanation,
          context: {
            occasion,
            season: resolveSeason(todayLocal(), seasonPreferences.data),
          },
        },
        items: recommendation.outfit.items.map((piece) => ({
          itemId: piece.item.id,
          role: piece.role,
        })),
      });
    },
    [repositories, seasonPreferences.data],
  );

  const run = useCallback(
    async <T,>(key: string, task: () => Promise<T>): Promise<T | null> => {
      setError(null);
      setPendingKey(key);
      try {
        return await task();
      } catch {
        setError("Something went wrong. Please try again.");
        return null;
      } finally {
        setPendingKey(null);
      }
    },
    [],
  );

  const saveRecommendation = useCallback(
    (recommendation: Recommendation, occasion: Occasion) =>
      run(signatureOf(recommendation), async () => {
        const outfit = await persist(recommendation, occasion);
        await invalidate();
        return outfit;
      }),
    [persist, invalidate, run],
  );

  const wearRecommendation = useCallback(
    (recommendation: Recommendation, occasion: Occasion) =>
      run(signatureOf(recommendation), async () => {
        const items = recommendation.outfit.items.map((piece) => piece.item);
        const outfit = await persist(recommendation, occasion);

        await repositories.history.record({
          outfitId: outfit.id,
          wornDate: todayLocal(),
          wornAt: nowIso(),
          season: resolveSeason(todayLocal(), seasonPreferences.data),
          occasion,
          snapshot: snapshotFromItems(items),
        });

        await repositories.feedback.record({ outfitId: outfit.id, signal: "worn" });
        for (const key of outfitWeightKeys(items)) {
          await repositories.weights.adjust(key, LEARNING_STEP);
        }

        await invalidate();
        return outfit;
      }),
    [persist, invalidate, run, repositories, seasonPreferences.data],
  );

  return {
    pendingKey,
    error,
    clearError: useCallback(() => setError(null), []),
    signatureOf,
    saveRecommendation,
    wearRecommendation,
  };
}
