"use client";

import { useSyncExternalStore } from "react";
import { isMusicOn, setMusicOn, subscribeMusic } from "@/lib/music";

/** Jazz da casa, separado do mudo dos efeitos (mesmo par do FDP). */
export function MusicButton() {
  // useSyncExternalStore em vez de efeito: o estado mora no localStorage e
  // vários botões (lobby e mesas) precisam refletir a mesma preferência.
  const on = useSyncExternalStore(subscribeMusic, isMusicOn, () => false);

  const toggle = () => setMusicOn(!on);

  return (
    <button
      type="button"
      className="sound-button"
      onClick={toggle}
      title={on ? "Desligar o jazz da casa" : "Ligar o jazz da casa"}
    >
      {on ? "JAZZ ON" : "JAZZ OFF"}
    </button>
  );
}
