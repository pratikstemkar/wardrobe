# Wardrobe AI — Implementation Status

> Tracker. Legend: ⚪ not started · 🟡 in progress · 🟢 done · 🔴 blocked · 🔵 deferred
>
> Updated: 2026-10-16 — **Phases 0–6 complete** (foundation, data layer, wardrobe
> CRUD, recommendation engine, Today + outfit details, History, Favourites and the
> outfit builder), plus the post-phase enhancements (image editor, colour schemes,
> **shopping list, gap analysis & in-store check**), all of **Phase 7**
> (preferences) and **Phase 8** (backup & restore).
> **Remaining:** **Phase 10** (QA & release prep). Phase 9 (on-device AI) is
> deferred post-MVP.

## Phase board

| # | Phase | Status | Size | Depends on |
|---|-------|--------|------|------------|
| 0 | Repository inspection & planning | 🟢 done | S | — |
| 1 | Foundation & design system | 🟢 done | M | 0 |
| 2 | Database & image filesystem | 🟢 done | M | 1 |
| 3 | Wardrobe CRUD & photo import | 🟢 done | L | 2 |
| 4 | Recommendation engine | 🟢 done | L | 2 |
| 5 | Today screen & outfit details | 🟢 done | M | 3, 4 |
| 6 | Outfit builder, favorites & history | 🟢 done | M | 5 |
| 7 | Preferences & personalization | 🟢 done | S | 5 |
| 8 | Backup & restore | 🟢 done | M | 2 |
| 9 | On-device AI — deferred post-MVP | 🔵 deferred | L | resume later |
| 10 | QA & release prep | 🟡 partial | M | 1–8 |
| 11 | Shopping list, gap analysis & in-store check | 🟢 done | L | 3, 4 |

## Phase 0 — Repository inspection & planning 🟢

- [x] Inspect repository & verify toolchain (empty dir; Node 26.10.0; Bun
      1.4.2; expo CLI 57.0.28; SDK 57 stable / SDK 58 on RN RC; no Android
      SDK/Java; git ok)
- [x] Architecture + ADRs → `ARCHITECTURE.md`
- [x] Schema + migrations + image lifecycle + backup format → `DATA_MODEL.md`
- [x] Phased plan + testing strategy + risks → `PLAN.md`
- [x] User approval to start Phase 1

## Phase 1 — Foundation & design system 🟢

Tasks
- [x] `git init`; scaffold Expo SDK 57 TS app via `bunx create-expo-app` in
      `/home/pratik/wardrobe`
- [x] `bunx expo install` pinned dependency set (ARCHITECTURE §5); commit `bun.lock`
- [x] Strict `tsconfig`; expo-router (`src/app/`) + NativeWind configured
- [x] Design tokens (`src/theme/tokens.ts`) + theme provider (system/light/dark)
- [x] Base components: Button, Card, Chip, Input, Sheet, Dialog, EmptyState,
      Skeleton, Screen, ListItem, ThemeSwitcher
- [x] 5-tab shell (Today, Wardrobe, Add, History, Profile) + placeholders
- [x] jest projects: `core` (node) + `app` (jest-expo); docs copied → `docs/`

Acceptance (verified)
- [x] `bunx expo start` boots (Metro running; `/status` = `packager-status:running`,
      manifest HTTP 200) and `bunx expo export --platform android` bundles
      (3650 modules → Hermes bytecode)
- [x] Theme toggle restyles all tokens; tests green, `bunx tsc --noEmit` clean,
      `bun run lint` clean, `expo-doctor` 21/21
- [x] Baseline commit

Notes / deviations
- **Reusables** replaced by in-house components using the same primitives
  (NativeWind + `class-variance-authority` + `cn`) — avoids a copy-in CLI
  dependency while keeping the "compatible reusable components" intent.
- **Custom serif font** deferred (system fonts for now); revisit during the
  Today/premium-polish work.
- **react-native-reanimated / gesture-handler** not installed yet — not needed
  for the static shell; add when animations/interactions require them.
- **RNTL v14** has a fully async API (`await render(...)` / `await fireEvent…`);
  tests follow it.
- **ESLint pinned to v9** — `eslint-plugin-react` (via `eslint-config-expo`) is
  not yet compatible with ESLint 10.
- Device-side visual check (tab taps, dark-mode rendering) still needs a real
  device/emulator; the bundler and component tests cover the rest.

## Phase 2 — Database & image filesystem 🟢

