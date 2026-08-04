'use client';
import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import {
  TABLE_VIEW_PREFERENCE_KEY,
  readViewPreference,
  writeViewPreference,
} from '@a-mesa/tabletop-core/preferences';
import { useGame } from '../hooks/useGame';
import { maxRoundsFor } from '../lib/game';
import { GameSurface } from '../components/GameSurface';
import { FdpLobby3D } from '../components/FdpLobby3D';
import { HubReturnLink } from '../components/HubReturnLink';

type ViewMode = '2d' | '3d';
const noopSubscribe = () => () => {};
const serverPreference = (): ViewMode => '3d';

function clientPreference(): ViewMode {
  return readViewPreference({ key: TABLE_VIEW_PREFERENCE_KEY });
}

function JoinByCode() {
  const [code, setCode] = useState('');
  const router = useRouter();

  const handleJoin = () => {
    const normalized = code.trim().toUpperCase();
    if (normalized.length === 5) router.push(`/sala/${normalized}`);
  };

  return (
    <div className="flex gap-2">
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
        onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
        placeholder="Código da sala"
        maxLength={5}
        className="flex-1 h-13 bg-white/[0.04] border border-gold/30 text-cream rounded-xl px-4 outline-none focus:border-gold/70 transition-colors placeholder-cream/25 text-center tracking-[0.25em] font-bold uppercase text-sm"
      />
      <button
        onClick={handleJoin}
        disabled={code.trim().length !== 5}
        className="h-13 px-5 rounded-xl border border-gold/45 text-cream font-semibold text-[15px] transition-all hover:bg-white/[0.04] active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
      >
        Entrar
      </button>
    </div>
  );
}

type Screen = 'home' | 'playing';

