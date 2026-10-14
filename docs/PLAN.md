# Wardrobe AI — Implementation Plan

> Status: approved. This document remains the source plan (phases, acceptance
> criteria, risks); the live tracker is `IMPLEMENTATION_STATUS.md`. Companion
> docs: `ARCHITECTURE.md`, `DATA_MODEL.md`.

## 1. Product summary

Premium, local-only wardrobe manager + daily outfit recommender for Expo
(Android-first, iOS-compatible). Five tabs: Today, Wardrobe, Add, History,
Profile. Deterministic offline recommendation engine; manual tagging only
(AI deferred post-MVP). Dark/light/system themes with one shared token
system.

## 2. Repository assessment (verified facts)

| Fact | Status |
|---|---|
| Target dir `/home/pratik/wardrobe/` exists, **completely empty**, not a git repo | ✅ verified |
| Node v26.10.0, npm 12.1.0, bun 1.4.2 | ✅ verified |
| expo CLI **57.0.28** installed globally (linuxbrew) | ✅ verified |
| Expo versions cache (Oct 2026): SDK 57 = current stable (RN 0.86.3, React 19.2.3, TS ~6.0.3, jest ~29.7.0); SDK 58 pins RN **0.88.0-rc.4** | ✅ verified |
| No `ANDROID_HOME`, no Java, no Watchman → **Expo Go is the dev path**; no local native builds without toolchain setup | ✅ verified |
| Git 2.53.0 available | ✅ verified |
| No existing docs/code to preserve or update | ✅ verified |

Consequences: pin **SDK 57** (ADR-001); develop against **Expo Go 57**; anything
needing native modules (fast-tflite, zip-archive) is deferred behind an
optional dev-build track (Phase 9); JDK/Android SDK install is a Phase 9/10
prerequisite if we want a local dev client or local APK.

## 3. Key decisions (details in ARCHITECTURE.md)

1. **SDK 57 pinned**; `bunx expo install` for every expo package.
2. **Raw expo-sqlite + custom migration runner** (no ORM) — ADR-002.
3. **Pure-TS engine module** with injected providers/clock/RNG — ADR-007.
4. **NativeWind v4 + Reusables**, one token system for both themes — ADR-004.
5. **fflate ZIP backups** (Expo-Go compatible) with zod-validated manifest — ADR-005.
6. **Relative image paths, DB-first deletion, orphan sweep** — ADR-006.
7. **Manual tagging only for now; all AI deferred post-MVP** — ADR-008.
8. **jest projects split**: node (core/data/backup) + jest-expo (UI) — ADR-009.
9. **No backend, no BYOK in core** — ADR-010.
10. **Bun toolchain**: `bun install` / `bunx` / `bun run`, Jest executed via
    Bun — ADR-011.

## 4. Testing strategy

| Suite | Env | Covers |
|---|---|---|
| Engine unit tests (`tests/core`) | Node | color compatibility, occasion/formality, one-piece outfits, required garment roles, recent-wear penalties, diversity selection, feedback/learning scoring, bounded enumeration (large wardrobe stays ≤ CAP), missing attributes → neutral 0.5, determinism (same seed ⇒ same result), empty wardrobe → `[]` |
| Data tests (`tests/data`) | Node + sql.js | migration fresh/upgrade paths, CHECK constraints, cascades, repository CRUD, wear-count derivation, settings round-trip |
| Backup tests (`tests/backup`) | Node | export→import round-trip, corrupt manifest rejection, path-traversal rejection, checksum mismatch rejection, merge duplicate handling, format v→current migrators |
| UI tests (`tests/app`) | jest-expo + RNTL | wardrobe empty state, add-form validation errors, theme toggle renders + persists (mocked repo), today screen with stubbed engine |
| Manual checklist | Device | airplane-mode full pass, camera permission flow, delete-all double confirm, backup share/restore on device |

The engine suite must run with **no device, no network, no AI** (ADR-007). All
suites run through the Bun-managed scripts (`bun run test`).

## 5. Phased implementation plan

Sizing: S (small) / M (medium) / L (large). Dependencies are hard gates.

### Phase 0 — Repository inspection & planning ✅ (this document)
- Goals: verified repo assessment, architecture, schema, plan.
- Done: all four planning docs delivered and approved; Phase 1 kicked off.