Tasks
- [x] Migration runner (`PRAGMA user_version`, per-migration transaction)
- [x] Schema v1 (DATA_MODEL §2: 7 tables + indexes + CHECK constraints)
- [x] Repositories: items, outfits, history, feedback, weights, settings
- [x] zod row/domain schemas (`src/core/types` domain + `src/data/row-schemas`)
- [x] Image lifecycle: import (resize+thumb), replace, delete, orphan sweep;
      relative paths only
- [x] Theme provider reads/writes the settings repository

Acceptance (verified)
- [x] Fresh install migrates to v1; re-running is a no-op; CHECK/unique/FK
      constraints asserted in `tests/data/migrations.test.ts`
- [x] Item delete cascades `outfit_items` and leaves no dangling references
      (outfit survives as partial; history keeps its snapshot)
- [x] Orphan sweep deletes only unreferenced `images/items/<led-id>*` files and
      never touches foreign files
- [x] Theme persists via `app_settings` (`theme.mode`)

Notes / deviations
- SQL lives in `src/data/migrations/0001-init.ts` (TS template string) rather
  than a `.sql` file, so Metro needs no extra asset transformer.
- The data layer depends on a small `SqliteExecutor` seam (`src/data/sql.ts`);
  `expo-sqlite` is adapted in `src/data/database.ts` and tests inject a
  sql.js-backed executor — repositories stay platform-free and testable.
- JSON-array filtering (season/occasion) is applied in JS after the SQL query
  to avoid depending on the JSON1 extension across SQLite builds.
- A real bug was caught by the suite: `settings.all()` selected only
  `key, value` while validating with a schema requiring `updated_at`.

## Phase 3 — Wardrobe CRUD & photo import 🟢

Tasks
- [x] Wardrobe grid + search + category chips + status filters + counts +
      empty/no-match states
- [x] Add flow: camera/gallery → preview → attribute form → save
- [x] Details: edit, laundry toggle, archive/restore, favourite, delete
      (impact warning), replace photo
- [x] Manual colour swatch picker in the Add/Edit form (no auto-extraction)
- [x] TanStack Query hooks for list/detail/counts/usage + invalidation
- [x] Item id doubles as the image file id; DB write failure removes new files

Acceptance (verified)
- [x] Add → edit → archive → delete works fully offline; the grid refreshes via
      Query invalidation (covered by `tests/app/use-items.test.tsx`)
- [x] Status filtering is exposed by the repository (`status = 'available'`),
      which the Phase 4 engine reads to exclude laundry/archived items
- [x] Colour is chosen from the manual swatch palette only

Notes / deviations
- The wardrobe grid renders all items in a wrapping layout rather than a
  virtualised list — fine at current scale; switch to FlatList if wardrobes
  grow large.
- `expo-image-picker` permission strings are declared in `app.json` (camera +
  photos) and requested just-in-time.
- Jest prints a benign "worker process failed to exit gracefully" notice when
  both projects run together; `--detectOpenHandles` reports nothing and the run
  exits 0. sql.js databases are now explicitly closed after each test file.

## Phase 4 — Recommendation engine 🟢

Tasks
- [x] Role bucketing + validity rules (top+bottom XOR one_piece; footwear
      required; ≤2 accessories; optional outerwear)
- [x] Hard season filter (auto by hemisphere or explicit) + bounded enumeration
      (CAP 2000, seeded shuffle, accessory pool cap)
- [x] Scoring: 30/20/15/15/10/10 weights; recent-wear multiplier; pattern clash
      penalty; missing attributes → neutral 0.5
- [x] Diversity selection with progressive rule relaxation
- [x] Template explanations built from the real scoring factors (no LLM)
- [x] Feedback learning primitives (±0.1 step, clamp [-1,1], decay ×0.98,
      outfit weight keys)
- [x] Seeded RNG (mulberry32) + seed helper so a day's outfits are stable

Acceptance (verified)
- [x] ~50 engine tests plus learning coverage — colour/pattern compatibility,
      occasion + formality, one-piece outfits, required roles, wear penalty,
      diversity, feedback, empty wardrobe, determinism, missing-attribute
      neutrality, bounded generation, season resolution, providers
- [x] No React Native / Expo imports under `src/core` (lint-enforced; the
      engine runs in a plain Node Jest project)
- [x] `tsc --noEmit` + `expo lint` clean, `expo export` bundles

Notes / deviations
- Colour compatibility is family-based with a small explicit pair table rather
  than CIELAB distance — more explainable and deterministic.
- Diversity rejects a repeat of the same top first; the same bottom *and*
  footwear is a secondary, stricter rule.
- Individual-item wear is penalised only gently (floor 0.85) while whole
  combinations take the full tiered penalty, so favourites stay usable.
