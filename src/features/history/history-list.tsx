import { useMemo, type ReactElement } from "react";
import { SectionList, View } from "react-native";

import type { HistorySection } from "@/core/history";
import type { OutfitHistoryEntry } from "@/core/types/history";
import { Text } from "@/ui";

import { relativeDateLabel } from "./date-label";
import { HistoryOutfitRow } from "./history-outfit-row";

type RowSection = HistorySection & { data: OutfitHistoryEntry[] };

export interface HistoryListProps {
  sections: HistorySection[];
  /** Local `YYYY-MM-DD`, used for the Today/Yesterday section labels. */
  today: string;
  header?: ReactElement | null;
  empty?: ReactElement | null;
  /** Id of the entry currently being deleted, if any. */
  deletingId?: string | null;
  onOpen: (entry: OutfitHistoryEntry) => void;
  onDelete: (entry: OutfitHistoryEntry) => void;
}

/** Virtualised, date-sectioned wear log. */
export function HistoryList({
  sections,
  today,
  header = null,
  empty = null,
  deletingId = null,
  onOpen,
  onDelete,
}: HistoryListProps) {
  // RN's SectionList is driven by `data`; the core sections use `entries`.
  const data = useMemo<RowSection[]>(
    () => sections.map((section) => ({ ...section, data: section.entries })),
    [sections],
  );

  return (
    <SectionList<OutfitHistoryEntry, RowSection>
      sections={data}
      keyExtractor={(entry) => entry.id}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty ?? undefined}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 24 }}
      renderSectionHeader={({ section }) => (
        <View className="bg-background pb-2 pt-4">
          <Text variant="label" className="text-muted-foreground">
            {relativeDateLabel(section.date, today)}
          </Text>
        </View>
      )}
      renderItem={({ item }) => (
        <View className="pb-3">
          <HistoryOutfitRow
            entry={item}
            deleting={deletingId === item.id}
            onOpen={() => onOpen(item)}
            onDelete={() => onDelete(item)}
          />
        </View>
      )}
    />
  );
}
