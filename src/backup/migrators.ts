import type { BackupDump } from "@/data/repositories/backup";

import { BACKUP_FORMAT_VERSION } from "./manifest";
import type { BackupData } from "./data";

/**
 * Versioned data migrators. `formatVersion` only bumps on breaking archive
 * layout changes; each older version is upgraded here before the rows reach the
 * repositories. v1 is the current format, so this is a pass-through today.
 */
export const CURRENT_FORMAT_VERSION = BACKUP_FORMAT_VERSION;

export function migrateDump(dump: BackupData, fromVersion: number): BackupDump {
  if (fromVersion > CURRENT_FORMAT_VERSION) {
    throw new Error("This backup was made with a newer version of the app.");
  }

  const current: BackupData = dump;
  // Future: if (fromVersion < 2) current = migrateV1toV2(current);
  return current;
}
