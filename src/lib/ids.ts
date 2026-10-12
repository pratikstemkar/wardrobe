import { randomUUID } from "expo-crypto";

/** Generates a v4 UUID for new rows. */
export function createId(): string {
  return randomUUID();
}
