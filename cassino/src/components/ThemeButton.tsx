"use client";

import type { CasinoTheme } from "@/lib/theme";

export function ThemeButton({ theme, onToggle }: { theme: CasinoTheme; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="theme-button"
      onClick={onToggle}
      title={theme === "classic" ? "Usar tema Noir" : "Usar tema Clássico"}
      aria-label={theme === "classic" ? "Usar tema Noir" : "Usar tema Clássico"}
    >
      {theme === "classic" ? "TEMA NOIR" : "TEMA CLÁSSICO"}
    </button>
  );
}
