/**
 * Pure version formatting (no Expo imports) so it can be unit tested in Node.
 * See docs/RELEASING.md for how versions are stamped into releases.
 */
export function formatVersion(version: string, versionCode?: number | null): string {
  return versionCode ? `v${version} (${versionCode})` : `v${version}`;
}
