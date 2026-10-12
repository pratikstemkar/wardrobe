import { z } from "zod";

import { feedbackSignalSchema } from "@/core/types/enums";
import type { OutfitFeedback } from "@/core/types/feedback";

import { rowToFeedback } from "../mappers";
import type { RepositoryContext } from "./types";

const FEEDBACK_COLUMNS = "id, outfit_id, signal, created_at";

export const recordFeedbackSchema = z.object({
  outfitId: z.string().min(1),
  signal: feedbackSignalSchema,
});
export type RecordFeedbackInput = z.infer<typeof recordFeedbackSchema>;

export interface FeedbackRepository {
  record(input: RecordFeedbackInput): Promise<OutfitFeedback>;
  listByOutfit(outfitId: string): Promise<OutfitFeedback[]>;
  /** Raw events since an ISO timestamp, used for learning (Phase 7). */
  listSince(iso: string): Promise<OutfitFeedback[]>;
}

export function createFeedbackRepository(context: RepositoryContext): FeedbackRepository {
  const { db, newId, now } = context;

  return {
    record: async (input: RecordFeedbackInput) => {
      const parsed = recordFeedbackSchema.parse(input);
      const id = newId();
      await db.runAsync(
        `INSERT INTO outfit_feedback (id, outfit_id, signal, created_at) VALUES (?,?,?,?)`,
        [id, parsed.outfitId, parsed.signal, now()],
      );
      const row = await db.getFirstAsync(
        `SELECT ${FEEDBACK_COLUMNS} FROM outfit_feedback WHERE id = ?`,
        [id],
      );
      if (!row) {
        throw new Error("Feedback could not be read back after insert.");
      }
      return rowToFeedback(row);
    },
    listByOutfit: async (outfitId: string) => {
      const rows = await db.getAllAsync(
        `SELECT ${FEEDBACK_COLUMNS} FROM outfit_feedback WHERE outfit_id = ? ORDER BY created_at DESC`,
        [outfitId],
      );
      return rows.map(rowToFeedback);
    },
    listSince: async (iso: string) => {
      const rows = await db.getAllAsync(
        `SELECT ${FEEDBACK_COLUMNS} FROM outfit_feedback WHERE created_at >= ? ORDER BY created_at DESC`,
        [iso],
      );
      return rows.map(rowToFeedback);
    },
  };
}
