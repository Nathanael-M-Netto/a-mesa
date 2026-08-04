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
import { HubReturnLink } from "@/components/HubReturnLink";
import { PlayingCard } from "@/components/PlayingCard";
import { SessionLedger } from "@/components/SessionLedger";
import { MusicButton } from "@/components/MusicButton";
import { SoundButton } from "@/components/SoundButton";
import { ThemeButton } from "@/components/ThemeButton";
import { OptionsMenu } from "@/components/OptionsMenu";
import { readCasinoProfile } from "@/lib/appearance";
import {
  canDouble,
  createBlackjackGame,
  doubleDown,
  evaluateHand,
  hit,
  MAX_BET,
  MIN_BET,
  nextRound,
  placeBet,
  stand,
  type BlackjackState,
  type RoundOutcome,
} from "@/lib/blackjack";
import { playCasinoSound, type CasinoSound } from "@/lib/audio";
import { seededRandom, type PlayingCard as CardData } from "@/lib/cards";
import { useCasinoViewMode } from "@/lib/viewMode";
import { TableStart, type TableStartChoice } from "@/components/TableStart";
import { TableRoomPanel } from "@/components/TableRoomPanel";
import { useTableRoom } from "@/lib/table-room/useTableRoom";
import { useCasinoTheme } from "@/lib/theme";

const BET_OPTIONS = [10, 25, 50, 100] as const;

function outcomeSound(state: BlackjackState, fallback: CasinoSound): CasinoSound {
  if (state.outcome === "blackjack") return "blackjack";
  if (state.outcome === "win") return "win";
  if (state.outcome === "lose") return "lose";
  return fallback;
}

const presentCards = (cards: Array<CardData | null> | undefined): CardData[] =>
  cards?.filter((card): card is CardData => card !== null) ?? [];