### Phase 1 — Foundation & design system (M)
- Deps: Phase 0 approval.
- Files: full scaffold (ARCHITECTURE §6): `src/app/`, `src/theme`, `src/ui`,
  `src/lib`, `tailwind.config.js`, `global.css`, `tsconfig` (strict),
  `jest.config.js`, `eslint.config.js`, `.gitignore`, `git init`, copy docs
  into `docs/`.
- Tasks: `bunx create-expo-app` (blank TS, SDK 57) in `/home/pratik/wardrobe`
  → `bunx expo install` pinned deps → configure expo-router + NativeWind +
  Reusables →
  tokens (ARCHITECTURE §9) → base components (Button, Card, Chip, Input,
  Sheet, Dialog, EmptyState, Skeleton, Screen) → 5-tab shell with placeholder
  screens → theme provider (system/light/dark, persisted via a temporary
  in-memory settings stub until Phase 2) → jest projects wired.
- Tests: RNTL smoke (tabs render, theme switch re-renders); jest runs both
  projects green.
- Acceptance: `bunx expo start` boots in Expo Go; 5 tabs navigate; dark/light
  toggle visibly restyles everything from tokens; `bun run test` green;
  `bunx tsc --noEmit` clean.
- Risks: NativeWind/Reusables vs RN 0.86 compat (verify at install; fall back
  to last-known-good versions); Bun + Metro module resolution and Jest-under-
  Bun quirks (verify in smoke test; launch Metro under Node if needed — no
  dependency-graph change).
- DoD: acceptance met + baseline commit.

### Phase 2 — Local database & image filesystem (M)
- Deps: Phase 1.
- Files: `src/data/db.ts`, `src/data/migrations/0001_init.sql`,
  `src/data/repositories/*`, `src/core/types/*` (zod), `src/files/images.ts`.
- Tasks: migration runner (PRAGMA user_version, per-migration tx) → schema v1
  (DATA_MODEL §2) → repositories (items CRUD, outfits, history, feedback,
  weights, settings) → image lifecycle (import/resize/thumb/replace/delete/
  orphan sweep, relative paths) → wire settings repo into theme provider.
- Tests: `tests/data` full suite (DATA_MODEL §3) + image lifecycle against a
  mocked FS adapter.
- Acceptance: fresh install migrates to v1; CRUD round-trips; deleting an item
  cascades `outfit_items` and leaves no DB references; orphan sweep removes
  only unreferenced files; theme persists across restarts.
- Risks: expo-sqlite API drift (use async API; verify SDK 57 surface);
  transaction misuse → tests enforce.
- DoD: tests green; repositories are the only DB consumers.

### Phase 3 — Wardrobe CRUD & photo import (L)
- Deps: Phase 2.
- Files: `src/features/wardrobe`, `src/features/add`, `src/features/item`,
  routes `/(tabs)/wardrobe`, `/(tabs)/add`, `/item/[id]`.
- Tasks: image grid + search + category chips + filters + counts + empty
  state → camera/gallery capture (just-in-time permissions) → preview →
  RHF+zod attribute form (all DATA_MODEL fields; sensible defaults; manual
  color swatch picker) → save → details screen: edit / laundry toggle /
  archive / restore / delete (with outfit-impact warning).
- Tests: form validation (RNTL); repository integration via feature hooks.
- Acceptance: add item end-to-end offline; grid updates instantly (Query
  invalidation); archived/laundry items excluded from engine pool; delete
  warns about affected outfits; images render from thumbs.
- Risks: permission UX edge cases (denied → graceful settings link).
- DoD: user can build a real wardrobe on-device, offline.

### Phase 4 — Recommendation engine (L, pure TS)
- Deps: Phase 2 (types/providers); UI not required.
- Files: `src/core/color/*`, `src/core/engine/*` (generate, score, diversity,
  explain, learning, rng), engine config constants module.
- Tasks: role bucketing + validity rules (top+bottom XOR one_piece; footwear
  required; ≤2 accessories; optional outerwear) → hard season filter →
  bounded enumeration (CAP 2000, seeded stratified sampling) → scoring
  (ARCHITECTURE §7.3 weights) → recent-wear penalty → diversity selection →
  template explanations → feedback learning (weights ±0.1, clamp, decay).
