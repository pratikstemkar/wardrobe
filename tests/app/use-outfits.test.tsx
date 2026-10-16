import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { SETTINGS_KEYS } from "@/core/types/settings";
import { useOutfits, useRecentHistory, useSaveOutfit, useStylePreferences } from "@/data/hooks";
import { RepositoriesProvider } from "@/data/provider";
import { createAppQueryClient } from "@/data/query-client";
import type { Repositories } from "@/data/repositories";

import { createTestDatabase } from "../data/helpers/test-db";

/**
 * Regression guard: hooks that seed a query with `initialData` must still read
 * from SQLite on the first mount. With a non-zero `staleTime` the seed would be
 * treated as fresh and never refreshed until a mutation invalidated it, which
 * left My outfits / History / Preferences empty on a fresh launch.
 */
function createWrapper(repositories: Repositories) {
  const queryClient = createAppQueryClient();

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>{children}</RepositoriesProvider>
      </QueryClientProvider>
    );
  };
}

async function seedPiece(db: Awaited<ReturnType<typeof createTestDatabase>>) {
  return db.repositories.items.create({
    name: "Tee",
    category: "top",
    imagePath: "images/items/a.jpg",
    primaryColor: "white",
  });
}

describe("local data hooks load on the first mount", () => {
  it("lists saved outfits without needing a mutation", async () => {
    const db = await createTestDatabase();
    const top = await seedPiece(db);
    await db.repositories.outfits.create({
      name: "Weekend",
      items: [{ itemId: top.id, role: "top" }],
    });

    const { result } = await renderHook(() => useOutfits(), {
      wrapper: createWrapper(db.repositories),
    });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.data?.[0]?.name).toBe("Weekend");
  });

  it("lists the wear log without needing a mutation", async () => {
    const db = await createTestDatabase();
    const top = await seedPiece(db);
    const outfit = await db.repositories.outfits.create({
      items: [{ itemId: top.id, role: "top" }],
    });
    await db.repositories.history.record({
      outfitId: outfit.id,
      wornDate: "2026-10-14",
      wornAt: "2026-10-14T09:00:00.000Z",
      snapshot: [],
    });

    const { result } = await renderHook(() => useRecentHistory(), {
      wrapper: createWrapper(db.repositories),
    });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
  });

  it("reads stored style preferences instead of the defaults", async () => {
    const db = await createTestDatabase();
    await db.repositories.settings.set(SETTINGS_KEYS.stylePreferences, {
      preferredColors: ["navy"],
      dislikedColors: [],
      occasions: ["work"],
      formalityBias: 1,
      preferredPatterns: [],
    });

    const { result } = await renderHook(() => useStylePreferences(), {
      wrapper: createWrapper(db.repositories),
    });

    await waitFor(() => expect(result.current.data?.preferredColors).toEqual(["navy"]));
  });

  it("numbers default outfit names per base and keeps explicit ones", async () => {
    const db = await createTestDatabase();
    const top = await seedPiece(db);
    const { result } = await renderHook(() => useSaveOutfit(), {
      wrapper: createWrapper(db.repositories),
    });

    const save = (name: string | null, nameBase: string) =>
      result.current.mutateAsync({
        input: { name, source: "custom", items: [{ itemId: top.id, role: "top" }] },
        nameBase,
      });

    await act(async () => {
      await save(null, "Casual look");
      await save(null, "Casual look");
      await save("Party fit", "Casual look");
      await save(null, "Work look");
    });

    expect((await db.repositories.outfits.listNames()).sort()).toEqual([
      "Casual look 1",
      "Casual look 2",
      "Party fit",
      "Work look 1",
    ]);
  });
});
