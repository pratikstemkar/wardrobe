# Wardrobe

[![CI](https://github.com/pratikstemkar/wardrobe/actions/workflows/ci.yml/badge.svg)](https://github.com/pratikstemkar/wardrobe/actions/workflows/ci.yml)

A premium, **local-only, offline-first** wardrobe manager and daily outfit
recommender built with Expo + React Native.

There is no account system, no backend, no cloud storage and no telemetry. All
wardrobe data, photos and preferences stay on the device, and the app is fully
functional in airplane mode.

> Status: **Phases 0–6, 7 and 8 complete** — foundation, design system, the local
> SQLite data layer, the app-private image lifecycle (with an in-app crop /
> background-removal editor), wardrobe CRUD with photo capture, the deterministic
> offline recommendation engine, Today + outfit details, History, the outfit
> builder, Favourites, Preferences and validated ZIP backup & restore, plus
> multi-palette colour schemes and a **shopping list with wardrobe gap analysis
> and an in-store "should I buy this?" check**. Remaining: final QA (Phase 10).
> See [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md).

## Stack

| Area | Choice |
|---|---|
| Platform | Expo SDK 58 · React Native 0.88 · React 19 |
| Language | TypeScript (strict) |
| Routing | Expo Router (routes in `src/app/`) |
| Styling | NativeWind v4 + Tailwind CSS 3 (CSS-variable design tokens) |
| Icons | lucide-react-native |
| Validation | Zod |
| Local data cache | TanStack Query |
| Local database | expo-sqlite (raw SQL + `PRAGMA user_version` migrations) |
| Forms | React Hook Form |
| Tooling | **Bun** (install, scripts, tests) · ESLint · Jest |
| Tests | jest-expo + React Native Testing Library · sql.js (DB) |

ZIP backup & restore ships via `fflate`. On-device AI is deliberately
**deferred** (see
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), ADR-008).

## Recommendation engine

`src/core/engine` is deterministic and platform-free (no React Native or Expo
imports), so it runs in a plain Node test suite. Same wardrobe + same seed ⇒
same outfits:

- **Bounded generation** — every valid combination when the wardrobe is small,
  at most 2000 candidates otherwise, walked through a seeded shuffle.
- **Scoring** — colour compatibility 30%, occasion/formality 20%, style
  preferences 15%, season 15%, variety 10%, learned preferences 10%, with a
  tiered penalty for recently worn combinations and a clash penalty for two
  bold patterns. Missing attributes score neutral (0.5) rather than failing.
- **Diversity** — the three outfits avoid repeating the same top, relaxing
  rules only when the wardrobe cannot supply more.
- **Explanations** — human-readable reasons generated from the actual scoring
  factors (no LLM), e.g. "Navy and beige work well together."

## Shopping & gap analysis

The Shop tab answers two questions: *what's missing from my wardrobe?* and
*should I buy this piece in front of me?*

- **Gap analysis** (`src/core/gaps`, pure and deterministic) reads the available
  items, the user's common occasions and the current season and returns explained
  suggestions — missing categories, occasions or seasons nothing covers, and
  palette colours that would pair broadly but aren't owned yet. Each suggestion
  can be added to the list in one tap and is de-duplicated against what's planned.
- **The shopping list** is its own schema (`shopping_items`, migration
  `0002-shopping`) with priority, an estimated price and a paid price, so the tab
  shows planned vs spent. Entries move through to-buy → bought → skipped.
- **In-store check** (`/shop/in-store`) — snap a garment and its dominant colours
  are auto-detected (or pick them manually), then a verdict is computed: how many
  of your pieces it coordinates with, a duplicate warning, the outfits it would
  unlock (previewed by the real engine) and a rough $/outfit.

Photo colour extraction lives in `src/files/imaging/colors.ts` (bucketed
histogram → nearest palette colour, ignoring transparent and near-white
backgrounds); the photo itself is not stored.

## Offline data

All wardrobe data lives in an app-private SQLite database (`expo-sqlite`),
migrated with `PRAGMA user_version`. Photos are stored as files under the
app's document directory; SQLite stores relative paths only. The data layer
talks to a small `SqliteExecutor` interface, so repositories and migrations are
unit-tested in Node against `sql.js` — no device required.

## Requirements

- [Bun](https://bun.sh) 1.4+
- The [Expo Go](https://expo.dev/go) app (SDK 58) on an Android device/emulator
  for the quickest dev loop

## Getting started

```sh
bun install
bun start          # start the Metro dev server (Expo Go)
```

Then scan the QR code with Expo Go.

## Scripts

| Command | Purpose |
|---|---|
| `bun start` | Start the Expo dev server |
| `bun run android` / `bun run ios` | Start targeting a platform |
| `bun run lint` | ESLint (`expo lint`) |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run test` | Run all Jest projects |
| `bun run test:core` | Platform-agnostic logic tests (Node) |
| `bun run test:app` | React Native component tests (jest-expo) |

Run `bun run lint && bun run typecheck && bun run test` before considering a task
done. (Use `bun run test`, not `bun test` — the latter invokes Bun's built-in
runner instead of Jest.)

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull
request (and pushes to `main`): installs with a frozen lockfile, then lints,
typechecks and tests on Bun. Checks run in a plain Node environment — no
device, no emulator and no network.

### Releases

[`.github/workflows/release-android.yml`](.github/workflows/release-android.yml)
builds a signed Android APK and publishes it as a GitHub Release whenever a
`vX.Y.Z` tag is pushed (or on a manual workflow run). The APK targets arm64-v8a
and is built with R8 and compressed native libraries to keep the download small.
The version is stamped into the build and shown in the Profile tab. See
[`docs/RELEASING.md`](docs/RELEASING.md).

## Project structure

Routes live in `src/app/`; all other code lives outside it.

```
src/
├── app/        # Expo Router screens (thin — no business logic)
├── core/       # PURE TypeScript: types, colour rules, engine, gap analysis
├── data/       # SQLite adapter, migrations, repositories, settings, hooks
├── files/      # Image lifecycle + imaging core (crop / background removal / colour)
├── backup/     # ZIP export / import
├── features/   # Feature modules (wardrobe, add, item, today, outfit, history, shopping…)
├── ui/         # Design-system components
├── theme/      # Design tokens + theme provider
└── lib/        # Small shared utilities
```

### Design system

Colours are defined **once** in `src/theme/palettes.ts` and derived into CSS
variables consumed by NativeWind utilities (`bg-background`, `text-foreground`,
`bg-card`, …). The `ThemeProvider` applies the active palette's variables; the app
ships several palettes (Warm, Catppuccin, Dracula, Nord, Gruvbox, Rosé Pine,
Solarized, Tokyo Night) and the user picks one in Settings. Every palette fills
the same ten semantic tokens, so the same layout and components restyle
automatically — only token values differ.

## Offline-by-design rules

- No network requests in any core flow.
- No analytics or telemetry.
- Backups are local files the user explicitly exports.

## Documentation

- [`docs/PLAN.md`](docs/PLAN.md) — phased implementation plan
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design and ADRs
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) — SQLite schema, migrations, backup format
- [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) — phase tracker
