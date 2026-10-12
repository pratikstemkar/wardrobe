import path from "node:path";
import initSqlJs from "sql.js";

import type { SqliteBindParams, SqliteExecutor, SqliteRunResult } from "@/data/sql";

/**
 * `SqliteExecutor` backed by sql.js (WASM), so the data layer can be tested in
 * a plain Node environment with the same SQL dialect and file format as
 * expo-sqlite (ADR-009).
 */
class SqlJsExecutor implements SqliteExecutor {
  constructor(private readonly db: initSqlJs.Database) {}

  async execAsync(source: string): Promise<void> {
    this.db.exec(source);
  }

  async runAsync(source: string, params?: SqliteBindParams): Promise<SqliteRunResult> {
    const statement = this.db.prepare(source);
    try {
      if (params) statement.bind(params as never);
      statement.step();
    } finally {
      statement.free();
    }

    const changes = this.db.getRowsModified();
    const result = this.db.exec("SELECT last_insert_rowid() AS id");
    const lastInsertRowId = Number(result[0]?.values[0]?.[0] ?? 0);
    return { changes, lastInsertRowId };
  }

  async getAllAsync<T>(source: string, params?: SqliteBindParams): Promise<T[]> {
    const statement = this.db.prepare(source);
    const rows: T[] = [];
    try {
      if (params) statement.bind(params as never);
      while (statement.step()) {
        rows.push(statement.getAsObject() as T);
      }
    } finally {
      statement.free();
    }
    return rows;
  }

  async getFirstAsync<T>(source: string, params?: SqliteBindParams): Promise<T | null> {
    const rows = await this.getAllAsync<T>(source, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.db.exec("BEGIN");
    try {
      await task();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}

/** Every database opened during a test file, so it can be freed afterwards. */
const openDatabases = new Set<initSqlJs.Database>();

/** Releases the WASM databases — call from `afterAll` (see tests/setup). */
export function closeAllTestDatabases(): void {
  for (const db of openDatabases) {
    try {
      db.close();
    } catch {
      // Already closed.
    }
  }
  openDatabases.clear();
}

export interface SqlJsTestDatabase {
  executor: SqliteExecutor;
}

export async function createSqlJsExecutor(): Promise<SqlJsTestDatabase> {
  const wasmDirectory = path.dirname(require.resolve("sql.js"));
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(wasmDirectory, file),
  });

  const db = new SQL.Database();
  db.exec("PRAGMA foreign_keys = ON;");
  openDatabases.add(db);

  return { executor: new SqlJsExecutor(db) };
}
