"use client";

import { useCallback, useEffect, useState } from "react";
import { readPreference, writePreference } from "@a-mesa/tabletop-core/preferences";

export type CasinoTheme = "classic" | "noir";

const KEY = "casino-ui-theme";
const EVENT = "casino-ui-theme-change";
const THEMES = ["classic", "noir"] as const;

export function readCasinoTheme(): CasinoTheme {
  if (typeof window === "undefined") return "classic";
  return readPreference({ key: KEY, allowed: THEMES, fallback: "classic", queryKey: "theme" });
}

export function useCasinoTheme(): [CasinoTheme, () => void] {
  const [theme, setTheme] = useState<CasinoTheme>("classic");

  useEffect(() => {
    const sync = () => setTheme(readCasinoTheme());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback(() => {
    const next = readCasinoTheme() === "classic" ? "noir" : "classic";
    writePreference(next, {
      key: KEY,
      allowed: THEMES,
      fallback: "classic",
      queryKey: "theme",
      updateUrl: true,
    });
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [theme, toggle];
}
