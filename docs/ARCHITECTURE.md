# Wardrobe AI — Architecture

> Status: approved architecture, implemented through Phase 8. Kept as the design
> reference; the live tracker is `IMPLEMENTATION_STATUS.md`.

## 1. Overview

Wardrobe AI is a **local-only, offline-first** wardrobe management and daily outfit
recommendation app. There is no backend, no account system, no telemetry, and no
network dependency for any core feature. The app must be fully functional in
airplane mode immediately after installation.

### Layered design

```
┌─────────────────────────────────────────────────────────┐
│ app/                  Expo Router routes (thin screens) │
├─────────────────────────────────────────────────────────┤
│ src/features/         Feature modules (UI + hooks)      │
├─────────────────────────────────────────────────────────┤
│ src/ui/               Design system (tokens, components)│
├─────────────────────────────────────────────────────────┤
│ src/data/             SQLite + repositories + migrations│
│ src/files/            Image lifecycle manager           │
│ src/backup/           Export / import                   │
├─────────────────────────────────────────────────────────┤
│ src/core/             PURE TS — no RN/Expo imports      │
│   engine/  color/  types/  (deterministic, unit-tested) │
└─────────────────────────────────────────────────────────┘
```

Dependency rule: layers only point downward. `src/core` imports **nothing** from
Expo/React Native — it is testable in plain Node. `src/data` and `src/files` hide
all Expo APIs behind small interfaces so features never touch `expo-*` directly.

## 2. Fundamental constraints (architectural requirements)

- All state lives in **expo-sqlite** + app-private filesystem images.
- **Zero network requests in any flow.** The current build performs no network
  I/O at all — no model download, no font fetch, no API calls (AI deferred,
  ADR-008).
- Deterministic recommendation engine: same wardrobe + same seed ⇒ same output.
- The app works with **no AI model installed**. Manual tagging is the default
  and is always available. **AI is deferred to post-MVP** (ADR-008): the
  current build contains no AI/recognition code or dependency.

## 3. Technology choices

| Area | Choice | Verified fact / assumption |
|---|---|---|
| Platform | Expo SDK 58 (RN 0.88.1, React 19.3.0) | ✅ Upgraded from SDK 57 on 2026-11-09 (ADR-001); `expo-doctor` 20/20. |
| Language | TypeScript ~6.0.3, `strict: true` | ✅ Version pinned by SDK 57 relatedPackages |
| Runtime / package manager | **Bun** 1.4.2 (`bun install`, `bunx`, `bun run`; lockfile `bun.lock`) | ✅ Verified installed. Node 26.10.0 kept as a fallback runner — ADR-011 |
| Navigation | Expo Router (SDK-pinned via `bunx expo install`) | ⚠️ Exact major resolved at install time |
| Styling | NativeWind v4 + tailwindcss | ⚠️ Verify RN 0.86 compat at install |
| Components | In-house primitives (NativeWind + `class-variance-authority` + `cn`) | Reusables planned in Phase 0, replaced at Phase 1 — see ADR-004 update |
| Icons | lucide-react-native (needs react-native-svg) | Standard pairing |
| DB | expo-sqlite (async API) + custom migration runner | ✅ Ships with SDK |
| Images | expo-image-picker, expo-image-manipulator, expo-file-system (new File/Directory API), expo-image (rendering) | ✅ Ships with SDK |
| Validation | Zod v4 | Independent package |
| Local-data cache | TanStack Query v5 (justified — see ADR-003) | Independent package |
| Forms | React Hook Form + @hookform/resolvers (zod) | Independent package |
| Backup zip | fflate (pure-JS zip, Expo-Go compatible) | ⚠️ Spike in Phase 8 |
| DB test driver | sql.js (WASM SQLite, dev-only) | Safer than better-sqlite3 on Node 26 (no native compile) |
| Tests | jest ~30.5 + jest-expo + @testing-library/react-native | ✅ jest version pinned by SDK 58 |

Version policy: every `expo-*` package is installed with `bunx expo install`
(SDK-pinned). Third-party packages are pinned to exact versions in package.json
after a compatibility check on install day. Bun is the package manager and
lockfile owner (`bun.lock`); npm/yarn lockfiles are not used.

