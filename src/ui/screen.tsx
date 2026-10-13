import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";
import { layout } from "@/theme/tokens";

export interface ScreenProps {
  children: ReactNode;
  className?: string;
  contentContainerClassName?: string;
  scroll?: boolean;
  /**
   * Bottom clearance reserved below the content. `"tab-bar"` (default) leaves
   * room for the floating tab bar plus the safe-area inset; `"safe-area"` only
   * clears the inset, for screens rendered outside the tabs (or with the bar
   * hidden).
   */
  bottomSpace?: "tab-bar" | "safe-area";
}

/**
 * Screen shell: applies the active background colour, top safe-area inset and
 * consistent horizontal padding. The bottom inset is handled by the tab bar (or
 * by the `bottomSpace` clearance when rendered outside the tabs).
 */
export function Screen({
  children,
  className,
  contentContainerClassName,
  scroll = true,
  bottomSpace = "tab-bar",
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const clearance =
    bottomSpace === "tab-bar"
      ? insets.bottom + layout.tabBarHeight + layout.tabBarMargin
      : insets.bottom;

  if (!scroll) {
    return (
      <SafeAreaView
        edges={["top"]}
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <View
          className={cn("flex-1 px-5", contentContainerClassName, className)}
          style={{ paddingBottom: clearance }}
        >
          {children}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: clearance + 24 }}
        contentContainerClassName={cn("px-5", contentContainerClassName)}
        className={className}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
