import { Modal, View } from "react-native";

import { cn } from "@/lib/cn";

import { Button } from "./button";
import { Text } from "./text";

export interface DialogProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm?: () => void;
  className?: string;
}

/** Centered confirmation dialog built on the core Modal component. */
export function Dialog({
  visible,
  onClose,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  className,
}: DialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <View className={cn("w-full gap-2 rounded-xl border border-border bg-card p-5", className)}>
          <Text variant="heading">{title}</Text>
          {description ? (
            <Text className="text-muted-foreground">{description}</Text>
          ) : null}
          <View className="mt-4 flex-row justify-end gap-3">
            <Button variant="ghost" size="sm" label={cancelLabel} onPress={onClose} />
            <Button
              variant={destructive ? "destructive" : "primary"}
              size="sm"
              label={confirmLabel}
              onPress={() => {
                onConfirm?.();
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
