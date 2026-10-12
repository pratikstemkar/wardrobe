import { File, Paths } from "expo-file-system";

/**
 * Resolves a stored (relative) image path into an absolute URI for rendering.
 * Returns `undefined` for missing paths so callers can show a placeholder.
 */
export function imageSourceUri(relativePath: string | null | undefined): string | undefined {
  if (!relativePath) return undefined;
  return new File(Paths.document, relativePath).uri;
}
