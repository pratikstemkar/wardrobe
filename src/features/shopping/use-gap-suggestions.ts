import { useMemo } from "react";

import { resolveSeason } from "@/core/engine/season";
import { analyzeGaps, type GapSuggestion, type PlannedEntry } from "@/core/gaps";
import {
  useItems,
  useSeasonPreferences,
  useShoppingItems,
  useStylePreferences,
} from "@/data/hooks";
import { todayLocal } from "@/lib/dates";

export interface GapAnalysis {
  suggestions: GapSuggestion[];
  /** True while the underlying wardrobe/list queries are still loading. */
  isLoading: boolean;
}

/**
 * "What should I buy?" — derived from the live wardrobe, the user's common
 * occasions, the current season and what is already on the to-buy list.
 */
export function useGapSuggestions(): GapAnalysis {
  const itemsQuery = useItems();
  const style = useStylePreferences();
  const season = useSeasonPreferences();
  const plannedQuery = useShoppingItems({ status: "to_buy" });

  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);
  const planned = useMemo(() => plannedQuery.data ?? [], [plannedQuery.data]);

  const suggestions = useMemo(() => {
    const entries: PlannedEntry[] = planned.map((entry) => ({
      category: entry.category,
      colors: entry.colors,
    }));

    return analyzeGaps({
      items,
      occasions: style.data.occasions,
      season: resolveSeason(todayLocal(), season.data),
      planned: entries,
    });
  }, [items, planned, style.data.occasions, season.data]);

  return {
    suggestions,
    isLoading: itemsQuery.isLoading || plannedQuery.isLoading,
  };
}
