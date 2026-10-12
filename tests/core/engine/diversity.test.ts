import { selectDiverse } from "@/core/engine/diversity";
import type { OutfitCandidate } from "@/core/engine/types";

import { candidateOf, makeItem } from "./helpers";

const top1 = makeItem({ id: "t1", category: "top" });
const top2 = makeItem({ id: "t2", category: "top" });
const top3 = makeItem({ id: "t3", category: "top" });
const bottom1 = makeItem({ id: "b1", category: "bottom" });
const bottom2 = makeItem({ id: "b2", category: "bottom" });
const shoe1 = makeItem({ id: "s1", category: "footwear" });
const shoe2 = makeItem({ id: "s2", category: "footwear" });

function ranked(...outfits: OutfitCandidate[]) {
  return outfits.map((outfit, index) => ({ outfit, index }));
}

function topIdOf(candidate: OutfitCandidate): string | undefined {
  return candidate.items.find((piece) => piece.role === "top")?.item.id;
}

function bottomIdOf(candidate: OutfitCandidate): string | undefined {
  return candidate.items.find((piece) => piece.role === "bottom")?.item.id;
}

describe("diversity selection", () => {
  it("returns the requested number when the outfits differ", () => {
    const picked = selectDiverse(
      ranked(
        candidateOf(top1, bottom1, shoe1),
        candidateOf(top2, bottom1, shoe2),
        candidateOf(top1, bottom2, shoe2),
      ),
      3,
    );

    expect(picked).toHaveLength(3);
  });

  it("prefers a different top over a repeat", () => {
    const picked = selectDiverse(
      ranked(
        candidateOf(top1, bottom1, shoe1),
        candidateOf(top1, bottom2, shoe1),
        candidateOf(top2, bottom1, shoe2),
      ),
      2,
    );

    expect(picked.map((entry) => topIdOf(entry.outfit))).toEqual(["t1", "t2"]);
  });

  it("avoids repeating the same bottom *and* footwear", () => {
    const picked = selectDiverse(
      ranked(
        candidateOf(top1, bottom1, shoe1),
        candidateOf(top2, bottom1, shoe1), // same bottom AND footwear
        candidateOf(top3, bottom2, shoe2),
      ),
      2,
    );

    // The strict rule rejects the repeat and takes the genuinely different outfit.
    expect(picked).toHaveLength(2);
    expect(bottomIdOf(picked[1].outfit)).toBe("b2");
  });

  it("relaxes the rules only when it must", () => {
    const picked = selectDiverse(
      ranked(candidateOf(top1, bottom1, shoe1), candidateOf(top1, bottom2, shoe2)),
      3,
    );

    // Both share the same top, so the strict rule is relaxed to fill the list.
    expect(picked).toHaveLength(2);
    expect(new Set(picked.map((entry) => topIdOf(entry.outfit))).size).toBe(1);
  });

  it("never returns the exact same outfit twice", () => {
    const picked = selectDiverse(
      ranked(candidateOf(top1, bottom1, shoe1), candidateOf(top1, bottom1, shoe1)),
      3,
    );

    expect(picked).toHaveLength(1);
  });

  it("returns fewer entries when fewer candidates exist", () => {
    expect(selectDiverse(ranked(candidateOf(top1, bottom1, shoe1)), 3)).toHaveLength(1);
  });

  it("handles one-piece outfits", () => {
    const dress1 = makeItem({ id: "d1", category: "one_piece" });
    const dress2 = makeItem({ id: "d2", category: "one_piece" });

    const picked = selectDiverse(
      ranked(candidateOf(dress1, shoe1), candidateOf(dress1, shoe2), candidateOf(dress2, shoe2)),
      2,
    );

    expect(picked).toHaveLength(2);
  });
});
