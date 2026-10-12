import * as SQLite from "expo-sqlite";

import { createId } from "@/lib/ids";

import { MIGRATIONS } from "./migrations";
import { runMigrations } from "./migrations/runner";
import { createRepositories, type Repositories } from "./repositories";
import type { SqliteBindParams, SqliteExecutor, SqliteRunResult } from "./sql";

export const APP_DATABASE_NAME = "wardrobe.db";

/**
 * Adapts `expo-sqlite` to the `SqliteExecutor` surface the data layer uses, so
 * repositories never import a platform module directly (ADR-002).
 */
function createExpoExecutor(db: SQLite.SQLiteDatabase): SqliteExecutor {
  return {
    execAsync: (source) => db.execAsync(source),
    runAsync: async (source, params): Promise<SqliteRunResult> => {
      const result =
        params === undefined
          ? await db.runAsync(source)
          : await db.runAsync(source, params as SQLite.SQLiteBindParams);
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
    },
    getAllAsync: <T>(source: string, params?: SqliteBindParams) =>
      params === undefined
        ? db.getAllAsync<T>(source)
        : db.getAllAsync<T>(source, params as SQLite.SQLiteBindParams),
    getFirstAsync: <T>(source: string, params?: SqliteBindParams) =>
      params === undefined
        ? db.getFirstAsync<T>(source)
        : db.getFirstAsync<T>(source, params as SQLite.SQLiteBindParams),
    withTransactionAsync: (task) => db.withTransactionAsync(task),
  };
}

export interface AppDatabase {
  executor: SqliteExecutor;
  repositories: Repositories;
  close: () => Promise<void>;
}

/**
 * Opens the app-private database, applies connection pragmas and pending
 * migrations, then builds the repositories.
 */
export async function openAppDatabase(name: string = APP_DATABASE_NAME): Promise<AppDatabase> {
  const db = await SQLite.openDatabaseAsync(name);

  // WAL improves concurrency for reads; foreign keys enable ON DELETE CASCADE.
  await db.execAsync("PRAGMA journal_mode = WAL;");
  await db.execAsync("PRAGMA foreign_keys = ON;");

  const executor = createExpoExecutor(db);
  await runMigrations(executor, MIGRATIONS);

  const repositories = createRepositories({ db: executor, newId: createId });

  return {
    executor,
    repositories,
    close: () => db.closeAsync(),
  };
}
