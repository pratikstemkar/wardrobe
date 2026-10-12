import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { NewClothingItemInput } from "@/core/types/clothing";
import {
  useCreateItem,
  useDeleteItem,
  useItem,
  useItemCounts,
  useItems,
} from "@/data/hooks";
import { RepositoriesProvider } from "@/data/provider";
import type { Repositories } from "@/data/repositories";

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

const navyTee: NewClothingItemInput = {
  name: "Navy tee",
  category: "top",
  imagePath: "images/items/a.jpg",
  thumbnailPath: "images/items/a.thumb.jpg",
  primaryColor: "navy",
};

const jeans: NewClothingItemInput = {
  name: "Jeans",
  category: "bottom",
  imagePath: "images/items/b.jpg",
  primaryColor: "denim",
};

describe("item hooks (integration with the SQLite repositories)", () => {
  it("lists items and refetches after creating one", async () => {
    const db = await createTestDatabase();
    const wrapper = createWrapper(db.repositories);

    const { result } = await renderHook(
      () => ({ items: useItems(), counts: useItemCounts(), create: useCreateItem() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.items.isSuccess).toBe(true));
    expect(result.current.items.data).toEqual([]);

    await act(async () => {
      await result.current.create.mutateAsync({ input: navyTee, id: "img-1" });
    });

    // Invalidation should refresh the list and the counts.
    await waitFor(() => expect(result.current.items.data).toHaveLength(1));
    await waitFor(() => expect(result.current.counts.data?.available).toBe(1));

    // A caller-supplied id is honoured so it can match the image file name.
    expect(result.current.items.data?.[0]?.id).toBe("img-1");
  });

  it("loads a single item by id", async () => {
    const db = await createTestDatabase();
    const created = await db.repositories.items.create(navyTee, { id: "solo" });
    const wrapper = createWrapper(db.repositories);

    const { result } = await renderHook(() => useItem("solo"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.name).toBe(created.name);
    expect(result.current.data?.primaryColorHex).toBe("#1F2A44");
  });

  it("removes an item and refreshes the list", async () => {
    const db = await createTestDatabase();
    await db.repositories.items.create(navyTee, { id: "gone" });
    const wrapper = createWrapper(db.repositories);

    const { result } = await renderHook(
      () => ({ items: useItems(), remove: useDeleteItem() }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.items.data).toHaveLength(1));

    await act(async () => {
      await result.current.remove.mutateAsync("gone");
    });

    await waitFor(() => expect(result.current.items.data).toHaveLength(0));
  });

  it("passes filters through to the repository", async () => {
    const db = await createTestDatabase();
    await db.repositories.items.create(navyTee, { id: "a" });
    await db.repositories.items.create(jeans, { id: "b" });
    const wrapper = createWrapper(db.repositories);

    const { result } = await renderHook(() => useItems({ category: "bottom" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((item) => item.name)).toEqual(["Jeans"]);
  });
});
