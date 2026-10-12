import type { ComponentType } from "react";
import { Pressable, View } from "react-native";
import { Monitor, Moon, Sun } from "lucide-react-native";

import { cn } from "@/lib/cn";
import { useTheme, type ThemeMode } from "@/theme";

import { Text } from "./text";

type IconComponent = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

const OPTIONS: { value: ThemeMode; label: string; Icon: IconComponent }[] = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
];

export interface ThemeSwitcherProps {
  className?: string;
}

/** Segmented control for choosing System / Light / Dark (PLAN.md Phase 1). */
export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const { mode, setMode, colors } = useTheme();

  return (
    <View
      className={cn("flex-row gap-1 rounded-md border border-border bg-muted p-1", className)}
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const selected = mode === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setMode(value)}
            className={cn(
              "flex-1 flex-row items-center justify-center gap-2 rounded-sm py-2 active:opacity-80",
              selected && "bg-card",
            )}
          >
            <Icon
              size={16}
              color={selected ? colors.foreground : colors.mutedForeground}
            />
            <Text
              variant="label"
              className={selected ? "text-foreground" : "text-muted-foreground"}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
