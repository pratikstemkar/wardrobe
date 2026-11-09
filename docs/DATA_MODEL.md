# Wardrobe AI — Data Model

> Status: implemented (schema v2). SQLite schema, relationships, migrations,
> image lifecycle, and backup format. Store **image paths** in SQLite, never
> blobs.

## 1. Entity overview

```
clothing_items 1───∞ outfit_items ∞───1 outfits 1───∞ outfit_history
     │                                   │
     │                                   └───∞ outfit_feedback
     └───∞ shopping_items (optional link after purchase)
learned_weights (standalone aggregate)   app_settings (key/value)
```

- `outfits` are immutable-ish containers of item references plus metadata.
- `outfit_history` is an **append-only wear log** with a denormalized snapshot
  so history stays displayable even after items/outfits change.
- `shopping_items` is the shopping list / wish list. Deliberately lighter than
  `clothing_items` — target colours instead of a photo, an estimate and a paid
  price for budgeting — and it links to the wardrobe item it became after
  purchase (`item_id`, `ON DELETE SET NULL`).
- `learned_weights` is the derived preference store the engine reads
  (rebuildable from `outfit_feedback` events if ever corrupted).

## 2. DDL (migration `0001-init`)

```sql
-- Connection pragmas (journal_mode = WAL, foreign_keys = ON) are applied when
-- the database is opened, not here, so the identical DDL also runs under
-- sql.js in tests.

CREATE TABLE clothing_items (
  id                 TEXT PRIMARY KEY,                       -- uuid v4
  name               TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category           TEXT NOT NULL CHECK (category IN
                     ('top','bottom','one_piece','outerwear','footwear','accessory')),
  subcategory        TEXT,                                   -- 't_shirt','jeans','dress','sneakers',…
  image_path         TEXT NOT NULL,                          -- relative: images/items/<uuid>.jpg
  thumbnail_path     TEXT,                                   -- relative: images/items/<uuid>.thumb.jpg
  primary_color      TEXT NOT NULL,                          -- named palette id, e.g. 'navy'
  primary_color_hex  TEXT NOT NULL DEFAULT '#808080',        -- swatch rendering
  secondary_colors   TEXT NOT NULL DEFAULT '[]',             -- JSON array<paletteId>
  pattern            TEXT NOT NULL DEFAULT 'solid' CHECK (pattern IN
                     ('solid','striped','checked','plaid','floral','graphic','dot','other')),
  formality          INTEGER NOT NULL DEFAULT 2 CHECK (formality BETWEEN 0 AND 4),
  seasons            TEXT NOT NULL DEFAULT '["all"]',        -- JSON array<'spring'|'summer'|'autumn'|'winter'|'all'>
  occasions          TEXT NOT NULL DEFAULT '[]',             -- JSON array<'casual'|'work'|'formal'|'sport'|'party'|'evening'|'travel'>
  fit                TEXT CHECK (fit IN ('slim','regular','relaxed','oversized')),
  material           TEXT,
  status             TEXT NOT NULL DEFAULT 'available' CHECK (status IN
                     ('available','laundry','archived')),
  is_favorite        INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0,1)),
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_items_status          ON clothing_items(status);
CREATE INDEX idx_items_category_status ON clothing_items(category, status);
CREATE INDEX idx_items_color           ON clothing_items(primary_color);

CREATE TABLE outfits (
  id               TEXT PRIMARY KEY,
  name             TEXT,                                     -- user-named (optional)
  source           TEXT NOT NULL CHECK (source IN ('recommended','custom')),
  is_favorite      INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0,1)),
  explanation_json TEXT,                                     -- snapshot of engine explanation
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE outfit_items (
  outfit_id TEXT NOT NULL REFERENCES outfits(id)        ON DELETE CASCADE,
  item_id   TEXT NOT NULL REFERENCES clothing_items(id) ON DELETE CASCADE,
  role      TEXT NOT NULL CHECK (role IN
            ('top','bottom','one_piece','outerwear','footwear','accessory')),
  PRIMARY KEY (outfit_id, item_id)
);
-- one garment per structural role; accessories may repeat
CREATE UNIQUE INDEX uq_outfit_single_role
  ON outfit_items(outfit_id, role) WHERE role <> 'accessory';
CREATE INDEX idx_outfit_items_item ON outfit_items(item_id);

CREATE TABLE outfit_history (
  id            TEXT PRIMARY KEY,
  outfit_id     TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  worn_date     TEXT NOT NULL,                             -- 'YYYY-MM-DD' (local), for grouping/filter
  worn_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  season        TEXT,                                      -- context snapshot
  occasion      TEXT,                                      -- context snapshot
  snapshot_json TEXT NOT NULL                              -- [{id,name,category,primaryColor,imagePath}]
);
CREATE INDEX idx_history_date   ON outfit_history(worn_date);
CREATE INDEX idx_history_outfit ON outfit_history(outfit_id);

CREATE TABLE outfit_feedback (
  id         TEXT PRIMARY KEY,
  outfit_id  TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  signal     TEXT NOT NULL CHECK (signal IN
             ('like','dislike','save','worn','regenerate')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_feedback_outfit ON outfit_feedback(outfit_id);

CREATE TABLE learned_weights (
  key            TEXT PRIMARY KEY,   -- 'color_pair:navy|beige' (sorted),
                                     -- 'category_pair:top.t_shirt|bottom.jeans', 'item:<uuid>'
  weight         REAL NOT NULL DEFAULT 0 CHECK (weight BETWEEN -1 AND 1),
  evidence_count INTEGER NOT NULL DEFAULT 0,
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,       -- see §4
  value      TEXT NOT NULL,          -- JSON
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
```

