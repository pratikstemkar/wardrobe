import { explainCandidate } from "@/core/engine/explain";
import { emptyRecentWear } from "@/core/engine/providers";
import { scoreCandidate } from "@/core/engine/score";
import type { OutfitCandidate, ScoringContext } from "@/core/engine/types";
import { comboKey } from "@/core/learning";
import type { FeedbackSignal } from "@/core/types/enums";
import { defaultStylePreferences } from "@/core/types/settings";

import { candidateOf, makeItem } from "./helpers";

function context(overrides: Partial<ScoringContext> = {}): ScoringContext {
  return {
    season: "autumn",
    targetOccasion: "casual",
    stylePreferences: defaultStylePreferences(),
    learnedWeights: new Map(),
    recentWear: emptyRecentWear(),
    todayLocal: "2026-10-12",
    ...overrides,
  };
}

function explainFor(candidate: OutfitCandidate, overrides: Partial<ScoringContext> = {}) {
  const scoringContext = context(overrides);
  const { breakdown } = scoreCandidate(candidate, scoringContext);
  return explainCandidate(candidate, breakdown, scoringContext);
}

function messageFor(factors: ReturnType<typeof explainFor>, factor: string): string {
  return factors.find((entry) => entry.factor === factor)?.message ?? "";
}

describe("explanations", () => {
  const outfit = candidateOf(
    makeItem({ id: "top", category: "top", primaryColor: "navy" }),
    makeItem({ id: "bottom", category: "bottom", primaryColor: "beige" }),
    makeItem({ id: "shoes", category: "footwear", primaryColor: "white" }),
  );

  it("covers every scoring factor", () => {
    const factors = explainFor(outfit);
    expect(factors.map((entry) => entry.factor).sort()).toEqual([
      "color",
      "learned",
      "occasion",
      "season",
      "style",
      "variety",
    ]);
  });

  it("sorts by weighted contribution", () => {
    const factors = explainFor(outfit);
    const contributions = factors.map((entry) => entry.weight * entry.score);
    expect([...contributions].sort((a, b) => b - a)).toEqual(contributions);
  });

  it("names the actual colours involved", () => {
    expect(messageFor(explainFor(outfit), "color")).toContain("Navy");
    expect(messageFor(explainFor(outfit), "color")).toContain("Beige");
  });

  it("describes the resolved season", () => {
    expect(messageFor(explainFor(outfit, { season: "autumn" }), "season")).toContain("autumn");
  });

  it("reports how long ago the combination was worn", () => {
    const recent = {
      recentWear: {
        combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-10-10"]]),
        items: new Map<string, string>(),
      },
    };
    expect(messageFor(explainFor(outfit, recent), "variety")).toContain("2 days ago");
  });

  it("flags a combination worn today", () => {
    const today = {
      recentWear: {
        combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-10-12"]]),
        items: new Map<string, string>(),
      },
    };
    expect(messageFor(explainFor(outfit, today), "variety")).toContain("today");
  });

  it("invites the user to set preferences when none exist", () => {
    expect(messageFor(explainFor(outfit), "style")).toContain("style preferences");
  });

  it("reflects learned feedback", () => {
    const positive = explainFor(outfit, {
      learnedWeights: new Map([["item:top", 0.9]]),
    });
    expect(messageFor(positive, "learned")).toContain("rated positively");

    const negative = explainFor(outfit, {
      learnedWeights: new Map([["item:top", -0.9]]),
    });
    expect(messageFor(negative, "learned")).toContain("disliked");
  });

  it("adds a pattern warning when two loud patterns clash", () => {
    const clashing = candidateOf(
      makeItem({ id: "a", category: "top", pattern: "floral" }),
      makeItem({ id: "b", category: "bottom", pattern: "checked" }),
    );

    const factors = explainFor(clashing);
    expect(factors.some((entry) => entry.factor === "patternClash")).toBe(true);
    expect(messageFor(factors, "patternClash")).toContain("patterns");
  });

  it("keeps signals typed for callers", () => {
    const signals: FeedbackSignal[] = ["like", "dislike", "save", "worn", "regenerate"];
    expect(signals).toHaveLength(5);
  });
});
