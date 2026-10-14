import { CATEGORY_LABELS } from "../types/labels";
import type { OutfitRole } from "../types/enums";

import { ENGINE_CONFIG } from "./config";
import type { OutfitPiece } from "./types";

export type OutfitValidationCode =
  | "no_footwear"
  | "no_base"
  | "mixed_base"
  | "too_many_accessories"
  | "duplicate_role";

export interface OutfitValidationIssue {
  code: OutfitValidationCode;
  message: string;
}

export interface OutfitValidationResult {
  valid: boolean;
  issues: OutfitValidationIssue[];
}

/** Roles that may appear at most once in an outfit (accessories are separate). */
const SINGLE_ROLES: readonly OutfitRole[] = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "footwear",
];

/**
 * Validity rules for a specific outfit selection, mirroring the engine's
 * structural constraints (ARCHITECTURE §7.2): exactly one of each structural
 * role, up to `maxAccessories`, footwear required, and a base that is either a
 * top+bottom pair or a single one-piece — never both.
 *
 * Pure and RN-free so the builder can call it on every keystroke and the rules
 * can be unit tested away from the UI.
 */
export function validateOutfit(pieces: readonly OutfitPiece[]): OutfitValidationResult {
  const issues: OutfitValidationIssue[] = [];

  const counts = new Map<OutfitRole, number>();
  for (const piece of pieces) {
    counts.set(piece.role, (counts.get(piece.role) ?? 0) + 1);
  }

  const countOf = (role: OutfitRole) => counts.get(role) ?? 0;

  for (const role of SINGLE_ROLES) {
    if (countOf(role) > 1) {
      issues.push({
        code: "duplicate_role",
        message: `Only one ${CATEGORY_LABELS[role].toLowerCase()} piece per outfit.`,
      });
    }
  }

  if (countOf("accessory") > ENGINE_CONFIG.maxAccessories) {
    issues.push({
      code: "too_many_accessories",
      message: `Use at most ${ENGINE_CONFIG.maxAccessories} accessories.`,
    });
  }

  if (countOf("footwear") === 0) {
    issues.push({
      code: "no_footwear",
      message: "Add footwear to complete the outfit.",
    });
  }

  const hasTop = countOf("top") > 0;
  const hasBottom = countOf("bottom") > 0;
  const hasOnePiece = countOf("one_piece") > 0;

  if (hasOnePiece && (hasTop || hasBottom)) {
    issues.push({
      code: "mixed_base",
      message: "Choose a one-piece or a top with a bottom — not both.",
    });
  } else if (!hasOnePiece && !(hasTop && hasBottom)) {
    issues.push({
      code: "no_base",
      message: "Add a top and bottom, or a one-piece, to build the outfit.",
    });
  }

  return { valid: issues.length === 0, issues };
}