## 4. Architecture Decision Records

### ADR-001 — Expo SDK 58 (supersedes the original SDK 57 pin)
- **Context**: The project started on SDK 57 because SDK 58 then depended on a
  React Native release candidate. SDK 58 (RN 0.88) is now stable, and Expo Go
  supports only the latest SDK, so an SDK 57 project could not be opened in
  current Expo Go.
- **Decision**: Upgrade to SDK 58 (RN 0.88, React 19.3, jest 30 / jest-expo 58).
- **Consequences**: Expo Go 58 works for development. Expo Router 58 reworked
  the tab bar props (`emitter` / `navigateToTab` replace `navigation`). Revisit
  on each new SDK as a deliberate upgrade task.
- **Status**: Accepted (2026-11-09).

### ADR-002 — Raw expo-sqlite + custom migration runner, not Drizzle/ORM
- **Context**: Drizzle has an expo-sqlite driver but requires drizzle-kit
  tooling, metro config for bundling SQL, and adds a learning surface.
- **Decision**: Hand-written SQL migrations ordered by `PRAGMA user_version`,
  applied by a ~60-line runner inside an exclusive transaction. A typed
  repository layer (`src/data/repositories/*`) is the only DB consumer. Zod
  validates rows at the repository boundary.
- **Consequences**: Full control, trivially testable against sql.js, no codegen.
- **Alternatives rejected**: Drizzle (tooling weight), WatermelonDB (heavy,
  sync-oriented — sync is explicitly out of scope).
- **Status**: Accepted.

### ADR-003 — TanStack Query included for local data
- **Context**: "Only if it provides meaningful value."
- **Decision**: Include it. Value: (a) single invalidation point after wardrobe
  mutations so Today/Wardrobe/History stay consistent, (b) loading/error states
  for free, (c) memoized derived queries (counts, filters). Repositories stay
  plain async functions; Query is a thin client-layer concern, so removal is
  cheap if it ever disappoints.
- **Status**: Accepted.

### ADR-004 — NativeWind v4 + React Native Reusables
- **Decision**: Utility-first styling with token-driven theme; Reusables for
  accessible primitives (dialog, select, tabs, etc.) that we restyle to our
  tokens. One component system drives both dark and light themes (CSS variables
  via NativeWind), so the themes cannot drift into "unrelated products".
- **Alternatives rejected**: Tamagui (heavier runtime), gluestack (larger API
  surface), plain StyleSheet (slower iteration, no token story).
- **Update (Phase 1)**: the Reusables copy-in CLI was dropped. The design system
  is in-house (`src/ui`) built on the same NativeWind + cva + `cn` primitives, so
  the token story and restyling guarantees are unchanged. As a result
  `react-native-reanimated` / `react-native-gesture-handler` were not installed
  until an interaction needed them (they arrived with the image editor rework,
  ADR-012).
- **Status**: Accepted (amended).

### ADR-005 — Backup format: ZIP (fflate) with manifest + JSON data + images
- **Context**: Expo FileSystem cannot zip; `react-native-zip-archive` needs a
  dev build (breaks Expo Go).
- **Decision**: fflate (pure JS, runs in Expo Go). Archive layout:
  `manifest.json` (format version, schema version, counts, SHA-256 per image),
  `data.json` (full relational dump, zod-validated on import), `images/*.jpg`.
  JSON dump chosen over raw `.db` copy so backups survive schema migrations
  (import maps old format → current schema via versioned migrators).
- **Alternatives rejected**: raw SQLite file copy (breaks across schema
  versions), SAF folder export (complex UX, Android-only semantics).
- **Status**: Accepted. **Spike required in Phase 8** (performance with ~200
  images; chunked sync API).

### ADR-006 — Images: app-private files, relative paths in DB
- **Decision**: Store `<documentDirectory>images/items/<uuid>.jpg` (+512px
  thumb). DB stores the **relative** path only (iOS container paths change
  across updates). Import = resize ≤1600px JPEG q0.8 → temp → DB tx → move to
  final → cleanup. Delete = DB tx first, file deletion after commit (best
  effort), plus a guarded startup orphan-sweep (only deletes files matching our
  `images/items/<uuid>(.thumb)?.jpg` pattern not referenced in DB).
