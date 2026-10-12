import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}

/** Label + control + helper/error text, used throughout the item form. */
export function Field({ label, hint, error, children, className }: FieldProps) {
  return (
    <View className={cn("gap-2", className)}>
      <Text variant="label">{label}</Text>
      {children}
      {error ? (
        <Text variant="caption" className="text-destructive">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
}
