import { nextOutfitName } from "@/core/outfit-naming";

describe("nextOutfitName", () => {
  it("starts at 1 when nothing exists", () => {
    expect(nextOutfitName("Casual look", [])).toBe("Casual look 1");
  });

  it("continues from the highest existing number", () => {
    expect(nextOutfitName("Casual look", ["Casual look 1", "Casual look 2"])).toBe(
      "Casual look 3",
    );
  });

  it("treats a bare base name as zero", () => {
    expect(nextOutfitName("Casual look", ["Casual look"])).toBe("Casual look 1");
  });

  it("ignores names of a different base", () => {
    expect(nextOutfitName("Casual look", ["Work look 4", "Weekend", "Casual"])).toBe(
      "Casual look 1",
    );
  });

  it("does not reuse a deleted middle number", () => {
    expect(nextOutfitName("Casual look", ["Casual look 1", "Casual look 3"])).toBe(
      "Casual look 4",
    );
  });

  it("is case-insensitive and ignores blanks", () => {
    expect(nextOutfitName("Casual look", [null, undefined, "  casual look 2 ", ""])).toBe(
      "Casual look 3",
    );
  });
});
