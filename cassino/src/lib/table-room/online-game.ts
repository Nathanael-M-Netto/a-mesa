import { evaluateHand } from "@/lib/blackjack";
import { createShoe, shuffled, type PlayingCard, type RandomSource } from "@/lib/cards";
import { comparePokerValues, evaluatePokerHand } from "@/lib/poker";
import type { TableGame, TableSeat } from "./logic";

export const ONLINE_BET = 20;

export interface OnlineParticipant {
  id: string;
  name: string;
  isBot: boolean;
  chips: number;
}

interface OnlineBaseState {
  gameId: string;
  version: number;
  round: number;
  message: string;
}

export type OnlineBlackjackStatus =
  | "playing"
  | "stood"
  | "blackjack"
  | "bust"
  | "win"
  | "lose"
  | "push";

export interface OnlineBlackjackPlayer extends OnlineParticipant {
  cards: PlayingCard[];
  bet: number;
  status: OnlineBlackjackStatus;
}

export interface OnlineBlackjackState extends OnlineBaseState {
  kind: "blackjack";
  phase: "player-turn" | "dealer-turn" | "settled" | "bankrupt";
  shoe: PlayingCard[];
  dealer: PlayingCard[];
  players: OnlineBlackjackPlayer[];
  actingPlayerId: string | null;
}

export interface OnlinePokerPlayer extends OnlineParticipant {
  cards: PlayingCard[];
  bet: number;
  folded: boolean;
  allIn: boolean;
}

export interface OnlinePokerState extends OnlineBaseState {
  kind: "poker";
  phase: "preflop" | "flop" | "turn" | "river" | "settled" | "bankrupt";
  shoe: PlayingCard[];
  board: PlayingCard[];
  players: OnlinePokerPlayer[];
  pot: number;
  currentBet: number;
  actedIds: string[];
  actingPlayerId: string | null;
  dealerIndex: number;
}

export type OnlineGameState = OnlineBlackjackState | OnlinePokerState;

export interface OnlineBlackjackView extends Omit<OnlineBlackjackState, "shoe" | "dealer" | "players"> {
  dealer: Array<PlayingCard | null>;
  players: OnlineBlackjackPlayer[];
  selfId: string | null;
  canAct: boolean;
}

export interface OnlinePokerView extends Omit<OnlinePokerState, "shoe" | "players"> {
  players: Array<Omit<OnlinePokerPlayer, "cards"> & { cards: Array<PlayingCard | null> }>;
  selfId: string | null;
  canAct: boolean;
  toCall: number;
}

export type OnlineGameView = OnlineBlackjackView | OnlinePokerView;

export type OnlineGameAction =
  | { type: "hit" }
  | { type: "stand" }
  | { type: "double" }
  | { type: "fold" }
  | { type: "call" }
  | { type: "raise"; amount: number }
  | { type: "next_hand" };

function take(shoe: PlayingCard[], count = 1): { cards: PlayingCard[]; shoe: PlayingCard[] } {
  if (shoe.length < count) throw new Error("O shoe ficou sem cartas.");
  return { cards: shoe.slice(-count), shoe: shoe.slice(0, -count) };
}

function participants(
  seats: TableSeat[],
  game: TableGame,
  fillWithBots: boolean,
  previous?: OnlineGameState,
): OnlineParticipant[] {
  const oldChips = new Map(previous?.kind === game
    ? previous.players.map((player) => [player.id, player.chips] as const)
    : []);
  const humans = seats
    .filter((seat) => seat.connected && !seat.isBot)
    .slice(0, 6)
    .map((seat) => ({
      id: seat.id,
      name: seat.name,
      isBot: false,
      chips: oldChips.get(seat.id) ?? seat.chips,
    }));
  const target = game === "poker" ? 2 : 3;
  const bots: OnlineParticipant[] = [];
  if (fillWithBots) {
    const names = game === "poker" ? ["Rival Marlow"] : ["Ruby", "Marlow"];
    for (let index = humans.length; index < target; index += 1) {
      const id = `bot-${game}-${index}`;
      bots.push({
        id,
        name: names[index - humans.length] ?? `Convidado ${index + 1}`,
        isBot: true,
        chips: oldChips.get(id) ?? 500,
      });
    }
  }
  return [...humans, ...bots];
}

