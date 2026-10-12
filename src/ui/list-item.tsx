import type { ReactNode } from "react";
import { Pressable, View, type PressableProps } from "react-native";
import { ChevronRight } from "lucide-react-native";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

import { Text } from "./text";

export interface ListItemProps extends Omit<PressableProps, "children"> {
  className?: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
}

export function ListItem({
  className,
  label,
  description,
  icon,
  trailing,
  chevron = false,
  ...props
}: ListItemProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      className={cn(
        "flex-row items-center gap-3 rounded-md border border-border bg-card px-4 py-3 active:opacity-80",
        className,
      )}
      {...props}
    >
      {icon}
      <View className="flex-1 gap-0.5">
        <Text variant="label">{label}</Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
      {trailing}
      {chevron ? <ChevronRight size={18} color={colors.mutedForeground} /> : null}
    </Pressable>
  );
}
