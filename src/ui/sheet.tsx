import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

/** Bottom sheet built on the core Modal component (no extra dependencies). */
export function Sheet({ visible, onClose, title, children, className }: SheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="flex-1"
          onPress={onClose}
        />
        <View
          className={cn(
            "rounded-t-xl border-t border-border bg-card px-5 pb-8 pt-5",
            className,
          )}
        >
          {title ? (
            <Text variant="heading" className="mb-4">
              {title}
            </Text>
          ) : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}
