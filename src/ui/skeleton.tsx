import { View, type ViewProps } from "react-native";

import { cn } from "@/lib/cn";

export interface SkeletonProps extends ViewProps {
  className?: string;
}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return <View className={cn("rounded-md bg-muted", className)} {...props} />;
}