- Tests: the full engine matrix (§4) — target ~40 focused unit tests.
- Acceptance: deterministic (seed-fixed) outputs; 3 distinct recommendations
  when wardrobe allows; honest empty result for unwearable wardrobes; all
  scoring factors unit-verified; explanations reference real data.
- Risks: over/under-pruning (mitigate: property-based tests with generated
  wardrobes); scoring feel (constants isolated for tuning).
- DoD: engine merged with exhaustive green tests; no RN imports in `src/core`
  (lint rule).

### Phase 5 — Today screen & outfit details (M)
- Deps: Phases 3, 4.
- Files: `src/features/today`, `src/features/outfit`, routes `/(tabs)/`,
  `/outfit/[id]`.
- Tasks: daily recommendations via engine (seed = date+wardrobe hash, nonce
  for regenerate) → outfit cards (item images, score bar, top-3 explanation
  factors) → occasion selector → actions: save (persist outfit), mark worn
  (history + snapshot + feedback), regenerate → outfit details: combination
  view, full breakdown, favorite toggle, like/dislike, **swap item** per role
  (re-scores live) → skeleton + empty states.
- Tests: RNTL with stubbed engine; repository integration for save/worn flows.
- Acceptance: same day ⇒ same 3 outfits across relaunch; regenerate changes
  them; mark-worn appears in history instantly; swap updates score +
  explanation live.
- Risks: none major beyond Phase 4 quality.
- DoD: daily loop usable end-to-end offline.

### Phase 6 — Outfit builder, favorites & history (M)
- Deps: Phase 5.
- Files: `src/features/builder`, `src/features/history`, routes
  `/outfit/builder`, `/(tabs)/history`.
- Tasks: builder: pick per role → live validity + score preview → save custom
  outfit → favorites list (from outfits where `is_favorite`) → history:
  date-grouped worn log from snapshots, date filters, per-item wear frequency
  (history ⋈ outfit_items).
- Tests: builder validity cases reuse engine tests; history grouping/wear
  derivation in `tests/data`.
- Acceptance: custom outfit saved + scored; history shows snapshot even after
  an item is deleted; wear frequency correct on fixtures.
- Risks: none major.
- DoD: full save/worn/review loop complete.

### Phase 7 — Preferences & personalization (S)
- Deps: Phase 5 (engine consumes prefs already via defaults).
- Files: `src/features/preferences`, route `/preferences`.
- Tasks: preferred/disliked colors (swatch multi-pick), common occasions,
  formality bias, preferred patterns, hemisphere/season mode → persist via
  settings repo → verify measurable ranking change.
- Tests: settings round-trip; engine test: prefs flip changes ranking on
  fixture wardrobe.
- Acceptance: setting "dislike red" demotes red outfits; season override
  changes season filtering.
- Risks: none major.
- DoD: personalization demonstrably steers recommendations.

### Phase 8 — Backup & restore (M)
- Deps: Phase 2 (schema stable-ish).
- Files: `src/backup/*`, settings UI section.
- Tasks: fflate spike (zip 200 images, memory/time bounds) → export
  (manifest + data.json + images → share) → import (staging, caps,
  path-traversal guard, checksums, zod rows, merge/replace-all, single tx) →
  format migrators scaffold → pre-replace safety export.
- Tests: `tests/backup` round-trip + all rejection paths (§4).
- Acceptance: export→wipe→import restores wardrobe pixel-perfect; corrupt/
  hostile archives rejected cleanly with useful errors.
- Risks: fflate memory on huge wardrobes (mitigate: chunked API + image caps;
  document limits); document-picker MIME quirks per platform.
- DoD: backup feature shipped with tests.

### Phase 9 — On-device AI — 🔵 DEFERRED (post-MVP)
- **Out of scope for the current build**, removed at the user's request
  (2026-10-12). No AI/recognition work in Phases 1–8 or 10.
- Nothing in the active architecture depends on it: manual tagging is the only
  tagging path, there is no AI module, no model manager in Settings, and no AI
  dependency in `package.json`.
