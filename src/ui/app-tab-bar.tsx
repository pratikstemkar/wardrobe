import { useEffect, useState } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import type { BottomTabBarProps } from "expo-router/tabs";
import { Plus } from "lucide-react-native";

import { useTheme } from "@/theme";
import { layout, radius } from "@/theme/tokens";

import { useTabBarHidden } from "./tab-bar-visibility";
import { Text } from "./text";

/** Route that renders as the raised centre action instead of a normal item. */
const ADD_ROUTE = "add";

const ICON_SIZE = 22;
const EDGE = 16;
const INDICATOR_INSET = 6;
const FAB_SIZE = 56;

const shadow = Platform.select({
  ios: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  android: { elevation: 10 },
  default: {},
});

/**
 * Floating pill tab bar: a rounded, elevated bar hovering above the content
 * with an animated sliding indicator and a raised centre action for "Add".
 *
 * Passed to the navigator via `<Tabs tabBar={(props) => <AppTabBar {...props} />}>`.
 * Icons/labels are read from each screen's `tabBarIcon` / `tabBarLabel` options,
 * so `_layout.tsx` stays the single source of truth.
 */
export function AppTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const externallyHidden = useTabBarHidden();
  const [keyboardShown, setKeyboardShown] = useState(false);
  const hidden = externallyHidden || keyboardShown;

  const [trackWidth, setTrackWidth] = useState(0);
  const routes = state.routes;
  const itemWidth = trackWidth > 0 ? trackWidth / routes.length : 0;
  const addIndex = routes.findIndex((route) => route.name === ADD_ROUTE);

  const [slide] = useState(() => new Animated.Value(0));
  const [hide] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (itemWidth <= 0) return;
    Animated.spring(slide, {
      toValue: state.index * itemWidth,
      useNativeDriver: true,
      speed: 16,
      bounciness: 8,
    }).start();
  }, [state.index, itemWidth, slide]);

  useEffect(() => {
    Animated.timing(hide, {
      toValue: hidden ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [hidden, hide]);

  useEffect(() => {
    const showEvent = Keyboard.addListener("keyboardDidShow", () => setKeyboardShown(true));
    const hideEvent = Keyboard.addListener("keyboardDidHide", () => setKeyboardShown(false));
    return () => {
      showEvent.remove();
      hideEvent.remove();
    };
  }, []);

  const hiddenStyle = {
    opacity: hide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [
      {
        translateY: hide.interpolate({
          inputRange: [0, 1],
          outputRange: [0, layout.tabBarHeight + layout.tabBarMargin + insets.bottom],
        }),
      },
    ],
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { paddingBottom: insets.bottom + layout.tabBarMargin },
        hiddenStyle,
      ]}
    >
      <View
        style={[
          styles.pill,
          { backgroundColor: colors.card, borderColor: colors.border },
          shadow,
        ]}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      >
        {itemWidth > 0 && state.index !== addIndex ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                width: Math.max(0, itemWidth - INDICATOR_INSET * 2),
                backgroundColor: colors.primary,
                transform: [{ translateX: slide }],
              },
            ]}
          />
        ) : null}

        {routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const color = focused ? colors.primary : colors.mutedForeground;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({ type: "tabLongPress", target: route.key });
          };

          if (route.name === ADD_ROUTE) {
            return (
              <AddAction
                key={route.key}
                color={colors.primary}
                iconColor={colors.primaryForeground}
                label={accessibilityLabel(options, "Add clothing")}
                testID={options.tabBarButtonTestID ?? `tab-${route.name}`}
                onPress={onPress}
                onLongPress={onLongPress}
              />
            );
          }

          const icon = options.tabBarIcon?.({ focused, color, size: ICON_SIZE });
          const label =
            typeof options.tabBarLabel === "string"
              ? options.tabBarLabel
              : (options.title ?? route.name);

          return (
            <TabItem
              key={route.key}
              focused={focused}
              color={color}
              label={label}
              icon={icon}
              accessibilityLabel={accessibilityLabel(options, label)}
              testID={options.tabBarButtonTestID ?? `tab-${route.name}`}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </Animated.View>
  );
}

function accessibilityLabel(
  options: BottomTabBarProps["descriptors"][string]["options"],
  fallback: string,
): string {
  return options.tabBarAccessibilityLabel ?? fallback;
}

interface TabItemProps {
  focused: boolean;
  color: string;
  label: string;
  icon: React.ReactNode;
  accessibilityLabel: string;
  testID: string;
  onPress: () => void;
  onLongPress: () => void;
}

function TabItem({
  focused,
  color,
  label,
  icon,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
}: TabItemProps) {
  const scale = useState(() => new Animated.Value(focused ? 1 : 0))[0];

  useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      speed: 18,
      bounciness: 10,
    }).start();
  }, [focused, scale]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={6}
      className="h-full flex-1 items-center justify-center gap-0.5"
    >
      <Animated.View
        style={{
          transform: [
            { scale: scale.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        }}
      >
        {icon}
      </Animated.View>
      <Text variant="caption" numberOfLines={1} style={{ color }} className="font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}

interface AddActionProps {
  color: string;
  iconColor: string;
  label: string;
  testID: string;
  onPress: () => void;
  onLongPress: () => void;
}

function AddAction({ color, iconColor, label, testID, onPress, onLongPress }: AddActionProps) {
  const press = useState(() => new Animated.Value(1))[0];

  const animate = (toValue: number) =>
    Animated.spring(press, { toValue, useNativeDriver: true, speed: 24, bounciness: 6 }).start();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => animate(0.92)}
      onPressOut={() => animate(1)}
      className="h-full flex-1 items-center justify-center"
    >
      <Animated.View
        style={[
          styles.fab,
          {
            backgroundColor: color,
            transform: [{ translateY: -14 }, { scale: press }],
          },
          shadow,
        ]}
      >
        <Plus size={26} color={iconColor} strokeWidth={2.5} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: EDGE,
    zIndex: 10,
    overflow: "visible",
  },
  pill: {
    height: layout.tabBarHeight,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "visible",
  },
  indicator: {
    position: "absolute",
    left: INDICATOR_INSET,
    top: INDICATOR_INSET,
    bottom: INDICATOR_INSET,
    borderRadius: radius.lg,
    opacity: 0.14,
  },
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