### Shopping list (migration `0002-shopping`)

```sql
CREATE TABLE shopping_items (
  id             TEXT PRIMARY KEY,                 -- uuid v4
  name           TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category       TEXT NOT NULL CHECK (category IN
                 ('top','bottom','one_piece','outerwear','footwear','accessory')),
  colors         TEXT NOT NULL DEFAULT '[]',        -- JSON array of palette ids
  pattern        TEXT CHECK (pattern IN
                 ('solid','striped','checked','plaid','floral','graphic','dot','other')),
  formality      INTEGER CHECK (formality BETWEEN 0 AND 4),
  seasons        TEXT NOT NULL DEFAULT '[]',        -- JSON array
  occasions      TEXT NOT NULL DEFAULT '[]',        -- JSON array
  priority       TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  price_estimate REAL CHECK (price_estimate IS NULL OR price_estimate >= 0),
  price_paid     REAL CHECK (price_paid IS NULL OR price_paid >= 0),
  status         TEXT NOT NULL DEFAULT 'to_buy' CHECK (status IN ('to_buy','bought','skipped')),
  source         TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','gap')),
  reason         TEXT,                              -- gap-analysis explanation, or a note
  notes          TEXT,
  item_id        TEXT REFERENCES clothing_items(id) ON DELETE SET NULL,
  bought_at      TEXT,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_shopping_status   ON shopping_items(status);
CREATE INDEX idx_shopping_category ON shopping_items(category);
```

- `source` distinguishes entries the user added from ones the gap analysis
  suggested, so the UI can show the "why".
- On purchase the row keeps both figures (`price_estimate`, `price_paid`) so the
  budget summary can show planned vs spent. Deleting the wardrobe item it became
  only nulls the link; the purchase record survives.

