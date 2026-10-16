/**
 * Schema v2 — the shopping list (DATA_MODEL §shopping).
 *
 * Deliberately lighter than `clothing_items`: a wish-list entry has target
 * colours instead of a photo, an estimate and a paid price for budgeting, and
 * an optional link to the wardrobe item it became after purchase.
 */
export const SHOPPING_SQL = `
CREATE TABLE shopping_items (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category       TEXT NOT NULL CHECK (category IN
                 ('top','bottom','one_piece','outerwear','footwear','accessory')),
  colors         TEXT NOT NULL DEFAULT '[]',
  pattern        TEXT CHECK (pattern IN
                 ('solid','striped','checked','plaid','floral','graphic','dot','other')),
  formality      INTEGER CHECK (formality BETWEEN 0 AND 4),
  seasons        TEXT NOT NULL DEFAULT '[]',
  occasions      TEXT NOT NULL DEFAULT '[]',
  priority       TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  price_estimate REAL CHECK (price_estimate IS NULL OR price_estimate >= 0),
  price_paid     REAL CHECK (price_paid IS NULL OR price_paid >= 0),
  status         TEXT NOT NULL DEFAULT 'to_buy' CHECK (status IN ('to_buy','bought','skipped')),
  source         TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','gap')),
  reason         TEXT,
  notes          TEXT,
  item_id        TEXT REFERENCES clothing_items(id) ON DELETE SET NULL,
  bought_at      TEXT,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_shopping_status   ON shopping_items(status);
CREATE INDEX idx_shopping_category ON shopping_items(category);
`;