- **Update (image editor)**: background-removed images are stored as
  `images/items/<uuid>.png` (+ `.thumb.png`) because JPEG cannot carry alpha. The
  managed-path pattern accepts both `.jpg` and `.png`, the schema is unchanged
  (`image_path` holds the filename, extension included), and replacing an item
  across formats deletes the stale counterpart. See `docs/IMAGE_EDITOR.md`.
- **Status**: Accepted.

### ADR-007 — Recommendation engine is a pure TypeScript module
- **Decision**: `src/core/engine` has zero Expo/RN imports. Inputs via
  interfaces (`WardrobeProvider`, `Clock`, seeded `Rng`, `PreferencesProvider`).
  Seeded determinism: seed = hash(localDate ‖ wardrobeHash ‖ nonce). Same seed
  ⇒ same recommendations, so "today's outfits" are stable across app opens;
  "regenerate" increments the nonce.
- **Consequences**: Engine test suite runs in milliseconds (Node/Bun), no
  device, no network, no AI.
- **Status**: Accepted.

### ADR-008 — Manual tagging only; all AI deferred post-MVP
- **Decision (updated 2026-10-12)**: Ship with **manual tagging only**. No
  on-device model, no model manager, no recognition prefill, and no AI
  dependency in the current build. AI is deferred to a future phase; research
  is preserved in §10 so it can resume later.
- **Rationale**: keeps the MVP small and fully deterministic, and avoids the
  dev-build toolchain (JDK/Android SDK) that on-device inference requires.
- **Status**: Accepted (supersedes the earlier "optional AI in Phase 3/9"
  position).

### ADR-009 — Test strategy: jest projects split (node core + jest-expo UI)
- **Decision**: One jest config, two projects: `core` (node env; engine, color
  math, migrations via sql.js, backup round-trip) and `app` (jest-expo preset;
  RNTL smoke tests with a mocked data layer).
- **Note**: sql.js (pure WASM) is chosen over `better-sqlite3` (native-compile
  risk on brand-new Node 26) and over Bun's built-in `bun:sqlite` (available only
  under the Bun runtime, not through Jest's Node-compat layer). sql.js is
  runner-neutral, with the same SQLite dialect and file format.
- **Status**: Accepted.

### ADR-010 — No backend, no BYOK in the core architecture
- **Decision**: Cloud AI / BYOK is documented as an explicitly disabled,
  out-of-scope extension. If ever added: isolated module, feature-flagged off,
  key in expo-secure-store, zero coupling to core. It is not planned work.
- **Status**: Accepted.

### ADR-011 — Bun as runtime, package manager, and script runner
- **Context**: Bun 1.4.2 is installed; the user requested bun over node/npm.
- **Decision**: `bun install` (lockfile `bun.lock`, committed), `bunx` for CLIs
  (`bunx expo install`, `bunx create-expo-app`), `bun run` for scripts. Node
  26.10.0 stays installed as a fallback runner.
- **Testing**: Jest (jest-expo + @testing-library/react-native) remains the test
  framework because RNTL and the jest-expo preset are Jest-native; it runs
  through Bun's Node-compat layer (`bun run test` → jest). We keep **one** test
  system — no parallel `bun test` runner — to avoid two test conventions.
- **Metro**: Expo/Metro runs under Bun; if module resolution misbehaves, the
  Metro process may be launched with Node without changing the dependency graph
  or code.
- **Consequences**: Faster installs and a single lockfile. Introduces a
  Bun-specific toolchain risk, mitigated by pinning Bun 1.4.2 and a Phase 1
  smoke test.
- **Status**: Accepted.

### ADR-012 — Native imaging for the photo editor (Skia + Gesture Handler)
- **Context**: The Add flow's editor decoded/encoded PNGs in JS (`fast-png`) on
  open, after every edit and on save, and tracked drags in React state — slow on
  device. RN responder `locationY` is relative to the view under the finger on
  Android, which mis-mapped strokes that left the photo.