Design notes:
- **JSON columns** (`secondary_colors`, `seasons`, `occasions`, `snapshot_json`,
  `explanation_json`, settings values) are validated by zod schemas in
  `src/core/types` at the repository boundary. Normalized lookup tables were
  considered and rejected: lists are tiny (≤7 values), never joined on, and the
  zod layer guarantees integrity. This keeps the schema simple (per "simple
  over premature abstraction").
- **Formality** is a 0–4 integer (0 very casual … 4 black-tie) so the engine can
  use distance math instead of string matching.
- **`wear_count` is derived**, never stored: `outfit_history ⋈ outfit_items`.

## 3. Migration strategy

- `PRAGMA user_version` holds the schema version (starts at 0).
- `src/data/migrations/0001-init.ts` and `0002-shopping.ts` hold the DDL as TS
  template strings (Metro needs no `.sql` asset transformer); `index.ts` exports
  the ordered list of `{ version, name, up }`. Released migrations are never
  edited — a schema change adds a new file and bumps the version.
- Runner (`src/data/migrations/runner.ts`): read `user_version` → apply pending
  migrations **inside one transaction each** → bump `user_version`. Invoked by
  `src/data/database.ts` at startup; the UI renders only after success.
- Connection pragmas (`foreign_keys = ON`, `journal_mode = WAL`) are applied
  where the database is opened, not in the DDL, so the same schema runs under
  sql.js in tests.
- Rules: migrations are append-only, immutable once released, and every schema
  change = new file + version. Column additions always carry defaults.
- Failure handling: any error rolls back that migration; app shows a recovery
  screen with a "download raw database" escape hatch (never silently wipes).
- Tests (implemented — `tests/data/migrations.test.ts`): fresh-db migration
  reaches version 2; every table and index exists (`sqlite_master` assertion);
  re-running is a no-op; CHECK constraints, the single-structural-role unique
  index and FK cascades are all asserted.

## 4. `app_settings` keys

| Key | Shape (zod) | Purpose |
|---|---|---|
| `theme.mode` | `'system' \| 'light' \| 'dark'` | Theme selection (default `system`) |
| `prefs.style` | `{ preferredColors: string[], dislikedColors: string[], occasions: Occasion[], formalityBias: -1|0|1, preferredPatterns: string[] }` | Engine style input |
| `prefs.season` | `{ hemisphere: 'north' \| 'south', mode: 'auto' \| Season }` | Season resolution |
| `engine.config` | `{ weights: { color, occasion, style, season, variety, learned } }` | Optional weight overrides (defaults from ARCHITECTURE §7.3) |
| `backup.meta` | `{ lastExportAt: string \| null }` | Remind user to back up |
| `ai.model` | `{ state: 'none' \| 'downloading' \| 'ready', id?: string, sizeBytes?: number }` | **Reserved — deferred** (no AI in current build; key defined for forward compatibility) |

## 5. Filesystem image lifecycle

Storage layout (app-private `FileSystem.Paths.document`):

```
<document>/images/items/<uuid>.jpg         # full (≤1600px, JPEG q0.8)
<document>/images/items/<uuid>.thumb.jpg   # grid thumb (≤512px, JPEG q0.75)
<document>/images/items/<uuid>.png         # full, when background removed (alpha)
<document>/images/items/<uuid>.thumb.png   # thumb for a background-removed item
```

Background removal (image editor, `docs/IMAGE_EDITOR.md`) produces transparency,
which JPEG cannot store — those items use `.png` instead. The schema is
unchanged: `image_path`/`thumbnail_path` store the filename including extension.

| Operation | Sequence |
|---|---|
| **Import** | picker → editor (optional crop/background removal) → manipulator resize to cache temp → DB `INSERT` in tx → move temp → final path + generate thumb → on tx failure delete temp |
| **Replace image** | new temp → DB `UPDATE image_path` in tx → move new in → delete old file **after commit** (including a stale opposite-format file when jpg ↔ png) |
| **Delete item** | DB tx (`DELETE`; cascades `outfit_items`; history keeps snapshot) → commit → best-effort delete of both files (failures logged, not fatal) |
| **Startup sweep** | after migrations, async: delete files matching `images/items/<uuid>(.thumb)?.(jpg\|png)` not referenced in DB. Guarded by pattern so nothing else is ever touched |
| **Path safety** | DB stores **relative paths only**; resolved at runtime (iOS container UUID changes across reinstalls/updates) |

Consistency invariant: a DB row never references a file outside
`images/items/`; deleting an item can never leave a dangling **reference**
(file-first deletion is forbidden — always DB-first, file-second).

## 6. Backup & restore design

### Format — single ZIP (fflate, pure JS; see ARCHITECTURE ADR-005)

```
wardrobe-backup-YYYYMMDD-HHmm.zip
├── manifest.json
├── data.json
└── images/<uuid>.jpg|png (+ .thumb.jpg|png optional)
```

`manifest.json` (zod-validated):
```json
{
  "format": "wardrobe-backup",
  "formatVersion": 1,
  "schemaVersion": 2,
  "appVersion": "0.1.0",
  "createdAt": "2026-10-12T00:00:00.000Z",
  "counts": { "items": 0, "outfits": 0, "history": 0 },
  "images": [{ "path": "images/<uuid>.jpg", "sha256": "…" }]
}
```
`data.json`: full dump of all tables as row arrays — `items`, `shopping`,
`outfits`, `outfitItems`, `history`, `feedback`, `weights`, `settings`. JSON (not
raw `.db`) so backups survive schema evolution: import runs versioned **data
migrators** (`formatVersion` → current) before insert. `shopping` is validated as
optional, so archives taken before the shopping list (schema v2) still import.

### Export process
1. Read all tables → `data.json`; write manifest with per-image SHA-256
   (expo-crypto).
2. Zip `manifest.json` + `data.json` + referenced images via fflate.
3. Write to cache dir → `expo-sharing` share sheet. Update `backup.meta`.

### Import process (atomic, validated)
1. `expo-document-picker` → copy ZIP into cache staging dir.
2. Unzip (fflate) **in memory/streaming to staging** with caps: manifest ≤ 1 MB,
   `data.json` ≤ 50 MB, ≤ 5000 images, ≤ 20 MB each.
3. Validate manifest with zod; reject `formatVersion > current` with a clear
   "backup is from a newer app version" error.
4. **Path-traversal guard**: image entry names must match
   `^images/[A-Za-z0-9-]+(\.thumb)?\.(jpg|png)$`; anything else aborts the
   import.
5. Verify SHA-256 of every staged image against the manifest.
6. Run data migrators (if `formatVersion < current`) → zod-validate every row.
7. **Duplicate policy** (user chooses): `merge` (skip rows whose id exists;
   report counts) or `replace-all` (wipe + restore, double-confirmed).
8. One DB transaction for all inserts → copy staged images into
   `images/items/` (never overwriting existing ids under `merge`) → commit →
   cleanup staging. Any failure ⇒ rollback DB + delete staged files.

### Compatibility & recovery
- `formatVersion` bumps only on breaking layout changes; per-version migrators
  keep older backups restorable.
- Import never trusts values: all inserts go through the same zod + CHECK
  constraints as the live app.
- Recommended (Phase 8): pre-restore automatic safety export when using
  `replace-all`.
