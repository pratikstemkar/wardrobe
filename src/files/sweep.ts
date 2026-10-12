import type { Repositories } from "@/data/repositories";

import type { ImageStore } from "./image-store";

/**
 * Removes managed image files that no longer belong to any clothing item.
 *
 * Called once per launch after migrations (ADR-006). Everything is guarded, so
 * a failure here only means stale files survive until the next launch — it
 * must never break startup.
 */
export async function sweepOrphanImages(
  repositories: Pick<Repositories, "items">,
  store: ImageStore,
): Promise<string[]> {
  try {
    const referenced = await repositories.items.listReferencedImagePaths();
    const removed = await store.sweepOrphans(referenced);
    if (removed.length > 0) {
      console.log(`[images] removed ${removed.length} orphaned file(s)`);
    }
    return removed;
  } catch (error) {
    console.warn("[images] orphan sweep failed", error);
    return [];
  }
}
