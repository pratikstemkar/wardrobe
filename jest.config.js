/**
 * Jest runs two projects (ADR-009):
 *  - "core": platform-agnostic logic (engine, color math, repo/migrations via
 *    sql.js, backup round-trips) in a plain Node environment.
 *  - "app":  React Native component tests via jest-expo + RNTL.
 * Executed through Bun (`bun run test`).
 */
/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: "core",
      testEnvironment: "node",
      roots: [
        "<rootDir>/tests/core",
        "<rootDir>/tests/data",
        "<rootDir>/tests/backup",
        "<rootDir>/tests/files",
        "<rootDir>/tests/plugins",
      ],
      moduleNameMapper: {
        "^@/(.*)$": "<rootDir>/src/$1",
      },
      setupFilesAfterEnv: ["<rootDir>/tests/setup/sqljs-teardown.ts"],
      testMatch: ["<rootDir>/tests/**/*.test.ts"],
    },
    {
      displayName: "app",
      preset: "jest-expo",
      roots: ["<rootDir>/tests/app"],
      moduleNameMapper: {
        "^@/(.*)$": "<rootDir>/src/$1",
        // lucide ships ESM (.mjs) which the default Babel transform ignores;
        // point Jest at the CommonJS build instead.
        "^lucide-react-native$":
          "<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js",
      },
      setupFilesAfterEnv: [
        "<rootDir>/tests/setup/sqljs-teardown.ts",
        "<rootDir>/tests/setup/gesture-handler.ts",
      ],
      transformIgnorePatterns: [
        "/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation))",
        "/node_modules/react-native-reanimated/plugin/",
        "/node_modules/@react-native/babel-preset/",
      ],
      testMatch: [
        "<rootDir>/tests/app/**/*.test.ts",
        "<rootDir>/tests/app/**/*.test.tsx",
      ],
    },
  ],
};
