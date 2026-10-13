import Constants from "expo-constants";

import { formatVersion } from "./version";

/**
 * App version helpers. The version lives in `app.json` (`expo.version` +
 * `expo.android.versionCode`) and is stamped into release builds by the Android
 * release workflow (see docs/RELEASING.md).
 */

export { formatVersion };

/** Human-readable version of the running build, e.g. `v1.2.0 (10200)`. */
export function appVersionLabel(): string {
  const config = Constants.expoConfig;
  return formatVersion(
    config?.version ?? "0.0.0",
    config?.android?.versionCode ?? null,
  );
}
