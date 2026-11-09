This is **Wardrobe**, a local-only, offline-first wardrobe manager and daily outfit recommender built with Expo/React Native. Prioritize mobile-first patterns, performance, and cross-platform compatibility (Android is the primary target).

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. This project is on **Expo SDK 58** (RN 0.88, React 19.3) — confirm via `expo` in `package.json`. Expo Go only supports the latest SDK, so keep the project on the SDK that current Expo Go supports (ADR-001).
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v58.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

The project uses **Bun** (`bun.lock`). Use `bun`/`bunx`, never npm/npx/yarn.

```bash
bunx expo install <package>  # ALWAYS use instead of bun add — resolves SDK-compatible versions
bun start                    # Metro dev server (Expo Go)
bun run lint                 # expo lint
bun run typecheck            # tsc --noEmit
bun run test                 # all Jest projects
bun run test:core            # Node-only logic tests (engine, data, backup, files)
bun run test:app             # jest-expo component tests
bunx expo-doctor             # diagnose dependency and config issues
```

- Use `bun run test`, **not** `bun test` — the latter runs Bun's built-in runner instead of Jest.
- Run `bun run lint && bun run typecheck && bun run test` before declaring any task done. CI (`.github/workflows/ci.yml`) runs the same three on every PR.

## Architecture (see `docs/ARCHITECTURE.md`)

Layers only depend downward:

```
src/app/       Expo Router routes — thin screens, no business logic
src/features/  Feature modules (UI + hooks): today, wardrobe, add, item, outfit, builder, history, shopping, settings, image-editor…
src/ui/        In-house design-system components (NativeWind + class-variance-authority + cn)
src/data/      expo-sqlite adapter, migrations, repositories, TanStack Query hooks
src/files/     Image lifecycle + pure imaging core (crop, mask, PNG, colour detection)
src/backup/    ZIP export/import (fflate)
src/core/      PURE TypeScript: types, colour rules, recommendation engine, gaps, shopping verdict
src/theme/     Palettes → CSS-variable tokens + ThemeProvider
src/lib/       Small shared utilities
```

Hard rules:

- **`src/core` must not import React Native or Expo** (ADR-007, enforced by ESLint). Keep it deterministic: same wardrobe + same seed ⇒ same output.
- **No network I/O anywhere**, no analytics/telemetry, no backend, no AI dependency (ADR-008, ADR-010).
- Features never touch `expo-*` directly for data/files — go through the interfaces in `src/data` and `src/files` (e.g. `SqliteExecutor`, image store adapters).
- Database: raw SQL with `PRAGMA user_version` migrations in `src/data/migrations/NNNN-name.ts` (TS template strings). Add a new numbered migration; never edit a shipped one. New tables must also be covered by backup export/import (`src/backup`). See `docs/DATA_MODEL.md`.
- Images live as app-private files; the DB stores **relative paths only** (ADR-006).
- Colours come only from `src/theme/palettes.ts` via semantic tokens (`bg-background`, `text-foreground`, `bg-card`, …). Never hard-code hex values in components; every palette must fill the same tokens.
- Import from `@/…` (maps to `src/`).

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`. Typed routes are enabled.
- Tabs: Today · Wardrobe · Add · Shop · Profile (History is reached from Profile).
- Docs: https://docs.expo.dev/router/introduction.md

## Testing

- Tests live in `tests/` mirroring `src/` (`tests/core`, `tests/data`, `tests/files`, `tests/backup` run in Node; `tests/app` runs under jest-expo).
- Repositories and migrations are tested against **sql.js** via `tests/data/helpers/test-db.ts` — no device needed.
- RNTL v14 is fully async: `await render(...)`, `await fireEvent.press(...)`.
- Add or update tests with every behaviour change.

## Workflow

- Branch off `main` (`feature/<name>`, `fix/<name>`, `chore/<name>`) and open a PR; CI must be green.
- Conventional Commits: `feat(scope): …`, `fix(scope): …`, `docs: …`, `chore(release): vX.Y.Z`.
- Keep `docs/IMPLEMENTATION_STATUS.md` (and the README status line) in sync when a feature lands.
- Releases: tag `vX.Y.Z` → `.github/workflows/release-android.yml` builds the APK. Follow `docs/RELEASING.md` (or the `release` skill).

## Rules

- `ios/` and `android/` are generated (Continuous Native Generation) and git-ignored. Never create or edit them by hand — configure native behaviour in `app.json` and config plugins.
- The dev loop is **Expo Go**, which only includes its bundled native modules. Prefer pure-JS libraries or Expo SDK modules; adding a library with custom native code means dropping Expo Go for a development build (`bunx expo run:android` or `bunx eas-cli build --profile development`) — ask before doing that.
- Prefer recommended Expo modules over third-party libraries. Docs: https://docs.expo.dev/versions/v58.0.0/
- EAS CLI, if needed, runs as `bunx eas-cli <command>`. Docs: https://docs.expo.dev/eas/index.md
