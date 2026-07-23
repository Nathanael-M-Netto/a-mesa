'use client';

import { useState, useSyncExternalStore } from 'react';
import {
  TABLE_VIEW_PREFERENCE_KEY,
  readViewPreference,
  writeViewPreference,
} from '@a-mesa/tabletop-core/preferences';
import { GameBoard, type GameBoardProps } from './GameBoard';
import { GameBoard3D } from './GameBoard3D';

type ViewMode = '2d' | '3d';
const noopSubscribe = () => () => {};

function clientPreference(): ViewMode {
  return readViewPreference({ key: TABLE_VIEW_PREFERENCE_KEY });
}

const serverPreference = (): ViewMode => '3d';

/** O estado da partida não muda ao trocar de palco; apenas a projeção visual. */
export function GameSurface(props: GameBoardProps) {
  const preferred = useSyncExternalStore(noopSubscribe, clientPreference, serverPreference);
  const [chosen, setChosen] = useState<ViewMode | null>(null);
  const mode = chosen ?? preferred;

  const choose = (next: ViewMode) => {
    setChosen(next);
    try {
      writeViewPreference(next, { key: TABLE_VIEW_PREFERENCE_KEY });
    } catch { /* preferência é melhor esforço */ }
  };

  return (
    <div className="relative min-h-dvh">
      {mode === '3d' ? <GameBoard3D {...props} /> : <GameBoard {...props} />}
      <div className="fixed top-3 right-3 z-[90] flex overflow-hidden rounded-lg border border-gold/40 bg-ink/90 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => choose('2d')}
          aria-pressed={mode === '2d'}
          className={`h-9 px-3 text-[9px] font-black tracking-[0.13em] ${mode === '2d' ? 'bg-gold text-ink' : 'text-cream/70'}`}
        >
          ◫ 2D
        </button>
        <button
          type="button"
          onClick={() => choose('3d')}
          aria-pressed={mode === '3d'}
          className={`h-9 px-3 text-[9px] font-black tracking-[0.13em] ${mode === '3d' ? 'bg-gold text-ink' : 'text-cream/70'}`}
        >
          ◈ 3D
        </button>
      </div>
    </div>
  );
}
