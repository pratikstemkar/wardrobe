import { colorCompatibility } from "../color/compatibility";
import { COLOR_BY_ID, type ColorId } from "../color/palette";
import { comboKey } from "../learning";
import { formalityLabel, OCCASION_LABELS, SEASON_LABELS } from "../types/labels";
import type { ExplanationFactor } from "../types/outfit";

import { ENGINE_CONFIG } from "./config";
import { daysBetween } from "./score";
import type { OutfitCandidate, ScoreBreakdown, ScoringContext } from "./types";

/** The best-matching colour pair in the outfit, for a concrete explanation. */
function bestColorPair(candidate: OutfitCandidate): { a: ColorId; b: ColorId } | null {
  const colors = candidate.items.map((piece) => piece.item.primaryColor);
  let best: { a: ColorId; b: ColorId; score: number } | null = null;

  for (let i = 0; i < colors.length; i += 1) {
    for (let j = i + 1; j < colors.length; j += 1) {
      const score = colorCompatibility(colors[i], colors[j]);
      if (!best || score > best.score) {
        best = { a: colors[i], b: colors[j], score };
      }
    }
  }

  return best ? { a: best.a, b: best.b } : null;
}

function colorExplanation(candidate: OutfitCandidate, breakdown: ScoreBreakdown): ExplanationFactor {
  const pair = bestColorPair(candidate);
  const label = pair
    ? `${COLOR_BY_ID[pair.a].label} and ${COLOR_BY_ID[pair.b].label} work well together.`
    : "A single piece sets the colour tone.";
  const qualifier =
    breakdown.color < 0.6 ? " The colours compete a little." : "";

  return {
    factor: "color",
    score: breakdown.color,
    weight: ENGINE_CONFIG.weights.color,
    message: `${label}${qualifier}`,
  };
}

function occasionExplanation(
  candidate: OutfitCandidate,
  breakdown: ScoreBreakdown,
  context: ScoringContext,
): ExplanationFactor {
  const occasion = OCCASION_LABELS[context.targetOccasion];
  const formalities = candidate.items.map((piece) => piece.item.formality);
  const spread = Math.max(...formalities) - Math.min(...formalities);
  const mean = formalities.reduce((total, value) => total + value, 0) / formalities.length;

  const mismatch = breakdown.occasion < 0.55;
  const message = mismatch
    ? `Some pieces are a stretch for ${occasion.toLowerCase()}.`
    : spread > 2
      ? `Fits ${occasion.toLowerCase()}, though formality varies across the pieces.`
      : `Fits ${occasion.toLowerCase()} at a ${formalityLabel(Math.round(mean)).toLowerCase()} level.`;

  return {
    factor: "occasion",
    score: breakdown.occasion,
    weight: ENGINE_CONFIG.weights.occasion,
    message,
  };
}

function styleExplanation(
  candidate: OutfitCandidate,
  breakdown: ScoreBreakdown,
  context: ScoringContext,
): ExplanationFactor {
  const preferences = context.stylePreferences;
  const hasPreferences =
    preferences.preferredColors.length > 0 ||
    preferences.dislikedColors.length > 0 ||
    preferences.preferredPatterns.length > 0 ||
    preferences.occasions.length > 0;

  let message: string;
  if (!hasPreferences) {
    message = "Add style preferences to personalise these suggestions.";
  } else if (breakdown.style > 0.55) {
    message = "Uses colours and patterns you like.";
  } else if (breakdown.style < 0.45) {
    message = "Includes a colour you asked to avoid.";
  } else {
    message = "Sits neutrally against your style preferences.";
  }

  return {
    factor: "style",
    score: breakdown.style,
    weight: ENGINE_CONFIG.weights.style,
    message,
  };
}

function seasonExplanation(breakdown: ScoreBreakdown, context: ScoringContext): ExplanationFactor {
  const season = SEASON_LABELS[context.season];
  return {
    factor: "season",
    score: breakdown.season,
    weight: ENGINE_CONFIG.weights.season,
    message:
      breakdown.season >= 0.999
        ? `Every piece suits ${season.toLowerCase()}.`
        : `Some pieces are better suited to another season.`,
  };
}

function varietyExplanation(
  candidate: OutfitCandidate,
  breakdown: ScoreBreakdown,
  context: ScoringContext,
): ExplanationFactor {
  const lastWorn = context.recentWear.combos.get(
    comboKey(candidate.items.map((piece) => piece.item.id)),
  );

  let message: string;
  if (!lastWorn) {
    message = "You haven't worn this combination recently.";
  } else {
    const days = Math.max(0, daysBetween(lastWorn, context.todayLocal));
    message =
      days === 0
        ? "You wore this today, so it ranks lower."
        : `Last worn ${days} day${days === 1 ? "" : "s"} ago.`;
  }

  return {
    factor: "variety",
    score: breakdown.variety,
    weight: ENGINE_CONFIG.weights.variety,
    message,
  };
}

function learnedExplanation(breakdown: ScoreBreakdown): ExplanationFactor {
  let message: string;
  if (breakdown.learned > 0.55) {
    message = "Boosted by outfits you have rated positively.";
  } else if (breakdown.learned < 0.45) {
    message = "Down-ranked because you disliked similar combinations.";
  } else {
    message = "No feedback on similar combinations yet.";
  }

  return {
    factor: "learned",
    score: breakdown.learned,
    weight: ENGINE_CONFIG.weights.learned,
    message,
  };
}

function patternExplanation(breakdown: ScoreBreakdown): ExplanationFactor {
  return {
    factor: "patternClash",
    score: 0,
    weight: 0,
    message: "Two bold patterns compete — try swapping one for a solid.",
  };
}

/**
 * Builds human-readable reasons from the real scoring factors (no LLM). Sorted
 * by weighted contribution so a UI can show the most relevant few.
 */
export function explainCandidate(
  candidate: OutfitCandidate,
  breakdown: ScoreBreakdown,
  context: ScoringContext,
): ExplanationFactor[] {
  const factors: ExplanationFactor[] = [
    colorExplanation(candidate, breakdown),
    occasionExplanation(candidate, breakdown, context),
    styleExplanation(candidate, breakdown, context),
    seasonExplanation(breakdown, context),
    varietyExplanation(candidate, breakdown, context),
    learnedExplanation(breakdown),
  ];

  if (breakdown.patternClash > 0) {
    factors.push(patternExplanation(breakdown));
  }

  return factors.sort((a, b) => b.weight * b.score - a.weight * a.score);
}
