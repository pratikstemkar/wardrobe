import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { AlertTriangle, Download, Upload } from "lucide-react-native";

import type { RestoreMode } from "@/backup";
import { appVersionLabel } from "@/lib/app-version";
import { useTheme } from "@/theme";
import {
  Button,
  Card,
  DetailHeader,
  Dialog,
  ListItem,
  Screen,
  Sheet,
  Text,
  ThemePicker,
} from "@/ui";

import { useBackupExport, useBackupMeta, useRestoreBackup } from "@/features/settings/use-backup";
import { useDeleteAllData } from "@/features/settings/use-delete-all";

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const meta = useBackupMeta();
  const exportBackup = useBackupExport();
  const restoreBackup = useRestoreBackup();
  const deleteAll = useDeleteAllData();

  const [restoreSheet, setRestoreSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeleteAgain, setConfirmDeleteAgain] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busy = exportBackup.isPending || restoreBackup.isPending || deleteAll.isPending;

  const lastExport = meta.data?.lastExportAt
    ? new Date(meta.data.lastExportAt).toLocaleString()
    : "Never";

  const handleExport = async () => {
    setError(null);
    setStatus(null);
    try {
      const result = await exportBackup.mutateAsync();
      setStatus(`Exported ${result.manifest.counts.items} items.`);
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  const handleRestore = async (mode: RestoreMode) => {
    setRestoreSheet(false);
    setError(null);
    setStatus(null);
    try {
      const result = await restoreBackup.mutateAsync(mode);
      if (!result) {
        setStatus("Restore cancelled.");
        return;
      }
      setStatus(`Restored ${result.inserted.items} items and ${result.inserted.outfits} outfits.`);
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  const handleDelete = async () => {
    setError(null);
    setStatus(null);
    try {
      await deleteAll.mutateAsync();
      setStatus("All data deleted.");
    } catch (caught) {
      setError(messageOf(caught));
    }
  };

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <DetailHeader title="Settings" onBack={() => router.back()} />

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Theme
          </Text>
          <Text className="text-muted-foreground">
            Pick a colour scheme for the whole app.
          </Text>
          <ThemePicker />
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Backup & restore
          </Text>
          <Card className="gap-4">
            <Text className="text-muted-foreground">
              Your wardrobe never leaves this device. Export a copy to keep it safe, or restore one
              you made earlier.
            </Text>
            <Button
              block
              label="Export backup"
              loading={exportBackup.isPending}
              disabled={busy}
              icon={<Download size={18} color={colors.primaryForeground} />}
              onPress={() => void handleExport()}
            />
            <Button
              variant="outline"
              block
              label="Restore from backup"
              disabled={busy}
              icon={<Upload size={18} color={colors.foreground} />}
              onPress={() => setRestoreSheet(true)}
            />
            <Text variant="caption">Last export: {lastExport}</Text>
          </Card>
        </View>

        <View className="gap-3">
          <Text variant="label" className="text-muted-foreground">
            Data
          </Text>
          <ListItem
            label="Delete all data"
            description="Remove every item, outfit, photo and setting"
            icon={<AlertTriangle size={20} color={colors.destructive} />}
            disabled={busy}
            onPress={() => setConfirmDelete(true)}
          />
        </View>

        {status ? <Text variant="caption" className="text-success">{status}</Text> : null}
        {error ? <Text variant="caption" className="text-destructive">{error}</Text> : null}

        <Card className="gap-1">
          <Text variant="label">About</Text>
          <Text className="text-muted-foreground">
            Wardrobe keeps everything offline: no account, no cloud, no tracking.
          </Text>
          <Text variant="caption">Version {appVersionLabel()}</Text>
        </Card>
      </View>

      <Sheet
        visible={restoreSheet}
        onClose={() => setRestoreSheet(false)}
        title="Restore from backup"
      >
        <View className="gap-3">
          <Text className="text-muted-foreground">
            Choose how the backup should be applied to your current data.
          </Text>
          <Button block label="Merge — keep existing data" onPress={() => void handleRestore("merge")} />
          <Button
            variant="outline"
            block
            label="Replace — wipe, then restore"
            onPress={() => void handleRestore("replace")}
          />
          <Button variant="ghost" block label="Cancel" onPress={() => setRestoreSheet(false)} />
        </View>
      </Sheet>

      <Dialog
        visible={confirmDelete}
        title="Delete all data?"
        description="This removes every item, outfit, history entry and photo from this device."
        confirmLabel="Continue"
        destructive
        onConfirm={() => setConfirmDeleteAgain(true)}
        onClose={() => setConfirmDelete(false)}
      />
      <Dialog
        visible={confirmDeleteAgain}
        title="Are you absolutely sure?"
        description="This cannot be undone. Export a backup first if you might want this data back."
        confirmLabel="Delete everything"
        destructive
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirmDeleteAgain(false)}
      />
    </Screen>
  );
}