- The engine is not yet wired into a screen — Phase 5 (Today) consumes it.

## Phase 5 — Today & outfit details 🟢

Tasks
- [x] Today: 3 recommendations seeded by (date, wardrobe hash, nonce),
      regenerate, occasion selector, save / mark worn
- [x] Default outfit names are auto-numbered per base (e.g. "Casual look 1",
      "Casual look 2") via `nextOutfitName`, for both Today saves and the builder
- [x] Outfit details: garment list, full explanation, favourite, like/dislike,
      rename, swap-item with live re-score
- [x] Per-day plan persisted in `app_settings` (`today.plan`: date, nonce,
      occasion) so the day's outfits survive a relaunch
- [x] Saving a recommendation is idempotent (`outfits.findByItemIds`)
- [x] Feedback nudges the learned weights (±0.1 per outfit key), closing the
      personalisation loop
- [x] Skeleton, empty-wardrobe and "not enough pieces" states

Acceptance (verified)
- [x] Same day ⇒ same outfits across relaunches: the seed is deterministic and
      the nonce/occasion are stored per day (`resolveTodayPlan` is unit tested)
- [x] Regenerate bumps the nonce and produces different outfits
      (`tests/core/engine/recommend.test.ts`)
- [x] Mark-worn writes history + snapshot + feedback + weights instantly, and
      invalidates the recommendation query (covered by
      `tests/app/today-actions.test.tsx`)

Notes / deviations
- The stored explanation now carries `context` (occasion + season) so an outfit
  can be re-scored consistently after a swap.
- Live re-scoring uses the engine directly in the app layer
  (`useScoringContext`), so a swap updates the score and reasons immediately.
- Individual-item wear penalties are gentle, so the same core pieces can recur
  across the three suggestions while the combinations differ.

## Phase 6 — Builder, favorites & history 🟢

History (done)
- [x] History tab: virtualised wear log grouped by date (Today / Yesterday / date)
- [x] Filters: occasion + this week / this month / all time, with a clear-filters
      empty state
- [x] Summary row: total wears, days worn, current streak, most-worn garment
- [x] Delete a single wear entry and clear the whole log (both behind `Dialog`)
- [x] Per-garment wear count + last-worn date on the item details screen
- [x] Outfit details show "Worn today" and offer "Wear again" (repeat wears stay
      allowed and deletable)
- [x] Pure `src/core/history` helpers (date grouping, per-item/outfit counts,
      streak, most-worn) unit-tested; the log survives deleting the source item
- [x] Thumbnails fall back to a placeholder when the swept file is gone
- [x] Repository `list` filters by occasion and orders by local date then time;
      `remove(id)` / `clear()` added
- [x] History snapshots render after source item deletion (covered by the
      repository test — no UI change needed)

Favourites (done)
- [x] Favourites list (`/favourites`) — outfits where `is_favorite`, with piece
      thumbnails, reachable from Profile
- [x] **My outfits** (`/outfits`) — every saved outfit (custom + recommended),
      linked from Profile; shares the `OutfitList` component with Favourites
- [x] Today distinguishes **generated** suggestions ("Generated for you") from a
      separate **Saved outfits** section, with a "View all" link to `/outfits`

Notes
- `APP_QUERY_DEFAULTS` (`src/data/query-client.ts`) uses `staleTime: 0`. A
  non-zero stale time combined with the hooks' `initialData` seeds meant
  DB-backed screens (My outfits, History, Preferences, wear counts) rendered
  their empty/default seed on a fresh launch and only refreshed after an
  unrelated mutation invalidated the query. Guarded by `tests/app/use-outfits`.

Builder (done)
- [x] `/outfit/builder` (modal) — pick per role via a bottom sheet, switch
      between a top+bottom and a one-piece base, add up to two accessories
- [x] Live validity: a shared pure `validateOutfit` (footwear required, one base
      kind, ≤1 structural role, ≤2 accessories) drives the issue list and the
      Save gate
- [x] Live score preview: reuses the engine's `scoreCandidate`/`explainCandidate`
      with the current occasion, so numbers match Today and outfit details
- [x] Save as a `custom` outfit with its explanation + context, then open details
- [x] Reachable from Profile, Today and the Favourites empty state
- [x] Tests: `tests/core/engine/validate.test.ts` (rule matrix) and
      `tests/app/outfit-builder.test.tsx` (validity gate, save, base switch,
      accessory cap)

## Phase 7 — Preferences & personalization 🟢

- [x] `/preferences`: preferred/disliked colours (mutually exclusive), common
      occasions, preferred patterns, formality bias, hemisphere + season mode
