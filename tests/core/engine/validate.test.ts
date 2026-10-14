import { validateOutfit } from "@/core/engine/validate";
import type { OutfitCandidate } from "@/core/engine/types";

import { candidateOf, makeItem } from "./helpers";

const codes = (candidate: OutfitCandidate) => validateOutfit(candidate.items).issues.map((i) => i.code);

describe("validateOutfit", () => {
  it("accepts a two-piece outfit with footwear", () => {
    const result = validateOutfit(
      candidateOf(
        makeItem({ id: "t", category: "top" }),
        makeItem({ id: "b", category: "bottom" }),
        makeItem({ id: "s", category: "footwear" }),
      ).items,
    );

    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("accepts a one-piece outfit with footwear", () => {
    const result = validateOutfit(
      candidateOf(
        makeItem({ id: "dress", category: "one_piece" }),
        makeItem({ id: "s", category: "footwear" }),
      ).items,
    );

    expect(result.valid).toBe(true);
  });

  it("requires footwear", () => {
    expect(
      codes(
        candidateOf(
          makeItem({ id: "t", category: "top" }),
          makeItem({ id: "b", category: "bottom" }),
        ),
      ),
    ).toContain("no_footwear");
  });

  it("requires a complete base", () => {
    expect(
      codes(candidateOf(makeItem({ id: "t", category: "top" }), makeItem({ id: "s", category: "footwear" }))),
    ).toContain("no_base");

    expect(
      codes(candidateOf(makeItem({ id: "b", category: "bottom" }), makeItem({ id: "s", category: "footwear" }))),
    ).toContain("no_base");
  });

  it("rejects mixing a one-piece with a top or bottom", () => {
    expect(
      codes(
        candidateOf(
          makeItem({ id: "dress", category: "one_piece" }),
          makeItem({ id: "t", category: "top" }),
          makeItem({ id: "s", category: "footwear" }),
        ),
      ),
    ).toContain("mixed_base");
  });

  it("caps accessories at two", () => {
    const result = validateOutfit(
      candidateOf(
        makeItem({ id: "t", category: "top" }),
        makeItem({ id: "b", category: "bottom" }),
        makeItem({ id: "s", category: "footwear" }),
        makeItem({ id: "a1", category: "accessory" }),
        makeItem({ id: "a2", category: "accessory" }),
      ).items,
    );
    expect(result.valid).toBe(true);

    expect(
      codes(
        candidateOf(
          makeItem({ id: "t", category: "top" }),
          makeItem({ id: "b", category: "bottom" }),
          makeItem({ id: "s", category: "footwear" }),
          makeItem({ id: "a1", category: "accessory" }),
          makeItem({ id: "a2", category: "accessory" }),
          makeItem({ id: "a3", category: "accessory" }),
        ),
      ),
    ).toContain("too_many_accessories");
  });

  it("rejects more than one of a structural role", () => {
    expect(
      codes(
        candidateOf(
          makeItem({ id: "t1", category: "top" }),
          makeItem({ id: "t2", category: "top" }),
          makeItem({ id: "b", category: "bottom" }),
          makeItem({ id: "s", category: "footwear" }),
        ),
      ),
    ).toContain("duplicate_role");
  });

  it("reports both missing pieces on an empty selection", () => {
    const result = validateOutfit([]);
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code).sort()).toEqual(["no_base", "no_footwear"]);
  });

  it("treats outerwear as optional and at most one", () => {
    const base = [
      makeItem({ id: "t", category: "top" }),
      makeItem({ id: "b", category: "bottom" }),
      makeItem({ id: "s", category: "footwear" }),
      makeItem({ id: "o", category: "outerwear" }),
    ];
    expect(validateOutfit(candidateOf(...base).items).valid).toBe(true);

    expect(
      codes(
        candidateOf(...base, makeItem({ id: "o2", category: "outerwear" })),
      ),
    ).toContain("duplicate_role");
  });
});
