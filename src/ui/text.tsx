import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { cva } from "class-variance-authority";

import { cn } from "@/lib/cn";

const textVariants = cva("text-foreground", {
  variants: {
    variant: {
      display: "text-[34px] font-bold leading-tight tracking-tight",
      title: "text-[28px] font-semibold leading-tight tracking-tight",
      heading: "text-[22px] font-semibold",
      subheading: "text-lg font-medium",
      body: "text-base",
      label: "text-sm font-medium",
      caption: "text-xs text-muted-foreground",
    },
  },
  defaultVariants: {
    variant: "body",
  },
});

export type TextVariant =
  | "display"
  | "title"
  | "heading"
  | "subheading"
  | "body"
  | "label"
  | "caption";

export interface TextProps extends RNTextProps {
  className?: string;
  variant?: TextVariant;
}

export function Text({ className, variant, ...props }: TextProps) {
  return <RNText className={cn(textVariants({ variant }), className)} {...props} />;
}
