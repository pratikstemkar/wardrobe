import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

import { Text } from "./text";

export interface DetailHeaderProps {
  title: string;
  subtitle?: string;
  /** Defaults to no-op; screens pass `() => router.back()`. */
  onBack: () => void;
  /** Optional trailing content (e.g. a Save button). */
  trailing?: ReactNode;
  className?: string;
}

/**
 * Header for screens pushed over the tabs: a circular back button, a title and
 * an optional trailing action.
 */
export function DetailHeader({
  title,
  subtitle,
  onBack,
  trailing,
  className,
}: DetailHeaderProps) {
  const { colors } = useTheme();

  return (
    <View className={cn("flex-row items-center gap-3", className)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        className="h-10 w-10 items-center justify-center rounded-full border border-border bg-card active:opacity-70"
      >
        <ChevronLeft size={22} color={colors.foreground} />
      </Pressable>
      <View className="flex-1">
        <Text variant="heading" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
