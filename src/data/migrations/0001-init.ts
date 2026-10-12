/**
 * Schema v1 — mirrors DATA_MODEL.md §2.
 *
 * Connection-level pragmas (`foreign_keys`, `journal_mode`) are set where the
 * database is opened, not here, so the same DDL runs under sql.js in tests.
 * PRAGMAs cannot be parameterised, and SQL is kept in TypeScript rather than
 * `.sql` files so Metro does not need an extra asset transformer.
 */
export const INIT_SQL = `
CREATE TABLE clothing_items (
  id                 TEXT PRIMARY KEY,
  name               TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category           TEXT NOT NULL CHECK (category IN
                     ('top','bottom','one_piece','outerwear','footwear','accessory')),
  subcategory        TEXT,
  image_path         TEXT NOT NULL,
  thumbnail_path     TEXT,
  primary_color      TEXT NOT NULL,
  primary_color_hex  TEXT NOT NULL DEFAULT '#808080',
  secondary_colors   TEXT NOT NULL DEFAULT '[]',
  pattern            TEXT NOT NULL DEFAULT 'solid' CHECK (pattern IN
                     ('solid','striped','checked','plaid','floral','graphic','dot','other')),
  formality          INTEGER NOT NULL DEFAULT 2 CHECK (formality BETWEEN 0 AND 4),
  seasons            TEXT NOT NULL DEFAULT '["all"]',
  occasions          TEXT NOT NULL DEFAULT '[]',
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
  name             TEXT,
  source           TEXT NOT NULL CHECK (source IN ('recommended','custom')),
  is_favorite      INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0,1)),
  explanation_json TEXT,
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
CREATE UNIQUE INDEX uq_outfit_single_role
  ON outfit_items(outfit_id, role) WHERE role <> 'accessory';
CREATE INDEX idx_outfit_items_item ON outfit_items(item_id);

CREATE TABLE outfit_history (
  id            TEXT PRIMARY KEY,
  outfit_id     TEXT NOT NULL REFERENCES outfits(id) ON DELETE CASCADE,
  worn_date     TEXT NOT NULL,
  worn_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  season        TEXT,
  occasion      TEXT,
  snapshot_json TEXT NOT NULL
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
  key            TEXT PRIMARY KEY,
  weight         REAL NOT NULL DEFAULT 0 CHECK (weight BETWEEN -1 AND 1),
  evidence_count INTEGER NOT NULL DEFAULT 0,
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
`;