- [x] Persisted via the settings repo; the engine consumes it live
- [x] Saving preferences invalidates recommendations so the ranking updates
- [x] Tests: preferences screen, and "dislike red demotes the red outfit" on a
      fixture wardrobe

Notes
- The screen mounts the form only once the stored values have loaded, so the
  draft never fights the async query (and avoids setState-in-effect).

## Phase 8 — Backup & restore 🟢

- [x] Pure `src/backup/*` on fflate: manifest/format zod schemas, export,
      import with size caps, path-traversal guard, SHA-256 verification and a
      versioned-migrator scaffold
- [x] Backup repository: `dump` / `restore(merge | replace)` / `wipe` over all
      seven tables, every row re-validated at the boundary
- [x] Export → share sheet; import → document picker, merge/replace choice,
      automatic pre-replace safety export
- [x] Restore writes full images, then regenerates thumbnails (backups ship
      full images only) and rolls back written files on failure
- [x] Settings screen: appearance, backup & restore, double-confirmed
      "delete all data" (wipes rows + managed images, resets the theme)
- [x] Tests: archive round-trip + all rejection paths, repository dump/restore/
      wipe, thumbnail regeneration

Notes
- Backup files include full images only; thumbnails are rebuilt on import via
  `ImageStore.regenerateThumbnail`.
- fflate runs in-memory with hard caps (manifest ≤ 1 MB, data ≤ 50 MB, ≤ 5000
  images, ≤ 20 MB each); a large-wardrobe timing spike remains a Phase 10 task.

## Phase 9 — On-device AI — 🔵 DEFERRED (post-MVP)

Deferred by user decision (2026-10-12). No AI/recognition code in the current
build. Research preserved in ARCHITECTURE §10.

- [ ] (future) Hands-on evaluation (executorch / fast-tflite / Vision module)
- [ ] (future) Go/no-go documented; if go: dev-build flag + model manager
- [ ] (future) Model-absence path keeps all prior tests green

## Phase 10 — QA & release prep 🟡

Done
- [x] Release plumbing: `RELEASING.md`, release skill, `.github/workflows/ci.yml`
      (lint + typecheck + test on Bun) and `release-android.yml` (tag → signed
      APK on a GitHub Release); first release tagged `v0.0.1`
- [x] Smaller, faster release APK: arm64-v8a only, R8 + compressed native libs
      and R8 keep rules via `plugins/with-android-release-size.js`, Bun/Gradle
      caching, APK size report (`scripts/apk-size.mjs`) in the job summary
- [x] `app.json` basics (name, slug, icons, versionCode, permissions) + version
      label shown in Profile
- [x] Full suite green via `bun run test` (374 tests, 54 suites); `tsc --noEmit`
      and `expo lint` clean

Remaining
- [ ] Coverage review
- [ ] Airplane-mode manual checklist (all core flows, on device)
- [ ] Performance pass (300-item fixture: grid scroll, engine timing, backup
      timing)
- [ ] Branding polish (splash screen config) and final README/docs sync
- [ ] Build path decision (Expo Go demo / EAS / local toolchain)

## Post-phase enhancements

### Image editor — crop + manual background removal 🟢 (after Phase 5)

- [x] Pure imaging core (`src/files/imaging`): mask + brush, magic-wand flood
      select (tolerance), crop/content bounds, coordinate maths, PNG
      normalisation, base64 — all RN-free and unit tested
- [x] Expo adapter (`src/files/expo-image-editor.ts`): manipulator → fast-png
      decode → RGBA edits → transparent PNG in cache
- [x] PNG storage path: extension-aware `image-paths`, format-aware
      `ImageProcessor`, stale-format cleanup on replace
- [x] Editor UI (`src/features/image-editor`): crop handles, brush eraser,
      wand, undo/redo, trim-to-content, checkerboard transparency preview
- [x] Wired into `(tabs)/add` and `/item/[id]`; native picker crop disabled
- [x] Docs: `docs/IMAGE_EDITOR.md`; ADR-006 + DATA_MODEL §5 updated for PNG

Notes / deviations
- The preview uses a checkerboard overlay PNG (`data:` URI) rather than
  `react-native-svg`; gestures use RN responder props rather than a
  `PanResponder` instance (keeps the React Compiler lint rules happy). The
  **in-progress** brush stroke is drawn live with `react-native-svg`.
- `fast-png` (pure JS) added for PNG decode/encode; `upng-js` is the fallback.
- **Device fixes (2026-10-13):** Expo's runtime ships a UTF-8-only `TextDecoder`,
  so `fast-png`'s `new TextDecoder('latin1')` crashed the editor — now wrapped by
  `src/files/imaging/text-encoding.ts` before the lazy `fast-png` import. Added a
  `Discard` action to the editor and the Add form.
