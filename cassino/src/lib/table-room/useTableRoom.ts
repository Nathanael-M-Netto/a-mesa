"use client";
// Mesa online do Cassino sobre Supabase Realtime.
//
// Host autoritativo, como no resto da casa: o host aplica toda mutação no
// núcleo puro (logic.ts) e transmite o snapshot versionado; convidados só
// aceitam snapshot da mesma mesa com versão igual ou mais nova. O chat passa
// pelo guard DO HOST, então spam nem entra no histórico.
//
// O lobby não guarda segredo (cartas vivem nas regras puras), então aqui não
// há redação — ela entra quando a partida em si rodar pela rede.

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  applyBackToLobby,
  applyBotFill,
  applyChat,
  applyConnected,
  applyGame,
  applyLeave,
  applyReady,
  applySit,
  applyStart,
  createChatGuard,
  createTableRoom,
  promoteSelf,
  shouldAcceptSnapshot,
  type TableGame,
  type TableRoomSnapshot,
} from "./logic";
import {
  applyOnlineAction,
  createOnlineGame,
  projectOnlineGame,
  shouldAcceptGameView,
  type OnlineGameAction,
  type OnlineGameState,
  type OnlineGameView,
} from "./online-game";
import {
  createEncryptionIdentity,
  decryptFrom,
  encryptFor,
  type EncryptedPayload,
  type EncryptionIdentity,
} from "./secure-channel";

export type TableConnection =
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

/** Identidade estável do navegador — a cadeira sobrevive a reload. */
export function tableClientId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = localStorage.getItem("casino-client-id");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem("casino-client-id", id);
  }
  return id;
}

export interface UseTableRoomReturn {
  room: TableRoomSnapshot | null;
  connection: TableConnection;
  error: string | null;
  isHost: boolean;
  clientId: string;
  chatMutedFor: number;
  gameView: OnlineGameView | null;
  setReady: (ready: boolean) => void;
  setBotFill: (fill: boolean) => void;
  setGame: (game: TableGame) => void;
  start: () => void;
  backToLobby: () => void;
  sendChat: (text: string) => void;
  gameAction: (action: OnlineGameAction) => void;
  leave: () => void;
}

