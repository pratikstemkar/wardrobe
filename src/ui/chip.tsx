import type { ReactNode } from "react";
import { Pressable, type PressableProps } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface ChipProps extends Omit<PressableProps, "children"> {
  className?: string;
  label: string;
  selected?: boolean;
  icon?: ReactNode;
}

export function Chip({ className, label, selected = false, icon, ...props }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={cn(
        "flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 active:opacity-80",
        selected ? "border-primary bg-primary" : "border-border bg-transparent",
        className,
      )}
      {...props}
    >
      {icon}
      <Text
        variant="label"
        className={selected ? "text-primary-foreground" : "text-foreground"}
      >
        {label}
      </Text>
    </Pressable>
  );
}
