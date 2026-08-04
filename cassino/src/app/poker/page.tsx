"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CasinoChatButton,
  CasinoSocialHUD,
  useCasinoSocialRoom,
} from "@/components/CasinoSocialHUD";
import { CasinoStage3D } from "@/components/CasinoStage3D";
import { CasinoTable2D } from "@/components/CasinoTable2D";
import { OnlineSeatBar } from "@/components/OnlineSeatBar";
import { ViewModeButton } from "@/components/ViewModeButton";
import { useCasinoViewMode } from "@/lib/viewMode";
import { TableStart, type TableStartChoice } from "@/components/TableStart";
import { TableRoomPanel } from "@/components/TableRoomPanel";
import { useTableRoom } from "@/lib/table-room/useTableRoom";
import { HubReturnLink } from "@/components/HubReturnLink";
import { PlayingCard } from "@/components/PlayingCard";
import { SessionLedger } from "@/components/SessionLedger";
import { MusicButton } from "@/components/MusicButton";
import { SoundButton } from "@/components/SoundButton";
import { ThemeButton } from "@/components/ThemeButton";
import { OptionsMenu } from "@/components/OptionsMenu";
import { playCasinoSound } from "@/lib/audio";
import { readCasinoProfile } from "@/lib/appearance";
import { seededRandom, type PlayingCard as CardData } from "@/lib/cards";
import { useCasinoTheme } from "@/lib/theme";
import {
  callOrCheck,
  createPokerGame,
  evaluatePokerHand,
  foldPoker,
  nextPokerRound,
  POKER_STARTING_CHIPS,
  raisePoker,
  type PokerOutcome,
  type PokerState,
} from "@/lib/poker";

function actionSound(state: PokerState): "deal" | "win" | "lose" | "turn" {
  if (state.outcome === "win") return "win";
  if (state.outcome === "lose" || state.outcome === "fold") return "lose";
  if (state.phase === "settled") return "turn";
  return "deal";
}

const presentCards = (cards: Array<CardData | null> | undefined): CardData[] =>
  cards?.filter((card): card is CardData => card !== null) ?? [];

