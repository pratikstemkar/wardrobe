import { formatVersion } from "@/lib/version";

describe("formatVersion", () => {
  it("includes the version code when present", () => {
    expect(formatVersion("1.2.0", 10200)).toBe("v1.2.0 (10200)");
  });

  it("omits the version code when it is missing", () => {
    expect(formatVersion("1.0.0")).toBe("v1.0.0");
    expect(formatVersion("1.0.0", null)).toBe("v1.0.0");
  });
});