function nextId(prefix: string, round: number): string {
  return `${prefix}-${round}-${Date.now().toString(36)}`;
}

function dealBlackjack(
  players: OnlineParticipant[],
  round: number,
  random: RandomSource,
  gameId = nextId("blackjack", round),
): OnlineBlackjackState {
  const funded = players.filter((player) => player.chips >= ONLINE_BET);
  if (!funded.length) {
    return {
      kind: "blackjack", gameId, version: 1, round, phase: "bankrupt",
      shoe: [], dealer: [], players: [], actingPlayerId: null,
      message: "A mesa ficou sem jogadores com fichas para a aposta mínima.",
    };
  }
  let shoe = shuffled(createShoe(4), random);
  const dealt = funded.map((player) => ({
    ...player,
    chips: player.chips - ONLINE_BET,
    cards: [] as PlayingCard[],
    bet: ONLINE_BET,
    status: "playing" as OnlineBlackjackStatus,
  }));
  const dealer: PlayingCard[] = [];
  for (let pass = 0; pass < 2; pass += 1) {
    for (const player of dealt) {
      const draw = take(shoe);
      shoe = draw.shoe;
      player.cards.push(draw.cards[0]);
    }
    const draw = take(shoe);
    shoe = draw.shoe;
    dealer.push(draw.cards[0]);
  }
  for (const player of dealt) {
    if (evaluateHand(player.cards).blackjack) player.status = "blackjack";
  }
  const state: OnlineBlackjackState = {
    kind: "blackjack", gameId, version: 1, round, phase: "player-turn",
    shoe, dealer, players: dealt, actingPlayerId: null,
    message: "A mesa abriu. Cada cadeira joga contra a banca.",
  };
  if (evaluateHand(dealer).blackjack) return settleBlackjack(state);
  return advanceBlackjack(state);
}

function settleBlackjack(source: OnlineBlackjackState): OnlineBlackjackState {
  let state = { ...source, phase: "dealer-turn" as const, actingPlayerId: null };
  let dealerValue = evaluateHand(state.dealer);
  while (dealerValue.total < 17) {
    const draw = take(state.shoe);
    state = { ...state, shoe: draw.shoe, dealer: [...state.dealer, draw.cards[0]] };
    dealerValue = evaluateHand(state.dealer);
  }
  const dealerNatural = dealerValue.blackjack;
  const players = state.players.map((player) => {
    const value = evaluateHand(player.cards);
    let status: OnlineBlackjackStatus = player.status;
    let multiplier = 0;
    if (value.bust || player.status === "bust") status = "bust";
    else if (value.blackjack && dealerNatural) { status = "push"; multiplier = 1; }
    else if (value.blackjack) { status = "blackjack"; multiplier = 2.5; }
    else if (dealerNatural) status = "lose";
    else if (dealerValue.bust || value.total > dealerValue.total) { status = "win"; multiplier = 2; }
    else if (value.total === dealerValue.total) { status = "push"; multiplier = 1; }
    else status = "lose";
    return { ...player, status, chips: player.chips + player.bet * multiplier };
  });
  return {
    ...state,
    version: source.version + 1,
    phase: "settled",
    players,
    message: dealerValue.bust
      ? `A banca estourou com ${dealerValue.total}.`
      : `A banca fechou em ${dealerValue.total}.`,
  };
}

function advanceBlackjack(source: OnlineBlackjackState): OnlineBlackjackState {
  let state = source;
  for (let guard = 0; guard < 40; guard += 1) {
    const next = state.players.find((player) => player.status === "playing");
    if (!next) return settleBlackjack(state);
    if (!next.isBot) return { ...state, actingPlayerId: next.id, message: `Vez de ${next.name}.` };
    const value = evaluateHand(next.cards);
    if (value.total < 16) {
      const draw = take(state.shoe);
      const cards = [...next.cards, draw.cards[0]];
      const bust = evaluateHand(cards).bust;
      state = {
        ...state,
        shoe: draw.shoe,
        players: state.players.map((player) => player.id === next.id
          ? { ...player, cards, status: bust ? "bust" : "playing" }
          : player),
      };
    } else {
      state = {
        ...state,
        players: state.players.map((player) => player.id === next.id
          ? { ...player, status: "stood" }
          : player),
      };
    }
  }
  return state;
}

