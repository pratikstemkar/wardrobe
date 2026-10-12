import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface EmptyStateProps {
  className?: string;
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ className, icon, title, description, action }: EmptyStateProps) {
  return (
    <View className={cn("items-center justify-center gap-3 px-6 py-12", className)}>
      {icon ? (
        <View className="mb-1 h-16 w-16 items-center justify-center rounded-full bg-muted">
          {icon}
        </View>
      ) : null}
      <Text variant="heading" className="text-center">
        {title}
      </Text>
      {description ? (
        <Text className="text-center text-muted-foreground">{description}</Text>
      ) : null}
      {action ? <View className="mt-2">{action}</View> : null}
    </View>
  );
}
