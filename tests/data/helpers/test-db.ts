import { MIGRATIONS } from "@/data/migrations";
import { runMigrations } from "@/data/migrations/runner";
import { createRepositories, type Repositories } from "@/data/repositories";
import type { SqliteExecutor } from "@/data/sql";

import { createSqlJsExecutor } from "./sqljs-driver";

export const FIXED_NOW = "2026-10-12T09:00:00.000Z";

export interface TestDatabase {
  executor: SqliteExecutor;
  repositories: Repositories;
  migrate: () => Promise<number>;
  close: () => void;
}

/** Deterministic ids so assertions can reference them directly. */
export function sequentialIds(prefix = "id"): () => string {
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}-${String(counter).padStart(3, "0")}`;
  };
}

export async function createTestDatabase(options?: {
  migrate?: boolean;
  now?: () => string;
}): Promise<TestDatabase> {
  const { executor } = await createSqlJsExecutor();

  const repositories = createRepositories({
    db: executor,
    newId: sequentialIds(),
    now: options?.now ?? (() => FIXED_NOW),
  });

  const migrate = () => runMigrations(executor, MIGRATIONS);
  if (options?.migrate !== false) {
    await migrate();
  }

  return { executor, repositories, migrate, close: () => undefined };
}
