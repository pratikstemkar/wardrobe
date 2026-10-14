import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

/**
 * Defaults for the local-only data cache.
 *
 * `staleTime` is deliberately **0**: every query is backed by the on-device
 * SQLite database, so any cached value may be out of date the moment a screen
 * mounts. Hooks that seed a query with `initialData` (e.g. an empty list) would
 * otherwise be treated as "fresh" and never refetched, leaving screens empty
 * until an unrelated mutation invalidated them.
 */
export const APP_QUERY_DEFAULTS: DefaultOptions = {
  queries: {
    staleTime: 0,
    gcTime: 5 * 60_000,
    retry: false,
  },
};

export function createAppQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: APP_QUERY_DEFAULTS });
}
