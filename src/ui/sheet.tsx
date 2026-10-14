import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";

import { cn } from "@/lib/cn";

import { Text } from "./text";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Bottom sheet built on the core Modal component (no extra dependencies).
 *
 * The dimmed backdrop is shown instantly (so the screen darkens the moment the
 * sheet is opened) while only the panel itself slides up — unlike `Modal`'s
 * `animationType="slide"`, which slides the backdrop in with the panel.
 */
export function Sheet({ visible, onClose, title, children, className }: SheetProps) {
  const { height } = useWindowDimensions();
  // Lazy init keeps one Animated.Value for the component's lifetime without
  // touching a ref during render (React Compiler lint).
  const [translateY] = useState(() => new Animated.Value(height));

  useEffect(() => {
    if (!visible) {
      // Reset below the fold while hidden so the next open starts off-screen.
      translateY.setValue(height);
      return;
    }

    const animation = Animated.timing(translateY, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [visible, height, translateY]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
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
        <Animated.View
          style={{ transform: [{ translateY }] }}
          className={cn("rounded-t-xl border-t border-border bg-card px-5 pb-8 pt-5", className)}
        >
          {title ? (
            <Text variant="heading" className="mb-4">
              {title}
            </Text>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
