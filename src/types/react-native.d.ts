import "react-native";

/**
 * NativeWind augments most core React Native components with `className`, but
 * not `Pressable`. Add the missing property so design-system components can be
 * styled consistently.
 */
declare module "react-native" {
  interface PressableProps {
    className?: string;
    cssInterop?: boolean;
  }
}
