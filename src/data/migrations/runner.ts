import type { SqliteExecutor } from "../sql";

import { MIGRATIONS, type Migration } from "./index";

/**
 * Applies pending migrations inside a transaction each, tracked by
 * `PRAGMA user_version` (DATA_MODEL §3). Returns the resulting version.
 */
export async function runMigrations(
  db: SqliteExecutor,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  let current = Number(row?.user_version ?? 0);

  const pending = [...migrations]
    .filter((migration) => migration.version > current)
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    if (!Number.isInteger(migration.version) || migration.version <= 0) {
      throw new Error(`Invalid migration version: ${migration.version}`);
    }
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.up);
      // Version is an internal integer; PRAGMA cannot be parameterised.
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
    current = migration.version;
  }

  return current;
}

/** Reads the current schema version without applying anything. */
export async function getSchemaVersion(db: SqliteExecutor): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  return Number(row?.user_version ?? 0);
}
