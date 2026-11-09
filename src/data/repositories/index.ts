import type { SqliteExecutor } from "../sql";

import { createBackupRepository, type BackupRepository } from "./backup";
import { createFeedbackRepository, type FeedbackRepository } from "./feedback";
import { createHistoryRepository, type HistoryRepository } from "./history";
import { createItemsRepository, type ItemsRepository } from "./items";
import { createOutfitsRepository, type OutfitsRepository } from "./outfits";
import { createSettingsRepository, type SettingsRepository } from "./settings";
import { createShoppingRepository, type MarkBoughtOptions, type ShoppingRepository } from "./shopping";
import type { RepositoryContext } from "./types";
import { createWeightsRepository, type WeightsRepository } from "./weights";

export interface Repositories {
  items: ItemsRepository;
  outfits: OutfitsRepository;
  history: HistoryRepository;
  feedback: FeedbackRepository;
  weights: WeightsRepository;
  settings: SettingsRepository;
  shopping: ShoppingRepository;
  backup: BackupRepository;
}

export interface CreateRepositoriesOptions {
  db: SqliteExecutor;
  /** Required — the runtime passes a `expo-crypto` based factory. */
  newId: () => string;
  /** Optional clock override (tests); defaults to the real clock. */
  now?: () => string;
}

/**
 * Builds every repository against a single executor. This is the only place the
 * app assembles the data layer, so tests can substitute the executor.
 */
export function createRepositories(options: CreateRepositoriesOptions): Repositories {
  const context: RepositoryContext = {
    db: options.db,
    newId: options.newId,
    now: options.now ?? (() => new Date().toISOString()),
  };

  return {
    items: createItemsRepository(context),
    outfits: createOutfitsRepository(context),
    history: createHistoryRepository(context),
    feedback: createFeedbackRepository(context),
    weights: createWeightsRepository(context),
    settings: createSettingsRepository(context),
    shopping: createShoppingRepository(context),
    backup: createBackupRepository(context),
  };
}

export type {
  BackupDump,
  BackupRepository,
  BackupTable,
  RestoreMode,
  RestoreReport,
} from "./backup";
export type {
  FeedbackRepository,
  HistoryRepository,
  ItemsRepository,
  OutfitsRepository,
  SettingsRepository,
  ShoppingRepository,
  MarkBoughtOptions,
  WeightsRepository,
};
