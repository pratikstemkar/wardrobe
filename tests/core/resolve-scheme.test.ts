import { resolveScheme } from "@/theme/resolve-scheme";

describe("resolveScheme", () => {
  it("honours an explicit light preference regardless of the system", () => {
    expect(resolveScheme("light", "dark")).toBe("light");
    expect(resolveScheme("light", "light")).toBe("light");
    expect(resolveScheme("light", null)).toBe("light");
  });

  it("honours an explicit dark preference regardless of the system", () => {
    expect(resolveScheme("dark", "light")).toBe("dark");
    expect(resolveScheme("dark", "dark")).toBe("dark");
    expect(resolveScheme("dark", null)).toBe("dark");
  });

  it("follows the system when the mode is system", () => {
    expect(resolveScheme("system", "dark")).toBe("dark");
    expect(resolveScheme("system", "light")).toBe("light");
  });

  it("falls back to light when the system scheme is unknown", () => {
    expect(resolveScheme("system", null)).toBe("light");
    expect(resolveScheme("system", undefined)).toBe("light");
  });
});
