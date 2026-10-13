import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { History as HistoryIcon } from "lucide-react-native";

import { groupByDate, historySummary } from "@/core/history";
import type { Occasion } from "@/core/types/enums";
import { OCCASION_OPTIONS } from "@/core/types/labels";
import type { OutfitHistoryEntry, HistoryFilter } from "@/core/types/history";
import {
  useClearHistory,
  useDeleteHistoryEntry,
  useHistory,
} from "@/data/hooks";
import { HistoryList } from "@/features/history/history-list";
import { startOfMonthLocal, startOfWeekLocal, todayLocal } from "@/lib/dates";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  OptionChips,
  Screen,
  ScreenHeader,
  Skeleton,
  Text,
} from "@/ui";

/** Bounded read so a multi-year log never blocks the screen. */
const PAGE_SIZE = 200;

type HistoryRange = "week" | "month" | "all";

const RANGE_OPTIONS: readonly { value: HistoryRange; label: string }[] = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
];

function SummaryStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text variant="subheading" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const today = todayLocal();

  const [occasion, setOccasion] = useState<Occasion[]>([]);
  const [range, setRange] = useState<HistoryRange>("all");
  const [pendingDelete, setPendingDelete] = useState<OutfitHistoryEntry | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const filter = useMemo<HistoryFilter>(
    () => ({
      occasion: occasion[0],
      from:
        range === "week"
          ? startOfWeekLocal(today)
          : range === "month"
            ? startOfMonthLocal(today)
            : undefined,
      limit: PAGE_SIZE,
    }),
    [occasion, range, today],
  );

  const historyQuery = useHistory(filter);
  const deleteEntry = useDeleteHistoryEntry();
  const clearHistory = useClearHistory();

  const entries = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);
  const sections = useMemo(() => groupByDate(entries), [entries]);
  const summary = useMemo(() => historySummary(entries, today), [entries, today]);
  const hasFilters = occasion.length > 0 || range !== "all";

  const openEntry = (entry: OutfitHistoryEntry) =>
    router.push({ pathname: "/outfit/[id]", params: { id: entry.outfitId } });

  const header = (
    <View className="gap-4 pb-2">
      <ScreenHeader
        caption="HISTORY"
        title="Outfits worn"
        description="A log of what you actually wore, so recommendations can avoid repeats."
      />

      {entries.length > 0 ? (
        <Card className="flex-row gap-3">
          <SummaryStat label="Wears" value={summary.totalWears} />
          <SummaryStat label="Days" value={summary.daysWorn} />
          <SummaryStat label="Streak" value={summary.currentStreak} />
          <SummaryStat label="Most worn" value={summary.mostWornItem?.name ?? "—"} />
        </Card>
      ) : null}

      {entries.length >= PAGE_SIZE ? (
        <Text variant="caption">Showing the {PAGE_SIZE} most recent wears.</Text>
      ) : null}

      <View className="gap-2">
        <Text variant="label">Occasion</Text>
        <OptionChips options={OCCASION_OPTIONS} value={occasion} onChange={setOccasion} />
        <Text variant="label" className="mt-2">
          Range
        </Text>
        <OptionChips
          options={RANGE_OPTIONS}
          value={[range]}
          single
          onChange={(next) => {
            const value = next[0];
            if (value) setRange(value);
          }}
        />
      </View>

      {entries.length > 0 ? (
        <Button
          variant="ghost"
          size="sm"
          label="Clear history"
          onPress={() => setConfirmingClear(true)}
        />
      ) : null}
    </View>
  );

  const empty = hasFilters ? (
    <EmptyState
      title="No matching wears"
      description="Try another occasion or widen the date range."
      action={
        <Button
          variant="outline"
          label="Clear filters"
          onPress={() => {
            setOccasion([]);
            setRange("all");
          }}
        />
      }
    />
  ) : (
    <EmptyState
      icon={<HistoryIcon size={26} color={colors.primary} />}
      title="No outfits worn yet"
      description="Mark an outfit as worn and it will appear here."
    />
  );

  return (
    <Screen scroll={false}>
      <View className="flex-1 pt-4">
        {historyQuery.isLoading ? (
          <View className="gap-4">
            {header}
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </View>
        ) : (
          <HistoryList
            sections={sections}
            today={today}
            deletingId={deleteEntry.isPending ? (deleteEntry.variables ?? null) : null}
            onOpen={openEntry}
            onDelete={setPendingDelete}
            header={header}
            empty={empty}
          />
        )}
      </View>

      <Dialog
        visible={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete this wear?"
        description="It will be removed from your history and stop influencing recommendations."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (pendingDelete) deleteEntry.mutate(pendingDelete.id);
        }}
      />

      <Dialog
        visible={confirmingClear}
        onClose={() => setConfirmingClear(false)}
        title="Clear all history?"
        description="This removes every logged wear. Recommendations stop avoiding past combinations until a new history builds up."
        confirmLabel="Clear"
        destructive
        onConfirm={() => clearHistory.mutate()}
      />
    </Screen>
  );
}
