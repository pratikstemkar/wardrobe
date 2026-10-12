import { ENGINE_CONFIG } from "./config";
import { selectDiverse } from "./diversity";
import { explainCandidate } from "./explain";
import { bucketByRole, canFormOutfit, enumerateCandidates, filterBySeason } from "./roles";
import { resolveSeason } from "./season";
import { scoreCandidate } from "./score";
import type { Recommendation, RecommendationInput, ScoringContext } from "./types";

/**
 * Deterministic outfit recommendation (ARCHITECTURE §7.2).
 *
 * Same inputs + same seed ⇒ same result. Returns fewer than `limit` outfits when
 * the wardrobe cannot support that many distinct combinations, and an empty
 * array when no valid outfit exists at all.
 */
export async function recommendOutfits(
  input: RecommendationInput,
): Promise<Recommendation[]> {
  const limit = Math.max(1, input.limit ?? 3);
  const todayLocal = input.clock.todayLocal();

  const [items, recentWear, stylePreferences, seasonPreferences, learnedWeights] =
    await Promise.all([
      input.wardrobe.availableItems(),
      input.wardrobe.recentWear(),
      input.preferences.style(),
      input.preferences.season(),
      input.preferences.learnedWeights(),
    ]);

  const season = resolveSeason(todayLocal, seasonPreferences);
  const buckets = filterBySeason(bucketByRole(items), season);

  if (!canFormOutfit(buckets)) {
    return [];
  }

  const candidates = enumerateCandidates(buckets, input.rng);
  if (candidates.length === 0) {
    return [];
  }

  const context: ScoringContext = {
    season,
    targetOccasion: input.targetOccasion ?? "casual",
    stylePreferences,
    learnedWeights,
    recentWear,
    todayLocal,
  };

  const scored = candidates.map((candidate, index) => {
    const { breakdown, total } = scoreCandidate(candidate, context);
    return {
      candidate,
      breakdown,
      score: total,
      index,
      // Deterministic jitter breaks ties without changing reported scores.
      rank: total + input.rng() * ENGINE_CONFIG.tieBreakJitter,
    };
  });

  scored.sort((a, b) => b.rank - a.rank || a.index - b.index);

  const picked = selectDiverse(
    scored.map((entry) => ({ outfit: entry.candidate, entry })),
    limit,
  );

  return picked.map(({ entry }) => ({
    outfit: entry.candidate,
    score: entry.score,
    breakdown: entry.breakdown,
    explanation: explainCandidate(entry.candidate, entry.breakdown, context),
  }));
}
