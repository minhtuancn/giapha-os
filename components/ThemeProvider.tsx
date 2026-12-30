"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

/** 0 usual, 1 large, 2 larger. */
export type TextSize = 0 | 1 | 2;

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
  /** Everything a size larger, for those who read with difficulty. */
  largeText: boolean;
  toggleLargeText: () => void;
  /** null: as the device. */
  chosen: Theme | null;
  choose: (theme: Theme | null) => void;
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggle: () => {},
  largeText: false,
  toggleLargeText: () => {},
  chosen: null,
  choose: () => {},
  textSize: 0,
  setTextSize: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function readChosen(): Theme | null {
  try {
    const stored = localStorage.getItem("theme");
    return stored === "dark" || stored === "light" ? stored : null;
  } catch {
    return null; // Storage unavailable: follow the system.
  }
}

const readTheme = (): Theme => readChosen() ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

// "themechange" comes from this tab (toggle, system settings), "storage" from others.
function subscribe(onChange: () => void) {
  window.addEventListener("themechange", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("themechange", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function keep(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the choice cannot be kept.
  }
  window.dispatchEvent(new Event("themechange"));
}

const choose = (theme: Theme | null) => keep("theme", theme);
const toggle = () => choose(readTheme() === "dark" ? "light" : "dark");

function readTextSize(): TextSize {
  try {
    const size = Number(localStorage.getItem("largeText"));
    return size === 1 || size === 2 ? size : 0;
  } catch {
    return 0;
  }
}

const setTextSize = (size: TextSize) => keep("largeText", String(size));
const toggleLargeText = () => setTextSize(readTextSize() ? 0 : 1);

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");

  const chosen = useSyncExternalStore<Theme | null>(subscribe, readChosen, () => null);
  const textSize = useSyncExternalStore<TextSize>(subscribe, readTextSize, () => 0);

  // Reads the theme itself: while hydrating, `theme` is still the server's guess.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", readTheme() === "dark");
  }, [theme]);
  useEffect(() => {
    const size = readTextSize();
    document.documentElement.classList.toggle("large-text", size === 1);
    document.documentElement.classList.toggle("larger-text", size === 2);
  }, [textSize]);

  return (
    <ThemeContext.Provider value={{ theme, toggle, largeText: textSize > 0, toggleLargeText, chosen, choose, textSize, setTextSize }}>
      {children}
    </ThemeContext.Provider>
  );
}
