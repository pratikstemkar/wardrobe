import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface ScreenHeaderProps {
  /** Small uppercase eyebrow above the title. */
  caption: string;
  /** Large display title. */
  title: string;
  /** Optional supporting line under the title. */
  description?: string;
  /** Extra content rendered under the description (e.g. counts, actions). */
  children?: ReactNode;
  className?: string;
}

/**
 * Standard screen header (eyebrow + display title + optional description),
 * shared by the tab screens so their vertical rhythm stays consistent.
 */
export function ScreenHeader({
  caption,
  title,
  description,
  children,
  className,
}: ScreenHeaderProps) {
  return (
    <View className={cn("gap-1", className)}>
      <Text variant="caption">{caption}</Text>
      <Text variant="display">{title}</Text>
      {description ? <Text className="text-muted-foreground">{description}</Text> : null}
      {children}
    </View>
  );
}
