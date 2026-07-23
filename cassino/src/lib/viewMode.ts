"use client";

import { useCallback, useEffect, useState } from "react";
import {
  TABLE_VIEW_PREFERENCE_KEY,
  readViewPreference,
  writeViewPreference,
} from "@a-mesa/tabletop-core/preferences";

/**
 * Modo de visualização da mesa, no mesmo espírito do seletor Dia/Noite do La
 * Corte e do teatro do Sem Perdão: a preferência mora numa chave só e vale
 * para todas as mesas da casa.
 *
 * O 3D é o palco; o 2D é a leitura direta — útil em máquina fraca, em tela
 * pequena ou pra quem só quer ver a mão sem cenário.
 */
export type CasinoViewMode = "3d" | "2d";

const EVENT = "casino-view-mode-change";

export function readViewMode(): CasinoViewMode {
  if (typeof window === "undefined") return "3d";
  return readViewPreference({ key: TABLE_VIEW_PREFERENCE_KEY });
}

export function useCasinoViewMode(): [CasinoViewMode, () => void] {
  // Nasce em 3d pra bater com o HTML do servidor; o valor salvo entra na
  // primeira sincronização, junto com a inscrição nos eventos.
  const [mode, setMode] = useState<CasinoViewMode>("3d");

  useEffect(() => {
    const sync = () => setMode(readViewMode());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback(() => {
    const next: CasinoViewMode = readViewMode() === "3d" ? "2d" : "3d";
    writeViewPreference(next, { key: TABLE_VIEW_PREFERENCE_KEY });
    setMode(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [mode, toggle];
}
