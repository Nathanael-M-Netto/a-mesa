"use client";

import { useEffect, useRef } from "react";
import { DEFAULT_CASINO_APPEARANCE } from "@/lib/appearance";
import type {
  CasinoAppearance,
  CasinoRoom3D,
  CasinoSceneEvent,
  CasinoTableView,
} from "@/lib/three/casinoRoom";

interface CasinoStage3DProps {
  view: CasinoTableView;
  appearance?: CasinoAppearance;
  playerName?: string;
  sceneEvent?: CasinoSceneEvent | null;
  leaned?: boolean;
  className?: string;
  onReady?: () => void;
}

export function CasinoStage3D({
  view,
  appearance = DEFAULT_CASINO_APPEARANCE,
  playerName = "VOCÊ",
  sceneEvent = null,
  leaned = false,
  className,
  onReady,
}: CasinoStage3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<CasinoRoom3D | null>(null);
  const pendingRef = useRef({ view, appearance, playerName, sceneEvent, leaned });
  const processedEventRef = useRef(0);

  useEffect(() => {
    let alive = true;
    let observer: ResizeObserver | null = null;
    void (async () => {
      await document.fonts.ready;
      if (!alive || !canvasRef.current) return;
      const { CasinoRoom3D } = await import("@/lib/three/casinoRoom");
      if (!alive || !canvasRef.current) return;
      const room = new CasinoRoom3D(canvasRef.current, pendingRef.current);
      roomRef.current = room;
      if (pendingRef.current.sceneEvent) {
        room.applySceneEvent(pendingRef.current.sceneEvent);
        processedEventRef.current = pendingRef.current.sceneEvent.id;
      }
      observer = new ResizeObserver(() => room.resize());
      observer.observe(canvasRef.current);
      onReady?.();
    })();
    return () => {
      alive = false;
      observer?.disconnect();
      roomRef.current?.dispose();
      roomRef.current = null;
    };
    // O palco nasce uma vez; estados seguintes entram pelos efeitos abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    pendingRef.current = { ...pendingRef.current, view };
    roomRef.current?.setView(view);
  }, [view]);

  useEffect(() => {
    pendingRef.current = { ...pendingRef.current, appearance };
    roomRef.current?.setPlayerProfile(playerName, appearance);
  }, [appearance, playerName]);

  useEffect(() => {
    pendingRef.current = { ...pendingRef.current, sceneEvent };
    if (!sceneEvent || sceneEvent.id === processedEventRef.current) return;
    processedEventRef.current = sceneEvent.id;
    roomRef.current?.applySceneEvent(sceneEvent);
  }, [sceneEvent]);

  useEffect(() => {
    pendingRef.current = { ...pendingRef.current, leaned };
    roomRef.current?.setLeaned(leaned);
  }, [leaned]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Salão 3D interativo do Cassino"
    />
  );
}
