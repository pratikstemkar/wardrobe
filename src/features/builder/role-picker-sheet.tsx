import { Pressable, View } from "react-native";
import { Check } from "lucide-react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitRole } from "@/core/types/enums";
import { CATEGORY_LABELS } from "@/core/types/labels";
import { useTheme } from "@/theme";
import { ColorSwatch, Sheet, Text } from "@/ui";

import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";

export interface RolePickerSheetProps {
  visible: boolean;
  role: OutfitRole | null;
  /** Available items for the role (already filtered by category/status). */
  items: ClothingItem[];
  selectedIds: string[];
  onPick: (item: ClothingItem) => void;
  onClose: () => void;
}

/** Bottom sheet for choosing the garment that fills a builder role slot. */
export function RolePickerSheet({
  visible,
  role,
  items,
  selectedIds,
  onPick,
  onClose,
}: RolePickerSheetProps) {
  const { colors } = useTheme();
  const selected = new Set(selectedIds);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={role ? `Choose ${CATEGORY_LABELS[role].toLowerCase()}` : "Choose an item"}
    >
      {items.length === 0 ? (
        <Text className="text-muted-foreground">
          No available {role ? CATEGORY_LABELS[role].toLowerCase() : "items"} in your wardrobe yet.
        </Text>
      ) : (
        <View className="gap-2">
          {items.map((item) => {
            const isSelected = selected.has(item.id);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => onPick(item)}
                className="flex-row items-center gap-3 rounded-md border border-border bg-card p-3 active:opacity-80"
              >
                <PieceThumbnail item={item} size={44} />
                <View className="flex-1 gap-0.5">
                  <Text variant="label" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <ColorSwatch color={item.primaryColor} size={10} />
                    <Text variant="caption">{COLOR_BY_ID[item.primaryColor].label}</Text>
                  </View>
                </View>
                {isSelected ? <Check size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}
