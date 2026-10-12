import { View, type ViewProps } from "react-native";

import { cn } from "@/lib/cn";

import { Text, type TextVariant } from "./text";

export interface CardProps extends ViewProps {
  className?: string;
}

export function Card({ className, ...props }: CardProps) {
  return (
    <View
      className={cn("rounded-lg border border-border bg-card p-4", className)}
      {...props}
    />
  );
}

export interface CardHeaderProps extends ViewProps {
  className?: string;
}

export function CardHeader({ className, ...props }: CardHeaderProps) {
  return <View className={cn("mb-2 flex-row items-center gap-2", className)} {...props} />;
}

export interface CardTitleProps {
  className?: string;
  children: React.ReactNode;
  variant?: TextVariant;
}

export function CardTitle({ className, children, variant = "subheading" }: CardTitleProps) {
  return (
    <Text variant={variant} className={className}>
      {children}
    </Text>
  );
}

export interface CardBodyProps {
  className?: string;
  children: React.ReactNode;
}

export function CardBody({ className, children }: CardBodyProps) {
  return <View className={cn("gap-1", className)}>{children}</View>;
}
