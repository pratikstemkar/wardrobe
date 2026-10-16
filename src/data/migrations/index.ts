import { INIT_SQL } from "./0001-init";
import { SHOPPING_SQL } from "./0002-shopping";

export interface Migration {
  version: number;
  name: string;
  up: string;
}

/**
 * Append-only list of migrations. Never edit a released migration — add a new
 * one and bump `PRAGMA user_version` by applying it through the runner.
 */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: "0001-init", up: INIT_SQL },
  { version: 2, name: "0002-shopping", up: SHOPPING_SQL },
];
