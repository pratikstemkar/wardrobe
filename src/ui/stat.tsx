import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface StatProps {
  label: string;
  value: number | string;
  className?: string;
}

/** A single figure in the profile stats row. */
export function Stat({ label, value, className }: StatProps) {
  return (
    <View
      className={cn(
        "flex-1 items-center gap-0.5 rounded-md border border-border bg-card px-2 py-3",
        className,
      )}
    >
      <Text variant="heading">{value}</Text>
      <Text variant="caption" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
