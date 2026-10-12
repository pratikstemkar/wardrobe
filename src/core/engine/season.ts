import type { Season } from "../types/enums";
import type { SeasonPreferences } from "../types/settings";

const NORTHERN_SEASONS: Record<number, Season> = {
  12: "winter",
  1: "winter",
  2: "winter",
  3: "spring",
  4: "spring",
  5: "spring",
  6: "summer",
  7: "summer",
  8: "summer",
  9: "autumn",
  10: "autumn",
  11: "autumn",
};

function flip(season: Season): Season {
  switch (season) {
    case "spring":
      return "autumn";
    case "summer":
      return "winter";
    case "autumn":
      return "spring";
    case "winter":
      return "summer";
    default:
      return "all";
  }
}

/** Season for a `YYYY-MM-DD` date in the given hemisphere. */
export function seasonFor(dateLocal: string, hemisphere: "north" | "south" = "north"): Season {
  const month = Number(dateLocal.slice(5, 7));
  const northern = NORTHERN_SEASONS[month] ?? "all";
  return hemisphere === "north" ? northern : flip(northern);
}

/**
 * Resolves the season the engine should filter on: an explicit preference wins,
 * otherwise it follows the calendar for the chosen hemisphere.
 */
export function resolveSeason(todayLocal: string, preferences: SeasonPreferences): Season {
  if (preferences.mode !== "auto") return preferences.mode;
  return seasonFor(todayLocal, preferences.hemisphere);
}
