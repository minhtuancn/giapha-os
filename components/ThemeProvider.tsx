"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
  /** Everything a size larger, for those who read with difficulty. */
  largeText: boolean;
  toggleLargeText: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  toggle: () => {},
  largeText: false,
  toggleLargeText: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

function readTheme(): Theme {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem("theme");
  } catch {
    // Storage unavailable: follow the system.
  }
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// "themechange" comes from this tab (toggle, system settings), "storage" from others.
function subscribe(onChange: () => void) {
  window.addEventListener("themechange", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("themechange", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function toggle() {
  try {
    localStorage.setItem("theme", readTheme() === "dark" ? "light" : "dark");
  } catch {
    // Storage unavailable: the theme cannot be kept.
  }
  window.dispatchEvent(new Event("themechange"));
}

function readLargeText(): boolean {
  try {
    return localStorage.getItem("largeText") === "1";
  } catch {
    return false;
  }
}

function toggleLargeText() {
  try {
    localStorage.setItem("largeText", readLargeText() ? "0" : "1");
  } catch {
    // Storage unavailable: the size cannot be kept.
  }
  window.dispatchEvent(new Event("themechange"));
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");

  const largeText = useSyncExternalStore(subscribe, readLargeText, () => false);

  // Reads the theme itself: while hydrating, `theme` is still the server's guess.
  useEffect(() => {
    document.documentElement.classList.toggle("dark", readTheme() === "dark");
  }, [theme]);
  useEffect(() => {
    document.documentElement.classList.toggle("large-text", readLargeText());
  }, [largeText]);

  return (
    <ThemeContext.Provider value={{ theme, toggle, largeText, toggleLargeText }}>
      {children}
    </ThemeContext.Provider>
  );
}
