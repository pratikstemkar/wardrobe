import { View } from "react-native";
import { Sparkles } from "lucide-react-native";

import type { GapSuggestion } from "@/core/gaps";
import { COLOR_BY_ID } from "@/core/color/palette";
import { CATEGORY_LABELS, SHOPPING_PRIORITY_LABELS } from "@/core/types/labels";
import { useTheme } from "@/theme";
import { Button, Card, ColorSwatch, Chip, Text } from "@/ui";

export interface GapSuggestionCardProps {
  suggestion: GapSuggestion;
  onAdd: () => void;
  adding?: boolean;
}

/** One "you might want to buy this" card produced by the gap analysis. */
export function GapSuggestionCard({ suggestion, onAdd, adding = false }: GapSuggestionCardProps) {
  const { colors } = useTheme();

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-3">
        <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full bg-muted">
          <Sparkles size={16} color={colors.primary} />
        </View>
        <View className="flex-1 gap-1">
          <Text variant="label">{suggestion.title}</Text>
          <Text variant="caption">{suggestion.reason}</Text>
        </View>
        <Chip label={SHOPPING_PRIORITY_LABELS[suggestion.priority]} />
      </View>

      <View className="flex-row items-center gap-2">
        {suggestion.colors.map((color) => (
          <View key={color} className="flex-row items-center gap-1.5">
            <ColorSwatch color={color} size={14} />
            <Text variant="caption">{COLOR_BY_ID[color].label}</Text>
          </View>
        ))}
        <Text variant="caption" className={suggestion.colors.length > 0 ? "" : "flex-1"}>
          {CATEGORY_LABELS[suggestion.category]}
        </Text>
        <Button size="sm" variant="outline" label="Add to list" loading={adding} onPress={onAdd} />
      </View>
    </Card>
  );
}