export default function PokerPage() {
  const [game, setGame] = useState(() => createPokerGame(seededRandom(2108)));
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [profile] = useState(() => readCasinoProfile());
  const social = useCasinoSocialRoom("poker");
  const [choice, setChoice] = useState<TableStartChoice | null>(null);
  const [startDismissed, setStartDismissed] = useState(false);
  const [leaned, setLeaned] = useState(false);
  const [viewMode, toggleViewMode] = useCasinoViewMode();
  const [theme, toggleTheme] = useCasinoTheme();
  const online = choice?.mode === "online";
  const table = useTableRoom(
    online ? choice.code ?? null : null,
    online ? choice.name : null,
    "poker",
    !!choice?.isHost,
  );
  const onlineGame = online && table.gameView?.kind === "poker" ? table.gameView : null;
  const self = onlineGame?.players.find((player) => player.id === table.clientId);
  const rival = onlineGame?.players.find((player) => player.id !== table.clientId && !player.folded)
    ?? onlineGame?.players.find((player) => player.id !== table.clientId);
  const playerCards = onlineGame ? presentCards(self?.cards) : game.player;
  const rivalCards: Array<CardData | null> = onlineGame ? (rival?.cards ?? [null, null]) : game.rival;
  const board = onlineGame?.board ?? game.board;
  const phase = onlineGame?.phase ?? game.phase;
  const chips = self?.chips ?? game.chips;
  const rivalChips = onlineGame
    ? onlineGame.players.filter((player) => player.id !== table.clientId).reduce((sum, player) => sum + player.chips, 0)
    : game.rivalChips;
  const pot = onlineGame?.pot ?? game.pot;
  const round = onlineGame?.round ?? game.round;
  const message = onlineGame?.message ?? game.message;
  const onlineOutcome: PokerOutcome | null = onlineGame?.phase === "settled"
    ? onlineGame.message.startsWith(self?.name ?? "\0")
      ? "win"
      : onlineGame.message.includes("dividido") ? "push" : self?.folded ? "fold" : "lose"
    : null;
  const outcome = onlineGame ? onlineOutcome : game.outcome;
  const currentToCall = onlineGame?.toCall ?? game.toCall;
  const currentHand = board.length >= 3 && playerCards.length === 2
    ? evaluatePokerHand([...playerCards, ...board]).name
    : "cartas fechadas";
  const active = !["settled", "bankrupt"].includes(phase);
  const canAct = onlineGame ? onlineGame.canAct : active;

  const stageView = {
    mode: "poker" as const,
    phase,
    playerCards,
    houseCards: rivalCards,
    communityCards: board,
    chips,
    houseChips: rivalChips,
    pot,
    outcome,
    round,
  };

  const commit = (next: PokerState) => {
    setGame(next);
    playCasinoSound(actionSound(next));
  };

  if (online && table.room?.status !== "playing") {
    return (
      <TableRoomPanel
        room={table.room}
        connection={table.connection}
        error={table.error}
        isHost={table.isHost}
        clientId={table.clientId}
        onReady={table.setReady}
        onBotFill={table.setBotFill}
        onStart={table.start}
        onLeave={() => {
          table.leave();
          setChoice(null);
        }}
      />
    );
  }

  if (online && table.room?.status === "playing" && (!onlineGame || onlineGame.selfId !== table.clientId)) {
    return (
      <main className="table-sync-gate">
        <section>
          <span>MESA {table.room.code} · CANAL ECDH</span>
          <strong>PROTEGENDO SUA MÃO…</strong>
          <p>A mesa pública já abriu. Suas cartas chegam em uma projeção cifrada só para este navegador.</p>
          {table.error && <small>{table.error}</small>}
          <button type="button" onClick={() => { table.leave(); setChoice(null); }}>SAIR DA MESA</button>
        </section>
      </main>
    );
  }

  return (
    <main className={`casino-engine casino-game casino-poker theme-${theme} view-${viewMode}${choice ? "" : " is-table-preview"}`}>
      {viewMode === "3d" ? (
        <CasinoStage3D
          className="casino-stage"
          view={stageView}
          appearance={profile.appearance}
          playerName={profile.name}
          sceneEvent={social.sceneEvent}
          leaned={leaned}
        />
      ) : (
        <CasinoTable2D
          rows={[
            { label: rival?.name?.toUpperCase() ?? "RIVAL", cards: rivalCards },
            { label: "MESA", detail: phase.toUpperCase(), cards: board },
            { label: "SUA MÃO", cards: playerCards, highlight: true },
          ]}
          pot={{ label: "POTE", value: pot }}
          status={outcome ?? undefined}
        />
      )}
      <div className="engine-vignette" aria-hidden="true" />
      <div className="engine-grain" aria-hidden="true" />

      <header className="engine-header game-header">
        <nav className="game-backlinks" aria-label="Navegação da mesa">
          <HubReturnLink compact />
          <Link href="/" className="back-link">← CASSINO</Link>
        </nav>
        <div className="table-identity">
          <span>{online ? `SALA ${table.room?.code}` : "MESA CS-PK"} · MÃO {round}</span>
          <strong>POKER</strong>
        </div>
        <div className="game-header-tools">
          <ViewModeButton mode={viewMode} onToggle={toggleViewMode} />
          {viewMode === "3d" && (
            <button
              type="button"
              className={leaned ? "lean-button is-active" : "lean-button"}
              onClick={() => setLeaned((value) => !value)}
              aria-pressed={leaned}
            >
              {leaned ? "RECOLOCAR" : "DEBRUÇAR"}
            </button>
          )}
          <OptionsMenu>
            <button type="button" className="scoreboard-button" onClick={() => setLedgerOpen(true)}>PLACAR</button>
            <MusicButton />
            <SoundButton />
            <ThemeButton theme={theme} onToggle={toggleTheme} />
          </OptionsMenu>
        </div>
      </header>

      <aside className="bankroll-3d poker-bankroll">
        <span>SUAS FICHAS</span>
        <strong>{chips}</strong>
        <small>{online ? `${onlineGame?.players.length} CADEIRAS` : `RIVAL · ${rivalChips}`}</small>
      </aside>

      <aside className="dealer-readout poker-readout">
        <span>POTE CENTRAL</span>
        <strong>{pot}</strong>
        <small>{phase.toUpperCase()} · {currentHand.toUpperCase()}</small>
      </aside>

      <section className="game-announcer poker-announcer" aria-live="polite">
        <span>{outcome ? outcome.toUpperCase() : phase.toUpperCase()}</span>
        <p>{message}</p>
      </section>

      <section className="pov-hand poker-pov-hand" aria-label="Suas cartas fechadas">
        <div className="pov-hand-label">
          <span>SUA MÃO</span>
          <strong>{currentHand.toUpperCase()}</strong>
        </div>
        <div className="pov-cards">
          {playerCards.map((card, index) => (
            <PlayingCard key={card.id} card={card} index={index} />
          ))}
        </div>
      </section>

      {onlineGame && <OnlineSeatBar view={onlineGame} />}

      {choice && <section className="game-controls poker-controls-3d">
        {active && (
          <div className="turn-controls poker-actions">
            <button type="button" className="action-danger" disabled={!canAct} onClick={() => onlineGame ? table.gameAction({ type: "fold" }) : commit(foldPoker(game))}>CORRER</button>
            <button type="button" className="action-primary" disabled={!canAct} onClick={() => onlineGame ? table.gameAction({ type: "call" }) : commit(callOrCheck(game))}>
              {currentToCall > 0 ? `PAGAR · ${currentToCall}` : "PASSAR"}
            </button>
            <button type="button" disabled={!canAct} onClick={() => onlineGame ? table.gameAction({ type: "raise", amount: 20 }) : commit(raisePoker(game, 20))}>AUMENTAR · 20</button>
            <button type="button" disabled={!canAct} onClick={() => onlineGame ? table.gameAction({ type: "raise", amount: 50 }) : commit(raisePoker(game, 50))}>AUMENTAR · 50</button>
          </div>
        )}

        {phase === "settled" && (!onlineGame || table.isHost) && (
          <button type="button" className="action-primary next-hand" onClick={() => onlineGame ? table.gameAction({ type: "next_hand" }) : commit(nextPokerRound(game))}>
            PRÓXIMA MÃO →
          </button>
        )}

        {phase === "settled" && onlineGame && !table.isHost && (
          <p className="waiting-host">AGUARDANDO O ANFITRIÃO ABRIR A PRÓXIMA MÃO</p>
        )}

        {phase === "bankrupt" && (!onlineGame || table.isHost) && (
          <button type="button" className="action-primary next-hand" onClick={() => onlineGame ? table.backToLobby() : commit(createPokerGame())}>
            {onlineGame ? "VOLTAR AO LOBBY" : `NOVA SESSÃO · ${POKER_STARTING_CHIPS} FICHAS`}
          </button>
        )}
      </section>}

      <footer className="engine-footer game-footer">
        <span>POV · SUA CADEIRA NÃO SE MOVE</span>
        <span>{online ? "HOLD'EM · MULTIPLAYER CIFRADO" : "HOLD'EM · MODO LOCAL"}</span>
        <span>CHAT · REAÇÕES · OBJETOS 3D</span>
      </footer>

      <CasinoChatButton social={social} />
      <CasinoSocialHUD social={social} />

      {!choice && !startDismissed && (
        <TableStart
          game="poker"
          onChoose={(next) => {
            setChoice(next);
            setStartDismissed(false);
          }}
          onDismiss={() => setStartDismissed(true)}
        />
      )}

      {!choice && startDismissed && (
        <button type="button" className="table-start-restore" onClick={() => setStartDismissed(false)}>
          <span>MESA POKER</span>
          <strong>INICIAR PARTIDA →</strong>
        </button>
      )}

      <SessionLedger
        open={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        eyebrow={`HOLD'EM · MÃO ${round} · ${phase}`}
        title="PLACAR DA SESSÃO"
        entries={onlineGame
          ? onlineGame.players.map((player) => ({
              label: player.id === table.clientId ? "VOCÊ" : player.name.toUpperCase(),
              value: player.chips,
              meta: player.folded ? "FORA DA MÃO" : player.isBot ? "BOT DA CASA" : "JOGADOR ONLINE",
              highlight: player.id === table.clientId,
            }))
          : [
              { label: "VOCÊ", value: game.chips, meta: currentHand, highlight: true },
              { label: "RIVAL", value: game.rivalChips, meta: game.phase === "settled" ? "CARTAS ABERTAS" : "MÃO EM SIGILO" },
              { label: "POTE CENTRAL", value: game.pot, meta: game.outcome ? `RESULTADO · ${game.outcome}` : "EM DISPUTA" },
            ]}
        note={online ? "projeções privadas cifradas · host autoritativo" : "fichas sem valor monetário · rival local"}
      />
    </main>
  );
}
