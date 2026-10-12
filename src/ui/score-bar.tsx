import { View } from "react-native";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

export interface ScoreBarProps {
  /** 0–1 match score. */
  value: number;
  className?: string;
}

export function ScoreBar({ value, className }: ScoreBarProps) {
  const { colors } = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);

  return (
    <View className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <View
        className="h-full rounded-full"
        style={{ width: `${percent}%`, backgroundColor: colors.primary }}
      />
    </View>
  );
}
