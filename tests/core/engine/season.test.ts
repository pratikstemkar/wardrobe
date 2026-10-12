import { resolveSeason, seasonFor } from "@/core/engine/season";
import { defaultSeasonPreferences } from "@/core/types/settings";

describe("season resolution", () => {
  it("maps northern months to seasons", () => {
    expect(seasonFor("2026-01-15")).toBe("winter");
    expect(seasonFor("2026-04-01")).toBe("spring");
    expect(seasonFor("2026-07-20")).toBe("summer");
    expect(seasonFor("2026-10-12")).toBe("autumn");
    expect(seasonFor("2026-12-31")).toBe("winter");
  });

  it("flips the seasons for the southern hemisphere", () => {
    expect(seasonFor("2026-01-15", "south")).toBe("summer");
    expect(seasonFor("2026-07-20", "south")).toBe("winter");
    expect(seasonFor("2026-10-12", "south")).toBe("spring");
  });

  it("follows the calendar when the preference is automatic", () => {
    expect(resolveSeason("2026-10-12", defaultSeasonPreferences())).toBe("autumn");
    expect(
      resolveSeason("2026-10-12", { hemisphere: "south", mode: "auto" }),
    ).toBe("spring");
  });

  it("honours an explicit season preference", () => {
    expect(resolveSeason("2026-10-12", { hemisphere: "north", mode: "summer" })).toBe("summer");
  });
});
