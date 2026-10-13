import { useEffect, useSyncExternalStore } from "react";

/**
 * Tiny external store that lets a screen request the floating tab bar be hidden
 * (e.g. while a full-screen editor with its own bottom controls is open). A
 * counter is used so multiple concurrent hiders can't cancel each other out.
 *
 * Kept outside React so the tab bar — rendered by the navigator, far from the
 * screens — can subscribe without threading a context provider through the tree.
 */
let hiddenCount = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

function setHidden(hidden: boolean): void {
  const next = hidden ? hiddenCount + 1 : Math.max(0, hiddenCount - 1);
  if (next === hiddenCount) return;
  hiddenCount = next;
  emit();
}

/** Subscribe to the shared "tab bar should be hidden" flag. */
export function useTabBarHidden(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hiddenCount > 0,
    () => false,
  );
}

/**
 * Hide the floating tab bar while `hidden` is true. Restores the previous state
 * automatically on unmount or when `hidden` flips back to false.
 */
export function useHideTabBar(hidden: boolean): void {
  useEffect(() => {
    if (!hidden) return;
    setHidden(true);
    return () => setHidden(false);
  }, [hidden]);
}
