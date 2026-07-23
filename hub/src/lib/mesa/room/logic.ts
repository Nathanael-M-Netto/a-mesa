// Núcleo puro da sala d'A Mesa — sem React, sem Supabase, testável por
// simulação (convenção da família: compilar com tsc e rodar em node).
//
// Sintetiza o melhor dos jogos da casa:
// - host autoritativo com sucessão por ordem de chegada (Sem Perdão / FDP);
// - snapshots versionados que broadcast atrasado não regride (La Corte);
// - guard de chat do lado do host, não do cliente (La Corte).
//
// A sala do salão não guarda segredo nenhum (nada de mãos ou baralhos), então
// o snapshot é público por inteiro — a redação anti-trapaça continua sendo
// responsabilidade de cada jogo, dentro do jogo.

import type { MesaGameSession, MesaRoom } from "../game-contract";

export interface MesaSeat {
  /** clientId estável do navegador (localStorage) — sobrevive a reloads. */
  id: string;
  name: string;
  appearanceId: string;
  connected: boolean;
  ready: boolean;
  /** Ordem de chegada — decide a sucessão de host. */
  joinedAt: number;
}

/** Snapshot completo que trafega no canal. Versão cresce a cada mutação. */
export interface MesaRoomSnapshot extends Omit<MesaRoom, "players"> {
  players: MesaSeat[];
  version: number;
  chat: MesaChatMessage[];
}

export interface MesaChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  ts: number;
}

export const ROOM_MAX_PLAYERS = 16;
export const CHAT_HISTORY_LIMIT = 50;
export const CHAT_MAX_LENGTH = 200;
export const CHAT_RATE_LIMIT = 5;
export const CHAT_RATE_WINDOW_MS = 8_000;
export const CHAT_COOLDOWN_MS = 15_000;

// Alfabeto sem O/0, I/1 — código pra ditar em voz alta no escritório.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 4, random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function createRoomSnapshot(
  code: string,
  host: { id: string; name: string; appearanceId: string },
  now = Date.now()
): MesaRoomSnapshot {
  return {
    code,
    hostId: host.id,
    status: "lobby",
    selectedGameId: null,
    gameOptions: {},
    gameSession: null,
    version: 1,
    chat: [],
    players: [
      {
        id: host.id,
        name: host.name,
        appearanceId: host.appearanceId,
        connected: true,
        ready: true,
        joinedAt: now,
      },
    ],
  };
}

function bump(room: MesaRoomSnapshot, patch: Partial<MesaRoomSnapshot>): MesaRoomSnapshot {
  return { ...room, ...patch, version: room.version + 1 };
}

/**
 * Broadcast atrasado nunca regride o estado: aceita só snapshot da mesma sala
 * com versão igual ou mais nova (padrão do game-sync do La Corte).
 */
export function shouldAcceptSnapshot(
  current: MesaRoomSnapshot | null,
  incoming: MesaRoomSnapshot | null | undefined,
  expectedCode: string
): incoming is MesaRoomSnapshot {
  if (!incoming || incoming.code !== expectedCode) return false;
  if (!current) return true;
  return incoming.version >= current.version;
}

/** Entrada (ou retorno) de um jogador. Idempotente por clientId. */
export function applyJoin(
  room: MesaRoomSnapshot,
  joiner: { id: string; name: string; appearanceId: string },
  now = Date.now()
): MesaRoomSnapshot {
  const seat = room.players.find((p) => p.id === joiner.id);
  if (seat) {
    return bump(room, {
      players: room.players.map((p) =>
        p.id === joiner.id
          ? { ...p, connected: true, name: joiner.name, appearanceId: joiner.appearanceId }
          : p
      ),
    });
  }
  if (room.players.length >= ROOM_MAX_PLAYERS) return room;
  // Senta já como conectado: o `hello` é prova de vida, e o evento de
  // presença pode ter chegado antes da cadeira existir.
  return bump(room, {
    players: [
      ...room.players,
      { ...joiner, connected: true, ready: false, joinedAt: now },
    ].sort((a, b) => a.joinedAt - b.joinedAt),
  });
}

/** Queda de conexão: preserva a cadeira, só marca offline. */
export function applyConnected(
  room: MesaRoomSnapshot,
  playerId: string,
  connected: boolean
): MesaRoomSnapshot {
  const seat = room.players.find((p) => p.id === playerId);
  if (!seat || seat.connected === connected) return room;
  return bump(room, {
    players: room.players.map((p) => (p.id === playerId ? { ...p, connected } : p)),
  });
}

/** Saída voluntária: libera a cadeira. */
export function applyLeave(room: MesaRoomSnapshot, playerId: string): MesaRoomSnapshot {
  if (!room.players.some((p) => p.id === playerId)) return room;
  return bump(room, { players: room.players.filter((p) => p.id !== playerId) });
}

