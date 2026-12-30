"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import { type Dates, dates, type Display, USUAL } from "@/utils/dates";

const DisplayContext = createContext<Display>(USUAL);

export default function DisplayProvider({ value, children }: { value: Display; children: ReactNode }) {
  return <DisplayContext.Provider value={value}>{children}</DisplayContext.Provider>;
}

export const useDisplay = (): Display => useContext(DisplayContext);

/** Dates written the way the reader chose. */
export function useDates(): Dates {
  const display = useDisplay();
  return useMemo(() => dates(display), [display]);
}
