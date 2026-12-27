import { useEffect } from "react";

/**
 * Fetches what a component shows: runs `load` when it opens and again whenever
 * `load` changes, so memoise it with useCallback on what it depends on.
 * Values that can be computed while rendering do not belong here.
 */
export function useLoad(load: () => unknown): void {
  useEffect(() => {
    void load();
  }, [load]);
}
