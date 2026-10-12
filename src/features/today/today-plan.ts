import type { Occasion } from "@/core/types/enums";
import type { TodayPlan } from "@/core/types/settings";

export const DEFAULT_TODAY_OCCASION: Occasion = "casual";

export function createTodayPlan(
  date: string,
  occasion: Occasion = DEFAULT_TODAY_OCCASION,
): TodayPlan {
  return { date, nonce: 0, occasion };
}

/**
 * A plan stored for a previous day is discarded, so Today starts fresh each
 * morning while staying stable within the day (including the regenerate nonce).
 */
export function resolveTodayPlan(
  stored: TodayPlan | null | undefined,
  today: string,
): TodayPlan {
  if (!stored || stored.date !== today) {
    return createTodayPlan(today);
  }
  return stored;
}