export function useTableRoom(
  code: string | null,
  playerName: string | null,
  game: TableGame,
  initialIsHost: boolean,
): UseTableRoomReturn {
  const [clientId] = useState(tableClientId);
  const [room, setRoom] = useState<TableRoomSnapshot | null>(null);
  const [connection, setConnection] = useState<TableConnection>("idle");
  const [error, setError] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(initialIsHost);
  const [chatMutedFor, setChatMutedFor] = useState(0);
  const [gameView, setGameView] = useState<OnlineGameView | null>(null);

  // O hook é montado com `code = null` (antes de o jogador escolher o modo),
  // então `useState(initialIsHost)` congelava `false`. Quem clicava em CRIAR
  // SALA seguia marcado como convidado e ficava esperando um anfitrião que não
  // existia. A cada sala nova o papel volta a valer o que a entrada pediu; a
  // sucessão de host durante a partida continua livre para mudar isso depois.
  const [hostSessionCode, setHostSessionCode] = useState(code);
  if (hostSessionCode !== code) {
    setHostSessionCode(code);
    setIsHost(initialIsHost);
  }

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const roomRef = useRef<TableRoomSnapshot | null>(null);
  const isHostRef = useRef(initialIsHost);
  const nameRef = useRef(playerName);
  const chatGuardRef = useRef(createChatGuard());
  const graceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const identityRef = useRef<EncryptionIdentity | null>(null);
  const hostGameRef = useRef<OnlineGameState | null>(null);
  const gameViewRef = useRef<OnlineGameView | null>(null);
  const processedActionsRef = useRef<Set<string>>(new Set());

  useEffect(() => { nameRef.current = playerName; }, [playerName]);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { isHostRef.current = isHost; }, [isHost]);
  useEffect(() => { gameViewRef.current = gameView; }, [gameView]);

  const send = useCallback((event: string, payload: Record<string, unknown>) => {
    channelRef.current?.send({ type: "broadcast", event, payload });
  }, []);

  const commit = useCallback(
    (mutate: (current: TableRoomSnapshot) => TableRoomSnapshot) => {
      const current = roomRef.current;
      if (!current || !isHostRef.current) return;
      const next = mutate(current);
      if (next === current || next.version === current.version) return;
      roomRef.current = next;
      setRoom(next);
      send("table", { snapshot: next });
      try {
        sessionStorage.setItem(`casino-room-${next.code}`, JSON.stringify(next));
      } catch { /* melhor esforço */ }
    },
    [send],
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

  const acceptGameView = useCallback((incoming: OnlineGameView, privateView: boolean) => {
    const current = gameViewRef.current;
    const activeGameId = roomRef.current?.activeGameId ?? null;
    if (!shouldAcceptGameView(current, incoming, activeGameId)) return;
    // Uma projeção pública da mesma versão nunca deve substituir a privada.
    if (!privateView && current?.gameId === incoming.gameId && current.version >= incoming.version) return;
    gameViewRef.current = incoming;
    setGameView(incoming);
  }, []);

  const publishGame = useCallback(async (state: OnlineGameState, onlyId?: string) => {
    if (!isHostRef.current) return;
    const identity = identityRef.current;
    const currentRoom = roomRef.current;
    if (!identity || !currentRoom) return;

    hostGameRef.current = state;
    try {
      sessionStorage.setItem(`casino-game-${currentRoom.code}`, JSON.stringify(state));
    } catch { /* melhor esforço */ }

    if (!onlyId) {
      send("game_public", { view: projectOnlineGame(state, null) });
    }
    for (const seat of currentRoom.seats) {
      if (seat.isBot || (onlyId && seat.id !== onlyId)) continue;
      const view = projectOnlineGame(state, seat.id);
      if (seat.id === clientId) {
        acceptGameView(view, true);
        continue;
      }
      if (!seat.publicKey) continue;
      try {
        const encrypted = await encryptFor(identity, seat.publicKey, view);
        send("game_private", {
          recipientId: seat.id,
          senderId: clientId,
          encrypted,
        });
      } catch {
        // Uma chave antiga é corrigida no próximo hello/reload do convidado.
      }
    }
  }, [acceptGameView, clientId, send]);

  useEffect(() => {
    if (!code || !playerName) return;

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let giveUpTimer: ReturnType<typeof setTimeout> | null = null;
    let helloInterval: ReturnType<typeof setInterval> | null = null;
    let helloTimeout: ReturnType<typeof setTimeout> | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    let attempts = 0;
    const timers = graceTimersRef.current;

    const clearJoinTimers = () => {
      if (helloInterval) { clearInterval(helloInterval); helloInterval = null; }
      if (helloTimeout) { clearTimeout(helloTimeout); helloTimeout = null; }
    };

    const restoreOrCreate = (): TableRoomSnapshot => {
      try {
        const saved = sessionStorage.getItem(`casino-room-${code}`);
        if (saved) {
          const parsed = JSON.parse(saved) as TableRoomSnapshot;
          if (parsed.code === code) {
            return applySit(parsed, {
              id: clientId,
              name: playerName,
              publicKey: identityRef.current?.publicKey,
            });
          }
        }
      } catch { /* snapshot corrompido — recomeça */ }
      return createTableRoom(code, game, {
        id: clientId,
        name: playerName,
        publicKey: identityRef.current?.publicKey,
      });
    };

    const restoreGame = (): OnlineGameState | null => {
      try {
        const saved = sessionStorage.getItem(`casino-game-${code}`);
        if (!saved) return null;
        const parsed = JSON.parse(saved) as OnlineGameState;
        return parsed?.gameId ? parsed : null;
      } catch {
        return null;
      }
    };

    const scheduleGrace = (targetId: string, onGone: () => void) => {
      const existing = timers.get(targetId);
      if (existing) clearTimeout(existing);
      timers.set(
        targetId,
        setTimeout(() => {
          timers.delete(targetId);
          if (!presentIds().has(targetId)) onGone();
        }, PRESENCE_GRACE_MS),
      );
    };

    const connect = () => {
      if (disposed) return;
      setConnection(roomRef.current ? "reconnecting" : "connecting");

      const channel = supabase.channel(`casino-${code}`);
      channelRef.current = channel;

      channel
        .on("broadcast", { event: "hello" }, ({ payload }) => {
          if (!isHostRef.current) return;
          const { clientId: joiner, name, publicKey } = payload as {
            clientId: string;
            name: string;
            publicKey?: JsonWebKey;
          };
          const timer = timers.get(joiner);
          if (timer) { clearTimeout(timer); timers.delete(joiner); }
          commit((current) => applySit(current, { id: joiner, name, publicKey }));
          // Reenvia mesmo sem mudar versão: hello repetido é pedido de estado.
          if (roomRef.current) send("table", { snapshot: roomRef.current });
          if (hostGameRef.current) void publishGame(hostGameRef.current, joiner);
        })
        .on("broadcast", { event: "intent" }, ({ payload }) => {
          if (!isHostRef.current) return;
          const intent = payload as {
            clientId: string;
            kind: string;
            ready?: boolean;
            id?: string;
            text?: string;
          };
          if (intent.kind === "ready") {
            commit((current) => applyReady(current, intent.clientId, !!intent.ready));
          } else if (intent.kind === "leave") {
            commit((current) => applyLeave(current, intent.clientId));
          } else if (intent.kind === "chat") {
            const seat = roomRef.current?.seats.find((s) => s.id === intent.clientId);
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
              }),
            );
          }
        })
        .on("broadcast", { event: "table" }, ({ payload }) => {
          const { snapshot } = payload as { snapshot: TableRoomSnapshot };
          if (!shouldAcceptSnapshot(roomRef.current, snapshot, code)) return;
          if (isHostRef.current && snapshot.hostId !== clientId) {
            if (snapshot.version >= (roomRef.current?.version ?? 0)) {
              isHostRef.current = false;
              setIsHost(false);
            } else return;
          }
          roomRef.current = snapshot;
          setRoom(snapshot);
          if (snapshot.seats.some((seat) => seat.id === clientId)) clearJoinTimers();
        })
        .on("broadcast", { event: "game_public" }, ({ payload }) => {
          const { view } = payload as { view: OnlineGameView };
          acceptGameView(view, false);
        })
        .on("broadcast", { event: "game_private" }, async ({ payload }) => {
          const message = payload as {
            recipientId: string;
            senderId: string;
            encrypted: EncryptedPayload;
          };
          if (message.recipientId !== clientId || !identityRef.current) return;
          const sender = roomRef.current?.seats.find((seat) => seat.id === message.senderId);
          if (!sender?.publicKey || message.senderId !== roomRef.current?.hostId) return;
          try {
            const view = await decryptFrom<OnlineGameView>(
              identityRef.current,
              sender.publicKey,
              message.encrypted,
            );
            acceptGameView(view, true);
          } catch {
            setError("A projeção privada da sua mão não pôde ser decifrada. Reconectando…");
            send("hello", {
              clientId,
              name: nameRef.current ?? playerName,
              publicKey: identityRef.current.publicKey,
            });
          }
        })
        .on("broadcast", { event: "game_intent" }, async ({ payload }) => {
          if (!isHostRef.current || !identityRef.current || !hostGameRef.current) return;
          const message = payload as {
            senderId: string;
            encrypted: EncryptedPayload;
          };
          const sender = roomRef.current?.seats.find((seat) => seat.id === message.senderId);
          if (!sender?.publicKey || sender.isBot) return;
          try {
            const intent = await decryptFrom<{
              actionId: string;
              gameId: string;
              version: number;
              action: OnlineGameAction;
            }>(identityRef.current, sender.publicKey, message.encrypted);
            if (
              !intent.actionId ||
              processedActionsRef.current.has(intent.actionId) ||
              intent.gameId !== hostGameRef.current.gameId ||
              intent.version !== hostGameRef.current.version ||
              (intent.action.type === "next_hand" && message.senderId !== roomRef.current?.hostId)
            ) return;
            processedActionsRef.current.add(intent.actionId);
            const next = applyOnlineAction(
              hostGameRef.current,
              message.senderId,
              intent.action,
              roomRef.current?.seats,
              roomRef.current?.fillWithBots,
            );
            if (next !== hostGameRef.current) await publishGame(next);
          } catch {
            // Payload adulterado, chave errada ou replay: intenção descartada.
          }
        })
        .on("broadcast", { event: "chat_muted" }, ({ payload }) => {
          const { clientId: target, retryAfter } = payload as {
            clientId: string;
            retryAfter: number;
          };
          if (target === clientId) setChatMutedFor(Math.ceil(retryAfter / 1000));
        })
        .on("presence", { event: "leave" }, ({ leftPresences }) => {
          for (const meta of leftPresences as unknown as { clientId?: string }[]) {
            const gone = meta.clientId;
            if (!gone) continue;
            if (isHostRef.current) {
              scheduleGrace(gone, () => commit((current) => applyConnected(current, gone, false)));
            } else if (gone === roomRef.current?.hostId) {
              scheduleGrace(gone, () => {
                const current = roomRef.current;
                if (!current) return;
                const promoted = promoteSelf(current, clientId, presentIds());
                if (!promoted) return;
                isHostRef.current = true;
                setIsHost(true);
                chatGuardRef.current = createChatGuard();
                // O sucessor não possui o shoe secreto do antigo host. Voltar
                // ao lobby preserva o sigilo e permite abrir uma nova mão.
                const safeRoom = promoted.status === "playing"
                  ? applyBackToLobby(promoted)
                  : promoted;
                hostGameRef.current = null;
                gameViewRef.current = null;
                setGameView(null);
                roomRef.current = safeRoom;
                setRoom(safeRoom);
                send("table", { snapshot: safeRoom });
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
              if (who !== clientId && roomRef.current) {
                send("table", { snapshot: roomRef.current });
              }
            }
          }
        })
        .subscribe(async (status) => {
          if (disposed || channelRef.current !== channel) return;

          if (status === "SUBSCRIBED") {
            attempts = 0;
            if (giveUpTimer) { clearTimeout(giveUpTimer); giveUpTimer = null; }
            setConnection("connected");
            setError(null);

            const tracked = await Promise.race([
              channel.track({ clientId, name: playerName }).catch(() => "error"),
              new Promise<string>((resolve) => setTimeout(() => resolve("timeout"), 2500)),
            ]);
            if (disposed || channelRef.current !== channel) return;
            if (tracked === "error") {
              setError("Não deu pra marcar presença na mesa. Recarregue a página.");
              return;
            }

            if (isHostRef.current) {
              if (!roomRef.current) {
                roomRef.current = restoreOrCreate();
                setRoom(roomRef.current);
              }
              send("table", { snapshot: roomRef.current });
              if (roomRef.current.status === "playing") {
                const restored = restoreGame();
                if (restored) {
                  hostGameRef.current = restored;
                  void publishGame(restored);
                } else {
                  commit((current) => applyBackToLobby(current));
                }
              }
              if (heartbeat) clearInterval(heartbeat);
              heartbeat = setInterval(() => {
                if (roomRef.current) send("table", { snapshot: roomRef.current });
                if (hostGameRef.current) void publishGame(hostGameRef.current);
              }, STATE_HEARTBEAT_MS);
            } else {
              const hello = () => {
                if (roomRef.current?.seats.some((seat) => seat.id === clientId)) {
                  clearJoinTimers();
                  return;
                }
                send("hello", {
                  clientId,
                  name: nameRef.current ?? playerName,
                  publicKey: identityRef.current?.publicKey,
                });
              };
              hello();
              clearJoinTimers();
              helloInterval = setInterval(hello, HELLO_RETRY_MS);
              helloTimeout = setTimeout(() => {
                clearJoinTimers();
                if (!roomRef.current?.seats.some((seat) => seat.id === clientId)) {
                  setError("Mesa não respondeu. Confira o código e se o anfitrião está online.");
                  setConnection("failed");
                }
              }, JOIN_TIMEOUT_MS);
            }
          } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
            setConnection(roomRef.current ? "reconnecting" : "failed");
            if (!roomRef.current) {
              setError("Não deu pra entrar na mesa. Confira sua internet.");
              return;
            }
            clearJoinTimers();
            if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
            supabase.removeChannel(channel);
            if (channelRef.current === channel) channelRef.current = null;

            if (!giveUpTimer) {
              giveUpTimer = setTimeout(() => {
                setConnection("failed");
                setError("Sem conexão com a mesa. Recarregue a página.");
              }, RECONNECT_GIVE_UP_MS);
            }
            attempts += 1;
            const delay = Math.min(1000 * 2 ** (attempts - 1), 10000);
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => { reconnectTimer = null; connect(); }, delay);
          }
        });
    };

    void (async () => {
      try {
        identityRef.current ??= await createEncryptionIdentity();
        if (!disposed) connect();
      } catch {
        if (!disposed) {
          setConnection("failed");
          setError("Este navegador não oferece a criptografia necessária para a mesa online.");
        }
      }
    })();

    const onVisible = () => {
      if (document.visibilityState !== "visible" || disposed) return;
      if (!channelRef.current && !reconnectTimer) { attempts = 0; connect(); }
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
    // isHost fora das deps de propósito: a promoção muda comportamento pelos
    // refs sem derrubar o canal (derrubar perderia presença e o anúncio).
  }, [
    code,
    playerName,
    game,
    clientId,
    commit,
    presentIds,
    send,
    acceptGameView,
    publishGame,
  ]);

  useEffect(() => {
    if (chatMutedFor <= 0) return;
    const id = setInterval(() => setChatMutedFor((s) => (s > 1 ? s - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [chatMutedFor]);

  const setReady = useCallback((ready: boolean) => {
    if (isHostRef.current) commit((current) => applyReady(current, clientId, ready));
    else send("intent", { clientId, kind: "ready", ready });
  }, [clientId, commit, send]);

  const setBotFill = useCallback((fill: boolean) => {
    commit((current) => applyBotFill(current, fill));
  }, [commit]);

  const setGame = useCallback((next: TableGame) => {
    commit((current) => applyGame(current, next));
  }, [commit]);

  const start = useCallback(() => {
    const current = roomRef.current;
    if (!current || !isHostRef.current) return;
    const gameState = createOnlineGame(current.game, current.seats, current.fillWithBots);
    const nextRoom = applyStart(current, gameState.gameId);
    if (nextRoom === current) return;
    processedActionsRef.current.clear();
    commit(() => nextRoom);
    void publishGame(gameState);
  }, [commit, publishGame]);

  const backToLobby = useCallback(() => {
    commit((current) => applyBackToLobby(current));
    hostGameRef.current = null;
    gameViewRef.current = null;
    setGameView(null);
  }, [commit]);

  const sendChat = useCallback((text: string) => {
    const id = `${clientId}-${Date.now()}`;
    if (isHostRef.current) {
      const seat = roomRef.current?.seats.find((s) => s.id === clientId);
      const verdict = chatGuardRef.current.accept(clientId, text);
      if (!verdict.ok) {
        if (verdict.reason === "cooldown") setChatMutedFor(Math.ceil(verdict.retryAfter / 1000));
        return;
      }
      commit((current) =>
        applyChat(current, {
          id,
          playerId: clientId,
          name: seat?.name ?? "?",
          text: verdict.text,
          ts: Date.now(),
        }),
      );
    } else {
      send("intent", { clientId, kind: "chat", id, text });
    }
  }, [clientId, commit, send]);

  const gameAction = useCallback((action: OnlineGameAction) => {
    const currentRoom = roomRef.current;
    const currentView = gameViewRef.current;
    if (!currentRoom || !currentView || currentRoom.status !== "playing") return;
    if (action.type === "next_hand" && currentRoom.hostId !== clientId) return;

    if (isHostRef.current) {
      const currentGame = hostGameRef.current;
      if (!currentGame || currentGame.gameId !== currentView.gameId) return;
      const next = applyOnlineAction(
        currentGame,
        clientId,
        action,
        currentRoom.seats,
        currentRoom.fillWithBots,
      );
      if (next !== currentGame) void publishGame(next);
      return;
    }

    const identity = identityRef.current;
    const host = currentRoom.seats.find((seat) => seat.id === currentRoom.hostId);
    if (!identity || !host?.publicKey) return;
    const intent = {
      actionId: `${clientId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      gameId: currentView.gameId,
      version: currentView.version,
      action,
    };
    void encryptFor(identity, host.publicKey, intent).then((encrypted) => {
      send("game_intent", { senderId: clientId, encrypted });
    }).catch(() => setError("Não foi possível proteger sua jogada. Tente reconectar."));
  }, [clientId, publishGame, send]);

  const leave = useCallback(() => {
    if (!isHostRef.current) send("intent", { clientId, kind: "leave" });
    if (channelRef.current) supabase.removeChannel(channelRef.current);
    channelRef.current = null;
    roomRef.current = null;
    hostGameRef.current = null;
    gameViewRef.current = null;
    setRoom(null);
    setGameView(null);
    setConnection("idle");
  }, [clientId, send]);

  return {
    room,
    connection,
    error,
    isHost,
    clientId,
    chatMutedFor,
    gameView,
    setReady,
    setBotFill,
    setGame,
    start,
    backToLobby,
    sendChat,
    gameAction,
    leave,
  };
}