- **Research preserved in ARCHITECTURE §10** (executorch / fast-tflite / iOS
  Vision / deterministic color extraction) so this resumes without re-doing
  discovery.
- When resumed: needs JDK + Android SDK (or EAS) for a dev client, a dataset/
  model licensing review, and a feature flag so the app stays fully functional
  with no model installed.

### Phase 10 — QA & release prep (M)
- Deps: Phases 1–8 (Phase 9 deferred).
- Tasks: full test pass + coverage review → airplane-mode manual checklist →
  performance pass (grid scrolling, engine timing on 300-item fixture) →
  app.json polish (name, slug, icons, splash, version) → README + docs sync →
  build decision: Expo Go demo vs EAS Build (network service, build-time only)
  vs local toolchain setup.
- Acceptance: all tests green; offline checklist signed; no critical bugs;
  docs match implementation.
- DoD: release candidate.

## 6. Deferred / postponable without architectural damage

- **On-device AI (all of it) — deferred post-MVP by decision.** Manual tagging
  ships instead; research preserved in ARCHITECTURE §10.
- Deterministic (non-AI) dominant-color extraction — parked with the AI
  backlog; cheap to pull forward later (pure JS) but not in the MVP.
- Wear-frequency analytics extras (Phase 6 keeps the basics).
- Outfit builder (could slip behind History if schedule tightens).
- BYOK cloud AI (permanently out of core — ADR-010).

## 7. MVP acceptance criteria

1. Add/edit/archive/laundry/delete clothing with photos, fully offline.
2. Three deterministic daily recommendations with per-factor explanations;
   regenerate works; no repeats of recently worn combos.
3. Save/favorite outfits; mark worn; history with snapshots survives item
   deletion.
4. Preferences measurably change ranking.
5. Dark/light/system themes from one token system; persisted.
6. Backup export → wipe → restore round-trips all data + images.
7. Full test suite green; engine tests need no device/network/AI.
8. Airplane-mode pass on every core flow.

## 8. Risks & mitigations (consolidated)

| Risk | Impact | Mitigation |
|---|---|---|
| NativeWind/Reusables incompatibility with RN 0.86 | Phase 1 blocker | Verify at install; pin last-known-good; worst case StyleSheet fallback for tokens (ADR-004 alternative) |
| Bun + Metro module resolution / Jest under Bun | Dev friction | Phase 1 smoke tests; pin Bun 1.4.2 + commit `bun.lock`; run Metro under Node if needed |
| No local Android toolchain | No local native builds | Expo Go for dev; EAS or toolchain install deferred to Phase 9/10 |
| fflate memory with large wardrobes | Phase 8 | Chunked API, image size caps (≤1600px), spike first |
| Migration bugs destroy data | Critical | Per-migration tx, upgrade tests, raw-db escape hatch, backup-before-upgrade prompt |
| Engine recommendations feel bad | Product risk | Constants isolated; property-based tests; Phase 7 tuning loop |
| On-device AI licensing/size/toolchain | Deferred | Not in current scope; reviewed if/when Phase 9 resumes |

## 9. Recommended first task (Phase 1 kickoff)

**Scaffold + toolchain proof**: `git init` in `/home/pratik/wardrobe`, create
the Expo SDK 57 TypeScript app with `bunx create-expo-app`, install the pinned
dependency set with `bunx expo install` (+ `bun install`), configure strict TS
+ expo-router + NativeWind, render the 5-tab shell with token-styled
placeholders, wire both jest projects, and prove `bunx expo start` +
`bun run test` + `bunx tsc --noEmit` are all green. Commit as the baseline
(including `bun.lock`).

## 10. Decided defaults (confirmed 2026-10-12)

1. **Platform**: Android-first via Expo Go; code kept iOS-compatible.
2. **Plan docs**: copy these four docs into `wardrobe/docs/` at Phase 1.
3. **Accent color**: ochre `#D9A441`.
4. **App display name / slug**: `Wardrobe` / `wardrobe`.
5. **AI**: **deferred post-MVP** — no recognition features or AI dependencies
   in the current build; manual tagging only.
6. **Toolchain**: **Bun** for package management, scripts and test execution;
   Node 26 kept as a fallback runner (ADR-011).
