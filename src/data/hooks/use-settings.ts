import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  defaultSeasonPreferences,
  defaultStylePreferences,
  seasonPreferencesSchema,
  SETTINGS_KEYS,
  stylePreferencesSchema,
  todayPlanSchema,
  type SeasonPreferences,
  type StylePreferences,
  type TodayPlan,
} from "@/core/types/settings";

import { useRepositories } from "../provider";
import { recommendationKeys, settingsKeys } from "./query-keys";

export function useStylePreferences() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: settingsKeys.one(SETTINGS_KEYS.stylePreferences),
    queryFn: async () =>
      (await repositories.settings.get(
        SETTINGS_KEYS.stylePreferences,
        stylePreferencesSchema,
      )) ?? defaultStylePreferences(),
    initialData: defaultStylePreferences(),
  });
}

export function useSeasonPreferences() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: settingsKeys.one(SETTINGS_KEYS.seasonPreferences),
    queryFn: async () =>
      (await repositories.settings.get(
        SETTINGS_KEYS.seasonPreferences,
        seasonPreferencesSchema,
      )) ?? defaultSeasonPreferences(),
    initialData: defaultSeasonPreferences(),
  });
}

export function useSaveStylePreferences() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (preferences: StylePreferences) =>
      repositories.settings.set(SETTINGS_KEYS.stylePreferences, preferences),
    onSuccess: async () => {
      // Style preferences feed the engine, so today's recommendations must re-rank.
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: settingsKeys.one(SETTINGS_KEYS.stylePreferences),
        }),
        queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
      ]);
    },
  });
}

export function useSaveSeasonPreferences() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (preferences: SeasonPreferences) =>
      repositories.settings.set(SETTINGS_KEYS.seasonPreferences, preferences),
    onSuccess: async () => {
      // Season preferences change the engine's filtering, so refresh recommendations.
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: settingsKeys.one(SETTINGS_KEYS.seasonPreferences),
        }),
        queryClient.invalidateQueries({ queryKey: recommendationKeys.all }),
      ]);
    },
  });
}

/** The stored plan may belong to a previous day — callers resolve it with `today`. */
export function useTodayPlan() {
  const repositories = useRepositories();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: settingsKeys.one(SETTINGS_KEYS.todayPlan),
    queryFn: () => repositories.settings.get<TodayPlan>(SETTINGS_KEYS.todayPlan, todayPlanSchema),
  });

  const setPlan = useCallback(
    async (plan: TodayPlan) => {
      await repositories.settings.set(SETTINGS_KEYS.todayPlan, plan);
      await queryClient.invalidateQueries({
        queryKey: settingsKeys.one(SETTINGS_KEYS.todayPlan),
      });
    },
    [repositories, queryClient],
  );

  return {
    storedPlan: query.data ?? null,
    isLoading: query.isLoading,
    setPlan,
  };
}
