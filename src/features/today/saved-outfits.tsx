import { Pressable, View } from "react-native";
import { ChevronRight } from "lucide-react-native";

import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitWithItems } from "@/core/types/outfit";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";
import { useTheme } from "@/theme";
import { Card, Text } from "@/ui";

export interface SavedOutfitsSectionProps {
  outfits: OutfitWithItems[];
  itemsById: Map<string, ClothingItem>;
  /** How many outfits to show before the "View all" link (default 3). */
  limit?: number;
  onOpen: (id: string) => void;
  onViewAll: () => void;
}

/**
 * The user's own library, shown on Today separately from the generated
 * suggestions so the two are never confused.
 */
export function SavedOutfitsSection({
  outfits,
  itemsById,
  limit = 3,
  onOpen,
  onViewAll,
}: SavedOutfitsSectionProps) {
  const { colors } = useTheme();
  const visible = outfits.slice(0, limit);

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="label" className="text-muted-foreground">
          Saved outfits
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View all saved outfits"
          onPress={onViewAll}
          className="flex-row items-center gap-0.5 active:opacity-70"
        >
          <Text variant="caption" className="text-primary">
            View all
          </Text>
          <ChevronRight size={14} color={colors.primary} />
        </Pressable>
      </View>

      <View className="gap-2">
        {visible.map((outfit) => (
          <Pressable
            key={outfit.id}
            accessibilityRole="button"
            accessibilityLabel={outfit.name ?? "Saved outfit"}
            onPress={() => onOpen(outfit.id)}
            className="active:opacity-80"
          >
            <Card className="flex-row items-center gap-3 p-3">
              <View className="flex-row gap-1.5">
                {outfit.items.slice(0, 4).map((ref) => (
                  <PieceThumbnail
                    key={`${outfit.id}-${ref.itemId}`}
                    item={itemsById.get(ref.itemId)}
                    size={40}
                  />
                ))}
              </View>
              <View className="flex-1 gap-0.5">
                <Text variant="label" numberOfLines={1}>
                  {outfit.name ?? "Recommended look"}
                </Text>
                <Text variant="caption">
                  {outfit.source === "custom" ? "Custom" : "Recommended"} ·{" "}
                  {outfit.items.length} {outfit.items.length === 1 ? "piece" : "pieces"}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.mutedForeground} />
            </Card>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
