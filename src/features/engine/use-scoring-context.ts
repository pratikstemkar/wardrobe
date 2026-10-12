import { useMemo } from "react";

import { buildRecentWearFromHistory } from "@/core/engine/providers";
import { resolveSeason } from "@/core/engine/season";
import type { ScoringContext } from "@/core/engine/types";
import type { Occasion } from "@/core/types/enums";
import {
  useLearnedWeights,
  useRecentHistory,
  useSeasonPreferences,
  useStylePreferences,
} from "@/data/hooks";
import { todayLocal } from "@/lib/dates";

/**
 * Builds the engine's scoring context from live app state, so an outfit can be
 * re-scored immediately after a swap or a preference change.
 */
export function useScoringContext(targetOccasion: Occasion): ScoringContext {
  const history = useRecentHistory();
  const style = useStylePreferences();
  const season = useSeasonPreferences();
  const weights = useLearnedWeights();

  const today = todayLocal();

  return useMemo<ScoringContext>(
    () => ({
      season: resolveSeason(today, season.data),
      targetOccasion,
      stylePreferences: style.data,
      learnedWeights: weights.data,
      recentWear: buildRecentWearFromHistory(history.data ?? []),
      todayLocal: today,
    }),
    [today, targetOccasion, season.data, style.data, weights.data, history.data],
  );
}