- **Decision**: `@shopify/react-native-skia` draws the photo, mask and strokes
  and does all decode/encode natively; `react-native-gesture-handler` +
  `react-native-reanimated` (+ `react-native-worklets`) run brush/pinch gestures
  on the UI thread. All are Expo SDK modules included in Expo Go (ADR-001 holds).
  The pure imaging core (`src/files/imaging`) keeps the mask maths.
- **Consequences**: `fast-png` and its TextDecoder polyfill were removed. Still
  fully offline; no new permissions.
- **Status**: Accepted (2026-11-09).

## 5. Dependency list with rationale

Install-time pins via `bunx expo install` unless noted; package manager is Bun
(ADR-011).

**Runtime**

| Package | Why |
|---|---|
| expo-router | File-based navigation, typed routes, deep-link-ready |
| expo-sqlite | Local relational store (ADR-002) |
| expo-image-picker | Camera + gallery capture |
| expo-image-manipulator | Resize/compress on import (bounds backup size) |
| expo-file-system | App-private image storage + backup staging |
| expo-image | Performant image rendering/caching |
| expo-crypto | SHA-256 checksums for backup integrity |
| expo-sharing | Share the backup ZIP out of the app |
| expo-document-picker | Pick a backup ZIP to restore |
| expo-status-bar, expo-system-ui | Theme-consistent chrome |
| @shopify/react-native-skia | Image editor canvas + native image decode/encode (ADR-012) |
| react-native-reanimated, react-native-worklets | UI-thread brush/zoom state in the image editor |
| react-native-gesture-handler | Editor brush, pinch-zoom and slider gestures |
| react-native-safe-area-context, react-native-screens | Router/Reusables peers |
| react-native-svg | Peer of lucide icons |
| nativewind, tailwindcss | Token-driven styling (ADR-004) |
| lucide-react-native | Icon set |
| zod | Boundary validation (forms, DB rows, backup manifest) |
| @tanstack/react-query | Local async cache/invalidation (ADR-003) |
| react-hook-form, @hookform/resolvers | Add/Edit forms |
| fflate | Pure-JS ZIP for backup (ADR-005) |

**Dev-only**

