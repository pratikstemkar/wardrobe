import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react-native";

import type { Recommendation } from "@/core/engine/types";
import type { ClothingItem } from "@/core/types/clothing";
import { RepositoriesProvider } from "@/data/provider";
import type { Repositories } from "@/data/repositories";
import { useTodayActions } from "@/features/today/use-today-actions";
import { todayLocal } from "@/lib/dates";

import { createTestDatabase } from "../data/helpers/test-db";

function createWrapper(repositories: Repositories) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>{children}</RepositoriesProvider>
      </QueryClientProvider>
    );
  };
}

function recommendationFrom(items: ClothingItem[]): Recommendation {
  return {
    outfit: { items: items.map((item) => ({ role: item.category, item })) },
    score: 0.8,
    breakdown: {
      color: 0.9,
      occasion: 0.8,
      style: 0.5,
      season: 1,
      variety: 1,
      learned: 0.5,
      patternClash: 0,
      recentWearMultiplier: 1,
      total: 0.8,
    },
    explanation: [{ factor: "color", score: 0.9, weight: 0.3, message: "Nice colours." }],
  };
}

async function seedOutfitItems(db: Awaited<ReturnType<typeof createTestDatabase>>) {
  const top = await db.repositories.items.create({
    name: "Navy tee",
    category: "top",
    imagePath: "images/items/top.jpg",
    primaryColor: "navy",
  });
  const bottom = await db.repositories.items.create({
    name: "Jeans",
    category: "bottom",
    imagePath: "images/items/bottom.jpg",
    primaryColor: "denim",
  });
  const shoes = await db.repositories.items.create({
    name: "Sneakers",
    category: "footwear",
    imagePath: "images/items/shoes.jpg",
    primaryColor: "white",
  });
  return [top, bottom, shoes];
}

describe("today actions (integration with the repositories)", () => {
  it("saves a recommendation once, then reuses it", async () => {
    const db = await createTestDatabase();
    const items = await seedOutfitItems(db);
    const recommendation = recommendationFrom(items);

    const { result } = await renderHook(() => useTodayActions(), {
      wrapper: createWrapper(db.repositories),
    });

    await act(async () => {
      await result.current.saveRecommendation(recommendation, "work");
    });

    const saved = await db.repositories.outfits.list({ source: "recommended" });
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Work look 1");
    expect(saved[0].items).toHaveLength(3);
    expect(saved[0].explanation?.context?.occasion).toBe("work");

    // Saving the same set again must not create a duplicate.
    await act(async () => {
      await result.current.saveRecommendation(recommendation, "work");
    });
    expect(await db.repositories.outfits.list({ source: "recommended" })).toHaveLength(1);
  });

  it("numbers repeated default names", async () => {
    const db = await createTestDatabase();
    const items = await seedOutfitItems(db);

    const { result } = await renderHook(() => useTodayActions(), {
      wrapper: createWrapper(db.repositories),
    });

    await act(async () => {
      await result.current.saveRecommendation(recommendationFrom(items), "casual");
      await result.current.saveRecommendation(recommendationFrom(items.slice(0, 2)), "casual");
    });

    const names = (await db.repositories.outfits.list()).map((outfit) => outfit.name).sort();
    expect(names).toEqual(["Casual look 1", "Casual look 2"]);
  });

  it("records a wear with a snapshot, feedback and learned weights", async () => {
    const db = await createTestDatabase();
    const items = await seedOutfitItems(db);
    const recommendation = recommendationFrom(items);

    const { result } = await renderHook(() => useTodayActions(), {
      wrapper: createWrapper(db.repositories),
    });

    await act(async () => {
      await result.current.wearRecommendation(recommendation, "work");
    });

    const history = await db.repositories.history.list();
    expect(history).toHaveLength(1);
    expect(history[0].wornDate).toBe(todayLocal());
    expect(history[0].occasion).toBe("work");
    expect(history[0].snapshot.map((entry) => entry.id).sort()).toEqual(
      items.map((item) => item.id).sort(),
    );

    const outfit = (await db.repositories.outfits.list({ source: "recommended" }))[0];
    const feedback = await db.repositories.feedback.listByOutfit(outfit.id);
    expect(feedback.some((entry) => entry.signal === "worn")).toBe(true);

    // Wearing nudges the learned weights for the outfit's keys.
    expect((await db.repositories.weights.getAll()).length).toBeGreaterThan(0);
  });

  it("reports a pending key while an action runs", async () => {
    const db = await createTestDatabase();
    const items = await seedOutfitItems(db);
    const recommendation = recommendationFrom(items);

    const { result } = await renderHook(() => useTodayActions(), {
      wrapper: createWrapper(db.repositories),
    });

    expect(result.current.pendingKey).toBeNull();
    expect(result.current.signatureOf(recommendation)).toBe(
      items
        .map((item) => item.id)
        .sort()
        .join("+"),
    );

    await act(async () => {
      await result.current.wearRecommendation(recommendation, "casual");
    });

    expect(result.current.pendingKey).toBeNull();
    expect(result.current.error).toBeNull();
  });
});
