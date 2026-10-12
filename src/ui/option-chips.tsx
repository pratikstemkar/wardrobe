import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Chip } from "./chip";

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

export interface OptionChipsProps<T extends string | number> {
  options: readonly Option<T>[];
  value: T[];
  onChange: (next: T[]) => void;
  /** Single-select behaviour (radio-like). */
  single?: boolean;
  className?: string;
}

/** Chip group used for category, colour-adjacent, pattern, season and fit fields. */
export function OptionChips<T extends string | number>({
  options,
  value,
  onChange,
  single = false,
  className,
}: OptionChipsProps<T>) {
  const toggle = (candidate: T) => {
    if (single) {
      onChange([candidate]);
      return;
    }
    const next = new Set(value);
    if (next.has(candidate)) {
      next.delete(candidate);
    } else {
      next.add(candidate);
    }
    onChange([...next]);
  };

  return (
    <View className={cn("flex-row flex-wrap gap-2", className)}>
      {options.map((option) => (
        <Chip
          key={String(option.value)}
          label={option.label}
          selected={value.includes(option.value)}
          onPress={() => toggle(option.value)}
        />
      ))}
    </View>
  );
}