| Package | Why |
|---|---|
| jest, jest-expo, @testing-library/react-native | Test runner + UI tests |
| sql.js | Node-side SQLite for repository/migration tests (ADR-009) |
| typescript, @types/* | Strict typing |

Explicitly **not** added: Drizzle/WatermelonDB (ADR-002), any analytics SDK,
any networking client, react-native-zip-archive (native), expo-secure-store
(until/unless BYOK exists — ADR-010).

## 6. Directory and module structure

```
wardrobe/                             # Expo Router reads routes from src/app
├── src/
│   ├── app/                          # expo-router — routes only, no logic
│   │   ├── _layout.tsx               # providers: theme, query client, safe area
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx           # 5 tabs: Today Wardrobe Add History Profile
│   │   │   ├── index.tsx             # Today
│   │   │   ├── wardrobe.tsx          # Wardrobe grid
│   │   │   ├── add.tsx               # Add (capture flow)
│   │   │   ├── history.tsx           # History
│   │   │   └── profile.tsx           # Profile hub (Preferences, Settings)
│   │   ├── item/[id].tsx             # Clothing details / edit
│   │   ├── outfit/[id].tsx           # Outfit details
│   │   ├── outfit/builder.tsx        # Outfit builder (modal)
│   │   ├── preferences.tsx           # Preferences screen
│   │   └── settings.tsx              # Settings (theme, backup, data)
│   ├── core/                         # PURE TS (ADR-007)
│   │   ├── types/                    # ClothingItem, Outfit, enums, labels, zod
│   │   ├── color/                    # palette.ts + compatibility.ts (colour+pattern)
│   │   ├── learning.ts               # weight keys, clamp, decay, outfit keys
│   │   └── engine/                   # recommend, roles, score, diversity, explain,
│   │                                 #   season, rng, config, providers
│   ├── data/
│   │   ├── sql.ts                    # SqliteExecutor seam (expo-sqlite | sql.js)
│   │   ├── database.ts               # expo-sqlite adapter, pragmas, migrate
│   │   ├── migrations/               # 0001-init.ts + runner.ts (user_version)
│   │   ├── repositories/             # items, outfits, history, feedback,
│   │   │                             #   weights, settings
│   │   ├── row-schemas.ts            # zod validation of raw rows
│   │   ├── mappers.ts                # row → domain mapping
│   │   ├── theme-storage.ts          # settings-backed theme persistence
│   │   ├── hooks/                    # TanStack Query: list/detail/CRUD + keys
│   │   ├── provider.tsx              # RepositoriesProvider / useRepositories
│   │   └── use-app-database.ts       # startup bootstrap (open + migrate)
│   ├── files/                        # image-paths, image-store (adapter seam),
│   │                                 #   expo-image-store, image-uri, sweep.ts
│   │                                 #   imaging/ (pure raster+mask), expo-image-editor
│   ├── backup/                       # export.ts, import.ts, manifest.ts, zip.ts
│   ├── features/                     # wardrobe/ add/ item/ outfit/ today/ engine
│   │                                 #   (builder/ history/ preferences: Ph. 6-7)
│   ├── ui/                           # design system (NativeWind + cva + cn)
│   ├── theme/                        # tokens.ts, resolve-scheme.ts, provider
│   ├── lib/                          # cn, ids, dates
│   └── types/                        # ambient type declarations
├── tests/
│   ├── core/                         # tokens + resolve-scheme (node)
│   ├── data/                         # migrations + repositories (sql.js)
│   ├── files/                        # image paths + image store (node)
│   ├── backup/                       # round-trip (node, Phase 8)
│   └── app/                          # RNTL component tests (jest-expo)
├── docs/                             # planning docs
├── assets/                           # icons, splash
├── app.json  babel.config.js  metro.config.js  tailwind.config.js
├── eslint.config.js  global.css  tsconfig.json  jest.config.js
├── nativewind-env.d.ts  package.json  bun.lock
```

## 7. Outfit recommendation engine

### 7.1 Interfaces (testable, RN-free)

```ts
interface WardrobeProvider {
  availableItems(): Promise<ClothingItem[]>;        // status = 'available'
  recentWear(): Promise<RecentWearMap>;             // comboKey|itemId → last worn date
}
interface PreferencesProvider { get(): Promise<StylePreferences>; }
interface Clock { todayLocal(): string; }           // YYYY-MM-DD
type Rng = () => number;                            // seeded (mulberry32)

interface RecommendationInput {
  wardrobe: WardrobeProvider; prefs: PreferencesProvider;
  clock: Clock; rng: Rng;
  targetOccasion?: Occasion;                        // Today-screen selector, default 'casual'
  nonce: number;                                    // regenerate = nonce+1
}
interface Recommendation {
  outfit: OutfitCandidate;
  score: number; breakdown: ScoreBreakdown;         // per-factor scores
  explanation: ExplanationFactor[];                 // human-readable, no LLM
}
```

### 7.2 Pipeline (pseudocode)

```
function recommend(input): Recommendation[]            // exactly 3, or fewer with honest empty states
  items  = input.wardrobe.availableItems()
  buckets = groupByRole(items)                          // top, bottom, one_piece, outerwear, footwear, accessory
  if !hasRequiredRoles(buckets): return []              // need footwear AND (top+bottom XOR one_piece)
  season  = seasonFor(input.clock.todayLocal(), prefs.hemisphere)
  pool    = hardFilter(buckets, season)                 // drop items w/ explicit season mismatch ('all' passes)
  cands   = boundedEnumerate(pool, CAP = 2000, input.rng)
            // if tops×bottoms×shoes (+ onePiece×shoes) ≤ CAP → full enumeration
            // else deterministic stratified sampling (role-balanced, seeded)
  scored  = cands.map(c => { s = score(c, ctx); return {c, ...s} })
  ranked  = sortByTotalDesc(scored)
  picked  = selectDiverse(ranked, 3, DIVERSITY_RULES)   // §7.4
  return picked.map(withExplanation)
```

### 7.3 Scoring model (initial heuristics — tunable constants in one module)

```
total = 0.30·color        // palette matrix: neutrals pair universally; complementary/analogous
                          //   bonuses; max one statement pattern per outfit
      + 0.20·occasion     // Σ per-item occasion match + formality distance vs target
      + 0.15·stylePrefs   // preferred/disliked colors, style profile affinity
      + 0.15·season       // all items suit current season (post-hard-filter soft nuance)
      + 0.10·variety      // novelty of items vs last N days + seeded micro-jitter (≤2%, tie-break only)
      + 0.10·learned      // avg learned weight of outfit's keys (color_pair, category_pair, item)
final = total × recentWearPenalty(combo)          // worn <3d: ×0.5 · <7d: ×0.8 · <14d: ×0.9 · ≥21d: ×1.0
      − patternClashPenalty                        // 2+ loud patterns: −0.15
```

Missing attributes ⇒ the affected factor returns **0.5 (neutral)** and the
explanation says so ("Occasion unknown for 1 item"). Scores never fail on
missing data.

### 7.4 Diversity selection

Greedy over ranked list; reject a candidate if it shares with an already-picked
outfit: (a) the same `one_piece`, or (b) the same `top`, or (c) the same
`bottom` **and** `footwear` simultaneously. Relax constraints in order (c→b→a)
if fewer than 3 found.

### 7.5 Explanations without an LLM

Each factor emits `ExplanationFactor { factor, score, weight, message }` from
templates with data slots, e.g.:
- color: "Navy + beige is a classic high-contrast neutral pairing."
- occasion: "All pieces match a work setting; formality is consistent (2–3)."
- season: "Every layer suits autumn."
- variety: "You haven't worn these pieces together in 3 weeks."
- learned: "Boosted because you liked similar combinations."
UI renders the top 3 factors by weighted contribution.

### 7.6 Learning from feedback

Signals: like/save/worn = +δ, dislike/regenerate-of-this = −δ (δ=0.1, clamp
[−1,1]). Keys: `color_pair:a|b` (sorted), `category_pair:top.tee|bottom.jeans`,
`item:<id>`. Stored in `learned_weights` (see DATA_MODEL). Slow decay (×0.98
per engine run, applied lazily) prevents lock-in.

## 8. Screen inventory & navigation map

Tabs (exactly 5): **Today · Wardrobe · Add · History · Profile**.

| Route | Screen | Notes |
|---|---|---|
| `/(tabs)/` | Today | 3 recommendations + explanations; save / mark worn / regenerate (nonce++); occasion selector |
| `/(tabs)/wardrobe` | Wardrobe | Image grid, search, category chips, filters (color/season/occasion/status), counts, empty state |
| `/(tabs)/add` | Add (modal flow) | Camera/gallery → preview → manual attribute form → save |
| `/(tabs)/history` | History | Worn log grouped by date; date filters; per-item wear frequency |
| `/(tabs)/profile` | Profile hub | Links to Preferences + Settings |
| `/item/[id]` | Clothing details | Attributes, edit, archive/restore, laundry toggle, delete (guarded) |
| `/outfit/[id]` | Outfit details | Combo, compatibility explanation, favorite, feedback, **swap item** per role |
| `/outfit/builder` | Outfit builder (modal) | Pick per role → live validity check + score preview → save custom outfit |
| `/preferences` | Preferences | Style profile, preferred/disliked colors, occasions, season prefs |
| `/settings` | Settings | Theme (system/light/dark), backup export/restore, delete-all (double confirm) |

## 9. Design token specification

Both themes share one token structure (NativeWind CSS variables); only values
differ — same layout, hierarchy, components.

| Token | Dark | Light |
|---|---|---|
| `bg` | `#121110` deep warm charcoal | `#FAF7F2` warm off-white |
| `surface` | `#1C1B1A` | `#FFFFFF` |
| `surface-2` (cards/sheets) | `#262524` | `#F3EFE8` |
| `border` | `#33302D` | `#E5DFD5` |
| `text` | `#F5F1EA` warm white | `#1C1917` |
| `text-muted` | `#A8A29E` | `#6B6660` |
| `accent` | `#D9A441` ochre | `#B98420` (same hue, darkened for contrast) |
| `accent-fg` | `#121110` | `#FFFFFF` |
| `danger` | `#E0654F` | `#C2482F` |
| `success` | `#7FA66A` | `#4E7A3D` |

**Colour schemes.** The table above is the default *Warm* palette. The app ships
several palettes (Catppuccin Latte/Frappé/Macchiato/Mocha, Dracula/Alucard,
Nord, Gruvbox, Rosé Pine, Solarized, Tokyo Night) and the user picks one
directly — there is no separate light/dark toggle. Every palette fills the same
ten semantic tokens, so all screens restyle automatically. Palettes live in
`src/theme/palettes.ts`; each carries an `appearance` (`light`/`dark`) used only
for native chrome (status bar, NativeWind's `dark:` variants).

Typography: display serif (bundled via expo-font — e.g. Playfair Display) for
headers/numbers; system sans for body/UI. Scale: 12/14/16/18/22/28/34.
Spacing: 4pt base (`1..16`). Radii: sm 6, md 12, lg 20, full. Elevation: layered
surfaces, no heavy shadows in dark mode. Icon sizes 20/24 with 1.5 stroke.

Component inventory (built before screens): Button (primary/ghost/danger),
Card, Chip/Badge, Input, Select, Sheet (modal), Dialog (confirm), EmptyState,
Skeleton, Swatch (color), ScoreBar, Toast, Screen (safe-area wrapper), TabBar
custom styling, ListItem.

> **Deferred post-MVP (ADR-008).** Nothing in this section is in the current
> build. It is preserved research so the work can resume without re-discovery.
> The MVP ships **manual tagging only**.

## 10. On-device AI evaluation (DEFERRED — research reference)

| Approach | Offline | Expo Go | Model size | Speed | License | Complexity | Verdict |
|---|---|---|---|---|---|---|---|
| **Manual tagging (default)** | ✅ | ✅ | 0 | — | — | Low | **Ships from Phase 3; never blocked** |
| **Deterministic color extraction** (JPEG downscale → pure-JS palette) | ✅ | ✅ | 0 | fast | — | Low | Spike in Phase 3; covers primary/secondary colors |
| Bundled TFLite classifier via `react-native-fast-tflite` | ✅ | ❌ dev build | ~4–20 MB (quantized) | fast | model-dependent; clothing datasets (e.g. DeepFashion) often **non-commercial** | High (needs custom-trained heads for category/pattern/formality) | Investigate Phase 9 |
| `react-native-executorch` (ExecuTorch) | ✅ after download | ❌ dev build | tens of MB | fast | MIT (runtime) | Medium | Most practical dev-build path; model download is opt-in |
| iOS Vision via custom expo module | ✅ | ❌ dev build | 0 (OS) | fast | Apple | Medium, iOS-only | Optional iOS-only bonus |
| Cloud BYOK | ❌ | — | — | — | — | — | **Rejected for core** (ADR-010) |

Hard requirements: no model ⇒ app fully functional; any model integration is
behind a dev-build + feature flag, downloads are explicit and deletable from
Settings → Local model.

## 11. Security & privacy

- **OS-provided**: app-private storage sandbox (Android internal storage /
  iOS app container) — no permissions needed for our files; camera/photos
  permissions requested just-in-time with rationale.
- **Explicit implementation**: zod validation of every imported value;
  CHECK constraints as defense-in-depth; import path-traversal guard
  (reject `..`, absolute paths, backslashes, non-allowlisted extensions);
  import size caps; SHA-256 image verification before DB commit; delete-all
  behind double confirmation; destructive item delete explains outfit impact.
- **Not assumed**: device-level SQLite encryption (SQLCipher is out of scope;
  documented). No telemetry. Backups never leave the device except via the
  user's explicit share action.

## 12. Offline guarantee checklist

- [ ] No `fetch`/SDK network calls in core code paths (lint-guarded).
- [ ] Fonts and models bundled or absent — no runtime font fetch.
- [ ] Airplane-mode manual test is part of Phase 10 release checklist.
