import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import type { ColorId } from "@/core/color/palette";
import { OCCASION_OPTIONS, PATTERN_OPTIONS } from "@/core/types/labels";
import {
  defaultSeasonPreferences,
  defaultStylePreferences,
  type SeasonPreferences,
  type StylePreferences,
} from "@/core/types/settings";
import {
  useSaveSeasonPreferences,
  useSaveStylePreferences,
  useSeasonPreferences,
  useStylePreferences,
} from "@/data/hooks";
import {
  Button,
  Card,
  ColorPicker,
  DetailHeader,
  Field,
  OptionChips,
  Screen,
  SegmentedControl,
  Skeleton,
  Text,
} from "@/ui";

const HEMISPHERE_OPTIONS = [
  { value: "north" as const, label: "Northern" },
  { value: "south" as const, label: "Southern" },
];

const SEASON_MODE_OPTIONS: readonly { value: SeasonPreferences["mode"]; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "spring", label: "Spring" },
  { value: "summer", label: "Summer" },
  { value: "autumn", label: "Autumn" },
  { value: "winter", label: "Winter" },
];

const FORMALITY_OPTIONS = [
  { value: -1, label: "More casual" },
  { value: 0, label: "Balanced" },
  { value: 1, label: "More formal" },
];

export default function PreferencesScreen() {
  const router = useRouter();
  const styleQuery = useStylePreferences();
  const seasonQuery = useSeasonPreferences();
  const ready = styleQuery.isFetched && seasonQuery.isFetched;

  return (
    <Screen bottomSpace="safe-area">
      <View className="gap-5 pt-2">
        <DetailHeader
          title="Style preferences"
          subtitle="Steers your daily recommendations"
          onBack={() => router.back()}
        />

        {ready ? (
          <PreferencesForm initialStyle={styleQuery.data} initialSeason={seasonQuery.data} />
        ) : (
          <View className="gap-4">
            <Skeleton className="h-56 w-full rounded-lg" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </View>
        )}
      </View>
    </Screen>
  );
}

interface PreferencesFormProps {
  initialStyle: StylePreferences;
  initialSeason: SeasonPreferences;
}

function PreferencesForm({ initialStyle, initialSeason }: PreferencesFormProps) {
  const saveStyle = useSaveStylePreferences();
  const saveSeason = useSaveSeasonPreferences();

  const [style, setStyle] = useState<StylePreferences>(initialStyle);
  const [season, setSeason] = useState<SeasonPreferences>(initialSeason);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);

  const updateStyle = (patch: Partial<StylePreferences>) => {
    setStyle((current) => ({ ...current, ...patch }));
    setDirty(true);
    setSaved(false);
  };

  const updateSeason = (patch: Partial<SeasonPreferences>) => {
    setSeason((current) => ({ ...current, ...patch }));
    setDirty(true);
    setSaved(false);
  };

  const pickColor = (key: "preferredColors" | "dislikedColors", next: ColorId[]) => {
    const other = key === "preferredColors" ? "dislikedColors" : "preferredColors";
    updateStyle({
      [key]: next,
      [other]: style[other].filter((color) => !next.includes(color)),
    } as Partial<StylePreferences>);
  };

  const saving = saveStyle.isPending || saveSeason.isPending;

  const handleSave = async () => {
    await Promise.all([saveStyle.mutateAsync(style), saveSeason.mutateAsync(season)]);
    setDirty(false);
    setSaved(true);
  };

  const handleReset = () => {
    setStyle(defaultStylePreferences());
    setSeason(defaultSeasonPreferences());
    setDirty(true);
    setSaved(false);
  };

  return (
    <>
      <Card className="gap-4">
        <Text variant="label" className="text-muted-foreground">
          Colours
        </Text>
        <Field label="Favourites" hint="Outfits leaning on these colours rank higher.">
          <ColorPicker
            multiple
            value={style.preferredColors}
            onChange={(next) => pickColor("preferredColors", next)}
          />
        </Field>
        <Field label="Avoid" hint="Outfits using these colours rank lower.">
          <ColorPicker
            multiple
            value={style.dislikedColors}
            onChange={(next) => pickColor("dislikedColors", next)}
          />
        </Field>
      </Card>

      <Card className="gap-4">
        <Text variant="label" className="text-muted-foreground">
          Occasions
        </Text>
        <Field label="Common occasions" hint="Leave empty to keep every occasion equal.">
          <OptionChips
            options={OCCASION_OPTIONS}
            value={style.occasions}
            onChange={(occasions) => updateStyle({ occasions })}
          />
        </Field>
      </Card>

      <Card className="gap-4">
        <Text variant="label" className="text-muted-foreground">
          Patterns & formality
        </Text>
        <Field label="Preferred patterns">
          <OptionChips
            options={PATTERN_OPTIONS}
            value={style.preferredPatterns}
            onChange={(preferredPatterns) => updateStyle({ preferredPatterns })}
          />
        </Field>
        <Field label="Formality bias">
          <SegmentedControl
            options={FORMALITY_OPTIONS}
            value={style.formalityBias}
            onChange={(formalityBias) => updateStyle({ formalityBias })}
          />
        </Field>
      </Card>

      <Card className="gap-4">
        <Text variant="label" className="text-muted-foreground">
          Season
        </Text>
        <Field label="Hemisphere">
          <SegmentedControl
            options={HEMISPHERE_OPTIONS}
            value={season.hemisphere}
            onChange={(hemisphere) => updateSeason({ hemisphere })}
          />
        </Field>
        <Field label="Season" hint="Auto follows the calendar for your hemisphere.">
          <SegmentedControl
            options={SEASON_MODE_OPTIONS}
            value={season.mode}
            onChange={(mode) => updateSeason({ mode })}
          />
        </Field>
      </Card>

      {saved ? (
        <Text variant="caption" className="text-center text-success">
          Preferences saved.
        </Text>
      ) : null}

      <Button
        block
        label="Save preferences"
        loading={saving}
        disabled={!dirty}
        onPress={() => void handleSave()}
      />
      <Button
        variant="ghost"
        block
        label="Reset to defaults"
        disabled={saving}
        onPress={handleReset}
      />
    </>
  );
}
