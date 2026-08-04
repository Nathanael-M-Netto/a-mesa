"use client";
// Sala persistente d'A Mesa sobre Supabase Realtime.
//
// Host autoritativo (padrão Sem Perdão/FDP): o host aplica toda mutação no
// núcleo puro (logic.ts) e transmite o snapshot versionado; convidados só
// aceitam snapshot da mesma sala com versão igual ou mais nova (padrão La
// Corte). O chat passa pelo guard DO HOST — spam nem entra no histórico.
//
// A sala não guarda segredo (é o salão, não a partida), então não há redação.

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../supabase";
import {
  applyChat,
  applyConnected,
  applyJoin,
  applyLaunch,
  applyLeave,
  applyEndSession,
  applyReady,
  applySelectGame,
  createChatGuard,
  createRoomSnapshot,
  promoteSelf,
  shouldAcceptSnapshot,
  type MesaRoomSnapshot,
} from "./logic";

export interface MesaIdentity {
  name: string;
  appearanceId: string;
}

export interface MesaReaction {
  id: string;
  clientId: string;
  name: string;
  emoji: string;
  ts: number;
}

export type MesaConnection =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed";

const PRESENCE_GRACE_MS = 5000;
const HELLO_RETRY_MS = 2000;
const JOIN_TIMEOUT_MS = 30000;
const RECONNECT_GIVE_UP_MS = 45000;
const STATE_HEARTBEAT_MS = 30000;
const MAX_REACTIONS = 24;

/** Identidade estável do navegador — a cadeira sobrevive a reload e retorno. */
export function mesaClientId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = localStorage.getItem("a-mesa-client-id");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem("a-mesa-client-id", id);
  }
  return id;
}

interface UseMesaRoomReturn {
  room: MesaRoomSnapshot | null;
  connection: MesaConnection;
  error: string | null;
  isHost: boolean;
  clientId: string;
  reactions: MesaReaction[];
  /** Segundos de mudo restantes quando o host recusa chat por spam. */
  chatMutedFor: number;
  setReady: (ready: boolean) => void;
  selectGame: (gameId: string | null) => void;
  launch: () => void;
  endSession: () => void;
  sendChat: (text: string) => void;
  sendReaction: (emoji: string) => void;
  leave: () => void;
}

