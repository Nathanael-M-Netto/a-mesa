"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  durationRange,
  ENGINE_LABEL,
  GAMES,
  GAMES_BY_ID,
  playerRange,
  STATUS_LABEL,
  type Game,
} from "@/lib/games";
import {
  audioPreference,
  disposeMesaAudio,
  playSelectionCue,
  restoreMesaAudio,
  setMesaAudio,
} from "@/lib/mesa/audio";
import type { MesaLobbySceneController } from "@/lib/three/mesaLobbyScene";
import {
  STAGE_QUALITY,
  type StageQuality,
  type TabletopStage,
} from "@/lib/three/TabletopStage";

const QUALITY_ORDER: StageQuality[] = ["balanced", "cinematic", "performance"];
const QUALITY_KEY = "a-mesa-quality";

type ThemeStyle = CSSProperties & {
  "--game-accent": string;
  "--game-background": string;
  "--game-foreground": string;
};

function gameTheme(game: Game): ThemeStyle {
  return {
    "--game-accent": game.presentation.acento,
    "--game-background": game.presentation.fundo,
    "--game-foreground": game.presentation.texto,
  };
}

function TableDetails({
  game,
  onClose,
}: {
  game: Game;
  onClose: () => void;
}) {
  return (
    <aside
      className="table-details"
      style={gameTheme(game)}
      aria-labelledby="selected-table-title"
      aria-live="polite"
    >
      <button
        type="button"
        className="details-close"
        onClick={onClose}
        aria-label="Voltar à visão do salão"
      >
        ×
      </button>

      <div className="details-code">
        <span>{game.codigoMesa}</span>
        <span className="details-status">
          <i /> {STATUS_LABEL[game.status]}
        </span>
      </div>

      <p className="details-kicker">mesa selecionada</p>
      <h2 id="selected-table-title">
        {game.marca.replace("*", "")}
        {game.marca.includes("*") && <em>*</em>}
      </h2>
      <p className="details-tagline">
        {game.tagline}
        {game.adulto ? " · 18+" : ""}
      </p>
      <p className="details-description">{game.descricao}</p>

      <dl className="details-stats">
        <div>
          <dt>lugares</dt>
          <dd>{playerRange(game)}</dd>
        </div>
        <div>
          <dt>duração</dt>
          <dd>{durationRange(game)}</dd>
        </div>
        <div>
          <dt>motor</dt>
          <dd>{ENGINE_LABEL[game.engine]}</dd>
        </div>
      </dl>

      {game.playersNote && <p className="details-note">+ {game.playersNote}</p>}

      <div className="details-actions">
        {game.playUrl ? (
          <a href={game.playUrl} className="open-table">
            ABRIR ESTA MESA <span>→</span>
          </a>
        ) : (
          <button type="button" className="open-table" disabled>
            EM CONSTRUÇÃO
          </button>
        )}
        {game.repo && (
          <a
            href={game.repo}
            target="_blank"
            rel="noreferrer"
            className="source-link"
          >
            ver projeto ↗
          </a>
        )}
      </div>
    </aside>
  );
}

function GameDock({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (gameId: string) => void;
}) {
  return (
    <nav className="game-dock" aria-label="Jogos disponíveis n'A Mesa">
      {GAMES.map((game) => {
        const selected = selectedId === game.id;
        return (
          <button
            type="button"
            key={game.id}
            className={selected ? "dock-game dock-game-selected" : "dock-game"}
            style={gameTheme(game)}
            aria-pressed={selected}
            onClick={() => onSelect(game.id)}
          >
            <span className="dock-code">{game.codigoMesa}</span>
            <span className="dock-name">{game.nome}</span>
            <i aria-hidden="true" />
          </button>
        );
      })}
    </nav>
  );
}

