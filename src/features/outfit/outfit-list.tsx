import { useMemo, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Heart } from "lucide-react-native";

import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitWithItems } from "@/core/types/outfit";
import { useTheme } from "@/theme";
import { Card, Text } from "@/ui";

import { PieceThumbnail } from "./piece-thumbnail";

export interface OutfitListProps {
  outfits: OutfitWithItems[];
  items: ClothingItem[];
  /** Rendered when there are no outfits. */
  empty: ReactNode;
}

/** Shared saved-outfit list with piece thumbnails, used by My outfits + Favourites. */
export function OutfitList({ outfits, items, empty }: OutfitListProps) {
  const router = useRouter();
  const { colors } = useTheme();

  const itemsById = useMemo(() => {
    const map = new Map<string, ClothingItem>();
    for (const item of items) map.set(item.id, item);
    return map;
  }, [items]);

  if (outfits.length === 0) return <>{empty}</>;

  return (
    <>
      {outfits.map((outfit) => (
        <Pressable
          key={outfit.id}
          accessibilityRole="button"
          accessibilityLabel={outfit.name ?? "Saved outfit"}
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
              {outfit.isFavorite ? (
                <Heart size={18} color={colors.primary} fill={colors.primary} />
              ) : null}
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
      ))}
    </>
  );
}
