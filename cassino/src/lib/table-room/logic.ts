// Núcleo puro da mesa online do Cassino — sem React, sem Supabase.
//
// Mesmo desenho já validado no hub e na família (Sem Perdão / FDP / La Corte):
// host autoritativo, snapshot versionado que broadcast atrasado não regride,
// sucessão de host por ordem de chegada e guard de chat do lado do host.
//
// Aqui a sala é o lobby da mesa: quem senta, quem está pronto, qual jogo e
// se a casa completa os lugares vazios com bots. A partida em si continua
// rodando nas regras puras de `blackjack.ts` / `poker.ts`.

export type TableGame = "blackjack" | "poker";

export interface TableSeat {
  id: string;
  name: string;
  connected: boolean;
  ready: boolean;
  chips: number;
  joinedAt: number;
  isBot?: boolean;
  /** Chave ECDH pública usada somente para cifrar a projeção privada da mão. */
  publicKey?: JsonWebKey;
}

export interface TableChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  ts: number;
}

export interface TableRoomSnapshot {
  code: string;
  game: TableGame;
  hostId: string;
  status: "lobby" | "playing";
  /** Casa completa os lugares vazios com bots quando ligado. */
  fillWithBots: boolean;
  seats: TableSeat[];
  chat: TableChatMessage[];
  version: number;
  handId: number;
  /** Identifica a sessão autoritativa; snapshots de uma sessão antiga são ignorados. */
  activeGameId: string | null;
}

export const MAX_SEATS = 6;
export const STARTING_CHIPS = 500;
export const CHAT_MAX_LENGTH = 200;
export const CHAT_HISTORY_LIMIT = 50;
export const CHAT_RATE_LIMIT = 5;
export const CHAT_RATE_WINDOW_MS = 8_000;
export const CHAT_COOLDOWN_MS = 15_000;

// Sem O/0 e I/1: código pra ditar em voz alta no escritório.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTableCode(length = 4, random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeTableCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function createTableRoom(
  code: string,
  game: TableGame,
  host: { id: string; name: string; publicKey?: JsonWebKey },
  now = Date.now(),
): TableRoomSnapshot {
  return {
    code,
    game,
    hostId: host.id,
    status: "lobby",
    fillWithBots: true,
    version: 1,
    handId: 0,
    activeGameId: null,
    chat: [],
    seats: [
      {
        id: host.id,
        name: host.name,
        connected: true,
        ready: true,
        chips: STARTING_CHIPS,
        joinedAt: now,
        publicKey: host.publicKey,
      },
    ],
  };
}

function bump(room: TableRoomSnapshot, patch: Partial<TableRoomSnapshot>): TableRoomSnapshot {
  return { ...room, ...patch, version: room.version + 1 };
}

/** Aceita só snapshot da mesma mesa com versão igual ou mais nova. */
export function shouldAcceptSnapshot(
  current: TableRoomSnapshot | null,
  incoming: TableRoomSnapshot | null | undefined,
  expectedCode: string,
): incoming is TableRoomSnapshot {
  if (!incoming || incoming.code !== expectedCode) return false;
  if (!current) return true;
  return incoming.version >= current.version;
}

export function applySit(
  room: TableRoomSnapshot,
  player: { id: string; name: string; publicKey?: JsonWebKey },
  now = Date.now(),
): TableRoomSnapshot {
  const seat = room.seats.find((candidate) => candidate.id === player.id);
  if (seat) {
    return bump(room, {
      seats: room.seats.map((candidate) =>
        candidate.id === player.id
          ? {
              ...candidate,
              connected: true,
              name: player.name,
              publicKey: player.publicKey ?? candidate.publicKey,
            }
          : candidate,
      ),
    });
  }
  if (room.seats.length >= MAX_SEATS) return room;
  return bump(room, {
    seats: [
      ...room.seats,
      {
        id: player.id,
        name: player.name,
        connected: true,
        ready: false,
        chips: STARTING_CHIPS,
        joinedAt: now,
        publicKey: player.publicKey,
      },
    ].sort((a, b) => a.joinedAt - b.joinedAt),
  });
}

export function applyConnected(
  room: TableRoomSnapshot,
  playerId: string,
  connected: boolean,
): TableRoomSnapshot {
  const seat = room.seats.find((candidate) => candidate.id === playerId);
  if (!seat || seat.connected === connected) return room;
  return bump(room, {
    seats: room.seats.map((candidate) =>
      candidate.id === playerId ? { ...candidate, connected } : candidate,
    ),
  });
}

export function applyLeave(room: TableRoomSnapshot, playerId: string): TableRoomSnapshot {
  if (!room.seats.some((seat) => seat.id === playerId)) return room;
  return bump(room, { seats: room.seats.filter((seat) => seat.id !== playerId) });
}

