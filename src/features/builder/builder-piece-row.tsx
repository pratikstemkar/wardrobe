import { Pressable, View } from "react-native";
import { ChevronRight, Plus, X } from "lucide-react-native";

import { COLOR_BY_ID } from "@/core/color/palette";
import type { ClothingItem } from "@/core/types/clothing";
import type { OutfitRole } from "@/core/types/enums";
import { CATEGORY_LABELS } from "@/core/types/labels";
import { useTheme } from "@/theme";
import { Button, ColorSwatch, Text } from "@/ui";

import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";

export interface BuilderPieceRowProps {
  role: OutfitRole;
  item: ClothingItem | null;
  /** Marks the slot as needed for a valid outfit (adds a "Required" hint). */
  required?: boolean;
  onPress: () => void;
  onClear?: () => void;
}

/**
 * A single role slot in the builder. An empty slot is a full-width button (tap
 * anywhere to open the picker); a filled slot keeps the explicit Change /
 * Remove controls.
 */
export function BuilderPieceRow({
  role,
  item,
  required = false,
  onPress,
  onClear,
}: BuilderPieceRowProps) {
  const { colors } = useTheme();

  const thumbnail = item ? (
    <PieceThumbnail item={item} size={56} />
  ) : (
    <View
      className="items-center justify-center rounded-md border border-dashed border-border bg-muted"
      style={{ width: 56, height: 56 }}
    >
      <Plus size={20} color={colors.mutedForeground} />
    </View>
  );

  const details = (
    <View className="flex-1 gap-0.5">
      <View className="flex-row items-center gap-1.5">
        <Text variant="caption">{CATEGORY_LABELS[role]}</Text>
        {required && !item ? (
          <Text variant="caption" className="text-primary">
            · Required
          </Text>
        ) : null}
      </View>
      <Text variant="label" numberOfLines={1}>
        {item ? item.name : "Not set"}
      </Text>
      {item ? (
        <View className="flex-row items-center gap-2">
          <ColorSwatch color={item.primaryColor} size={10} />
          <Text variant="caption">{COLOR_BY_ID[item.primaryColor].label}</Text>
        </View>
      ) : null}
    </View>
  );

  if (!item) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add ${CATEGORY_LABELS[role]}`}
        onPress={onPress}
        className="flex-row items-center gap-3 rounded-md border border-border bg-card p-3 active:opacity-80"
      >
        {thumbnail}
        {details}
        <ChevronRight size={18} color={colors.mutedForeground} />
      </Pressable>
    );
  }

  return (
    <View className="flex-row items-center gap-3 rounded-md border border-border bg-card p-3">
      {thumbnail}
      {details}
      <Button
        variant="ghost"
        size="sm"
        label="Change"
        accessibilityLabel={`Change ${CATEGORY_LABELS[role]}`}
        onPress={onPress}
      />
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.name}`}
          onPress={onClear}
          className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
        >
          <X size={16} color={colors.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
  );
}
