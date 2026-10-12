import type { FeedbackSignal } from "./enums";

/** A single feedback event. Append-only; the engine derives weights from these. */
export interface OutfitFeedback {
  id: string;
  outfitId: string;
  signal: FeedbackSignal;
  createdAt: string;
}

/** Aggregated preference weight for a learned key (colour pair, item, …). */
export interface LearnedWeight {
  key: string;
  weight: number;
  evidenceCount: number;
  updatedAt: string;
}