export function applyReady(
  room: TableRoomSnapshot,
  playerId: string,
  ready: boolean,
): TableRoomSnapshot {
  const seat = room.seats.find((candidate) => candidate.id === playerId);
  if (!seat || seat.ready === ready) return room;
  return bump(room, {
    seats: room.seats.map((candidate) =>
      candidate.id === playerId ? { ...candidate, ready } : candidate,
    ),
  });
}

export function applyBotFill(room: TableRoomSnapshot, fill: boolean): TableRoomSnapshot {
  if (room.fillWithBots === fill) return room;
  return bump(room, { fillWithBots: fill });
}

export function applyGame(room: TableRoomSnapshot, game: TableGame): TableRoomSnapshot {
  if (room.game === game) return room;
  // Trocar de jogo derruba os prontos dos convidados: ninguém entra sem ver.
  return bump(room, {
    game,
    seats: room.seats.map((seat) =>
      seat.id === room.hostId ? seat : { ...seat, ready: false }
    ),
  });
}

/** Só começa com todo mundo conectado pronto — bots não precisam confirmar. */
export function canStart(room: TableRoomSnapshot): boolean {
  const humans = room.seats.filter((seat) => !seat.isBot && seat.connected);
  if (!humans.length) return false;
  const enoughSeats = room.fillWithBots || humans.length >= 2;
  return enoughSeats && humans.every((seat) => seat.ready);
}

export function applyStart(room: TableRoomSnapshot, activeGameId: string | null = null): TableRoomSnapshot {
  if (room.status === "playing" || !canStart(room)) return room;
  return bump(room, { status: "playing", handId: room.handId + 1, activeGameId });
}

export function applyBackToLobby(room: TableRoomSnapshot): TableRoomSnapshot {
  if (room.status === "lobby") return room;
  return bump(room, {
    status: "lobby",
    activeGameId: null,
    seats: room.seats.map((seat) =>
      seat.id === room.hostId ? seat : { ...seat, ready: false }
    ),
  });
}

/** Sucessão de host: entre os presentes, assume quem sentou primeiro. */
export function promoteSelf(
  room: TableRoomSnapshot,
  selfId: string,
  presentIds: ReadonlySet<string>,
): TableRoomSnapshot | null {
  if (presentIds.has(room.hostId)) return null;
  const present = room.seats.filter((seat) => presentIds.has(seat.id));
  if (!present.length) return null;
  const successor = present.reduce((a, b) => (a.joinedAt <= b.joinedAt ? a : b));
  if (successor.id !== selfId) return null;
  return bump(room, {
    hostId: selfId,
    seats: room.seats.map((seat) =>
      seat.id === room.hostId ? { ...seat, connected: false } : seat,
    ),
  });
}

// ── Chat com guard no host ─────────────────────────────────────────────────

export function normalizeChatText(value: unknown): string {
  const withoutControls = Array.from(String(value ?? ""), (character) => {
    const code = character.codePointAt(0) ?? 0;
    return code < 32 || code === 127 ? " " : character;
  }).join("");
  return Array.from(withoutControls.replace(/\s+/g, " ").trim())
    .slice(0, CHAT_MAX_LENGTH)
    .join("");
}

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
    accept(playerId: string, value: unknown, now = Date.now()) {
      const text = normalizeChatText(value);
      if (!playerId || !text) {
        return { ok: false as const, text: "", reason: "empty" as const, retryAfter: 0 };
      }
      const activity = players.get(playerId) ?? { sentAt: [], blockedUntil: 0 };
      if (activity.blockedUntil > now) {
        return {
          ok: false as const,
          text: "",
          reason: "cooldown" as const,
          retryAfter: activity.blockedUntil - now,
        };
      }
      activity.sentAt = activity.sentAt.filter((sentAt) => now - sentAt < windowMs);
      if (activity.sentAt.length >= limit) {
        activity.blockedUntil = now + cooldownMs;
        players.set(playerId, activity);
        return {
          ok: false as const,
          text: "",
          reason: "cooldown" as const,
          retryAfter: cooldownMs,
        };
      }
      activity.sentAt.push(now);
      activity.blockedUntil = 0;
      players.set(playerId, activity);
      return { ok: true as const, text, reason: "" as const, retryAfter: 0 };
    },
  };
}

export function applyChat(
  room: TableRoomSnapshot,
  message: TableChatMessage,
): TableRoomSnapshot {
  if (room.chat.some((candidate) => candidate.id === message.id)) return room;
  return bump(room, { chat: [...room.chat, message].slice(-CHAT_HISTORY_LIMIT) });
}