function actBlackjack(
  source: OnlineBlackjackState,
  actorId: string,
  action: OnlineGameAction,
): OnlineBlackjackState {
  if (source.phase !== "player-turn" || source.actingPlayerId !== actorId) return source;
  const actor = source.players.find((player) => player.id === actorId);
  if (!actor || actor.status !== "playing") return source;
  let state = source;
  if (action.type === "hit" || action.type === "double") {
    if (action.type === "double" && (actor.cards.length !== 2 || actor.chips < actor.bet)) return source;
    const draw = take(source.shoe);
    const cards = [...actor.cards, draw.cards[0]];
    const value = evaluateHand(cards);
    state = {
      ...source,
      shoe: draw.shoe,
      players: source.players.map((player) => player.id === actorId ? {
        ...player,
        cards,
        chips: action.type === "double" ? player.chips - player.bet : player.chips,
        bet: action.type === "double" ? player.bet * 2 : player.bet,
        status: value.bust ? "bust" : action.type === "double" || value.total === 21 ? "stood" : "playing",
      } : player),
    };
  } else if (action.type === "stand") {
    state = {
      ...source,
      players: source.players.map((player) => player.id === actorId
        ? { ...player, status: "stood" }
        : player),
    };
  } else return source;
  return advanceBlackjack({ ...state, version: source.version + 1 });
}

function nextEligible(players: OnlinePokerPlayer[], from: number): OnlinePokerPlayer | null {
  for (let offset = 1; offset <= players.length; offset += 1) {
    const player = players[(from + offset) % players.length];
    if (!player.folded && !player.allIn) return player;
  }
  return null;
}

function settlePoker(source: OnlinePokerState): OnlinePokerState {
  const active = source.players.filter((player) => !player.folded);
  let winners = active;
  if (active.length > 1) {
    const values = active.map((player) => ({
      player,
      value: evaluatePokerHand([...player.cards, ...source.board]),
    }));
    values.sort((a, b) => comparePokerValues(b.value, a.value));
    winners = values
      .filter((entry) => comparePokerValues(entry.value, values[0].value) === 0)
      .map((entry) => entry.player);
  }
  const share = Math.floor(source.pot / Math.max(1, winners.length));
  let remainder = source.pot - share * winners.length;
  const winnerIds = new Set(winners.map((player) => player.id));
  const players = source.players.map((player) => {
    if (!winnerIds.has(player.id)) return player;
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return { ...player, chips: player.chips + share + extra };
  });
  return {
    ...source,
    version: source.version + 1,
    phase: "settled",
    players,
    actingPlayerId: null,
    message: winners.length === 1 ? `${winners[0].name} levou o pote.` : "O pote foi dividido.",
  };
}

function openStreet(source: OnlinePokerState): OnlinePokerState {
  if (source.phase === "river") return settlePoker(source);
  const count = source.phase === "preflop" ? 3 : 1;
  const draw = take(source.shoe, count);
  const phase = source.phase === "preflop" ? "flop" : source.phase === "flop" ? "turn" : "river";
  const first = nextEligible(source.players, source.dealerIndex);
  return {
    ...source,
    phase,
    shoe: draw.shoe,
    board: [...source.board, ...draw.cards],
    players: source.players.map((player) => ({ ...player, bet: 0 })),
    currentBet: 0,
    actedIds: [],
    actingPlayerId: first?.id ?? null,
    message: `${phase.toUpperCase()} aberto.`,
  };
}

function bettingComplete(state: OnlinePokerState): boolean {
  const active = state.players.filter((player) => !player.folded && !player.allIn);
  return active.every((player) => state.actedIds.includes(player.id) && player.bet === state.currentBet);
}