export function applyReady(
  room: MesaRoomSnapshot,
  playerId: string,
  ready: boolean
): MesaRoomSnapshot {
  const seat = room.players.find((p) => p.id === playerId);
  if (!seat || seat.ready === ready) return room;
  return bump(room, {
    players: room.players.map((p) => (p.id === playerId ? { ...p, ready } : p)),
  });
}

/** Host aponta a mesa. Trocar de mesa derruba os prontos (menos o host). */
export function applySelectGame(
  room: MesaRoomSnapshot,
  gameId: string | null
): MesaRoomSnapshot {
  if (room.selectedGameId === gameId) return room;
  return bump(room, {
    selectedGameId: gameId,
    players: room.players.map((p) =>
      p.id === room.hostId ? p : { ...p, ready: false }
    ),
  });
}

/** Host chama a firma pra mesa: abre uma sessão de jogo. */
export function applyLaunch(
  room: MesaRoomSnapshot,
  sessionId: string,
  now = Date.now()
): MesaRoomSnapshot {
  if (!room.selectedGameId) return room;
  const session: MesaGameSession = {
    id: sessionId,
    gameId: room.selectedGameId,
    startedAt: now,
  };
  return bump(room, { status: "playing", gameSession: session });
}

/** De volta ao salão: encerra a sessão e zera os prontos dos convidados. */
export function applyEndSession(room: MesaRoomSnapshot): MesaRoomSnapshot {
  if (!room.gameSession && room.status === "lobby") return room;
  return bump(room, {
    status: "lobby",
    gameSession: null,
    players: room.players.map((p) =>
      p.id === room.hostId ? p : { ...p, ready: false }
    ),
  });
}

/**
 * Sucessão de host: entre os presentes, assume quem chegou primeiro.
 * Devolve o snapshot promovido se `selfId` for o sucessor; senão null.
 */
export function promoteSelf(
  room: MesaRoomSnapshot,
  selfId: string,
  presentIds: ReadonlySet<string>
): MesaRoomSnapshot | null {
  if (presentIds.has(room.hostId)) return null;
  const present = room.players.filter((p) => presentIds.has(p.id));
  if (!present.length) return null;
  const successor = present.reduce((a, b) => (a.joinedAt <= b.joinedAt ? a : b));
  if (successor.id !== selfId) return null;
  return bump(room, {
    hostId: selfId,
    players: room.players.map((p) =>
      p.id === room.hostId ? { ...p, connected: false } : p
    ),
  });
}

// ── Chat (guard do lado do host — porte do La Corte) ────────────────────────

export function normalizeChatText(value: unknown): string {
  const withoutControls = Array.from(String(value ?? ""), (character) => {
    const code = character.codePointAt(0) ?? 0;
    return code < 32 || code === 127 ? " " : character;
  }).join("");
  return Array.from(withoutControls.replace(/\s+/g, " ").trim())
    .slice(0, CHAT_MAX_LENGTH)
    .join("");
}

export interface ChatVerdict {
  ok: boolean;
  text: string;
  reason: "" | "empty" | "cooldown";
  retryAfter: number;
}

/** Um guard por sala, vivendo no host. Cada jogador tem a própria janela. */
export function createChatGuard(options?: {
  limit?: number;
  windowMs?: number;
  cooldownMs?: number;
}) {
  const limit = options?.limit ?? CHAT_RATE_LIMIT;
  const windowMs = options?.windowMs ?? CHAT_RATE_WINDOW_MS;
  const cooldownMs = options?.cooldownMs ?? CHAT_COOLDOWN_MS;
  const players = new Map<string, { sentAt: number[]; blockedUntil: number }>();

  return {
    accept(playerId: string, value: unknown, now = Date.now()): ChatVerdict {
      const text = normalizeChatText(value);
      if (!playerId || !text) return { ok: false, text: "", reason: "empty", retryAfter: 0 };

      const activity = players.get(playerId) ?? { sentAt: [], blockedUntil: 0 };
      if (activity.blockedUntil > now) {
        return { ok: false, text: "", reason: "cooldown", retryAfter: activity.blockedUntil - now };
      }
      activity.sentAt = activity.sentAt.filter((sentAt) => now - sentAt < windowMs);
      if (activity.sentAt.length >= limit) {
        activity.blockedUntil = now + cooldownMs;
        players.set(playerId, activity);
        return { ok: false, text: "", reason: "cooldown", retryAfter: cooldownMs };
      }

      activity.sentAt.push(now);
      activity.blockedUntil = 0;
      players.set(playerId, activity);
      return { ok: true, text, reason: "", retryAfter: 0 };
    },
  };
}

/** Anexa mensagem validada ao snapshot (dedupe por id, histórico limitado). */
export function applyChat(
  room: MesaRoomSnapshot,
  message: MesaChatMessage
): MesaRoomSnapshot {
  if (room.chat.some((m) => m.id === message.id)) return room;
  return bump(room, { chat: [...room.chat, message].slice(-CHAT_HISTORY_LIMIT) });
}
