import { createTodayPlan, resolveTodayPlan } from "@/features/today/today-plan";

describe("today plan", () => {
  it("creates a fresh plan for a date", () => {
    expect(createTodayPlan("2026-10-12")).toEqual({
      date: "2026-10-12",
      nonce: 0,
      occasion: "casual",
    });
  });

  it("honours an explicit starting occasion", () => {
    expect(createTodayPlan("2026-10-12", "work").occasion).toBe("work");
  });

  it("keeps a plan from the same day, including the nonce", () => {
    const stored = { date: "2026-10-12", nonce: 3, occasion: "work" as const };
    expect(resolveTodayPlan(stored, "2026-10-12")).toEqual(stored);
  });

  it("starts fresh when the stored plan is from an earlier day", () => {
    const stored = { date: "2026-10-11", nonce: 5, occasion: "formal" as const };
    expect(resolveTodayPlan(stored, "2026-10-12")).toEqual({
      date: "2026-10-12",
      nonce: 0,
      occasion: "casual",
    });
  });

  it("starts fresh when nothing is stored", () => {
    expect(resolveTodayPlan(null, "2026-10-12").nonce).toBe(0);
    expect(resolveTodayPlan(undefined, "2026-10-12").occasion).toBe("casual");
  });
});
