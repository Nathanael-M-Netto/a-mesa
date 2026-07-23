'use client';
import { useEffect, useRef, useState } from 'react';
import { Reaction } from '../lib/types';

// Reações-relâmpago (portado do Sem Perdão): um toque e o emoji flutua sobre
// o pod do jogador na tela de todo mundo. Efêmero — nada entra no estado.
const REACTION_EMOJIS = [
  { emoji: '💀', label: 'Morri' },
  { emoji: '🤣', label: 'Rindo muito' },
  { emoji: '🤡', label: 'Palhaço' },
  { emoji: '🗿', label: 'Chad de pedra' },
  { emoji: '👀', label: 'De olho' },
  { emoji: '🔥', label: 'Pegou fogo' },
  { emoji: '🤨', label: 'Suspeito' },
  { emoji: '🍿', label: 'Só assistindo' },
  { emoji: '🧢', label: 'É mentira' },
  { emoji: '😭', label: 'Chorando' },
  { emoji: '🤌', label: 'Cinema' },
  { emoji: '👏', label: 'Palmas' },
] as const;

const OWN_REACTION_LIFETIME_MS = 2800;

export function ReactionBar({
  onReact,
  reactions,
  myPlayerId,
}: {
  onReact: (emoji: string) => void;
  reactions: Reaction[];
  myPlayerId: number | null;
}) {
  const lastRef = useRef(Number.NEGATIVE_INFINITY);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(0);

  // Relógio só pra expirar a bolha da própria reação.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const fire = (emoji: string, clickedAt: number) => {
    if (clickedAt - lastRef.current < 400) return;
    lastRef.current = clickedAt;
    onReact(emoji);
    setExpanded(false);
  };

  // Eco local: a última reação minha flutua sobre o botão.
  const mine = now > 0
    ? [...reactions].reverse().find(
        (r) => r.playerId === myPlayerId && now - r.ts < OWN_REACTION_LIFETIME_MS
      )
    : undefined;

  return (
    <div className="relative">
      {expanded && (
        <div className="absolute bottom-full left-0 mb-2 grid grid-cols-4 gap-1 rounded-2xl border border-gold/30 bg-black/85 p-2 shadow-2xl backdrop-blur-md">
          {REACTION_EMOJIS.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              onClick={(event) => fire(emoji, event.timeStamp)}
              className="text-xl leading-none w-9 h-9 rounded-lg hover:bg-white/10 active:scale-125 transition-all"
              title={label}
              aria-label={label}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {mine && (
        <span
          key={mine.id}
          className="player-reaction-shot absolute -top-8 left-1 z-50 text-3xl drop-shadow-lg pointer-events-none"
          aria-hidden="true"
        >
          {mine.emoji}
        </span>
      )}

      <button
        onClick={() => setExpanded((v) => !v)}
        className={`w-11 h-11 rounded-full border bg-black/50 active:scale-95 flex items-center justify-center shadow-xl transition-all text-base ${
          expanded ? 'border-gold text-gold' : 'border-gold/40 text-gold hover:border-gold'
        }`}
        title="Mandar reação"
        aria-label="Mandar reação"
      >
        😀
      </button>
    </div>
  );
}
