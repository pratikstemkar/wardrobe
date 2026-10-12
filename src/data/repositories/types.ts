import type { SqliteExecutor } from "../sql";

/** Shared dependencies every repository is built with. */
export interface RepositoryContext {
  db: SqliteExecutor;
  /** Injected so tests can produce deterministic ids. */
  newId: () => string;
  /** Injected clock returning an ISO timestamp (defaults to `Date` at runtime). */
  now: () => string;
}