function advancePoker(source: OnlinePokerState): OnlinePokerState {
  let state = source;
  for (let guard = 0; guard < 80; guard += 1) {
    if (state.players.filter((player) => !player.folded).length <= 1) return settlePoker(state);
    if (bettingComplete(state)) {
      state = openStreet(state);
      if (state.phase === "settled") return state;
    }
    const actor = state.players.find((player) => player.id === state.actingPlayerId);
    if (!actor) return openStreet(state);
    if (!actor.isBot) return { ...state, message: `Vez de ${actor.name}.` };
    const call = Math.max(0, state.currentBet - actor.bet);
    if (call > actor.chips) {
      state = pokerAction(state, actor.id, { type: "fold" }, false);
    } else {
      state = pokerAction(state, actor.id, { type: "call" }, false);
    }
  }
  return state;
}

function pokerAction(
  source: OnlinePokerState,
  actorId: string,
  action: OnlineGameAction,
  autoAdvance = true,
): OnlinePokerState {
  if (["settled", "bankrupt"].includes(source.phase) || source.actingPlayerId !== actorId) return source;
  const index = source.players.findIndex((player) => player.id === actorId);
  const actor = source.players[index];
  if (!actor || actor.folded || actor.allIn) return source;
  let currentBet = source.currentBet;
  let actedIds = [...source.actedIds];
  let players = source.players;
  if (action.type === "fold") {
    players = players.map((player) => player.id === actorId ? { ...player, folded: true } : player);
    actedIds.push(actorId);
  } else if (action.type === "call") {
    const due = Math.max(0, currentBet - actor.bet);
    const paid = Math.min(due, actor.chips);
    players = players.map((player) => player.id === actorId
      ? { ...player, chips: player.chips - paid, bet: player.bet + paid, allIn: player.chips === paid }
      : player);
    actedIds.push(actorId);
  } else if (action.type === "raise") {
    const raise = Math.max(ONLINE_BET, Math.floor(action.amount));
    const due = Math.max(0, currentBet - actor.bet);
    const cost = due + raise;
    if (cost > actor.chips) return source;
    players = players.map((player) => player.id === actorId
      ? { ...player, chips: player.chips - cost, bet: player.bet + cost, allIn: player.chips === cost }
      : player);
    currentBet = actor.bet + cost;
    actedIds = [actorId];
  } else return source;
  const contributed = players.reduce((sum, player) => sum + player.bet, 0)
    - source.players.reduce((sum, player) => sum + player.bet, 0);
  const next = nextEligible(players, index);
  const state: OnlinePokerState = {
    ...source,
    version: source.version + 1,
    players,
    pot: source.pot + contributed,
    currentBet,
    actedIds: [...new Set(actedIds)],
    actingPlayerId: next?.id ?? null,
  };
  return autoAdvance ? advancePoker(state) : state;
}

function dealPoker(
  players: OnlineParticipant[],
  round: number,
  random: RandomSource,
  gameId = nextId("poker", round),
): OnlinePokerState {
  const funded = players.filter((player) => player.chips >= ONLINE_BET);
  if (funded.length < 2) {
    return {
      kind: "poker", gameId, version: 1, round, phase: "bankrupt",
      shoe: [], board: [], players: [], pot: 0, currentBet: 0, actedIds: [],
      actingPlayerId: null, dealerIndex: 0,
      message: "São necessárias duas cadeiras com fichas para abrir o Hold’em.",
    };
  }
  let shoe = shuffled(createShoe(1), random);
  const dealt: OnlinePokerPlayer[] = funded.map((player) => ({
    ...player, cards: [], bet: 0, folded: false, allIn: false,
  }));
  for (let pass = 0; pass < 2; pass += 1) {
    for (const player of dealt) {
      const draw = take(shoe);
      shoe = draw.shoe;
      player.cards.push(draw.cards[0]);
    }
  }
  const dealerIndex = (round - 1) % dealt.length;
  const smallIndex = (dealerIndex + 1) % dealt.length;
  const bigIndex = (dealerIndex + 2) % dealt.length;
  const small = Math.min(10, dealt[smallIndex].chips);
  const big = Math.min(20, dealt[bigIndex].chips);
  dealt[smallIndex] = { ...dealt[smallIndex], chips: dealt[smallIndex].chips - small, bet: small };
  dealt[bigIndex] = { ...dealt[bigIndex], chips: dealt[bigIndex].chips - big, bet: big };
  const first = nextEligible(dealt, bigIndex);
  const state: OnlinePokerState = {
    kind: "poker", gameId, version: 1, round, phase: "preflop",
    shoe, board: [], players: dealt, pot: small + big, currentBet: big,
    actedIds: [], actingPlayerId: first?.id ?? null, dealerIndex,
    message: "Blinds colocados. A ação começou.",
  };
  return advancePoker(state);
}

