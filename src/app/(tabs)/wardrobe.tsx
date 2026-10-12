import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Plus, Shirt } from "lucide-react-native";

import type { ItemFilter } from "@/core/types/clothing";
import type { ClothingCategory, ItemStatus } from "@/core/types/enums";
import { CATEGORY_OPTIONS, STATUS_OPTIONS } from "@/core/types/labels";
import { useItemCounts, useItems } from "@/data/hooks";
import { ItemCard } from "@/features/wardrobe/item-card";
import { useTheme } from "@/theme";
import { Button, EmptyState, Input, OptionChips, Screen, Skeleton, Text } from "@/ui";

export default function WardrobeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ClothingCategory[]>([]);
  const [status, setStatus] = useState<ItemStatus[]>([]);

  const filter: ItemFilter = useMemo(
    () => ({
      search: search.trim() || undefined,
      category: category[0],
      status: status[0],
    }),
    [search, category, status],
  );

  const itemsQuery = useItems(filter);
  const countsQuery = useItemCounts();

  const counts = countsQuery.data;
  const total = counts ? counts.available + counts.laundry + counts.archived : 0;
  const items = itemsQuery.data ?? [];
  const hasFilters = search.trim().length > 0 || category.length > 0 || status.length > 0;

  const clearFilters = () => {
    setSearch("");
    setCategory([]);
    setStatus([]);
  };

  return (
    <Screen>
      <View className="gap-4 pt-4">
        <View className="gap-1">
          <Text variant="caption">WARDROBE</Text>
          <Text variant="display">
            {total} {total === 1 ? "item" : "items"}
          </Text>
          {counts ? (
            <Text className="text-muted-foreground">
              {counts.available} ready · {counts.laundry} in laundry · {counts.archived} archived
            </Text>
          ) : null}
        </View>

        <Input
          placeholder="Search your wardrobe"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
        />

        <OptionChips options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
        <OptionChips options={STATUS_OPTIONS} value={status} onChange={setStatus} />

        {itemsQuery.isLoading ? (
          <View className="gap-3">
            <View className="flex-row gap-3">
              <Skeleton className="h-48 flex-1 rounded-lg" />
              <Skeleton className="h-48 flex-1 rounded-lg" />
            </View>
          </View>
        ) : items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title="No matches"
              description="Try a different search or clear the filters."
              action={<Button variant="outline" label="Clear filters" onPress={clearFilters} />}
            />
          ) : (
            <EmptyState
              icon={<Shirt size={26} color={colors.primary} />}
              title="Nothing here yet"
              description="Photograph each piece once, then organise it by colour, season and occasion."
              action={
                <Button label="Add your first item" onPress={() => router.push("/add")} />
              }
            />
          )
        ) : (
          <>
            <Button
              variant="secondary"
              block
              label="Add an item"
              icon={<Plus size={18} color={colors.foreground} />}
              onPress={() => router.push("/add")}
            />
            <View className="flex-row flex-wrap" style={{ gap: 12 }}>
              {items.map((item) => (
                <View key={item.id} style={{ width: "48%" }}>
                  <ItemCard
                    item={item}
                    onPress={() =>
                      router.push({ pathname: "/item/[id]", params: { id: item.id } })
                    }
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}
