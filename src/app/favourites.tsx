import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Heart } from "lucide-react-native";

import type { ClothingItem } from "@/core/types/clothing";
import { useItems, useOutfits } from "@/data/hooks";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";
import { useTheme } from "@/theme";
import { Button, Card, DetailHeader, EmptyState, Screen, Skeleton, Text } from "@/ui";

export default function FavouritesScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const outfitsQuery = useOutfits({ favoriteOnly: true });
  const itemsQuery = useItems();

  const itemsById = useMemo(() => {
    const map = new Map<string, ClothingItem>();
    for (const item of itemsQuery.data ?? []) map.set(item.id, item);
    return map;
  }, [itemsQuery.data]);

  const outfits = outfitsQuery.data ?? [];
  const loading = outfitsQuery.isLoading || itemsQuery.isLoading;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-4 pt-2">
        <DetailHeader
          title="Favourites"
          subtitle={`${outfits.length} ${outfits.length === 1 ? "outfit" : "outfits"}`}
          onBack={() => router.back()}
        />

        {loading ? (
          <View className="gap-3">
            <Skeleton className="h-28 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-lg" />
          </View>
        ) : outfits.length === 0 ? (
          <EmptyState
            icon={<Heart size={26} color={colors.primary} />}
            title="No favourites yet"
            description="Open an outfit and tap the heart to keep it here."
            action={
              <Button
                variant="outline"
                label="Build an outfit"
                onPress={() => router.push("/outfit/builder")}
              />
            }
          />
        ) : (
          outfits.map((outfit) => (
            <Pressable
              key={outfit.id}
              accessibilityRole="button"
              accessibilityLabel={outfit.name ?? "Favourite outfit"}
              onPress={() =>
                router.push({ pathname: "/outfit/[id]", params: { id: outfit.id } })
              }
              className="active:opacity-80"
            >
              <Card className="gap-3">
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-1">
                    <Text variant="label" numberOfLines={1}>
                      {outfit.name ?? "Recommended look"}
                    </Text>
                    <Text variant="caption">
                      {outfit.items.length} {outfit.items.length === 1 ? "piece" : "pieces"} ·{" "}
                      {outfit.source === "custom" ? "Custom" : "Recommended"}
                    </Text>
                  </View>
                  <Heart size={18} color={colors.primary} fill={colors.primary} />
                </View>

                <View className="flex-row flex-wrap gap-2">
                  {outfit.items.map((ref) => (
                    <PieceThumbnail
                      key={`${outfit.id}-${ref.itemId}`}
                      item={itemsById.get(ref.itemId)}
                      size={48}
                    />
                  ))}
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </View>
    </Screen>
  );
}
