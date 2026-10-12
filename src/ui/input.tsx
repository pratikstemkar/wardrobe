import { View, TextInput, type TextInputProps } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface InputProps extends TextInputProps {
  className?: string;
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ className, label, error, hint, ...props }: InputProps) {
  return (
    <View className="gap-1.5">
      {label ? <Text variant="label">{label}</Text> : null}
      <TextInput
        className={cn(
          "h-12 rounded-md border bg-card px-4 text-base text-foreground",
          "placeholder:text-muted-foreground",
          error ? "border-destructive" : "border-border",
          className,
        )}
        placeholderTextColor={undefined}
        {...props}
      />
      {error ? (
        <Text variant="caption" className="text-destructive">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
}
