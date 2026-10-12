import { ENGINE_CONFIG } from "@/core/engine/config";
import { emptyRecentWear } from "@/core/engine/providers";
import {
  colorFactor,
  daysBetween,
  learnedFactor,
  occasionFactor,
  recentWearMultiplier,
  scoreCandidate,
  seasonFactor,
  styleFactor,
  varietyFactor,
} from "@/core/engine/score";
import type { ScoringContext } from "@/core/engine/types";
import { comboKey } from "@/core/learning";
import { defaultStylePreferences } from "@/core/types/settings";

import { candidateOf, makeItem } from "./helpers";

const top = makeItem({ id: "top", category: "top", primaryColor: "navy", formality: 2 });
const bottom = makeItem({ id: "bottom", category: "bottom", primaryColor: "beige", formality: 2 });
const shoes = makeItem({ id: "shoes", category: "footwear", primaryColor: "white", formality: 2 });
const outfit = candidateOf(top, bottom, shoes);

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

describe("daysBetween", () => {
  it("counts whole days and handles the same day", () => {
    expect(daysBetween("2026-10-12", "2026-10-12")).toBe(0);
    expect(daysBetween("2026-10-10", "2026-10-12")).toBe(2);
    expect(daysBetween("2026-10-12", "2026-10-10")).toBe(-2);
  });

  it("crosses month and year boundaries", () => {
    expect(daysBetween("2026-09-30", "2026-10-02")).toBe(2);
    expect(daysBetween("2025-12-31", "2026-01-01")).toBe(1);
  });
});

describe("colour factor", () => {
  it("scores neutral pairings highly", () => {
    expect(colorFactor(outfit)).toBeGreaterThan(0.85);
  });

  it("scores a clashing pair lower", () => {
    const clash = candidateOf(
      makeItem({ id: "a", category: "top", primaryColor: "green" }),
      makeItem({ id: "b", category: "bottom", primaryColor: "red" }),
    );
    expect(colorFactor(clash)).toBeLessThan(colorFactor(outfit));
  });
});

describe("occasion and formality factor", () => {
  it("rewards pieces that list the target occasion", () => {
    const work = candidateOf(
      makeItem({ id: "a", category: "top", occasions: ["work"], formality: 2 }),
      makeItem({ id: "b", category: "bottom", occasions: ["work"], formality: 3 }),
    );
    const casualTop = candidateOf(
      makeItem({ id: "a", category: "top", occasions: ["sport"], formality: 0 }),
      makeItem({ id: "b", category: "bottom", occasions: ["sport"], formality: 0 }),
    );

    expect(occasionFactor(work, context({ targetOccasion: "work" }))).toBeGreaterThan(
      occasionFactor(casualTop, context({ targetOccasion: "work" })),
    );
  });

  it("treats missing occasions as neutral rather than failing", () => {
    const unknown = candidateOf(
      makeItem({ id: "a", category: "top", occasions: [] }),
      makeItem({ id: "b", category: "bottom", occasions: [] }),
    );
    const score = occasionFactor(unknown, context());
    expect(score).toBeGreaterThan(0.3);
    expect(score).toBeLessThan(1);
  });

  it("penalises a wide formality spread", () => {
    const consistent = candidateOf(
      makeItem({ id: "a", category: "top", formality: 2 }),
      makeItem({ id: "b", category: "bottom", formality: 2 }),
    );
    const mixed = candidateOf(
      makeItem({ id: "a", category: "top", formality: 0 }),
      makeItem({ id: "b", category: "bottom", formality: 4 }),
    );

    expect(occasionFactor(consistent, context())).toBeGreaterThan(
      occasionFactor(mixed, context()),
    );
  });
});

describe("style factor", () => {
  it("is neutral when no preferences are set", () => {
    expect(styleFactor(outfit, context())).toBe(ENGINE_CONFIG.neutralFactor);
  });

  it("rewards preferred colours", () => {
    const score = styleFactor(
      outfit,
      context({ stylePreferences: { ...defaultStylePreferences(), preferredColors: ["navy"] } }),
    );
    expect(score).toBeGreaterThan(ENGINE_CONFIG.neutralFactor);
  });

  it("penalises disliked colours", () => {
    const score = styleFactor(
      outfit,
      context({ stylePreferences: { ...defaultStylePreferences(), dislikedColors: ["navy"] } }),
    );
    expect(score).toBeLessThan(ENGINE_CONFIG.neutralFactor);
  });

  it("stays neutral when preferences match nothing", () => {
    const score = styleFactor(
      outfit,
      context({ stylePreferences: { ...defaultStylePreferences(), preferredColors: ["purple"] } }),
    );
    expect(score).toBe(ENGINE_CONFIG.neutralFactor);
  });
});