- **Performance pass (2026-10-13):** editing resolution dropped to 1080px; the
  photo now lays out immediately while the pixel buffer loads in the background;
  the checkerboard overlay is regenerated only on discrete changes (the live
  stroke is SVG); the wand runs on a 384px copy with an inlined flood fill and a
  working spinner; crop overlay coordinates fixed (was offset for portrait
  images) and handles moved to an un-clipped layer; "Trim to content" now
  reports its result.
- **Interaction pass (2026-10-13):** wand defaults to "keep the tapped area"
  (remove everything else) with a keep/remove toggle; erase breaks its stroke
  when the finger leaves the image instead of painting the clamped edge; crop
  gained an interactive **Zoom to crop** mode that fits the cropped region to the
  viewport.
- **Add-flow rework (2026-11-09, ADR-012):** editor moved to a Skia canvas with
  Gesture Handler/Reanimated — native decode/encode (no more `fast-png`), live
  strokes on the UI thread, stroke stamped once on release. New **Restore**
  brush, **pinch-zoom**, brush cursor + size slider, **hold to compare**,
  **backdrop** switch, and a crop-only JPEG fast path on save. Fixed: dragging
  below the photo erased near its top (Android responder coordinates), released
  strokes flickering back, rapid wand taps queuing fills, Reset staying disabled
  after a height-only crop, and stored images being upscaled (1080→1600) or
  oversized for portrait photos (processor now caps the long edge, never
  upscales, and renders full + thumbnail in parallel).

### Colour schemes 🟢 (after Phase 8)

- [x] Palette-only theming: each scheme is one fixed look; the System/Light/Dark
      control is gone
- [x] Palettes: Warm (+ Warm Dark), Catppuccin (Latte/Frappé/Macchiato/Mocha),
      Dracula (+ Alucard), Nord (+ Light), Gruvbox (Light/Dark), Rosé Pine
      (+ Dawn), Solarized (Light/Dark), Tokyo Night (+ Day)
- [x] `src/theme/palettes.ts` is the single source of truth; every palette fills
      the same ten semantic tokens, so all screens restyle for free
- [x] Theme picker (grid of palette previews) in Settings; the choice persists in
      `app_settings` (`theme.palette`)
- [x] Tests: palette integrity (all tokens, valid hex, unique ids) and the picker

### Shopping list, gap analysis & in-store check 🟢 (after Phase 8)

- [x] Schema v2 (`0002-shopping`) + `shopping_items` repository, zod row schema,
      mapper and hooks; included in backup export/import (optional on old archives)
- [x] `src/core/gaps` — pure, deterministic wardrobe gap analysis: missing
      categories, occasion coverage, season coverage and colour-leverage
      suggestions, each explained and de-duplicated against the active list
- [x] `src/core/shopping` — candidate verdict (versatility, matching pieces,
      duplicate detection, preference warnings) with no engine dependency
- [x] Photo colour detection: `dominantColors` (bucketed histogram → nearest
      palette colour, ignores transparent/near-white background) + the
      `expo-image-manipulator` adapter; manual colour picking as the fallback
- [x] Shop tab (replaces History, which moves to Profile): budget summary
      (planned vs spent), gap suggestions with one-tap "Add to list", to-buy /
      bought / skipped lists and a purchase sheet that captures the paid price
- [x] `/shop/item` (manual add & edit) and `/shop/in-store` (photo or manual →
      verdict card with versatility, "pairs with" thumbnails, unlocked outfits
      previewed by the real engine, duplicates and a $/outfit estimate)
- [x] Tab shell is now Today · Wardrobe · Add · **Shop** · Profile; History is a
      Profile entry (`/history`)
- [x] Tests: gap rules, candidate verdict, colour extraction, shopping
      repository, migrations/backup updates and component tests for the row,
      suggestion card and form (405 tests, 61 suites)

Notes / deviations
- The in-store photo is only used to detect colours — it is not stored, so the
  shopping table has no image column and the orphan sweep is unaffected.
- Currency is a neutral `$` with no locale setting yet; "Add photo & save to
  wardrobe" on a bought item opens the Add tab (the photo still comes from the
  camera/editor there), so `shopping_items.item_id` is reserved for a future
  one-tap conversion.

## MVP gate

MVP = all acceptance criteria in PLAN.md §7. Phase 9 (AI) is deferred and
explicitly excluded; there is no AI dependency anywhere in the MVP.
