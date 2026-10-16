import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/cn";
import { useTheme } from "@/theme";

import { Text } from "./text";

const buttonVariants = cva(
  "flex-row items-center justify-center gap-2 rounded-md py-2 active:opacity-80",
  {
    variants: {
      variant: {
        primary: "bg-primary",
        secondary: "bg-muted",
        outline: "border border-border bg-transparent",
        ghost: "bg-transparent",
        destructive: "bg-destructive",
      },
      size: {
        sm: "min-h-9 px-3",
        md: "min-h-12 px-5",
        lg: "min-h-14 px-6",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

const labelVariants = cva("font-medium", {
  variants: {
    variant: {
      primary: "text-primary-foreground",
      secondary: "text-foreground",
      outline: "text-foreground",
      ghost: "text-foreground",
      destructive: "text-white",
    },
    size: {
      sm: "text-sm",
      md: "text-base",
      lg: "text-lg",
    },
  },
  defaultVariants: {
    variant: "primary",
    size: "md",
  },
});

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends PressableProps {
  className?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  label?: string;
  icon?: ReactNode;
  children?: ReactNode;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
  label,
  icon,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = Boolean(disabled) || loading;

  const spinnerColor =
    variant === "primary" || variant === "destructive"
      ? colors.primaryForeground
      : colors.foreground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      className={cn(
        buttonVariants({ variant, size }),
        block && "w-full",
        isDisabled && "opacity-50",
        className,
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <>
          {icon}
          {children ?? (
            <Text className={cn(labelVariants({ variant, size }), "text-center")}>
              {label}
            </Text>
          )}
        </>
      )}
    </Pressable>
  );
}