describe("season factor", () => {
  it("scores 'all' and matching seasons at 1", () => {
    expect(seasonFactor(outfit, context({ season: "autumn" }))).toBe(1);
  });

  it("drops when a piece is out of season", () => {
    const outOfSeason = candidateOf(
      makeItem({ id: "a", category: "top", seasons: ["summer"] }),
      makeItem({ id: "b", category: "bottom", seasons: ["summer"] }),
    );
    expect(seasonFactor(outOfSeason, context({ season: "winter" }))).toBeLessThan(1);
  });
});

describe("variety factor", () => {
  it("scores highest for a combination never worn", () => {
    expect(varietyFactor(outfit, context())).toBe(ENGINE_CONFIG.varietyDefaultScore);
  });

  it("drops sharply when worn today", () => {
    const recent = context({
      recentWear: { combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-10-12"]]), items: new Map() },
    });
    expect(varietyFactor(outfit, recent)).toBe(0.1);
  });

  it("recovers after three weeks", () => {
    const old = context({
      recentWear: { combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-09-01"]]), items: new Map() },
    });
    expect(varietyFactor(outfit, old)).toBe(ENGINE_CONFIG.varietyDefaultScore);
  });
});

describe("learned factor", () => {
  it("is neutral with no evidence", () => {
    expect(learnedFactor(outfit, new Map())).toBe(0.5);
  });

  it("rises with positive weights and falls with negative ones", () => {
    const positive = new Map([["item:top", 0.8]]);
    const negative = new Map([["item:top", -0.8]]);

    expect(learnedFactor(outfit, positive)).toBeGreaterThan(0.5);
    expect(learnedFactor(outfit, negative)).toBeLessThan(0.5);
  });
});

describe("recent wear multiplier", () => {
  it("halves a combination worn today", () => {
    const recent = context({
      recentWear: { combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-10-12"]]), items: new Map() },
    });
    expect(recentWearMultiplier(outfit, recent)).toBe(0.5);
  });

  it("penalises individual items only gently", () => {
    const recent = context({
      recentWear: { combos: new Map(), items: new Map([["top", "2026-10-12"]]) },
    });
    const multiplier = recentWearMultiplier(outfit, recent);
    expect(multiplier).toBeGreaterThanOrEqual(0.85);
    expect(multiplier).toBeLessThanOrEqual(1);
  });

  it("leaves an unused combination untouched", () => {
    expect(recentWearMultiplier(outfit, context())).toBe(1);
  });
});

describe("scoreCandidate", () => {
  it("produces a total within [0, 1] and matching factors", () => {
    const { breakdown, total } = scoreCandidate(outfit, context());

    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(1);
    expect(breakdown.color).toBe(colorFactor(outfit));
    expect(breakdown.learned).toBe(0.5);
    expect(breakdown.patternClash).toBe(0);
    expect(breakdown.recentWearMultiplier).toBe(1);
    expect(breakdown.total).toBeCloseTo(total);
  });

  it("reduces the total for clashing patterns", () => {
    const clashing = candidateOf(
      makeItem({ id: "a", category: "top", pattern: "floral" }),
      makeItem({ id: "b", category: "bottom", pattern: "checked" }),
    );

    const clean = scoreCandidate(outfit, context());
    const clash = scoreCandidate(clashing, context());

    expect(clash.breakdown.patternClash).toBe(ENGINE_CONFIG.patternClashPenalty);
    expect(clash.total).toBeLessThan(clean.total);
  });

  it("reduces the total for recently worn combinations", () => {
    const recent = context({
      recentWear: { combos: new Map([[comboKey(["top", "bottom", "shoes"]), "2026-10-12"]]), items: new Map() },
    });

    expect(scoreCandidate(outfit, recent).total).toBeLessThan(scoreCandidate(outfit, context()).total);
  });
});
