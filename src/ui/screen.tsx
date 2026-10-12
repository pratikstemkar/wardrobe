import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

export interface ScreenProps {
  children: ReactNode;
  className?: string;
  contentContainerClassName?: string;
  scroll?: boolean;
}

/**
 * Screen shell: applies the active background colour, top safe-area inset and
 * consistent horizontal padding. Bottom inset is handled by the tab bar (or by
 * the `useBottomInset` padding when rendered outside the tabs).
 */
export function Screen({
  children,
  className,
  contentContainerClassName,
  scroll = true,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  if (!scroll) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <View className={cn("flex-1 px-5", contentContainerClassName, className)}>
          {children}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        contentContainerClassName={cn("px-5", contentContainerClassName)}
        className={className}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
