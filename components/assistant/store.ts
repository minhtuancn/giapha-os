"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether the assistant is open, for every button that opens it and the one
 * window that shows it, wherever they are in the page.
 */
let open = false;
const listeners = new Set<() => void>();
const tell = (now: boolean) => {
  if (open === now) return;
  open = now;
  for (const listener of listeners) listener();
};
export const openAssistant = () => tell(true);
export const closeAssistant = () => tell(false);

const watch = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useAssistantOpen = () => useSyncExternalStore(watch, () => open, () => false);

/** What the user chose, kept on this device; anything unreadable is as if nothing was kept. */
export function kept<T>(key: string, fallback: T, storage: "local" | "session" = "local"): T {
  try {
    const raw = (storage === "local" ? localStorage : sessionStorage).getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
export function keep(key: string, value: unknown, storage: "local" | "session" = "local") {
  try {
    const place = storage === "local" ? localStorage : sessionStorage;
    if (value === null) place.removeItem(key);
    else place.setItem(key, JSON.stringify(value));
  } catch {
    // A private window may keep nothing; the assistant works the same.
  }
}
