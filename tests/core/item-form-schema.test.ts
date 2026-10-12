import type { ClothingItem } from "@/core/types/clothing";
import {
  defaultItemFormValues,
  itemFormSchema,
  toItemFormValues,
  toItemInput,
} from "@/features/item/item-form-schema";

const valid = { ...defaultItemFormValues, name: "Navy oxford shirt" };

describe("item form schema", () => {
  it("accepts the default values once a name is provided", () => {
    // The defaults intentionally start blank, so the form is invalid until named.
    expect(itemFormSchema.safeParse(defaultItemFormValues).success).toBe(false);
    expect(itemFormSchema.safeParse({ ...defaultItemFormValues, name: "Tee" }).success).toBe(true);
  });

  it("requires a name", () => {
    const result = itemFormSchema.safeParse({ ...valid, name: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Give this item a name");
    }
  });

  it("rejects an over-long name", () => {
    expect(itemFormSchema.safeParse({ ...valid, name: "a".repeat(81) }).success).toBe(false);
  });

  it("requires at least one season", () => {
    const result = itemFormSchema.safeParse({ ...valid, seasons: [] });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe("Pick at least one season");
    }
  });

  it("rejects more than four secondary colours", () => {
    const result = itemFormSchema.safeParse({
      ...valid,
      secondaryColors: ["red", "blue", "green", "yellow", "pink"],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown colour", () => {
    expect(itemFormSchema.safeParse({ ...valid, primaryColor: "chartreuse" }).success).toBe(false);
  });

  it("rejects an out-of-range formality", () => {
    expect(itemFormSchema.safeParse({ ...valid, formality: 7 }).success).toBe(false);
    expect(itemFormSchema.safeParse({ ...valid, formality: -1 }).success).toBe(false);
  });

  it("maps the 'unspecified' fit to null and trims blank optionals", () => {
    const input = toItemInput(
      { ...valid, fit: "unspecified", subcategory: "  ", material: "  " },
      { imagePath: "images/items/a.jpg", thumbnailPath: "images/items/a.thumb.jpg" },
    );

    expect(input.fit).toBeNull();
    expect(input.subcategory).toBeNull();
    expect(input.material).toBeNull();
    expect(input.imagePath).toBe("images/items/a.jpg");
  });

  it("keeps a real fit value", () => {
    const input = toItemInput(
      { ...valid, fit: "oversized" },
      { imagePath: "images/items/a.jpg", thumbnailPath: null },
    );
    expect(input.fit).toBe("oversized");
    expect(input.thumbnailPath).toBeNull();
  });

  it("round-trips a stored item into editable form values", () => {
    const item: ClothingItem = {
      id: "item-1",
      name: "Tee",
      category: "top",
      subcategory: null,
      imagePath: "images/items/item-1.jpg",
      thumbnailPath: "images/items/item-1.thumb.jpg",
      primaryColor: "navy",
      primaryColorHex: "#1F2A44",
      secondaryColors: ["white"],
      pattern: "striped",
      formality: 1,
      seasons: ["summer", "spring"],
      occasions: ["casual"],
      fit: null,
      material: null,
      status: "laundry",
      isFavorite: true,
      createdAt: "2026-10-12T09:00:00.000Z",
      updatedAt: "2026-10-12T09:00:00.000Z",
    };

    const values = toItemFormValues(item);

    expect(values.name).toBe("Tee");
    expect(values.primaryColor).toBe("navy");
    expect(values.secondaryColors).toEqual(["white"]);
    expect(values.seasons).toEqual(["summer", "spring"]);
    expect(values.fit).toBe("unspecified");
    expect(values.subcategory).toBe("");
    expect(itemFormSchema.safeParse(values).success).toBe(true);
  });
});
