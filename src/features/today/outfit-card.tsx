import { View } from "react-native";

import type { Recommendation } from "@/core/engine/types";
import { Button, Card, ScoreBar, Text } from "@/ui";

import { ExplanationList } from "@/features/outfit/explanation-list";
import { PieceThumbnail } from "@/features/outfit/piece-thumbnail";

export interface TodayOutfitCardProps {
  index: number;
  recommendation: Recommendation;
  saved: boolean;
  wornToday: boolean;
  /** True while this card's save/wear action is in flight. */
  pending: boolean;
  onOpen: () => void;
  onSave: () => void;
  onWear: () => void;
}

export function TodayOutfitCard({
  index,
  recommendation,
  saved,
  wornToday,
  pending,
  onOpen,
  onSave,
  onWear,
}: TodayOutfitCardProps) {
  const pieces = recommendation.outfit.items;
  const percent = Math.round(recommendation.score * 100);

  const label = wornToday ? "WORN TODAY" : saved ? "SAVED" : `LOOK ${index + 1}`;

  return (
    <Card className="gap-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="gap-1">
          <Text variant="caption">{label}</Text>
          <Text variant="subheading">{percent}% match</Text>
        </View>
        <Button variant="ghost" size="sm" label="Details" onPress={onOpen} />
      </View>

      <ScoreBar value={recommendation.score} />

      <View className="flex-row flex-wrap gap-2">
        {pieces.map((piece) => (
          <PieceThumbnail key={`${piece.role}-${piece.item.id}`} item={piece.item} size={56} />
        ))}
      </View>

      <ExplanationList factors={recommendation.explanation} limit={3} />

      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          variant="secondary"
          size="sm"
          label={saved ? "Saved" : "Save"}
          disabled={saved || pending}
          onPress={onSave}
        />
        <Button
          className="flex-1"
          size="sm"
          label={wornToday ? "Worn today" : "Wear today"}
          loading={pending}
          disabled={wornToday || pending}
          onPress={onWear}
        />
      </View>
    </Card>
  );
}