export default function BlackjackPage() {
  const [choice, setChoice] = useState<TableStartChoice | null>(null);
  const [startDismissed, setStartDismissed] = useState(false);
  const [leaned, setLeaned] = useState(false);
  const [game, setGame] = useState(() => createBlackjackGame(seededRandom(2107)));
  const [selectedBet, setSelectedBet] = useState(25);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [profile] = useState(() => readCasinoProfile());
  const social = useCasinoSocialRoom("blackjack");
  const [viewMode, toggleViewMode] = useCasinoViewMode();
  const [theme, toggleTheme] = useCasinoTheme();
  const online = choice?.mode === "online";
  const table = useTableRoom(
    online ? choice.code ?? null : null,
    online ? choice.name : null,
    "blackjack",
    !!choice?.isHost,
  );
  const onlineGame = online && table.gameView?.kind === "blackjack" ? table.gameView : null;
  const self = onlineGame?.players.find((player) => player.id === table.clientId);
  const playerCards = onlineGame ? self?.cards ?? [] : game.player.cards;
  const dealerCards: Array<CardData | null> = onlineGame ? onlineGame.dealer : game.dealer;
  const visibleDealerCards = presentCards(dealerCards);
  const playerValue = evaluateHand(playerCards);
  const dealerValue = evaluateHand(visibleDealerCards);
  const hideDealerHole = onlineGame ? dealerCards.some((card) => card === null) : game.phase === "player-turn";
  const phase = onlineGame?.phase ?? game.phase;
  const chips = self?.chips ?? game.chips;
  const bet = self?.bet ?? game.player.bet;
  const round = onlineGame?.round ?? game.round;
  const message = onlineGame?.message ?? game.message;
  const onlineOutcome: RoundOutcome | null = onlineGame?.phase === "settled" && self
    ? self.status === "bust" ? "lose"
      : (["blackjack", "win", "lose", "push"].includes(self.status)
        ? self.status as RoundOutcome
        : null)
    : null;
  const outcome = onlineGame ? onlineOutcome : game.outcome;
  const stageView = {
    mode: "blackjack" as const,
    phase,
    playerCards,
    houseCards: dealerCards,
    hideHouseHole: false,
    chips,
    bet,
    outcome,
    round,
  };

  const commit = (next: BlackjackState, fallback: CasinoSound) => {
    setGame(next);
    playCasinoSound(outcomeSound(next, fallback));
  };

  const continueGame = () => {
    const next = nextRound(game);
    setGame(next);
    setSelectedBet(Math.min(selectedBet, Math.max(MIN_BET, next.chips)));
    playCasinoSound("chip");
  };

  const restart = () => {
    setGame(createBlackjackGame());
    setSelectedBet(25);
    playCasinoSound("chip");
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
          <p>A banca já distribuiu. Sua projeção privada está sendo cifrada para este navegador.</p>
          {table.error && <small>{table.error}</small>}
          <button type="button" onClick={() => { table.leave(); setChoice(null); }}>SAIR DA MESA</button>
        </section>
      </main>
    );
  }

  return (
    <main className={`casino-engine casino-game casino-blackjack theme-${theme} view-${viewMode}${choice ? "" : " is-table-preview"}`}>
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
            {
              label: "CRUPIÊ · MAYA",
              detail: visibleDealerCards.length
                ? hideDealerHole ? `${evaluateHand([visibleDealerCards[0]]).total} + ?` : `${dealerValue.total}`
                : undefined,
              cards: dealerCards,
            },
            {
              label: "SUA MÃO",
              detail: playerCards.length ? `${playerValue.total}` : undefined,
              cards: playerCards,
              highlight: true,
            },
          ]}
          pot={{ label: "APOSTA", value: bet || "—" }}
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
          <span>{online ? `SALA ${table.room?.code}` : "MESA CS-BJ"} · MÃO {round}</span>
          <strong>BLACKJACK</strong>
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

      <aside className="bankroll-3d">
        <span>SUAS FICHAS</span>
        <strong>{chips}</strong>
        <small>APOSTA · {bet || "—"}</small>
      </aside>

      <aside className="dealer-readout">
        <span>CRUPIÊ · MAYA</span>
        <strong>
          {visibleDealerCards.length === 0
            ? "AGUARDANDO APOSTA"
            : hideDealerHole ? `${evaluateHand([visibleDealerCards[0]]).total} + ?` : `${dealerValue.total}`}
        </strong>
        <small>BANCA PARA EM 17 · PAGA 3:2</small>
      </aside>

      <section className="game-announcer" aria-live="polite">
        <span>{outcome ? outcome.toUpperCase() : phase.replace("-", " ").toUpperCase()}</span>
        <p>{message}</p>
      </section>

      {playerCards.length > 0 && (
        <section className="pov-hand" aria-label="Suas cartas">
          <div className="pov-hand-label">
            <span>SUA MÃO</span>
            <strong>{playerValue.total}{playerValue.soft ? " SUAVE" : ""}</strong>
          </div>
          <div className="pov-cards">
            {playerCards.map((card, index) => (
              <PlayingCard key={card.id} card={card} index={index} />
            ))}
          </div>
        </section>
      )}

      {onlineGame && <OnlineSeatBar view={onlineGame} />}

      {choice && <section className="game-controls blackjack-controls-3d">
        {!onlineGame && game.phase === "betting" && (
          <div className="betting-controls">
            <div className="bet-options" aria-label="Valor da aposta">
              {BET_OPTIONS.map((amount) => (
                <button
                  type="button"
                  key={amount}
                  className={selectedBet === amount ? "bet-chip bet-chip-selected" : "bet-chip"}
                  disabled={amount > game.chips}
                  onClick={() => {
                    setSelectedBet(amount);
                    playCasinoSound("chip");
                  }}
                  aria-pressed={selectedBet === amount}
                >
                  {amount}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="action-primary"
              onClick={() => commit(placeBet(game, selectedBet), "deal")}
              disabled={selectedBet > game.chips || selectedBet < MIN_BET || selectedBet > MAX_BET}
            >
              DISTRIBUIR · {selectedBet}
            </button>
          </div>
        )}

        {phase === "player-turn" && (
          <div className="turn-controls">
            <button type="button" disabled={!!onlineGame && !onlineGame.canAct} onClick={() => onlineGame ? table.gameAction({ type: "hit" }) : commit(hit(game), "deal")}>PEDIR CARTA</button>
            <button type="button" className="action-primary" disabled={!!onlineGame && !onlineGame.canAct} onClick={() => onlineGame ? table.gameAction({ type: "stand" }) : commit(stand(game), "turn")}>PARAR</button>
            <button type="button" onClick={() => onlineGame ? table.gameAction({ type: "double" }) : commit(doubleDown(game), "chip")} disabled={onlineGame ? !onlineGame.canAct || playerCards.length !== 2 || chips < bet : !canDouble(game)}>DOBRAR</button>
          </div>
        )}

        {phase === "settled" && (!onlineGame || table.isHost) && (
          <button type="button" className="action-primary next-hand" onClick={() => onlineGame ? table.gameAction({ type: "next_hand" }) : continueGame()}>
            PRÓXIMA MÃO →
          </button>
        )}

        {phase === "settled" && onlineGame && !table.isHost && (
          <p className="waiting-host">AGUARDANDO O ANFITRIÃO ABRIR A PRÓXIMA MÃO</p>
        )}

        {phase === "bankrupt" && (!onlineGame || table.isHost) && (
          <button type="button" className="action-primary next-hand" onClick={() => onlineGame ? table.backToLobby() : restart()}>
            {onlineGame ? "VOLTAR AO LOBBY" : "NOVA SESSÃO · 500 FICHAS"}
          </button>
        )}
      </section>}

      <footer className="engine-footer game-footer">
        <span>POV · SUA CADEIRA NÃO SE MOVE</span>
        <span>{online ? "BLACKJACK · MULTIPLAYER CIFRADO" : "BLACKJACK · 4 DECKS"}</span>
        <span>CHAT · REAÇÕES · OBJETOS 3D</span>
      </footer>

      <CasinoChatButton social={social} />
      <CasinoSocialHUD social={social} />

      {!choice && !startDismissed && (
        <TableStart
          game="blackjack"
          onChoose={(next) => {
            setChoice(next);
            setStartDismissed(false);
          }}
          onDismiss={() => setStartDismissed(true)}
        />
      )}

      {!choice && startDismissed && (
        <button type="button" className="table-start-restore" onClick={() => setStartDismissed(false)}>
          <span>MESA BLACKJACK</span>
          <strong>INICIAR PARTIDA →</strong>
        </button>
      )}

      <SessionLedger
        open={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        eyebrow={`BLACKJACK · MÃO ${round}`}
        title="PLACAR DA SESSÃO"
        entries={onlineGame
          ? onlineGame.players.map((player) => ({
              label: player.id === table.clientId ? "VOCÊ" : player.name.toUpperCase(),
              value: player.chips,
              meta: `${player.status.toUpperCase()} · APOSTA ${player.bet}`,
              highlight: player.id === table.clientId,
            }))
          : [
              { label: "VOCÊ", value: game.chips, meta: game.outcome ? `ÚLTIMO · ${game.outcome}` : "FICHAS DISPONÍVEIS", highlight: true },
              { label: "CRUPIÊ MAYA", value: "CASA", meta: `APOSTA ATUAL · ${game.player.bet || 0}` },
            ]}
        note={online ? "projeções privadas cifradas · host autoritativo" : "blackjack paga 3:2 · fichas sem valor monetário"}
      />
    </main>
  );
}
