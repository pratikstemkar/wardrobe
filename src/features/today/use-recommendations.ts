import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  buildRecentWearFromHistory,
  createStaticPreferencesProvider,
  createStaticWardrobeProvider,
  recommendOutfits,
  recommendationSeed,
} from "@/core/engine";
import { createSeededRng } from "@/core/engine/rng";
import type { Recommendation } from "@/core/engine/types";
import type { Occasion } from "@/core/types/enums";
import {
  recommendationKeys,
  useItems,
  useLearnedWeights,
  useRecentHistory,
  useSeasonPreferences,
  useStylePreferences,
  useTodayPlan,
} from "@/data/hooks";
import { todayLocal } from "@/lib/dates";

import { wardrobeHash } from "@/features/engine/wardrobe-hash";

import { resolveTodayPlan } from "./today-plan";

export interface TodayRecommendations {
  recommendations: Recommendation[];
  isLoading: boolean;
  /** True while a regenerate is in flight. */
  regenerating: boolean;
  occasion: Occasion;
  setOccasion: (occasion: Occasion) => void;
  regenerate: () => void;
}

/**
 * Today's outfits: deterministic for (date, wardrobe, nonce, occasion) and
 * therefore identical across relaunches. Regenerate bumps the stored nonce.
 */
export function useRecommendations(): TodayRecommendations {
  const itemsQuery = useItems();
  const history = useRecentHistory();
  const style = useStylePreferences();
  const season = useSeasonPreferences();
  const weights = useLearnedWeights();
  const { storedPlan, isLoading: planLoading, setPlan } = useTodayPlan();

  const today = todayLocal();
  const plan = resolveTodayPlan(storedPlan, today);
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const hash = useMemo(() => wardrobeHash(items), [items]);
  const seed = recommendationSeed({
    dateLocal: today,
    wardrobeHash: hash,
    nonce: plan.nonce,
  });

  const query = useQuery({
    queryKey: recommendationKeys.for(seed, plan.occasion),
    enabled: itemsQuery.isSuccess,
    queryFn: () =>
      recommendOutfits({
        wardrobe: createStaticWardrobeProvider(
          items,
          buildRecentWearFromHistory(history.data ?? []),
        ),
        preferences: createStaticPreferencesProvider({
          style: style.data,
          season: season.data,
          learnedWeights: weights.data,
        }),
        clock: { todayLocal: () => today },
        rng: createSeededRng(seed),
        targetOccasion: plan.occasion,
        limit: 3,
      }),
  });

  const setOccasion = useCallback(
    (occasion: Occasion) => {
      void setPlan({ ...plan, occasion });
    },
    [plan, setPlan],
  );

  const regenerate = useCallback(() => {
    void setPlan({ ...plan, nonce: plan.nonce + 1 });
  }, [plan, setPlan]);

  return {
    recommendations: query.data ?? [],
    isLoading: itemsQuery.isLoading || planLoading || query.isLoading,
    regenerating: query.isFetching && !query.isLoading,
    occasion: plan.occasion,
    setOccasion,
    regenerate,
  };
}
