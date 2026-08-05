'use client';
import { useEffect, useRef, useState } from 'react';
import { Reaction } from '../lib/types';

// Reações-relâmpago (portado do Sem Perdão): um toque e o selo flutua sobre o
// pod do jogador na tela de todo mundo. Efêmero — nada entra no estado.
//
// São palavras, não emoji: a direção da casa é tipográfica, e a mesa de bar
// pede gíria de boteco, não carinha amarela. O campo continua se chamando
// `emoji` porque é o que viaja no canal — trocar o nome quebraria clientes
// antigos no meio de uma partida.
const REACTION_EMOJIS = [
  { emoji: 'MORRI', label: 'Morri' },
  { emoji: 'CHOREI', label: 'Rindo muito' },
  { emoji: 'PALHAÇO', label: 'Palhaço' },
  { emoji: 'PEDRA', label: 'Impassível' },
  { emoji: 'DE OLHO', label: 'De olho' },
  { emoji: 'PEGOU FOGO', label: 'Pegou fogo' },
  { emoji: 'SUSPEITO', label: 'Suspeito' },
  { emoji: 'SÓ ASSISTINDO', label: 'Só assistindo' },
  { emoji: 'MENTIRA', label: 'É mentira' },
  { emoji: 'CHORANDO', label: 'Chorando' },
  { emoji: 'CINEMA', label: 'Cinema' },
  { emoji: 'PALMAS', label: 'Palmas' },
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
        <div className="absolute bottom-full left-0 mb-2 grid grid-cols-2 gap-1 rounded-2xl border border-gold/30 bg-black/85 p-2 shadow-2xl backdrop-blur-md w-56">
          {REACTION_EMOJIS.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              onClick={(event) => fire(emoji, event.timeStamp)}
              className="px-2 py-1.5 rounded-lg text-[10px] font-bold tracking-[1.5px] text-cream/75
                         hover:bg-white/10 hover:text-gold active:scale-95 transition-all"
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
          className="player-reaction-shot absolute -top-8 left-1 z-50 whitespace-nowrap rounded-full
                     border border-gold/50 bg-black/80 px-2 py-0.5 text-[10px] font-bold tracking-[1.5px]
                     text-gold drop-shadow-lg pointer-events-none"
          aria-hidden="true"
        >
          {mine.emoji}
        </span>
      )}

      <button
        onClick={() => setExpanded((v) => !v)}
        className={`w-11 h-11 rounded-full border bg-black/50 active:scale-95 flex items-center justify-center shadow-xl transition-all text-[9px] font-bold tracking-[1px] ${
          expanded ? 'border-gold text-gold' : 'border-gold/40 text-gold hover:border-gold'
        }`}
        title="Mandar reação"
        aria-label="Mandar reação"
      >
        FALA
      </button>
    </div>
  );
}
