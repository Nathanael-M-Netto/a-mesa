'use client';
import { useEffect, useRef, useState } from 'react';
import { GameState, Reaction } from '../lib/types';
import { GameScene3D } from '../lib/three/GameScene3D.js';
import { BidPanel } from './BidPanel';
import { RoundSummary } from './RoundSummary';
import { PlayerArea } from './PlayerArea';

export interface GameBoard3DProps {
  state: GameState;
  humanId: number;
  forbiddenBid: number | null;
  isMyTurn: boolean;
  onBid: (bid: number) => void;
  onCardPlay: (cardId: string) => void;
  onNextRound: () => void;
  onRestart: () => void;
  isMultiplayer?: boolean;
  /** Reações-relâmpago (online) — flutuam sobre o assento de quem mandou. */
  reactions?: Reaction[];
}

interface SeatPos { x: number; y: number; relIdx: number }

// A reação vive o mesmo tempo do 2D, pra os dois palcos baterem.
const REACTION_LIFETIME_MS = 2800;

export function GameBoard3D({
  state, humanId, forbiddenBid, isMyTurn,
  onBid, onCardPlay, onNextRound, onRestart, isMultiplayer, reactions,
}: GameBoard3DProps) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const sceneRef   = useRef<GameScene3D | null>(null);
  const [seatPositions, setSeatPositions] = useState<Map<number, SeatPos>>(new Map());

  // Relógio das bolhas de reação — só corre quando o modo online passa a lista.
  const hasReactions = !!reactions;
  const [reactionNow, setReactionNow] = useState(0);
  useEffect(() => {
    if (!hasReactions) return;
    const id = setInterval(() => setReactionNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [hasReactions]);

  // Última reação viva de cada jogador (mesmo critério do GameBoard 2D).
  const reactionsByPlayer = new Map<number, Reaction>();
  if (reactions && reactionNow > 0) {
    for (let i = reactions.length - 1; i >= 0; i--) {
      const r = reactions[i];
      if (reactionNow - r.ts >= REACTION_LIFETIME_MS) continue;
      if (r.playerId !== undefined && !reactionsByPlayer.has(r.playerId)) {
        reactionsByPlayer.set(r.playerId, r);
      }
    }
  }

  const { phase, players, round, maxRounds, winner, dealerPlayerId,
          currentBidderId, currentPlayerId, trickWinnerId, manilhaValue } = state;

  const canPlayCard = phase === 'playing' && isMyTurn;

  // ── Initialize Three.js scene once ────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current) return;
    const scene = new GameScene3D(canvasRef.current);
    scene.onCardClick = onCardPlay;
    sceneRef.current  = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Sync canPlayCard flag every render ─────────────────────────────────────
  useEffect(() => {
    if (sceneRef.current) sceneRef.current.canPlayCard = canPlayCard;
  });

  // ── Sync game state → 3D scene ─────────────────────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || phase === 'setup' || phase === 'game-end') return;
    scene.syncState(state, humanId);

    // Compute seat screen positions for React overlays
    const active = players.filter(p => !p.eliminated);
    setSeatPositions(scene.getSeatScreenPositions(active, humanId));
  }, [state, humanId, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Game-end screen ────────────────────────────────────────────────────────
  if (phase === 'game-end') {
    return (
      <div className="min-h-screen wood-bg flex items-center justify-center p-4">
        <div className="bg-ink/90 border-2 border-gold/45 rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl backdrop-blur-sm">
          <div className="font-display text-gold text-sm tracking-[6px] mb-4">FIM DE MESA</div>
          <h2 className="font-display font-black text-cream text-3xl mb-2">
            {winner?.id === humanId ? 'Você venceu!' : `${winner?.name} venceu!`}
          </h2>
          <p className="text-cream/55 text-sm mb-6 uppercase tracking-widest">
            Rodada {round} de {maxRounds}
          </p>
          <button onClick={onRestart}
            className="w-full btn-gold text-ink font-bold py-3 rounded-xl transition-all hover:brightness-110 hover:scale-105 active:scale-95 shadow-lg border border-gold/50">
            Jogar Novamente
          </button>
        </div>
      </div>
    );
  }

  const activePlayers = players.filter(p => !p.eliminated);
  const human = players.find(p => p.id === humanId);
  const biddedPlayers = activePlayers.filter(p => p.bid !== null);
  const totalBids     = biddedPlayers.reduce((s, p) => s + p.bid!, 0);
  const tentoDiff     = totalBids - round;
  const showTento     = biddedPlayers.length > 0;
  return (
    <div className="relative h-dvh overflow-hidden select-none">

      {/* ── Three.js canvas (full screen) ──────────────────────────────────── */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3 py-2
                      bg-gradient-to-b from-black/70 to-transparent pointer-events-none">
        <span className="font-display font-black text-gold text-xl tracking-widest
                         drop-shadow-[0_0_10px_rgba(201,165,90,0.42)]">FDP</span>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 bg-black/55 rounded-full px-2.5 py-1 border border-gold/30">
            <span className="text-cream/60 text-[10px]">Rodada</span>
            <span className="text-gold font-black text-xs">{round}</span>
            <span className="text-cream/45 text-[10px]">/{maxRounds}</span>
          </div>
          {showTento && (
            <div className={`rounded-full px-2.5 py-1 border text-[10px] font-bold ${
              tentoDiff > 0 ? 'bg-red-950/70 border-red-700/50 text-red-400'
              : tentoDiff < 0 ? 'bg-yellow-950/70 border-yellow-700/50 text-yellow-400'
              : 'bg-green-950/70 border-green-700/50 text-green-400'
            }`}>
              {tentoDiff > 0 ? `Sobra ${tentoDiff}` : tentoDiff < 0 ? `Falta ${Math.abs(tentoDiff)}` : 'Fechado!'}
            </div>
          )}
        </div>
        <span className="text-cream/55 text-[10px]">
          {phase === 'bidding' ? 'DECLARANDO' : (phase === 'playing' || phase === 'trick-end') ? 'JOGANDO' : ''}
        </span>
      </div>

      {/* ── Player badges (overlaid at each seat's screen position) ──────────── */}
      {activePlayers.map(player => {
        const pos = seatPositions.get(player.id);
        if (!pos) return null;
        // Da sua cadeira você não vê a sua própria plaquinha — ela só brigava
        // por espaço com a do vizinho. Seus tentos e vidas ficam na barra de
        // baixo, junto do leque.
        if (player.id === humanId) return null;
        const isHuman      = player.id === humanId;
        const isDealer     = player.id === dealerPlayerId;
        const isBidding    = phase === 'bidding' && player.id === currentBidderId;
        const isPlaying    = phase === 'playing' && player.id === currentPlayerId;
        const isWinner     = phase === 'trick-end' && player.id === trickWinnerId;

        const ringColor = isPlaying || isBidding
          ? 'ring-2 ring-gold/85'
          : isWinner ? 'ring-2 ring-green-400/80' : '';

        // Clamp so badges never leave the viewport
        const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const bx = Math.max(60, Math.min(vw - 60, pos.x));
        const by = Math.max(50, Math.min(vh - 20, pos.y - 8));

        return (
          <div
            key={player.id}
            className={`absolute z-10 -translate-x-1/2 -translate-y-full pointer-events-none
                        flex flex-col items-center gap-1`}
            style={{ left: bx, top: by }}
          >
            <div className={`bg-ink/75 border border-gold/35 rounded-xl px-2.5 py-1.5
                             backdrop-blur-sm flex flex-col items-center gap-1 ${ringColor}`}>
              {/* Name + dealer badge */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-100 font-semibold text-xs">{player.name}</span>
                {isDealer && (
                  <span className="bg-gold text-ink text-[8px] font-black px-1 py-px rounded-full">D</span>
                )}
                {player.eliminated && <span className="text-red-400 text-[10px] font-bold">✕</span>}
              </div>

              {/* Points dots */}
              <div className="flex gap-0.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className={`w-2 h-2 rounded-full border ${
                    i < player.points
                      ? 'bg-gold border-cream/70 shadow-[0_0_3px_rgba(201,165,90,0.55)]'
                      : 'bg-transparent border-cream/25'
                  }`} />
                ))}
              </div>

              {/* Bid / tricks */}
              {player.bid !== null && (
                <div className="flex items-center gap-1 bg-black/30 rounded-full px-2 py-0.5 border border-gold/25">
                  <span className="text-gold font-black text-[10px]">{player.bid}</span>
                  <span className="text-cream/45 text-[9px]">·</span>
                  <span className="text-green-400 font-black text-[10px]">{player.tricksWon}</span>
                </div>
              )}
              {isBidding && player.bid === null && (
                <span className="text-gold text-[9px] animate-pulse">Declarando...</span>
              )}
              {isHuman && !isPlaying && !isBidding && phase === 'playing' && (
                <span className="text-cream/55 text-[9px] animate-pulse">Aguardando...</span>
              )}
            </div>
          </div>
        );
      })}

      {/* ── Reações-relâmpago sobre cada assento (online) ───────────────────── */}
      {activePlayers.map(player => {
        const reaction = reactionsByPlayer.get(player.id);
        const pos = seatPositions.get(player.id);
        if (!reaction || !pos) return null;
        const rx = Math.max(60, Math.min((typeof window !== 'undefined' ? window.innerWidth : 400) - 60, pos.x));
        const ry = Math.max(50, Math.min((typeof window !== 'undefined' ? window.innerHeight : 800) - 20, pos.y - 8));
        return (
          <div
            key={`${player.id}-react`}
            className="absolute z-30 -translate-x-1/2 -translate-y-full pointer-events-none"
            style={{ left: rx, top: ry - 44 }}
          >
            <span key={reaction.id} className="player-reaction-shot inline-block whitespace-nowrap rounded-full border border-gold/50 bg-black/80 px-2 py-0.5 text-[10px] font-bold tracking-[1.5px] text-gold drop-shadow-lg" aria-hidden="true">
              {reaction.emoji}
            </span>
          </div>
        );
      })}

      {/* ── Bottom panel: human actions ────────────────────────────────────── */}
      <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none flex flex-col items-center gap-2 pb-4 px-4">

        {phase === 'bidding' && isMyTurn && (
          <div className="pointer-events-auto w-full flex justify-center">
            <BidPanel
              cardsInRound={round}
              forbiddenBid={forbiddenBid}
              onBid={onBid}
              tentoDiff={tentoDiff}
              bidsPlaced={biddedPlayers.length}
            />
          </div>
        )}

        {phase === 'bidding' && !isMyTurn && (
          <div className="bg-ink/70 backdrop-blur-sm rounded-xl px-4 py-2 border border-gold/30">
            <p className="text-cream/65 text-sm animate-pulse">Aguardando declarações...</p>
          </div>
        )}

        {phase === 'playing' && isMyTurn && (
          <div className="bg-ink/70 backdrop-blur-sm rounded-xl px-4 py-2 border border-gold/40">
            <p className="text-gold text-sm font-bold animate-pulse tracking-widest uppercase">
              ✦ Sua vez — clique em uma carta ✦
            </p>
          </div>
        )}

        {/* Manilha badge (shown during play/trick) */}
        {manilhaValue && (phase === 'playing' || phase === 'trick-end') && (
          <div className="bg-ink/75 backdrop-blur-sm rounded-xl px-3 py-1.5 border border-gold/40 flex items-center gap-2">
            <span className="text-cream/55 text-[10px] uppercase tracking-widest">Manilha</span>
            <span className="text-gold font-display font-black text-lg">{manilhaValue}</span>
          </div>
        )}

        {/* ── Sua mão, no leque da UI ─────────────────────────────────────────
            Antes as suas cartas ficavam deitadas no tampo 3D, longe e de lado.
            Da cadeira você segura a mão na sua frente — então ela vem pra cá,
            do mesmo jeito que no 2D e no Cassino. */}
        {human && !human.eliminated && human.hand.length > 0 && (
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 w-full">
            <div className="flex items-center gap-2.5 text-[11px]">
              <span className="text-cream/70 font-semibold tracking-wide">{human.name}</span>
              {human.id === dealerPlayerId && (
                <span className="bg-gold text-ink text-[8px] font-black px-1.5 py-px rounded-full">CARTEIA</span>
              )}
              <span className="flex gap-0.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className={`w-2 h-2 rounded-full border ${
                    i < human.points
                      ? 'bg-gold border-cream/70'
                      : 'bg-transparent border-cream/25'
                  }`} />
                ))}
              </span>
              {human.bid !== null && (
                <span className="text-cream/60">tentos {human.bid} · fez {human.tricksWon}</span>
              )}
            </div>
            <PlayerArea
              player={human}
              isDealer={human.id === dealerPlayerId}
              isCurrentBidder={phase === 'bidding' && human.id === currentBidderId}
              isCurrentPlayer={phase === 'playing' && human.id === currentPlayerId}
              isTrickWinner={phase === 'trick-end' && human.id === trickWinnerId}
              manilhaValue={manilhaValue}
              showCards={round > 1}
              onCardClick={phase === 'playing' && isMyTurn ? onCardPlay : undefined}
              handOnly
              hideable
            />
          </div>
        )}
      </div>

      {/* ── Round summary overlay ──────────────────────────────────────────── */}
      {phase === 'round-end' && (
        <RoundSummary state={state} humanId={humanId} onNext={onNextRound} isMultiplayer={isMultiplayer} />
      )}
    </div>
  );
}
