const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", ".expo/*", "node_modules/*"],
  },
  {
    // ADR-007: src/core is pure TypeScript and must stay platform-agnostic,
    // so the recommendation engine can be tested without a device or Expo.
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react-native", "react-native/*", "expo", "expo-*", "expo-*/*"],
              message:
                "src/core must not import React Native or Expo modules (ADR-007).",
            },
          ],
        },
      ],
    },
  },
]);
