import { clampWeight } from "@/core/learning";
import type { LearnedWeight } from "@/core/types/feedback";

import { rowToLearnedWeight } from "../mappers";
import type { RepositoryContext } from "./types";

const WEIGHT_COLUMNS = "key, weight, evidence_count, updated_at";

export interface WeightsRepository {
  /** Current weight for a key (0 when unseen). */
  get(key: string): Promise<number>;
  getEntry(key: string): Promise<LearnedWeight | null>;
  getAll(): Promise<LearnedWeight[]>;
  set(key: string, weight: number, evidenceCount?: number): Promise<LearnedWeight>;
  /** Applies a clamped delta — the primitive the learning step is built on. */
  adjust(key: string, delta: number, evidenceDelta?: number): Promise<LearnedWeight>;
}

export function createWeightsRepository(context: RepositoryContext): WeightsRepository {
  const { db, now } = context;

  const getEntry = async (key: string): Promise<LearnedWeight | null> => {
    const row = await db.getFirstAsync(
      `SELECT ${WEIGHT_COLUMNS} FROM learned_weights WHERE key = ?`,
      [key],
    );
    return row ? rowToLearnedWeight(row) : null;
  };

  const set = async (
    key: string,
    weight: number,
    evidenceCount = 0,
  ): Promise<LearnedWeight> => {
    const clamped = clampWeight(weight);
    await db.runAsync(
      `INSERT INTO learned_weights (key, weight, evidence_count, updated_at)
       VALUES (?,?,?,?)
       ON CONFLICT(key) DO UPDATE SET
         weight = excluded.weight,
         evidence_count = excluded.evidence_count,
         updated_at = excluded.updated_at`,
      [key, clamped, Math.max(0, Math.floor(evidenceCount)), now()],
    );
    const entry = await getEntry(key);
    if (!entry) {
      throw new Error(`Learned weight could not be read back: ${key}`);
    }
    return entry;
  };

  return {
    getEntry,
    set,
    get: async (key: string) => (await getEntry(key))?.weight ?? 0,
    getAll: async () => {
      const rows = await db.getAllAsync(`SELECT ${WEIGHT_COLUMNS} FROM learned_weights`);
      return rows.map(rowToLearnedWeight);
    },
    adjust: async (key: string, delta: number, evidenceDelta = 1) => {
      const existing = await getEntry(key);
      const nextWeight = clampWeight((existing?.weight ?? 0) + delta);
      const nextEvidence = (existing?.evidenceCount ?? 0) + evidenceDelta;
      return set(key, nextWeight, nextEvidence);
    },
  };
}