export function MesaLobby3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<TabletopStage | null>(null);
  const sceneRef = useRef<MesaLobbySceneController | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [quality, setQuality] = useState<StageQuality>("balanced");

  const selectedGame = useMemo(
    () => (selectedId ? GAMES_BY_ID.get(selectedId) ?? null : null),
    [selectedId],
  );

  const selectGame = useCallback((gameId: string) => {
    if (!GAMES_BY_ID.has(gameId)) return;
    setSelectedId(gameId);
    sceneRef.current?.focus(gameId);
    const game = GAMES_BY_ID.get(gameId);
    playSelectionCue(game?.presentation.scene === "tribunal" ? "red" : "warm");
  }, []);

  const showOverview = useCallback(() => {
    setSelectedId(null);
    sceneRef.current?.overview();
  }, []);

  useEffect(() => {
    let alive = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const storedQuality = localStorage.getItem(QUALITY_KEY);
    const initialQuality = QUALITY_ORDER.includes(storedQuality as StageQuality)
      ? (storedQuality as StageQuality)
      : "balanced";
    setQuality(initialQuality);
    setAudioOn(audioPreference());

    void (async () => {
      try {
        await document.fonts.ready;
        const [{ TabletopStage }, { createMesaLobbyScene }] = await Promise.all([
          import("@/lib/three/TabletopStage"),
          import("@/lib/three/mesaLobbyScene"),
        ]);
        if (!alive || !canvasRef.current) return;
        const stage = new TabletopStage(canvasRef.current, {
          quality: initialQuality,
          clearColor: 0x080706,
          fogColor: 0x080706,
          fogDensity: 0.016,
          exposure: 1.22,
        });
        const scene = createMesaLobbyScene(stage, GAMES);
        stage.setPickHandler(selectGame);
        stageRef.current = stage;
        sceneRef.current = scene;
        if (audioPreference()) setAudioOn(restoreMesaAudio());
        setReady(true);
      } catch (error) {
        console.error("A MESA: não foi possível iniciar o salão 3D.", error);
        if (alive) setFailed(true);
      }
    })();

    return () => {
      alive = false;
      sceneRef.current = null;
      stageRef.current?.dispose();
      stageRef.current = null;
      disposeMesaAudio();
    };
  }, [selectGame]);

  const cycleQuality = () => {
    const index = QUALITY_ORDER.indexOf(quality);
    const next = QUALITY_ORDER[(index + 1) % QUALITY_ORDER.length];
    setQuality(next);
    localStorage.setItem(QUALITY_KEY, next);
    stageRef.current?.setQuality(next);
  };

  const toggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    setMesaAudio(next);
  };

  return (
    <main className="mesa-shell">
      <canvas
        ref={canvasRef}
        className="mesa-canvas"
        aria-label="Salão 3D com mesas temáticas dos jogos"
      />

      <div className="screen-grain" aria-hidden="true" />

      <header className="mesa-header">
        <div className="mesa-brand">
          <Link href="/" className="brand-kicker">← versão clássica · laboratório 3D</Link>
          <h1>
            A MESA<span>.</span>
          </h1>
        </div>

        <div className="mesa-controls">
          <button type="button" onClick={cycleQuality} title="Qualidade gráfica">
            <span>imagem</span>
            <strong>{STAGE_QUALITY[quality].label}</strong>
          </button>
          <button type="button" onClick={toggleAudio} title="Som ambiente">
            <span>ambiente</span>
            <strong>{audioOn ? "ligado" : "mudo"}</strong>
          </button>
        </div>
      </header>

      {!selectedGame && (
        <section className="welcome-card" aria-label="Instruções do salão">
          <span className="welcome-index">ENTRADA · 00</span>
          <h2>PUXE UMA<br />CADEIRA.</h2>
          <p>
            Cada mesa guarda um jogo e a própria história. Clique numa delas
            para chegar mais perto.
          </p>
          <span className="welcome-hint">arraste para olhar · role para aproximar</span>
        </section>
      )}

      {selectedGame && <TableDetails game={selectedGame} onClose={showOverview} />}

      <GameDock selectedId={selectedId} onSelect={selectGame} />

      {!ready && !failed && (
        <div className="stage-loading" role="status">
          <span />
          <strong>ABRINDO O SALÃO</strong>
        </div>
      )}

      {failed && (
        <div className="stage-fallback" role="alert">
          <strong>O salão 3D não abriu neste aparelho.</strong>
          <p>Os jogos continuam acessíveis pela barra abaixo.</p>
        </div>
      )}

      <div className="mesa-corner mesa-corner-left" aria-hidden="true">
        SALÃO 01 · ACESSO LIVRE
      </div>
      <div className="mesa-corner mesa-corner-right" aria-hidden="true">
        MOTOR DE MESA · V0.2
      </div>
    </main>
  );
}
