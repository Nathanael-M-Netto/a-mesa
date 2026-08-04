"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Tudo que é preferência (som, jazz, tema) e o placar cabem atrás de uma
 * engrenagem só. O cabeçalho tinha seis botões lado a lado e estourava a
 * largura; o que fica de fora é o que se usa no meio da mão — o 2D/3D e o
 * debruçar, mesmo critério do FDP.
 */
export function OptionsMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="options-menu" ref={rootRef}>
      <button
        type="button"
        className={open ? "options-trigger is-open" : "options-trigger"}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Opções da mesa"
        title="Opções da mesa"
      >
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Zm0 5.2a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Z"
          />
          <path
            fill="currentColor"
            d="m20.3 13.2.1-1.2-.1-1.2 1.7-1.3-1.7-3-2 .7a7.6 7.6 0 0 0-2-1.2l-.3-2.1H8l-.3 2.1a7.6 7.6 0 0 0-2 1.2l-2-.7-1.7 3 1.7 1.3-.1 1.2.1 1.2L2 14.5l1.7 3 2-.7c.6.5 1.3.9 2 1.2l.3 2.1h4l.3-2.1c.7-.3 1.4-.7 2-1.2l2 .7 1.7-3-1.7-1.3Z"
            opacity="0.55"
          />
        </svg>
      </button>

      {open && (
        <div className="options-panel" role="menu">
          <p className="options-title">OPÇÕES DA MESA</p>
          {/* Cada filho é um botão que já sabe se virar; o clique fecha o
              menu depois de alternar, pra não deixar o painel aberto por cima
              da mesa. */}
          <div className="options-list" onClick={() => setOpen(false)}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
