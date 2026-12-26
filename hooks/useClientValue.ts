import { useSyncExternalStore } from "react";

const never = () => () => {};
const yes = () => true;

/**
 * A value only the browser knows (localStorage, location). The server and the
 * first render use `serverValue`, so the two agree. `read` must return the same
 * primitive until the value really changes.
 */
export function useClientValue<T extends string | number | boolean | null>(
  read: () => T,
  serverValue: T,
): T {
  return useSyncExternalStore(never, read, () => serverValue);
}

/** False on the server and while hydrating, true afterwards. */
export function useHydrated(): boolean {
  return useClientValue(yes, false);
}
