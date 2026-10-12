import { outfitSignature, snapshotFromItems } from "@/features/outfit/outfit-utils";

import { makeItem } from "./engine/helpers";

const items = [
  makeItem({ id: "top", category: "top", primaryColor: "navy" }),
  makeItem({ id: "bottom", category: "bottom", primaryColor: "beige" }),
  makeItem({ id: "shoes", category: "footwear", primaryColor: "white" }),
];

describe("outfit snapshot", () => {
  it("captures the display data needed to survive deletion", () => {
    const snapshot = snapshotFromItems(items);

    expect(snapshot).toHaveLength(3);
    expect(snapshot[0]).toEqual({
      id: "top",
      name: "Item top",
      category: "top",
      primaryColor: "navy",
      imagePath: "images/items/top.jpg",
    });
  });

  it("keeps the order of the pieces", () => {
    expect(snapshotFromItems(items).map((entry) => entry.id)).toEqual([
      "top",
      "bottom",
      "shoes",
    ]);
  });

  it("handles an empty outfit", () => {
    expect(snapshotFromItems([])).toEqual([]);
  });
});

describe("outfit signature", () => {
  it("is order-independent", () => {
    expect(outfitSignature(["top", "bottom", "shoes"])).toBe(
      outfitSignature(["shoes", "top", "bottom"]),
    );
  });

  it("differs for different sets", () => {
    expect(outfitSignature(["top", "bottom"])).not.toBe(outfitSignature(["top", "shoes"]));
  });
});