export function createOnlineGame(
  game: TableGame,
  seats: TableSeat[],
  fillWithBots: boolean,
  random: RandomSource = Math.random,
  previous?: OnlineGameState,
): OnlineGameState {
  const nextRound = (previous?.round ?? 0) + 1;
  const playing = participants(seats, game, fillWithBots, previous);
  return game === "blackjack"
    ? dealBlackjack(playing, nextRound, random)
    : dealPoker(playing, nextRound, random);
}

export function applyOnlineAction(
  state: OnlineGameState,
  actorId: string,
  action: OnlineGameAction,
  seats: TableSeat[] = [],
  fillWithBots = true,
  random: RandomSource = Math.random,
): OnlineGameState {
  if (action.type === "next_hand") {
    if (state.phase !== "settled" && state.phase !== "bankrupt") return state;
    const syntheticSeats = state.players.filter((player) => !player.isBot).map((player) => ({
      id: player.id, name: player.name, connected: true, ready: true,
      chips: player.chips, joinedAt: 0,
    }));
    return createOnlineGame(state.kind, seats.length ? seats : syntheticSeats, fillWithBots, random, state);
  }
  return state.kind === "blackjack"
    ? actBlackjack(state, actorId, action)
    : pokerAction(state, actorId, action);
}

/**
 * Tira o baralho do objeto DE VERDADE.
 *
 * `Omit<Estado, "shoe">` só existe em tempo de compilação: com `...state` o
 * `shoe` seguia viajando no broadcast, então qualquer um escutando o canal
 * sabia a ordem das próximas cartas — trapaça completa no Blackjack e no
 * Poker. A projeção é a barreira de sigilo; ela precisa remover em runtime.
 */
function withoutShoe<T extends { shoe: unknown }>(state: T): Omit<T, "shoe"> {
  const copy: Partial<T> = { ...state };
  delete copy.shoe;
  return copy as Omit<T, "shoe">;
}

export function projectOnlineGame(state: OnlineGameState, selfId: string | null): OnlineGameView {
  if (state.kind === "blackjack") {
    const revealDealer = state.phase === "settled" || state.phase === "bankrupt";
    return {
      ...withoutShoe(state),
      dealer: state.dealer.map((card, index) => revealDealer || index === 0 ? card : null),
      players: state.players.map((player) => ({ ...player, cards: [...player.cards] })),
      selfId,
      canAct: state.actingPlayerId === selfId,
    };
  }
  const showdown = state.phase === "settled";
  const self = state.players.find((player) => player.id === selfId);
  // No showdown só abre a mão de quem foi até o fim. Quem correu leva as
  // cartas embora — mostrar o blefe de quem desistiu entrega leitura de graça
  // pras próximas mãos, e na mesa de verdade ninguém é obrigado a virar.
  return {
    ...withoutShoe(state),
    players: state.players.map((player) => {
      const open = player.id === selfId || (showdown && !player.folded);
      return { ...player, cards: player.cards.map((card) => open ? card : null) };
    }),
    selfId,
    canAct: state.actingPlayerId === selfId,
    toCall: self ? Math.max(0, state.currentBet - self.bet) : 0,
  };
}

export function shouldAcceptGameView(
  current: OnlineGameView | null,
  incoming: OnlineGameView,
  activeGameId: string | null,
): boolean {
  if (!incoming?.gameId || (activeGameId && incoming.gameId !== activeGameId)) return false;
  if (!current || current.gameId !== incoming.gameId) return true;
  return incoming.version >= current.version;
}
