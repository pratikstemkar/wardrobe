import { View } from "react-native";

import type { ExplanationFactor } from "@/core/types/outfit";
import { cn } from "@/lib/cn";
import { Text } from "@/ui";

export interface ExplanationListProps {
  factors: ExplanationFactor[];
  /** Show only the strongest N (Today); omit for the full breakdown. */
  limit?: number;
  className?: string;
}

/** Renders the engine's reasons — plain templates, no LLM involved. */
export function ExplanationList({ factors, limit, className }: ExplanationListProps) {
  const visible = typeof limit === "number" ? factors.slice(0, limit) : factors;

  return (
    <View className={cn("gap-2", className)}>
      {visible.map((factor) => (
        <View key={factor.factor} className="flex-row items-start gap-2">
          <View className="mt-[7px] h-1.5 w-1.5 rounded-full bg-primary" />
          <Text className="flex-1 text-muted-foreground">{factor.message}</Text>
        </View>
      ))}
    </View>
  );
}
