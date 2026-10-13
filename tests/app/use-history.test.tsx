import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  useClearHistory,
  useDeleteHistoryEntry,
  useHistory,
  useItemWearStats,
} from "@/data/hooks";
import { RepositoriesProvider } from "@/data/provider";
import type { Repositories } from "@/data/repositories";

import { createTestDatabase, type TestDatabase } from "../data/helpers/test-db";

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

async function seedHistory(db: TestDatabase) {
  const top = await db.repositories.items.create({
    name: "Navy tee",
    category: "top",
    imagePath: "images/items/top.jpg",
    primaryColor: "navy",
  });
  const outfit = await db.repositories.outfits.create({
    items: [{ itemId: top.id, role: "top" }],
  });
  const snapshot = [
    {
      id: top.id,
      name: top.name,
      category: top.category,
      primaryColor: top.primaryColor,
      imagePath: top.imagePath,
    },
  ];

  const older = await db.repositories.history.record({
    outfitId: outfit.id,
    wornDate: "2026-10-12",
    wornAt: "2026-10-12T08:00:00.000Z",
    occasion: "casual",
    snapshot,
  });
  const newer = await db.repositories.history.record({
    outfitId: outfit.id,
    wornDate: "2026-10-13",
    wornAt: "2026-10-13T08:00:00.000Z",
    occasion: "work",
    snapshot,
  });

  return { top, outfit, older, newer };
}

describe("history hooks (integration with the SQLite repositories)", () => {
  it("lists the wear log and filters by occasion", async () => {
    const db = await createTestDatabase();
    await seedHistory(db);

    const { result } = await renderHook(
      () => ({ all: useHistory(), work: useHistory({ occasion: "work" }) }),
      { wrapper: createWrapper(db.repositories) },
    );

    await waitFor(() => expect(result.current.all.isSuccess).toBe(true));
    expect(result.current.all.data).toHaveLength(2);
    await waitFor(() => expect(result.current.work.data).toHaveLength(1));
    expect(result.current.work.data?.[0]?.occasion).toBe("work");
  });

  it("removes one entry and refreshes the log", async () => {
    const db = await createTestDatabase();
    const { newer } = await seedHistory(db);

    const { result } = await renderHook(
      () => ({ list: useHistory(), remove: useDeleteHistoryEntry() }),
      { wrapper: createWrapper(db.repositories) },
    );

    await waitFor(() => expect(result.current.list.data).toHaveLength(2));

    await act(async () => {
      await result.current.remove.mutateAsync(newer.id);
    });

    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    expect(result.current.list.data?.[0]?.id).not.toBe(newer.id);
  });

  it("clears the whole log", async () => {
    const db = await createTestDatabase();
    await seedHistory(db);

    const { result } = await renderHook(
      () => ({ list: useHistory(), clear: useClearHistory() }),
      { wrapper: createWrapper(db.repositories) },
    );

    await waitFor(() => expect(result.current.list.data).toHaveLength(2));

    await act(async () => {
      await result.current.clear.mutateAsync();
    });

    await waitFor(() => expect(result.current.list.data).toHaveLength(0));
  });

  it("derives wear stats for a single garment", async () => {
    const db = await createTestDatabase();
    const { top } = await seedHistory(db);

    const { result } = await renderHook(() => useItemWearStats(top.id), {
      wrapper: createWrapper(db.repositories),
    });

    await waitFor(() =>
      expect(result.current.data).toEqual({ count: 2, lastWornDate: "2026-10-13" }),
    );
  });
});
