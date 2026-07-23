"use client";

import { useEffect } from "react";

export interface SessionLedgerEntry {
  label: string;
  value: string | number;
  meta: string;
  highlight?: boolean;
}

interface SessionLedgerProps {
  open: boolean;
  title: string;
  eyebrow: string;
  entries: SessionLedgerEntry[];
  note: string;
  onClose: () => void;
}

export function SessionLedger({
  open,
  title,
  eyebrow,
  entries,
  note,
  onClose,
}: SessionLedgerProps) {
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, open]);

  if (!open) return null;
  return (
    <div
      className="ledger-scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="session-ledger" role="dialog" aria-modal="true" aria-labelledby="ledger-title">
        <header>
          <div>
            <span>{eyebrow}</span>
            <h2 id="ledger-title">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar placar">×</button>
        </header>
        <ol>
          {entries.map((entry, index) => (
            <li key={`${entry.label}-${index}`} className={entry.highlight ? "is-highlight" : ""}>
              <i>{String(index + 1).padStart(2, "0")}</i>
              <span><small>{entry.meta}</small><strong>{entry.label}</strong></span>
              <b>{entry.value}</b>
            </li>
          ))}
        </ol>
        <footer>{note}</footer>
      </section>
    </div>
  );
}
