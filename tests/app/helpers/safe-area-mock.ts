import { View } from "react-native";

/**
 * Shared jest mock for `react-native-safe-area-context`, so screen tests can
 * render `Screen` without a real provider.
 *
 * Usage: `jest.mock("react-native-safe-area-context", () => require("./helpers/safe-area-mock").safeAreaMock);`
 */
export const insets = { top: 0, right: 0, bottom: 0, left: 0 };
export const frame = { x: 0, y: 0, width: 390, height: 844 };

export const safeAreaMock = {
  SafeAreaProvider: View,
  SafeAreaView: View,
  useSafeAreaInsets: () => insets,
  useSafeAreaFrame: () => frame,
  initialWindowMetrics: { frame, insets },
};
