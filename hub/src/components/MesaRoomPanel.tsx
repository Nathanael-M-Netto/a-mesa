"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { GAMES_BY_ID } from "@/lib/games";
import type { MesaRoomSnapshot } from "@/lib/mesa/room/logic";
import type {
  MesaConnection,
  MesaIdentity,
  MesaReaction,
} from "@/lib/mesa/room/useMesaRoom";

const CONNECTION_LABEL: Record<MesaConnection, string> = {
  idle: "fora da sala",
  connecting: "conectando…",
  connected: "na sala",
  reconnecting: "reconectando…",
  failed: "sem conexão",
};

function launchUrl(
  playUrl: string,
  room: MesaRoomSnapshot,
  identity: MesaIdentity,
  isHost: boolean
): string {
  const base = typeof window === "undefined" ? "http://localhost" : window.location.origin;
  const url = new URL(playUrl, base);
  url.searchParams.set("mesaRoom", room.code);
  url.searchParams.set("mesaName", identity.name);
  url.searchParams.set("mesaLook", identity.appearanceId);
  url.searchParams.set("mesaIntent", isHost ? "create" : "join");
  return url.toString();
}

export function MesaRoomPanel({
  room,
  connection,
  error,
  isHost,
  clientId,
  identity,
  reactions,
  onReady,
  onLaunch,
  onEndSession,
  onLeave,
}: {
  room: MesaRoomSnapshot | null;
  connection: MesaConnection;
  error: string | null;
  isHost: boolean;
  clientId: string;
  identity: MesaIdentity;
  reactions: MesaReaction[];
  onReady: (ready: boolean) => void;
  onLaunch: () => void;
  onEndSession: () => void;
  onLeave: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(0);

  const selectedGame = room?.selectedGameId
    ? GAMES_BY_ID.get(room.selectedGameId) ?? null
    : null;
  const sessionGame = room?.gameSession
    ? GAMES_BY_ID.get(room.gameSession.gameId) ?? null
    : null;

  // Relógio só pra expirar reações na faixa do topo.
  useEffect(() => {
    if (!reactions.length) return;
    const id = setInterval(() => setNow(Date.now()), 300);
    return () => clearInterval(id);
  }, [reactions.length]);

  if (!room) {
    return (
      <aside className="room-panel" aria-live="polite">
        <p className="room-connection">
          <i data-state={connection} /> {CONNECTION_LABEL[connection]}
        </p>
        {error && <p className="room-error">{error}</p>}
        {!error && <p className="room-waiting">Procurando a sala…</p>}
        <button type="button" className="room-leave" onClick={onLeave}>
          cancelar
        </button>
      </aside>
    );
  }

  const me = room.players.find((p) => p.id === clientId);
  const everyoneReady =
    room.players.length > 1 &&
    room.players.every((p) => p.ready || !p.connected);
  const liveReactions = reactions.filter((r) => now > 0 && now - r.ts < 2800);
  const copyCode = () => {
    navigator.clipboard?.writeText(room.code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => {}
    );
  };

  const accent = (selectedGame ?? sessionGame)?.presentation.acento ?? "#c9a55a";

  return (
    <aside
      className="room-panel"
      style={{ "--room-accent": accent } as CSSProperties}
      aria-label={`Sala ${room.code}`}
    >
      <header className="room-head">
        <div>
          <span className="room-kicker">
            sala d&apos;a mesa · <i data-state={connection} />{" "}
            {CONNECTION_LABEL[connection]}
          </span>
          <button
            type="button"
            className="room-code"
            onClick={copyCode}
            title="Copiar código"
          >
            {room.code} <small>{copied ? "copiado!" : "copiar"}</small>
          </button>
        </div>
        <button type="button" className="room-leave" onClick={onLeave}>
          sair
        </button>
      </header>

      {liveReactions.length > 0 && (
        <div className="room-reactions-live" aria-hidden="true">
          {liveReactions.map((r) => (
            <span key={r.id}>
              {r.emoji} <small>{r.name}</small>
            </span>
          ))}
        </div>
      )}

      <ul className="room-roster">
        {room.players.map((player) => (
          <li
            key={player.id}
            data-offline={!player.connected || undefined}
            data-me={player.id === clientId || undefined}
          >
            <i data-ready={player.ready || undefined} />
            <strong>{player.name}</strong>
            {player.id === room.hostId && <em title="Anfitrião">♛</em>}
            <small>
              {!player.connected ? "fora" : player.ready ? "pronto" : "pensando"}
            </small>
          </li>
        ))}
      </ul>

      <div className="room-table-chip">
        {sessionGame ? (
          <>
            <span>mesa chamada</span>
            <strong>{sessionGame.nome}</strong>
          </>
        ) : selectedGame ? (
          <>
            <span>{isHost ? "você apontou" : "o anfitrião aponta"}</span>
            <strong>{selectedGame.nome}</strong>
          </>
        ) : (
          <>
            <span>nenhuma mesa apontada</span>
            <strong>{isHost ? "clique numa mesa do salão" : "aguardando o anfitrião"}</strong>
          </>
        )}
      </div>

      <div className="room-actions">
        {sessionGame?.playUrl ? (
          <>
            <a
              className="room-open-game"
              href={launchUrl(`/jogos/${sessionGame.id}`, room, identity, isHost)}
              target="_blank"
              rel="noreferrer"
            >
              ABRIR {sessionGame.nome.toUpperCase()} →
            </a>
            {isHost && (
              <button type="button" className="room-secondary" onClick={onEndSession}>
                voltar ao salão
              </button>
            )}
          </>
        ) : (
          <>
            {me && (
              <button
                type="button"
                className="room-ready"
                data-ready={me.ready || undefined}
                onClick={() => onReady(!me.ready)}
              >
                {me.ready ? "PRONTO ✓" : "MARCAR PRONTO"}
              </button>
            )}
            {isHost && (
              <button
                type="button"
                className="room-launch"
                disabled={!selectedGame?.playUrl}
                title={everyoneReady ? undefined : "dá pra chamar mesmo sem todos prontos"}
                onClick={onLaunch}
              >
                CHAMAR PRA MESA{everyoneReady ? " ✓" : ""}
              </button>
            )}
          </>
        )}
      </div>

      {/* Conversa e reações vivem no chat do canto direito (MesaChatDock). */}
    </aside>
  );
}
