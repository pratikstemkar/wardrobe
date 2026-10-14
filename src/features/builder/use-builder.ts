import { useCallback, useMemo, useState } from "react";

import { ENGINE_CONFIG } from "@/core/engine/config";
import { explainCandidate, scoreCandidate } from "@/core/engine";
import type { OutfitCandidate, OutfitPiece, ScoreBreakdown } from "@/core/engine/types";
import { validateOutfit } from "@/core/engine/validate";
import type { ClothingItem } from "@/core/types/clothing";
import type { Occasion, OutfitRole } from "@/core/types/enums";
import type { ExplanationFactor } from "@/core/types/outfit";
import { useScoringContext } from "@/features/engine/use-scoring-context";

/** Which base the outfit is built around (the engine allows exactly one). */
export type BaseKind = "two_piece" | "one_piece";

/** Roles that hold a single garment (everything except accessories). */
export type StructuralRole = Exclude<OutfitRole, "accessory">;

export interface BuilderScore {
  breakdown: ScoreBreakdown;
  total: number;
  explanation: ExplanationFactor[];
}

export interface UseBuilderResult {
  base: BaseKind;
  setBase: (base: BaseKind) => void;
  /** The garment currently picked for a single-slot role, if any. */
  itemFor: (role: StructuralRole) => ClothingItem | null;
  accessories: ClothingItem[];
  maxAccessories: number;
  pieces: OutfitPiece[];
  validation: ReturnType<typeof validateOutfit>;
  score: BuilderScore | null;
  choose: (item: ClothingItem) => void;
  clear: (role: OutfitRole, itemId?: string) => void;
  reset: () => void;
}

const EMPTY_PICKS: Partial<Record<StructuralRole, ClothingItem>> = {};

/**
 * Selection state for the outfit builder plus the engine's live validation and
 * score preview. Reuses the same pure scorer/explainer as Today and outfit
 * details, so the builder's numbers match everywhere else in the app.
 */
export function useBuilder(occasion: Occasion): UseBuilderResult {
  const [base, setBaseState] = useState<BaseKind>("two_piece");
  const [picks, setPicks] = useState<Partial<Record<StructuralRole, ClothingItem>>>(EMPTY_PICKS);
  const [accessories, setAccessories] = useState<ClothingItem[]>([]);

  const scoringContext = useScoringContext(occasion);

  const pieces = useMemo<OutfitPiece[]>(() => {
    const next: OutfitPiece[] = [];

    if (base === "two_piece") {
      if (picks.top) next.push({ role: "top", item: picks.top });
      if (picks.bottom) next.push({ role: "bottom", item: picks.bottom });
    } else if (picks.one_piece) {
      next.push({ role: "one_piece", item: picks.one_piece });
    }

    if (picks.outerwear) next.push({ role: "outerwear", item: picks.outerwear });
    if (picks.footwear) next.push({ role: "footwear", item: picks.footwear });
    for (const accessory of accessories) next.push({ role: "accessory", item: accessory });

    return next;
  }, [base, picks, accessories]);

  const validation = useMemo(() => validateOutfit(pieces), [pieces]);

  const score = useMemo<BuilderScore | null>(() => {
    if (pieces.length === 0) return null;
    const candidate: OutfitCandidate = { items: pieces };
    const { breakdown, total } = scoreCandidate(candidate, scoringContext);
    return { breakdown, total, explanation: explainCandidate(candidate, breakdown, scoringContext) };
  }, [pieces, scoringContext]);

  const setBase = useCallback((next: BaseKind) => {
    setBaseState((current) => {
      if (current === next) return current;
      // The base types are mutually exclusive, so drop the other one's picks.
      setPicks((prev) => {
        if (next === "two_piece") return { ...prev, one_piece: undefined };
        return { ...prev, top: undefined, bottom: undefined };
      });
      return next;
    });
  }, []);

  const toggleAccessory = useCallback((item: ClothingItem) => {
    setAccessories((prev) => {
      if (prev.some((current) => current.id === item.id)) {
        return prev.filter((current) => current.id !== item.id);
      }
      if (prev.length >= ENGINE_CONFIG.maxAccessories) return prev;
      return [...prev, item];
    });
  }, []);

  const choose = useCallback(
    (item: ClothingItem) => {
      if (item.category === "accessory") {
        toggleAccessory(item);
        return;
      }
      setPicks((prev) => ({ ...prev, [item.category as StructuralRole]: item }));
    },
    [toggleAccessory],
  );

  const clear = useCallback((role: OutfitRole, itemId?: string) => {
    if (role === "accessory") {
      setAccessories((prev) =>
        itemId ? prev.filter((item) => item.id !== itemId) : [],
      );
      return;
    }
    setPicks((prev) => ({ ...prev, [role as StructuralRole]: undefined }));
  }, []);

  const reset = useCallback(() => {
    setPicks(EMPTY_PICKS);
    setAccessories([]);
  }, []);

  const itemFor = useCallback(
    (role: StructuralRole) => picks[role] ?? null,
    [picks],
  );

  return {
    base,
    setBase,
    itemFor,
    accessories,
    maxAccessories: ENGINE_CONFIG.maxAccessories,
    pieces,
    validation,
    score,
    choose,
    clear,
    reset,
  };
}
