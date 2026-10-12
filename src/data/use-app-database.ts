import { useEffect, useState } from "react";

import { sweepOrphanImages } from "@/files/sweep";
import { imageStore } from "@/files/expo-image-store";
import type { ThemeStorage } from "@/theme/theme-storage";

import { openAppDatabase } from "./database";
import type { Repositories } from "./repositories";
import { createSettingsThemeStorage } from "./theme-storage";

export type AppDatabaseState =
  | { status: "loading" }
  | { status: "ready"; repositories: Repositories; themeStorage: ThemeStorage }
  | { status: "error"; error: Error };

/**
 * Opens the database once at startup and exposes the repositories plus the
 * persisted theme storage. Runs the guarded orphan-image sweep in the
 * background (ADR-006) — it never blocks the first render.
 */
export function useAppDatabase(): AppDatabaseState {
  const [state, setState] = useState<AppDatabaseState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const database = await openAppDatabase();
        const themeStorage = createSettingsThemeStorage(database.repositories.settings);

        void sweepOrphanImages(database.repositories, imageStore);

        if (active) {
          setState({ status: "ready", repositories: database.repositories, themeStorage });
        }
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            error: error instanceof Error ? error : new Error(String(error)),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return state;
}
