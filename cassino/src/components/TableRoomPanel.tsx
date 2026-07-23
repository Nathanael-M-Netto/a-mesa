"use client";

import { useState } from "react";
import type { TableRoomSnapshot } from "@/lib/table-room/logic";
import { canStart, MAX_SEATS } from "@/lib/table-room/logic";
import type { TableConnection } from "@/lib/table-room/useTableRoom";

const CONNECTION_LABEL: Record<TableConnection, string> = {
  idle: "fora da mesa",
  connecting: "conectando…",
  connected: "na mesa",
  reconnecting: "reconectando…",
  failed: "sem conexão",
};

/** Lobby da mesa online: quem sentou, quem está pronto e o convite. */
export function TableRoomPanel({
  room,
  connection,
  error,
  isHost,
  clientId,
  onReady,
  onBotFill,
  onStart,
  onLeave,
}: {
  room: TableRoomSnapshot | null;
  connection: TableConnection;
  error: string | null;
  isHost: boolean;
  clientId: string;
  onReady: (ready: boolean) => void;
  onBotFill: (fill: boolean) => void;
  onStart: () => void;
  onLeave: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!room) {
    return (
      <div className="table-start-scrim">
        <section className="table-room" aria-live="polite">
          <p className="table-room-status">
            <i data-state={connection} /> {CONNECTION_LABEL[connection]}
          </p>
          {error ? (
            <p className="table-room-error">{error}</p>
          ) : (
            <p className="table-room-wait">Procurando a mesa…</p>
          )}
          <button type="button" className="table-start-back" onClick={onLeave}>
            ← cancelar
          </button>
        </section>
      </div>
    );
  }

  const me = room.seats.find((seat) => seat.id === clientId);
  const ready = canStart(room);
  const copy = () => {
    navigator.clipboard?.writeText(room.code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => {},
    );
  };
  const invite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", room.code);
    const share = {
      title: `Mesa ${room.game === "blackjack" ? "Blackjack" : "Poker"}`,
      text: `Entra na minha mesa do Cassino com o código ${room.code}.`,
      url: url.toString(),
    };
    try {
      if (navigator.share) await navigator.share(share);
      else await navigator.clipboard.writeText(share.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* compartilhamento cancelado */ }
  };

  return (
    <div className="table-start-scrim">
      <section className="table-room" aria-labelledby="room-title">
        <p className="table-room-status">
          <i data-state={connection} /> {CONNECTION_LABEL[connection]}
        </p>

        <h2 id="room-title">MESA {room.game === "blackjack" ? "BLACKJACK" : "POKER"}</h2>

        <button type="button" className="table-room-code" onClick={copy} title="Copiar código">
          {room.code}
          <small>{copied ? "copiado!" : "toque pra copiar e mandar no grupo"}</small>
        </button>
        <button type="button" className="table-room-invite" onClick={invite}>
          {copied ? "CONVITE COPIADO ✓" : "CONVIDAR JOGADORES ↗"}
        </button>

        <ul className="table-room-seats">
          {room.seats.map((seat) => (
            <li
              key={seat.id}
              data-offline={!seat.connected || undefined}
              data-me={seat.id === clientId || undefined}
            >
              <i data-ready={seat.ready || undefined} />
              <strong>{seat.name}</strong>
              {seat.id === room.hostId && <em title="Anfitrião">♛</em>}
              <b>{seat.chips}</b>
              <small>{!seat.connected ? "fora" : seat.ready ? "pronto" : "aguardando"}</small>
            </li>
          ))}
          {room.seats.length < MAX_SEATS && (
            <li className="table-room-empty">
              {room.fillWithBots
                ? "lugares vazios entram como bots"
                : `${MAX_SEATS - room.seats.length} lugares livres`}
            </li>
          )}
        </ul>

        {isHost && (
          <label className="table-room-bots">
            <input
              type="checkbox"
              checked={room.fillWithBots}
              onChange={(event) => onBotFill(event.target.checked)}
            />
            <span>completar a mesa com bots</span>
          </label>
        )}

        <div className="table-room-actions">
          {me && (
            <button
              type="button"
              className="table-room-ready"
              data-ready={me.ready || undefined}
              onClick={() => onReady(!me.ready)}
            >
              {me.ready ? "PRONTO ✓" : "MARCAR PRONTO"}
            </button>
          )}
          {isHost && (
            <button
              type="button"
              className="table-start-primary"
              disabled={!ready}
              onClick={onStart}
              title={ready ? undefined : "todo mundo conectado precisa marcar pronto"}
            >
              <strong>DISTRIBUIR</strong>
            </button>
          )}
          {!isHost && <p className="table-room-wait">o anfitrião começa a mão</p>}
        </div>

        <button type="button" className="table-start-back" onClick={onLeave}>
          ← sair da mesa
        </button>
      </section>
    </div>
  );
}
