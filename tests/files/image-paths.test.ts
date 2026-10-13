import {
  assertSafeImageId,
  assertSafeRelativePath,
  imageFileName,
  imageRelativePath,
  isManagedImagePath,
  removalCandidatesFor,
  thumbnailFileName,
  thumbnailRelativePath,
} from "@/files/image-paths";

describe("image paths", () => {
  it("builds full image and thumbnail relative paths", () => {
    expect(imageRelativePath("abc123")).toBe("images/items/abc123.jpg");
    expect(thumbnailRelativePath("abc123")).toBe("images/items/abc123.thumb.jpg");
    expect(imageFileName("abc123")).toBe("abc123.jpg");
    expect(thumbnailFileName("abc123")).toBe("abc123.thumb.jpg");
  });

  it("accepts uuid-style ids", () => {
    const id = "8f14e45f-ceea-467a-9a0b-1c2d3e4f5a6b";
    expect(imageRelativePath(id)).toBe(`images/items/${id}.jpg`);
  });

  it("rejects ids that could escape the images directory", () => {
    expect(() => imageRelativePath("../evil")).toThrow();
    expect(() => imageRelativePath("a/b")).toThrow();
    expect(() => imageRelativePath("")).toThrow();
    expect(() => assertSafeImageId("..")).toThrow();
    expect(() => assertSafeImageId("a".repeat(65))).toThrow();
  });

  it("recognises only files this app creates", () => {
    expect(isManagedImagePath("images/items/abc.jpg")).toBe(true);
    expect(isManagedImagePath("images/items/abc.thumb.jpg")).toBe(true);
    expect(isManagedImagePath("images/items/abc.png")).toBe(true);
    expect(isManagedImagePath("images/items/abc.thumb.png")).toBe(true);

    expect(isManagedImagePath("images/other/abc.jpg")).toBe(false);
    expect(isManagedImagePath("images/items/../secret.jpg")).toBe(false);
    expect(isManagedImagePath("/etc/passwd")).toBe(false);
    expect(isManagedImagePath("images/items/abc.jpg.exe")).toBe(false);
  });

  it("builds png paths for transparent images", () => {
    expect(imageRelativePath("abc123", "png")).toBe("images/items/abc123.png");
    expect(thumbnailRelativePath("abc123", "png")).toBe("images/items/abc123.thumb.png");
    expect(removalCandidatesFor("abc123")).toEqual([
      "images/items/abc123.jpg",
      "images/items/abc123.thumb.jpg",
      "images/items/abc123.png",
      "images/items/abc123.thumb.png",
    ]);
  });

  it("rejects unsafe relative paths", () => {
    expect(() => assertSafeRelativePath("/absolute/path.jpg")).toThrow();
    expect(() => assertSafeRelativePath("images/items/../../etc/passwd")).toThrow();
    expect(() => assertSafeRelativePath("images\\items\\a.jpg")).toThrow();
    expect(() => assertSafeRelativePath("images/items/a.png")).not.toThrow();
    expect(() => assertSafeRelativePath("images/items/a.jpg")).not.toThrow();
  });
});
