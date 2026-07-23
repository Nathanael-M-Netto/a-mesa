"use client";

import { useSyncExternalStore } from "react";
import { isMuted, playCasinoSound, setMuted, subscribeMuted } from "@/lib/audio";

export function SoundButton() {
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);

  const toggle = () => {
    const next = !muted;
    setMuted(next);
    if (!next) playCasinoSound("chip");
  };

  return (
    <button type="button" className="sound-button" onClick={toggle}>
      {muted ? "SOM MUDO" : "SOM LIGADO"}
    </button>
  );
}