export function useMesaRoom(
  code: string | null,
  identity: MesaIdentity | null,
  initialIsHost: boolean
): UseMesaRoomReturn {
  const [clientId] = useState(mesaClientId);
  const [room, setRoom] = useState<MesaRoomSnapshot | null>(null);
  const [connection, setConnection] = useState<MesaConnection>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(initialIsHost);
  const [reactions, setReactions] = useState<MesaReaction[]>([]);
  const [chatMutedFor, setChatMutedFor] = useState(0);

  // O hook é montado com `code = null` (antes de o jogador abrir a sala), então
  // `useState(initialIsHost)` congelava `false` e quem criava a sala seguia
  // marcado como convidado, esperando um anfitrião inexistente. A cada sala
  // nova o papel volta a valer o que a entrada pediu; a sucessão de host
  // durante a sessão continua livre para mudar isso depois.
  const [hostSessionCode, setHostSessionCode] = useState(code);
  if (hostSessionCode !== code) {
    setHostSessionCode(code);
    setIsHost(initialIsHost);
  }

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const roomRef = useRef<MesaRoomSnapshot | null>(null);
  const isHostRef = useRef(initialIsHost);
  const identityRef = useRef(identity);
  const chatGuardRef = useRef(createChatGuard());
  const graceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const lastReactionAtRef = useRef(0);

  useEffect(() => { identityRef.current = identity; }, [identity]);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { isHostRef.current = isHost; }, [isHost]);

  const send = useCallback((event: string, payload: Record<string, unknown>) => {
    channelRef.current?.send({ type: "broadcast", event, payload });
  }, []);

  // Host: aplica mutação pura; se a versão andou, renderiza, transmite e
  // persiste (o snapshot restaura a sala se o host der F5).
  const commit = useCallback(
    (mutate: (current: MesaRoomSnapshot) => MesaRoomSnapshot) => {
      const current = roomRef.current;
      if (!current || !isHostRef.current) return;
      const next = mutate(current);
      if (next === current || next.version === current.version) return;
      roomRef.current = next;
      setRoom(next);
      send("room", { snapshot: next });
      try {
        sessionStorage.setItem(`mesa-room-snap-${next.code}`, JSON.stringify(next));
      } catch { /* melhor esforço */ }
    },
    [send]
  );

  const presentIds = useCallback((): Set<string> => {
    const present = new Set<string>();
    const state = channelRef.current?.presenceState() ?? {};
    for (const metas of Object.values(state)) {
      for (const meta of metas as unknown as { clientId?: string }[]) {
        if (meta.clientId) present.add(meta.clientId);
      }
    }
    return present;
  }, []);

  useEffect(() => {
    if (!code || !identity) return;

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let giveUpTimer: ReturnType<typeof setTimeout> | null = null;
    let helloInterval: ReturnType<typeof setInterval> | null = null;
    let helloTimeout: ReturnType<typeof setTimeout> | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let reconnectAttempts = 0;
    const timers = graceTimersRef.current;

    const clearJoinTimers = () => {
      if (helloInterval) { clearInterval(helloInterval); helloInterval = null; }
      if (helloTimeout) { clearTimeout(helloTimeout); helloTimeout = null; }
    };

    // O host restaura a sala do sessionStorage num reload; senão, cria.
    const restoreOrCreate = (): MesaRoomSnapshot => {
      try {
        const saved = sessionStorage.getItem(`mesa-room-snap-${code}`);
        if (saved) {
          const parsed = JSON.parse(saved) as MesaRoomSnapshot;
          if (parsed.code === code) return parsed;
        }
      } catch { /* snapshot corrompido — recomeça */ }
      return createRoomSnapshot(code, {
        id: clientId,
        name: identity.name,
        appearanceId: identity.appearanceId,
      });
    };

    const scheduleGrace = (targetId: string, onGone: () => void) => {
      const existing = timers.get(targetId);
      if (existing) clearTimeout(existing);
      timers.set(
        targetId,
        setTimeout(() => {
          timers.delete(targetId);
          if (!presentIds().has(targetId)) onGone();
        }, PRESENCE_GRACE_MS)
      );
    };

    const connect = () => {
      if (disposed) return;
      setConnection(roomRef.current ? "reconnecting" : "connecting");

      const channel = supabase.channel(`mesa-${code}`);
      channelRef.current = channel;

      channel
        .on("broadcast", { event: "hello" }, ({ payload }) => {
          if (!isHostRef.current) return;
          const { clientId: joiner, name, appearanceId } = payload as {
            clientId: string; name: string; appearanceId: string;
          };
          const existing = timers.get(joiner);
          if (existing) { clearTimeout(existing); timers.delete(joiner); }
          commit((current) =>
            applyJoin(current, { id: joiner, name, appearanceId: appearanceId ?? "classic" })
          );
          // Reenvia mesmo sem mudança de versão: o hello repetido é o pedido
          // de estado de quem acabou de reconectar.
          if (roomRef.current) send("room", { snapshot: roomRef.current });
        })
        .on("broadcast", { event: "intent" }, ({ payload }) => {
          if (!isHostRef.current) return;
          const intent = payload as {
            clientId: string; kind: string; ready?: boolean; id?: string; text?: string;
          };
          if (intent.kind === "ready") {
            commit((current) => applyReady(current, intent.clientId, !!intent.ready));
          } else if (intent.kind === "leave") {
            commit((current) => applyLeave(current, intent.clientId));
          } else if (intent.kind === "chat") {
            const seat = roomRef.current?.players.find((p) => p.id === intent.clientId);
            if (!seat) return;
            const verdict = chatGuardRef.current.accept(intent.clientId, intent.text);
            if (!verdict.ok) {
              if (verdict.reason === "cooldown") {
                send("chat_muted", { clientId: intent.clientId, retryAfter: verdict.retryAfter });
              }
              return;
            }
            commit((current) =>
              applyChat(current, {
                id: intent.id ?? `${intent.clientId}-${Date.now()}`,
                playerId: intent.clientId,
                name: seat.name,
                text: verdict.text,
                ts: Date.now(),
              })
            );
          }
        })
        .on("broadcast", { event: "room" }, ({ payload }) => {
          const { snapshot } = payload as { snapshot: MesaRoomSnapshot };
          if (!shouldAcceptSnapshot(roomRef.current, snapshot, code)) return;
          // Snapshot mais novo com outro host: quem achava que mandava, para.
          if (isHostRef.current && snapshot.hostId !== clientId) {
            if (snapshot.version >= (roomRef.current?.version ?? 0)) {
              isHostRef.current = false;
              setIsHost(false);
              try { sessionStorage.removeItem("a-mesa-host-room"); } catch { /* ok */ }
            } else {
              return;
            }
          }
          roomRef.current = snapshot;
          setRoom(snapshot);
          if (snapshot.players.some((p) => p.id === clientId)) clearJoinTimers();
        })
        .on("broadcast", { event: "chat_muted" }, ({ payload }) => {
          const { clientId: target, retryAfter } = payload as { clientId: string; retryAfter: number };
          if (target === clientId) setChatMutedFor(Math.ceil(retryAfter / 1000));
        })
        .on("broadcast", { event: "reaction" }, ({ payload }) => {
          setReactions((prev) => [...prev.slice(-(MAX_REACTIONS - 1)), payload as MesaReaction]);
        })
        .on("presence", { event: "leave" }, ({ leftPresences }) => {
          for (const meta of leftPresences as unknown as { clientId?: string }[]) {
            const gone = meta.clientId;
            if (!gone) continue;
            if (isHostRef.current) {
              scheduleGrace(gone, () => commit((current) => applyConnected(current, gone, false)));
            } else if (gone === roomRef.current?.hostId) {
              // Convidados vigiam o host: sucessão pra sala nunca congelar.
              scheduleGrace(gone, () => {
                const current = roomRef.current;
                if (!current) return;
                const promoted = promoteSelf(current, clientId, presentIds());
                if (!promoted) return;
                isHostRef.current = true;
                setIsHost(true);
                chatGuardRef.current = createChatGuard();
                roomRef.current = promoted;
                setRoom(promoted);
                send("room", { snapshot: promoted });
                try {
                  sessionStorage.setItem("a-mesa-host-room", code);
                  sessionStorage.setItem(`mesa-room-snap-${code}`, JSON.stringify(promoted));
                } catch { /* ok */ }
              });
            }
          }
        })
        .on("presence", { event: "join" }, ({ newPresences }) => {
          for (const meta of newPresences as unknown as { clientId?: string }[]) {
            const who = meta.clientId;
            if (!who) continue;
            const timer = timers.get(who);
            if (timer) { clearTimeout(timer); timers.delete(who); }
            if (isHostRef.current) {
              commit((current) => applyConnected(current, who, true));
              // Quem volta pode ter perdido snapshots — reafirma o atual.
              if (who !== clientId && roomRef.current) send("room", { snapshot: roomRef.current });
            }
          }
        })
        .subscribe(async (status) => {
          if (disposed || channelRef.current !== channel) return;

          if (status === "SUBSCRIBED") {
            reconnectAttempts = 0;
            if (giveUpTimer) { clearTimeout(giveUpTimer); giveUpTimer = null; }
            setConnection("connected");
            setError(null);

            // Presença com prova de entrega (padrão La Corte).
            const tracked = await Promise.race([
              channel.track({ clientId, name: identity.name }).catch(() => "error"),
              new Promise<string>((resolve) => setTimeout(() => resolve("timeout"), 2500)),
            ]);
            if (disposed || channelRef.current !== channel) return;
            if (tracked === "error") {
              setError("Não deu pra marcar presença na sala. Recarregue a página.");
              return;
            }

            if (isHostRef.current) {
              if (!roomRef.current) {
                roomRef.current = restoreOrCreate();
                setRoom(roomRef.current);
              }
              send("room", { snapshot: roomRef.current });
              if (heartbeat) clearInterval(heartbeat);
              heartbeat = setInterval(() => {
                if (roomRef.current) send("room", { snapshot: roomRef.current });
              }, STATE_HEARTBEAT_MS);
            } else {
              const hello = () => {
                const seated = roomRef.current?.players.some((p) => p.id === clientId);
                if (seated) { clearJoinTimers(); return; }
                send("hello", {
                  clientId,
                  name: identityRef.current?.name ?? identity.name,
                  appearanceId: identityRef.current?.appearanceId ?? identity.appearanceId,
                });
              };
              hello();
              clearJoinTimers();
              helloInterval = setInterval(hello, HELLO_RETRY_MS);
              helloTimeout = setTimeout(() => {
                clearJoinTimers();
                if (!roomRef.current?.players.some((p) => p.id === clientId)) {
                  setError("Sala não respondeu. Confira o código e se o anfitrião está no salão.");
                  setConnection("failed");
                }
              }, JOIN_TIMEOUT_MS);
            }
          } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
            // Queda com sala em mãos = reconecta; sem sala = falha de entrada.
            setConnection(roomRef.current ? "reconnecting" : "failed");
            if (!roomRef.current) {
              setError("Não deu pra entrar na sala. Confira sua internet.");
              return;
            }

            clearJoinTimers();
            if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
            supabase.removeChannel(channel);
            if (channelRef.current === channel) channelRef.current = null;

            if (!giveUpTimer) {
              giveUpTimer = setTimeout(() => {
                setConnection("failed");
                setError("Sem conexão com o salão. Recarregue a página pra voltar.");
              }, RECONNECT_GIVE_UP_MS);
            }
            reconnectAttempts++;
            const delay = Math.min(1000 * 2 ** (reconnectAttempts - 1), 10000);
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, delay);
          }
        });
    };

    connect();

    const onVisible = () => {
      if (document.visibilityState !== "visible" || disposed) return;
      if (!channelRef.current && !reconnectTimer) { reconnectAttempts = 0; connect(); }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisible);
      clearJoinTimers();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (giveUpTimer) clearTimeout(giveUpTimer);
      if (heartbeat) clearInterval(heartbeat);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      if (channelRef.current) supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    };
    // isHost fica de fora de propósito: a promoção muda comportamento pelos
    // refs sem derrubar o canal (derrubar perderia presença e o anúncio).
  }, [code, identity, clientId, commit, presentIds, send]);

  // Relógio do aviso de mudo.
  useEffect(() => {
    if (chatMutedFor <= 0) return;
    const id = setInterval(() => setChatMutedFor((s) => (s > 1 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [chatMutedFor]);

  const setReady = useCallback((ready: boolean) => {
    if (isHostRef.current) commit((current) => applyReady(current, clientId, ready));
    else send("intent", { clientId, kind: "ready", ready });
  }, [clientId, commit, send]);

  const selectGame = useCallback((gameId: string | null) => {
    commit((current) => applySelectGame(current, gameId));
  }, [commit]);

  const launch = useCallback(() => {
    commit((current) => applyLaunch(current, Math.random().toString(36).slice(2, 8)));
  }, [commit]);

  const endSession = useCallback(() => {
    commit((current) => applyEndSession(current));
  }, [commit]);

  const sendChat = useCallback((text: string) => {
    const id = `${clientId}-${Date.now()}`;
    if (isHostRef.current) {
      const seat = roomRef.current?.players.find((p) => p.id === clientId);
      const verdict = chatGuardRef.current.accept(clientId, text);
      if (!verdict.ok) {
        if (verdict.reason === "cooldown") setChatMutedFor(Math.ceil(verdict.retryAfter / 1000));
        return;
      }
      commit((current) =>
        applyChat(current, {
          id, playerId: clientId, name: seat?.name ?? "?", text: verdict.text, ts: Date.now(),
        })
      );
    } else {
      send("intent", { clientId, kind: "chat", id, text });
    }
  }, [clientId, commit, send]);

  const sendReaction = useCallback((emoji: string) => {
    const now = Date.now();
    if (now - lastReactionAtRef.current < 400) return;
    lastReactionAtRef.current = now;
    const reaction: MesaReaction = {
      id: `${clientId}-${now}`,
      clientId,
      name: identityRef.current?.name ?? "?",
      emoji,
      ts: now,
    };
    setReactions((prev) => [...prev.slice(-(MAX_REACTIONS - 1)), reaction]);
    send("reaction", reaction as unknown as Record<string, unknown>);
  }, [clientId, send]);

  const leave = useCallback(() => {
    if (isHostRef.current) {
      // Host saindo de propósito: a sucessão cuida do resto via presença.
      try {
        sessionStorage.removeItem("a-mesa-host-room");
        if (roomRef.current) sessionStorage.removeItem(`mesa-room-snap-${roomRef.current.code}`);
      } catch { /* ok */ }
    } else {
      send("intent", { clientId, kind: "leave" });
    }
    if (channelRef.current) supabase.removeChannel(channelRef.current);
    channelRef.current = null;
    roomRef.current = null;
    setRoom(null);
    setConnection("idle");
  }, [clientId, send]);

  return {
    room,
    connection,
    error,
    isHost,
    clientId,
    reactions,
    chatMutedFor,
    setReady,
    selectGame,
    launch,
    endSession,
    sendChat,
    sendReaction,
    leave,
  };
}
