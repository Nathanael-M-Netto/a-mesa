"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { SalonViewToggle } from "./SalonViewToggle";
import {
  durationRange,
  ENGINE_LABEL,
  GAMES,
  GAMES_BY_ID,
  playerRange,
  sharesMesaRoom,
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
import { isSupabaseConfigured } from "@/lib/supabase";
import { generateRoomCode, normalizeRoomCode } from "@/lib/mesa/room/logic";
import { useMesaRoom, type MesaIdentity } from "@/lib/mesa/room/useMesaRoom";
import { MesaRoomPanel } from "./MesaRoomPanel";

import { guessQuality, QualityGovernor, QUALITY_ORDER } from "@/lib/three/autoQuality";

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
  onCollapse,
  onEnter,
}: {
  game: Game;
  onCollapse: () => void;
  onEnter: () => void;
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
        onClick={onCollapse}
        aria-label="Recolher a ficha e ver a mesa"
        title="Recolher e ver a mesa"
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
          <button type="button" className="open-table" onClick={onEnter}>
            {sharesMesaRoom(game) ? (
              <>ENTRAR NO LOBBY <span>→</span></>
            ) : (
              <>ABRIR O JOGO <span>↗</span></>
            )}
          </button>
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

const OUTFITS: Record<string, Array<{ id: string; label: string; detail: string }>> = {
  "sem-perdao": [
    { id: "robe-ink", label: "Toga tinta", detail: "capuz e faixa vermelha" },
    { id: "robe-ash", label: "Toga cinza", detail: "sóbrio e suspeito" },
    { id: "robe-wine", label: "Toga vinho", detail: "juiz da noite" },
  ],
  fdp: [
    { id: "jersey-green", label: "Camisa verde", detail: "mesa do bar" },
    { id: "jersey-blue", label: "Camisa azul", detail: "dia de jogo" },
    { id: "jersey-yellow", label: "Camisa amarela", detail: "resenha acesa" },
  ],
  cassino: [
    { id: "tux-ink", label: "Smoking preto", detail: "clássico da casa" },
    { id: "dress-wine", label: "Vestido vinho", detail: "salão principal" },
    { id: "suit-ivory", label: "Terno marfim", detail: "mesa reservada" },
  ],
};

function GameEntryFlow({
  game,
  onClose,
  onRoomStart,
}: {
  game: Game;
  onClose: () => void;
  /** Com Supabase configurado, cria/entra na sala compartilhada do salão. */
  onRoomStart: ((code: string, isHost: boolean, identity: MesaIdentity) => void) | null;
}) {
  const wardrobe = OUTFITS[game.id] ?? [
    { id: "classic", label: "Clássico", detail: "visual da mesa" },
    { id: "night", label: "Noturno", detail: "paleta escura" },
    { id: "accent", label: "Destaque", detail: "cor do jogo" },
  ];
  const [step, setStep] = useState<"identity" | "room">("identity");
  const [name, setName] = useState(() =>
    typeof window === "undefined" ? "" : localStorage.getItem("a-mesa-player-name") ?? "",
  );
  const [outfit, setOutfit] = useState(wardrobe[0].id);
  const [roomCode, setRoomCode] = useState("");

  const continueToRoom = () => {
    const cleanName = name.trim().slice(0, 16);
    if (!cleanName) return;
    localStorage.setItem("a-mesa-player-name", cleanName);
    localStorage.setItem(`a-mesa-look-${game.id}`, outfit);
    setName(cleanName);
    setStep("room");
  };

  const openGame = (intent: "create" | "join") => {
    const code = intent === "create"
      ? generateRoomCode()
      : normalizeRoomCode(roomCode);
    if (intent === "join" && code.length < 4) return;

    // Com sala compartilhada: todo mundo se encontra no salão primeiro.
    if (onRoomStart) {
      onRoomStart(code, intent === "create", { name, appearanceId: outfit });
      return;
    }

    // Sem env Supabase, mantém o atalho antigo: direto pro jogo.
    if (!game.playUrl) return;
    const url = new URL(`/jogos/${game.id}`, window.location.origin);
    url.searchParams.set("mesaName", name);
    url.searchParams.set("mesaLook", outfit);
    url.searchParams.set("mesaIntent", intent);
    url.searchParams.set("mesaRoom", code);
    window.location.assign(url.toString());
  };

  return (
    <div className="entry-scrim" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="entry-flow" style={gameTheme(game)} role="dialog" aria-modal="true" aria-labelledby="entry-title">
        <button type="button" className="entry-close" onClick={onClose} aria-label="Fechar entrada">×</button>
        <p className="entry-code">{game.codigoMesa} · PASSO {step === "identity" ? "01" : "02"}/02</p>
        <h2 id="entry-title">{step === "identity" ? "QUEM PUXOU A CADEIRA?" : "JUNTE A FIRMA."}</h2>
        <p className="entry-copy">
          {step === "identity"
            ? `Seu nome e sua roupa acompanham você nesta versão de ${game.nome}.`
            : "Crie uma sala e mande o código no grupo, ou entre na sala de quem já abriu a mesa."}
        </p>

        {step === "identity" ? (
          <>
            <label className="entry-name">
              <span>seu nome na mesa</span>
              <input value={name} maxLength={16} autoFocus onChange={(event) => setName(event.target.value)} placeholder="NATH" />
            </label>
            <div className="entry-wardrobe" aria-label="Escolha de roupa">
              {wardrobe.map((look) => (
                <button key={look.id} type="button" className={outfit === look.id ? "is-selected" : ""} onClick={() => setOutfit(look.id)}>
                  <i aria-hidden="true"><b /></i>
                  <span><strong>{look.label}</strong><small>{look.detail}</small></span>
                </button>
              ))}
            </div>
            <button type="button" className="entry-primary" disabled={!name.trim()} onClick={continueToRoom}>CONTINUAR PARA A SALA →</button>
          </>
        ) : (
          <div className="entry-room-options">
            <button type="button" className="entry-create" onClick={() => openGame("create")}>
              <span>abrir uma nova</span><strong>CRIAR SALA</strong><small>gera um código para os amigos</small>
            </button>
            <div className="entry-join">
              <label><span>já tem código?</span><input value={roomCode} maxLength={6} onChange={(event) => setRoomCode(event.target.value.toUpperCase())} placeholder="ABCD" /></label>
              <button type="button" disabled={roomCode.replace(/[^a-z0-9]/gi, "").length < 4} onClick={() => openGame("join")}>ENTRAR</button>
            </div>
            <button type="button" className="entry-back" onClick={() => setStep("identity")}>← trocar personagem</button>
          </div>
        )}
        <footer>MULTIPLAYER ENTRE AMIGOS · SEM CADASTRO · CÓDIGO CURTO</footer>
      </section>
    </div>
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

function CatalogBoard({
  selectedId,
  onSelect,
  onClose,
}: {
  selectedId: string | null;
  onSelect: (gameId: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="catalog-scrim" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="catalog-board" role="dialog" aria-modal="true" aria-labelledby="catalog-title">
        <header>
          <div>
            <span>MAPA DO SALÃO · {String(GAMES.length).padStart(2, "0")} MESAS</span>
            <h2 id="catalog-title">CATÁLOGO D&apos;A MESA</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar catálogo">×</button>
        </header>
        <ol>
          {GAMES.map((game, index) => (
            <li key={game.id} className={selectedId === game.id ? "is-current" : ""}>
              <button type="button" onClick={() => onSelect(game.id)} style={gameTheme(game)}>
                <i>{String(index + 1).padStart(2, "0")}</i>
                <span>
                  <small>{game.codigoMesa} · {STATUS_LABEL[game.status]}</small>
                  <strong>{game.nome}</strong>
                </span>
                <b>{playerRange(game)} · {durationRange(game)}</b>
                <em>VER MESA →</em>
              </button>
            </li>
          ))}
        </ol>
        <footer>ESC fecha · escolha uma linha para cortar a câmera até a mesa</footer>
      </section>
    </div>
  );
}

export function MesaLobby3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<TabletopStage | null>(null);
  const sceneRef = useRef<MesaLobbySceneController | null>(null);
  const detailsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsVisibleId, setDetailsVisibleId] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [welcomeCollapsed, setWelcomeCollapsed] = useState(false);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [quality, setQuality] = useState<StageQuality>("balanced");
  const governorRef = useRef<QualityGovernor | null>(null);
  const [entryGame, setEntryGame] = useState<Game | null>(null);
  const [roomSetup, setRoomSetup] = useState<{
    code: string;
    isHost: boolean;
    identity: MesaIdentity;
  } | null>(null);

  const mesaRoom = useMesaRoom(
    roomSetup?.code ?? null,
    roomSetup?.identity ?? null,
    roomSetup?.isHost ?? false
  );
  // Handlers do palco leem refs: a promoção/entrada na sala não recria a cena.
  const roomIsHostRef = useRef(false);
  const roomSelectRef = useRef(mesaRoom.selectGame);
  const selectedIdRef = useRef<string | null>(null);
  const pendingInitialGameRef = useRef<string | null>(null);
  useEffect(() => {
    roomIsHostRef.current = mesaRoom.isHost && !!mesaRoom.room;
  }, [mesaRoom.isHost, mesaRoom.room]);
  useEffect(() => { roomSelectRef.current = mesaRoom.selectGame; }, [mesaRoom.selectGame]);
  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  const selectedGame = useMemo(
    () => (selectedId ? GAMES_BY_ID.get(selectedId) ?? null : null),
    [selectedId],
  );

  const selectGame = useCallback((gameId: string) => {
    if (!GAMES_BY_ID.has(gameId)) return;
    if (detailsTimerRef.current) clearTimeout(detailsTimerRef.current);
    setDetailsVisibleId(null);
    setSelectedId(gameId);
    setCatalogOpen(false);
    setDetailsCollapsed(false);
    sceneRef.current?.focus(gameId);
    detailsTimerRef.current = setTimeout(() => setDetailsVisibleId(gameId), 260);
    const game = GAMES_BY_ID.get(gameId);
    playSelectionCue(game?.presentation.scene === "tribunal" ? "red" : "warm");
    // Anfitrião apontando mesa: a sala inteira segue a escolha.
    if (roomIsHostRef.current) roomSelectRef.current(gameId);
  }, []);

  // Convidado segue a mesa apontada pelo anfitrião — câmera e tudo.
  useEffect(() => {
    const target = mesaRoom.room?.selectedGameId;
    if (!target || mesaRoom.isHost) return;
    if (selectedIdRef.current === target) return;
    selectGame(target);
  }, [mesaRoom.room?.selectedGameId, mesaRoom.isHost, selectGame]);

  // Host que criou a sala a partir de uma mesa: aponta essa mesa de saída.
  useEffect(() => {
    if (!mesaRoom.isHost || !mesaRoom.room) return;
    const pending = pendingInitialGameRef.current;
    if (pending && !mesaRoom.room.selectedGameId) {
      pendingInitialGameRef.current = null;
      mesaRoom.selectGame(pending);
    }
  }, [mesaRoom.isHost, mesaRoom.room, mesaRoom.selectGame, mesaRoom]);

  const startRoom = useCallback(
    (code: string, isHost: boolean, identity: MesaIdentity) => {
      pendingInitialGameRef.current = entryGame?.id ?? selectedIdRef.current;
      if (isHost) {
        try { sessionStorage.setItem("a-mesa-host-room", code); } catch { /* ok */ }
      }
      setRoomSetup({ code, isHost, identity });
      setEntryGame(null);
    },
    [entryGame],
  );

  const leaveRoom = useCallback(() => {
    mesaRoom.leave();
    setRoomSetup(null);
  }, [mesaRoom]);

  // Zone (FDP/Cassino): abre o fluxo de identidade + sala do salão.
  // External (resto): abre o jogo direto em nova aba — ele tem o próprio lobby.
  const openTable = useCallback((game: Game) => {
    if (!game.playUrl) return;
    if (sharesMesaRoom(game)) {
      setEntryGame(game);
      return;
    }
    window.open(`/jogos/${game.id}`, "_blank", "noopener");
  }, []);

  const showOverview = useCallback(() => {
    if (detailsTimerRef.current) clearTimeout(detailsTimerRef.current);
    setDetailsVisibleId(null);
    setSelectedId(null);
    setDetailsCollapsed(false);
    sceneRef.current?.overview();
  }, []);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCatalogOpen(false);
        setEntryGame(null);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    let alive = true;
    let stopGovernor: (() => void) | undefined;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Sem preferência salva, o nível sai de um palpite pelo aparelho — abrir
    // sempre em cinema fazia máquina fraca travar sem nunca cair de nível.
    const storedQuality = localStorage.getItem(QUALITY_KEY);
    const initialQuality = QUALITY_ORDER.includes(storedQuality as StageQuality)
      ? (storedQuality as StageQuality)
      : guessQuality();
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

        // O regulador observa o tempo de quadro real e desce um degrau quando
        // a mesa não sustenta. Nunca sobe sozinho — subir é escolha do dono.
        const governor = new QualityGovernor({
          quality: initialQuality,
          onDowngrade: (next) => {
            setQuality(next);
            localStorage.setItem(QUALITY_KEY, next);
            stageRef.current?.setQuality(next);
          },
        });
        governorRef.current = governor;
        stopGovernor = stage.addUpdater((frame) => { governor.record(frame.frameMs); });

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
      stopGovernor?.();
      governorRef.current = null;
      if (detailsTimerRef.current) clearTimeout(detailsTimerRef.current);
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
    // Sem isso o regulador seguiria contando quadros ruins do nível anterior e
    // derrubaria de novo o que o dono acabou de subir.
    governorRef.current?.setQuality(next);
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
          <SalonViewToggle current="3d" />
          <h1>
            A MESA<span>.</span>
          </h1>
        </div>

        <div className="mesa-controls">
          <button type="button" onClick={() => setCatalogOpen(true)} title="Abrir catálogo das mesas">
            <span>catálogo</span>
            <strong>{GAMES.length} mesas</strong>
          </button>
          <button type="button" onClick={cycleQuality} title="Qualidade gráfica">
            <span>imagem</span>
            <strong>{STAGE_QUALITY[quality].label}</strong>
          </button>
          <button type="button" onClick={toggleAudio} title="Som do salão">
            <span>som</span>
            <strong>{audioOn ? "ligado" : "mudo"}</strong>
          </button>
        </div>
      </header>

      {!selectedGame && !roomSetup && !welcomeCollapsed && (
        <section className="welcome-card" aria-label="Instruções do salão">
          <button
            type="button"
            className="welcome-close"
            onClick={() => setWelcomeCollapsed(true)}
            aria-label="Recolher instruções e ver o salão"
            title="Ver o salão"
          >
            ×
          </button>
          <span className="welcome-index">ENTRADA · 00</span>
          <h2>PUXE UMA<br />CADEIRA.</h2>
          <p>
            Cada mesa guarda um jogo e a própria história. Clique numa delas
            para chegar mais perto.
          </p>
          <span className="welcome-hint">arraste para olhar · role para aproximar</span>
        </section>
      )}

      {!selectedGame && !roomSetup && welcomeCollapsed && (
        <button type="button" className="welcome-restore" onClick={() => setWelcomeCollapsed(false)}>
          COMO FUNCIONA?
        </button>
      )}

      {roomSetup && (
        <MesaRoomPanel
          room={mesaRoom.room}
          connection={mesaRoom.connection}
          error={mesaRoom.error}
          isHost={mesaRoom.isHost}
          clientId={mesaRoom.clientId}
          identity={roomSetup.identity}
          reactions={mesaRoom.reactions}
          onReady={mesaRoom.setReady}
          onLaunch={mesaRoom.launch}
          onEndSession={mesaRoom.endSession}
          onLeave={leaveRoom}
        />
      )}

      {selectedGame && detailsVisibleId === selectedGame.id && !detailsCollapsed && (
        <TableDetails
          game={selectedGame}
          onCollapse={() => setDetailsCollapsed(true)}
          onEnter={() => openTable(selectedGame)}
        />
      )}

      {/* Ficha recolhida: a mesa fica livre e um par de botões traz de volta. */}
      {selectedGame && detailsCollapsed && (
        <div className="details-restore" style={gameTheme(selectedGame)}>
          <button type="button" onClick={() => setDetailsCollapsed(false)}>
            <span>{selectedGame.codigoMesa}</span>
            <strong>VER A FICHA</strong>
          </button>
          <button type="button" className="details-restore-back" onClick={showOverview}>
            ← salão
          </button>
        </div>
      )}

      {entryGame && (
        <GameEntryFlow
          game={entryGame}
          onClose={() => setEntryGame(null)}
          onRoomStart={isSupabaseConfigured ? startRoom : null}
        />
      )}

      {catalogOpen && (
        <CatalogBoard selectedId={selectedId} onSelect={selectGame} onClose={() => setCatalogOpen(false)} />
      )}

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
        MOTOR DE MESA · V0.3 · BASE D39BDAB
      </div>
    </main>
  );
}
