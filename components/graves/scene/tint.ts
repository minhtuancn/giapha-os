import { createContext, useContext } from "react";

/** The stone chosen for one tomb; null leaves every part in the colour of its design. */
export const Tint = createContext<string | null>(null);
export const useTint = (own: string) => useContext(Tint) ?? own;