export default function Home() {
  const [screen, setScreen] = useState<Screen>('home');
  const [playerCount, setPlayerCount] = useState(4);
  const [roundLimit, setRoundLimit] = useState<number | null>(null);
  const preferredView = useSyncExternalStore(noopSubscribe, clientPreference, serverPreference);
  const [chosenView, setChosenView] = useState<ViewMode | null>(null);
  const router = useRouter();
  const viewMode = chosenView ?? preferredView;

  const { state, startGame, placeBid, playCard, nextRound, restart, forbiddenBid, isMyTurn, humanId } =
    useGame();

  // The deck caps how long a match can run; offer only what actually fits.
  const deckLimit = maxRoundsFor(playerCount);
  const roundOptions = [3, 5, 8, 10].filter((n) => n < deckLimit);
  const effectiveLimit = roundLimit && roundLimit < deckLimit ? roundLimit : deckLimit;

  const handleStartSolo = () => {
    startGame(playerCount, 1, effectiveLimit);
    setScreen('playing');
  };

  const handleRestart = () => {
    restart();
    setScreen('home');
  };

  const chooseView = (next: ViewMode) => {
    setChosenView(next);
    try {
      writeViewPreference(next, { key: TABLE_VIEW_PREFERENCE_KEY });
    } catch {
      // A preferência visual é melhor esforço; o jogo continua funcional.
    }
  };

  if (screen === 'playing' && state.phase !== 'setup') {
    return (
      <GameSurface
        state={state}
        humanId={humanId}
        forbiddenBid={forbiddenBid}
        isMyTurn={isMyTurn}
        onBid={placeBid}
        onCardPlay={playCard}
        onNextRound={nextRound}
        onRestart={handleRestart}
      />
    );
  }

  return (
    <div className={`fdp-lobby-shell ${viewMode === '3d' ? 'is-3d' : 'is-2d lobby-bg'}`}>
      {viewMode === '3d' && <FdpLobby3D />}

      {/* Quem veio do salão precisa de saída — o Cassino já tinha essa migalha
          e o FDP não, então dava beco sem volta. */}
      <div className="absolute top-3 left-4 z-30">
        <HubReturnLink />
      </div>

      <main className="fdp-lobby-content">
        <div className="fdp-lobby-title">
          <div className="flex gap-3.5 text-gold text-[15px] tracking-[6px]">♣ ♥ ♠ ♦</div>
          <h1 className="font-display text-cream text-8xl leading-none tracking-wide mt-4">FDP</h1>
          <p className="font-display italic text-gold text-lg mt-1.5">
            o clássico jogo de cartas brasileiro
          </p>
          <div className="h-px w-16 my-6 bg-gradient-to-r from-transparent via-gold to-transparent" />
        </div>

        <div className="fdp-lobby-panel flex flex-col gap-3.5 w-full max-w-sm">
        {/* Solo panel */}
        <div className="bg-ink/84 border border-gold/45 rounded-2xl px-5 py-[18px] flex flex-col gap-3 shadow-2xl backdrop-blur-md">
          <div className="flex justify-between items-baseline">
            <span className="text-cream font-semibold">Jogar solo</span>
            <span className="text-cream/55 text-[12.5px]">
              você vs {playerCount - 1} bot{playerCount > 2 ? 's' : ''}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {[2, 3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => setPlayerCount(n)}
                className={[
                  'w-full aspect-square rounded-[10px] text-[15px] transition-all',
                  playerCount === n
                    ? 'bg-gold text-ink font-bold'
                    : 'border border-gold/30 text-cream/60 hover:border-gold/60 hover:text-cream',
                ].join(' ')}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <div className="flex justify-between items-baseline">
              <span className="text-cream/55 text-[11px] tracking-[2px]">RODADAS</span>
              <span className="text-cream/45 text-[12px]">
                {effectiveLimit} rodada{effectiveLimit > 1 ? 's' : ''}
              </span>
            </div>
            <div className="flex gap-2 justify-center flex-wrap">
              {roundOptions.map((n) => (
                <button
                  key={n}
                  onClick={() => setRoundLimit(n)}
                  className={[
                    'h-9 px-3.5 rounded-[10px] text-[13.5px] transition-all',
                    roundLimit === n
                      ? 'bg-gold text-ink font-bold'
                      : 'border border-gold/30 text-cream/60 hover:border-gold/60 hover:text-cream',
                  ].join(' ')}
                >
                  {n}
                </button>
              ))}
              <button
                onClick={() => setRoundLimit(null)}
                className={[
                  'h-9 px-3.5 rounded-[10px] text-[13.5px] transition-all',
                  roundLimit === null
                    ? 'bg-gold text-ink font-bold'
                    : 'border border-gold/30 text-cream/60 hover:border-gold/60 hover:text-cream',
                ].join(' ')}
              >
                Tudo ({deckLimit})
              </button>
            </div>
          </div>

          <button
            onClick={handleStartSolo}
            className="btn-gold h-13 rounded-xl font-bold text-base transition-all hover:brightness-110 active:scale-95"
          >
            Iniciar partida
          </button>
        </div>

        {/* Online */}
        <button
          onClick={() => router.push('/criar')}
          className="h-13 rounded-xl border border-gold/45 text-cream font-semibold text-[15px] transition-all hover:bg-white/[0.04] active:scale-95"
        >
          Criar sala online
        </button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-gold/20" />
          <span className="text-cream/30 text-xs tracking-widest uppercase">ou</span>
          <div className="flex-1 h-px bg-gold/20" />
        </div>

        <JoinByCode />

        <p className="text-center text-cream/45 text-xs leading-normal mt-2">
          Declare seus tentos. Erre e perca uma vida.
          <br />
          Cinco vidas. Último de pé leva.
        </p>
      </div>
      </main>

      <div className="fixed top-3 right-3 z-[90] flex overflow-hidden rounded-lg border border-gold/50 bg-ink/90 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => chooseView('2d')}
          aria-pressed={viewMode === '2d'}
          className={`h-9 px-3 text-[9px] font-black tracking-[0.13em] ${viewMode === '2d' ? 'bg-gold text-ink' : 'text-cream/70'}`}
        >
          ◫ 2D
        </button>
        <button
          type="button"
          onClick={() => chooseView('3d')}
          aria-pressed={viewMode === '3d'}
          className={`h-9 px-3 text-[9px] font-black tracking-[0.13em] ${viewMode === '3d' ? 'bg-gold text-ink' : 'text-cream/70'}`}
        >
          ◈ 3D
        </button>
      </div>

      {viewMode === '3d' && (
        <p className="fdp-lobby-look-hint" aria-hidden="true">
          Arraste a cena para olhar
        </p>
      )}
    </div>
  );
}
