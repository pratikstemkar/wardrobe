import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { colorHex } from "@/core/color/palette";
import {
  buildRecentWearFromHistory,
  createStaticPreferencesProvider,
  createStaticWardrobeProvider,
  recommendOutfits,
} from "@/core/engine";
import { createSeededRng } from "@/core/engine/rng";
import type { Recommendation } from "@/core/engine/types";
import { evaluateCandidate, type CandidateDraft, type CandidateVerdict } from "@/core/shopping";
import type { ClothingItem } from "@/core/types/clothing";
import {
  useItems,
  useLearnedWeights,
  useRecentHistory,
  useSeasonPreferences,
  useStylePreferences,
} from "@/data/hooks";
import { nowIso, todayLocal } from "@/lib/dates";

/** Synthid id for the candidate, so preview outfits can be filtered. */
export const CANDIDATE_ID = "__candidate__";

function draftToItem(draft: CandidateDraft): ClothingItem {
  const primary = draft.colors[0] ?? "grey";
  return {
    id: CANDIDATE_ID,
    name: "This piece",
    category: draft.category,
    subcategory: null,
    imagePath: "",
    thumbnailPath: null,
    primaryColor: primary,
    primaryColorHex: colorHex(primary),
    secondaryColors: [...draft.colors.slice(1)],
    pattern: "solid",
    formality: draft.formality ?? 2,
    seasons: draft.seasons && draft.seasons.length > 0 ? [...draft.seasons] : ["all"],
    occasions: [],
    fit: null,
    material: null,
    status: "available",
    isFavorite: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

export interface InStoreVerdict {
  verdict: CandidateVerdict | null;
  /** Sample outfits the candidate would complete, best first. */
  previews: Recommendation[];
}

/**
 * Scores a candidate garment against the wardrobe and previews the outfits it
 * would unlock, by running the real engine with a synthetic item added to the
 * available pool.
 */
export function useInStoreVerdict(draft: CandidateDraft | null): InStoreVerdict {
  const itemsQuery = useItems();
  const history = useRecentHistory();
  const style = useStylePreferences();
  const season = useSeasonPreferences();
  const weights = useLearnedWeights();

  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);
  const today = todayLocal();

  const verdict = useMemo(
    () => (draft ? evaluateCandidate(draft, items, style.data) : null),
    [draft, items, style.data],
  );

  const signature = draft
    ? `${draft.category}|${[...draft.colors].sort().join(",")}|${draft.formality ?? ""}|${[
        ...(draft.seasons ?? []),
      ].join(",")}`
    : "none";

  const occasion = style.data.occasions[0] ?? "casual";
  const candidate = useMemo(() => (draft ? draftToItem(draft) : null), [draft]);

  const previewQuery = useQuery({
    queryKey: ["in-store-preview", signature, occasion],
    enabled: Boolean(candidate) && itemsQuery.isSuccess,
    queryFn: async (): Promise<Recommendation[]> => {
      const pool = candidate ? [...items, candidate] : items;
      const results = await recommendOutfits({
        wardrobe: createStaticWardrobeProvider(pool, buildRecentWearFromHistory(history.data ?? [])),
        preferences: createStaticPreferencesProvider({
          style: style.data,
          season: season.data,
          learnedWeights: weights.data,
        }),
        clock: { todayLocal: () => today },
        rng: createSeededRng(`${signature}|preview`),
        targetOccasion: occasion,
        limit: 12,
      });
      return results
        .filter((result) => result.outfit.items.some((piece) => piece.item.id === CANDIDATE_ID))
        .slice(0, 3);
    },
  });

  return {
    verdict,
    previews: previewQuery.data ?? [],
  };
}
