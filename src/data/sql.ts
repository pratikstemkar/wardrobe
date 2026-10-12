/**
 * The database surface the rest of the app depends on.
 *
 * Both `expo-sqlite` (runtime) and `sql.js` (tests) can satisfy this, which is
 * what keeps the data layer unit-testable in a plain Node environment
 * (ADR-002 / ADR-009). Only `src/data/database.ts` knows about `expo-sqlite`.
 */

export type SqliteValue = string | number | null | Uint8Array;

export type SqliteBindParams = readonly SqliteValue[] | Record<string, SqliteValue>;

export interface SqliteRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SqliteExecutor {
  /** Runs one or more statements with no parameters. */
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params?: SqliteBindParams): Promise<SqliteRunResult>;
  getAllAsync<T>(source: string, params?: SqliteBindParams): Promise<T[]>;
  getFirstAsync<T>(source: string, params?: SqliteBindParams): Promise<T | null>;
  /** Executes `task` inside a transaction, rolling back if it throws. */
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
