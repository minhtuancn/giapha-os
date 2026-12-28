import { useMemo, useState } from "react";

/** Who is left out of a tree. Every view starts with everyone. */
export function useTreeFilters() {
  const [hideRes, setHideRes] = useState(false);
  const [hideDau, setHideDau] = useState(false);
  const [hideMales, setHideMales] = useState(false);
  const [hideFemales, setHideFemales] = useState(false);
  // Generation 1 is the root of the tree; null is no limit.
  const [genFrom, setGenFrom] = useState<number | null>(null);
  const [genTo, setGenTo] = useState<number | null>(null);
  return useMemo(
    () => ({
      hideRes, setHideRes,
      hideDau, setHideDau,
      hideMales, setHideMales,
      hideFemales, setHideFemales,
      genFrom, setGenFrom,
      genTo, setGenTo,
      /** Changes with every filter. */
      key: [hideRes, hideDau, hideMales, hideFemales, genFrom, genTo].join("|"),
    }),
    [hideRes, hideDau, hideMales, hideFemales, genFrom, genTo],
  );
}

export type TreeFilters = ReturnType<typeof useTreeFilters>;
