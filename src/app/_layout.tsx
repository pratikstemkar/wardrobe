import "../../global.css";

import { useState } from "react";
import { ActivityIndicator, Text as RNText, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { RepositoriesProvider } from "@/data/provider";
import { createAppQueryClient } from "@/data/query-client";
import { useAppDatabase } from "@/data/use-app-database";
import { ThemeProvider, useTheme } from "@/theme";
import { DEFAULT_PALETTE_ID, paletteColors } from "@/theme/palettes";

function RootNavigator() {
  const { colors, appearance, vars: themeVars } = useTheme();

  return (
    <View style={[themeVars, { flex: 1, backgroundColor: colors.background }]}>
      <StatusBar style={appearance === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="outfit/builder" options={{ presentation: "modal" }} />
      </Stack>
    </View>
  );
}

/**
 * Rendered before the theme provider exists (and if boot fails), so it uses
 * literal token values rather than NativeWind classes.
 */
function BootScreen({ message, busy }: { message: string; busy: boolean }) {
  const { background, foreground } = paletteColors(DEFAULT_PALETTE_ID);
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        backgroundColor: background,
      }}
    >
      {busy ? <ActivityIndicator color={foreground} /> : null}
      <RNText style={{ color: foreground }}>{message}</RNText>
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(() => createAppQueryClient());

  const boot = useAppDatabase();

  if (boot.status === "loading") {
    return <BootScreen message="Opening your wardrobe…" busy />;
  }

  if (boot.status === "error") {
    return <BootScreen message="Could not open your wardrobe. Restart the app." busy={false} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={boot.repositories}>
          <ThemeProvider storage={boot.themeStorage}>
            <SafeAreaProvider>
              <RootNavigator />
            </SafeAreaProvider>
          </ThemeProvider>
        </RepositoriesProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
