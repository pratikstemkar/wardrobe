import { Pressable, View } from "react-native";
import { Trash2 } from "lucide-react-native";

import { OCCASION_LABELS, SEASON_LABELS } from "@/core/types/labels";
import type { OutfitHistoryEntry } from "@/core/types/history";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";
import { useTheme } from "@/theme";
import { Card, Text } from "@/ui";

import { formatWornTime } from "./date-label";

export interface HistoryOutfitRowProps {
  entry: OutfitHistoryEntry;
  deleting?: boolean;
  onOpen: () => void;
  onDelete: () => void;
}

/** One logged wear: the garment set, its context, and a delete affordance. */
export function HistoryOutfitRow({ entry, deleting = false, onOpen, onDelete }: HistoryOutfitRowProps) {
  const { colors } = useTheme();

  const names = entry.snapshot.map((snapshot) => snapshot.name);
  const title = names.length > 0 ? names.join(" · ") : "Outfit";
  const time = formatWornTime(entry.wornAt);
  const meta = [entry.occasion ? OCCASION_LABELS[entry.occasion] : null, entry.season ? SEASON_LABELS[entry.season] : null, time]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <Card className="gap-3">
      <View className="flex-row items-start justify-between gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${title}`}
          onPress={onOpen}
          className="flex-1 gap-0.5 active:opacity-70"
        >
          <Text variant="label" numberOfLines={1}>
            {title}
          </Text>
          {meta ? <Text variant="caption">{meta}</Text> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete wear entry"
          accessibilityState={{ disabled: deleting }}
          disabled={deleting}
          hitSlop={8}
          onPress={onDelete}
          className="h-8 w-8 items-center justify-center rounded-full active:opacity-70"
        >
          <Trash2 size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${title}`}
        onPress={onOpen}
        className="flex-row flex-wrap gap-2 active:opacity-70"
      >
        {entry.snapshot.map((snapshot) => (
          <PieceThumbnail key={snapshot.id} imagePath={snapshot.imagePath} size={48} />
        ))}
      </Pressable>
    </Card>
  );
}
