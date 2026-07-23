"use client";

import type { CasinoViewMode } from "@/lib/viewMode";

/** Alterna palco 3D e leitura 2D — a preferência vale pra casa inteira. */
export function ViewModeButton({
  mode,
  onToggle,
}: {
  mode: CasinoViewMode;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="view-mode-button"
      onClick={onToggle}
      title={mode === "3d" ? "Ver a mesa em 2D" : "Voltar ao palco 3D"}
      aria-label={mode === "3d" ? "Ver a mesa em 2D" : "Voltar ao palco 3D"}
    >
      {mode === "3d" ? "VISÃO 2D" : "VISÃO 3D"}
    </button>
  );
}
