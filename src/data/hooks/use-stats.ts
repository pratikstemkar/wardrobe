import { useQuery } from "@tanstack/react-query";

import { useRepositories } from "../provider";
import { profileKeys } from "./query-keys";

export interface ProfileStats {
  /** All clothing items, whatever their status. */
  items: number;
  /** Saved outfits (recommended + custom). */
  outfits: number;
  /** Outfits marked favourite. */
  favourites: number;
  /** Total wear-log entries. */
  wears: number;
}

/** Aggregated counts for the Profile hub. Refreshed on focus by the screen. */
export function useProfileStats() {
  const repositories = useRepositories();
  return useQuery({
    queryKey: profileKeys.stats(),
    staleTime: 0,
    queryFn: async (): Promise<ProfileStats> => {
      const [counts, outfits, favourites, wears] = await Promise.all([
        repositories.items.countByStatus(),
        repositories.outfits.count(),
        repositories.outfits.count({ favoriteOnly: true }),
        repositories.history.count(),
      ]);
      return {
        items: counts.available + counts.laundry + counts.archived,
        outfits,
        favourites,
        wears,
      };
    },
  });
}
