import { Pressable, View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string | number> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}

/** Compact single-choice control (formality scale, filters). */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <View className={cn("flex-row rounded-md border border-border bg-muted p-1", className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={cn(
              "flex-1 items-center justify-center rounded-sm py-2 active:opacity-80",
              selected && "bg-card",
            )}
          >
            <Text
              variant="label"
              className={selected ? "text-foreground" : "text-muted-foreground"}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
