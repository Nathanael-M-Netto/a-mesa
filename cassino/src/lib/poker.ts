import {
  createShoe,
  shuffled,
  type PlayingCard,
  type RandomSource,
} from "@/lib/cards";

export type PokerPhase =
  | "preflop"
  | "flop"
  | "turn"
  | "river"
  | "settled"
  | "bankrupt";

export type PokerOutcome = "win" | "lose" | "push" | "fold";

export interface PokerState {
  phase: PokerPhase;
  shoe: PlayingCard[];
  player: PlayingCard[];
  rival: PlayingCard[];
  board: PlayingCard[];
  chips: number;
  rivalChips: number;
  pot: number;
  toCall: number;
  round: number;
  outcome: PokerOutcome | null;
  message: string;
}

export interface PokerHandValue {
  category: number;
  name: string;
  kickers: number[];
}

export const POKER_STARTING_CHIPS = 500;
export const SMALL_BLIND = 10;
export const BIG_BLIND = 20;

const CATEGORY_NAMES = [
  "carta alta",
  "um par",
  "dois pares",
  "trinca",
  "sequência",
  "flush",
  "full house",
  "quadra",
  "straight flush",
] as const;

function rankValue(card: PlayingCard): number {
  if (card.rank === "A") return 14;
  if (card.rank === "K") return 13;
  if (card.rank === "Q") return 12;
  if (card.rank === "J") return 11;
  return Number(card.rank);
}

function straightHigh(values: number[]): number | null {
  const unique = [...new Set(values)].sort((a, b) => b - a);
  if (unique.includes(14)) unique.push(1);
  for (let index = 0; index <= unique.length - 5; index += 1) {
    if (unique[index] - unique[index + 4] === 4) return unique[index];
  }
  return null;
}

export function evaluateFive(cards: PlayingCard[]): PokerHandValue {
  if (cards.length !== 5) throw new Error("Uma mão avaliada precisa ter cinco cartas.");
  const values = cards.map(rankValue).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const straight = straightHigh(values);
  const counts = [...new Set(values)]
    .map((value) => ({ value, count: values.filter((candidate) => candidate === value).length }))
    .sort((a, b) => b.count - a.count || b.value - a.value);

  let category = 0;
  let kickers = values;
  if (flush && straight) {
    category = 8;
    kickers = [straight];
  } else if (counts[0].count === 4) {
    category = 7;
    kickers = [counts[0].value, counts[1].value];
  } else if (counts[0].count === 3 && counts[1].count === 2) {
    category = 6;
    kickers = [counts[0].value, counts[1].value];
  } else if (flush) {
    category = 5;
  } else if (straight) {
    category = 4;
    kickers = [straight];
  } else if (counts[0].count === 3) {
    category = 3;
    kickers = [counts[0].value, ...counts.slice(1).map((item) => item.value).sort((a, b) => b - a)];
  } else if (counts[0].count === 2 && counts[1].count === 2) {
    category = 2;
    const pairs = counts.slice(0, 2).map((item) => item.value).sort((a, b) => b - a);
    kickers = [...pairs, counts[2].value];
  } else if (counts[0].count === 2) {
    category = 1;
    kickers = [counts[0].value, ...counts.slice(1).map((item) => item.value).sort((a, b) => b - a)];
  }

  return { category, name: CATEGORY_NAMES[category], kickers };
}

function combinations<T>(values: T[], count: number): T[][] {
  if (count === 0) return [[]];
  return values.flatMap((value, index) =>
    combinations(values.slice(index + 1), count - 1).map((rest) => [value, ...rest]),
  );
}

export function comparePokerValues(a: PokerHandValue, b: PokerHandValue): number {
  if (a.category !== b.category) return Math.sign(a.category - b.category);
  const length = Math.max(a.kickers.length, b.kickers.length);
  for (let index = 0; index < length; index += 1) {
    if ((a.kickers[index] ?? 0) !== (b.kickers[index] ?? 0)) {
      return Math.sign((a.kickers[index] ?? 0) - (b.kickers[index] ?? 0));
    }
  }
  return 0;
}

export function evaluatePokerHand(cards: PlayingCard[]): PokerHandValue {
  if (cards.length < 5) throw new Error("Texas Hold'em exige ao menos cinco cartas para avaliação.");
  return combinations(cards, 5)
    .map(evaluateFive)
    .sort((a, b) => comparePokerValues(b, a))[0];
}

function take(shoe: PlayingCard[], count: number): { cards: PlayingCard[]; shoe: PlayingCard[] } {
  if (count === 0) return { cards: [], shoe };
  return { cards: shoe.slice(-count), shoe: shoe.slice(0, -count) };
}

function dealRound(
  chips: number,
  rivalChips: number,
  round: number,
  random: RandomSource,
): PokerState {
  if (chips < BIG_BLIND || rivalChips < BIG_BLIND) {
    return {
      phase: "bankrupt",
      shoe: [],
      player: [],
      rival: [],
      board: [],
      chips,
      rivalChips,
      pot: 0,
      toCall: 0,
      round,
      outcome: null,
      message: chips < BIG_BLIND ? "Você ficou sem fichas para o blind." : "O rival ficou sem fichas.",
    };
  }

  let shoe = shuffled(createShoe(1), random);
  const player: PlayingCard[] = [];
  const rival: PlayingCard[] = [];
  for (let index = 0; index < 4; index += 1) {
    const drawn = take(shoe, 1);
    shoe = drawn.shoe;
    (index % 2 === 0 ? player : rival).push(drawn.cards[0]);
  }
  return {
    phase: "preflop",
    shoe,
    player,
    rival,
    board: [],
    chips: chips - SMALL_BLIND,
    rivalChips: rivalChips - BIG_BLIND,
    pot: SMALL_BLIND + BIG_BLIND,
    toCall: BIG_BLIND - SMALL_BLIND,
    round,
    outcome: null,
    message: `Small blind ${SMALL_BLIND}. Pague ${BIG_BLIND - SMALL_BLIND} ou aumente.`,
  };
}

export function createPokerGame(random: RandomSource = Math.random): PokerState {
  return dealRound(POKER_STARTING_CHIPS, POKER_STARTING_CHIPS, 1, random);
}

function settleShowdown(state: PokerState): PokerState {
  const playerValue = evaluatePokerHand([...state.player, ...state.board]);
  const rivalValue = evaluatePokerHand([...state.rival, ...state.board]);
  const comparison = comparePokerValues(playerValue, rivalValue);
  if (comparison > 0) {
    return {
      ...state,
      phase: "settled",
      chips: state.chips + state.pot,
      outcome: "win",
      message: `Você leva o pote com ${playerValue.name}.`,
    };
  }
  if (comparison < 0) {
    return {
      ...state,
      phase: "settled",
      rivalChips: state.rivalChips + state.pot,
      outcome: "lose",
      message: `O rival mostra ${rivalValue.name} e leva o pote.`,
    };
  }
  const half = Math.floor(state.pot / 2);
  return {
    ...state,
    phase: "settled",
    chips: state.chips + half,
    rivalChips: state.rivalChips + state.pot - half,
    outcome: "push",
    message: `Pote dividido: ${playerValue.name} para os dois.`,
  };
}

function advanceStreet(state: PokerState): PokerState {
  const revealCount = state.phase === "preflop" ? 3 : state.phase === "river" ? 0 : 1;
  const drawn = take(state.shoe, revealCount);
  const board = [...state.board, ...drawn.cards];
  if (state.phase === "river") return settleShowdown({ ...state, board });
  const nextPhase: PokerPhase =
    state.phase === "preflop" ? "flop" : state.phase === "flop" ? "turn" : "river";
  const streetLabel = nextPhase === "flop" ? "Flop" : nextPhase === "turn" ? "Turn" : "River";
  return {
    ...state,
    phase: nextPhase,
    shoe: drawn.shoe,
    board,
    toCall: 0,
    message: `${streetLabel} aberto. O rival passa a vez; sua ação.`,
  };
}

export function callOrCheck(state: PokerState): PokerState {
  if (["settled", "bankrupt"].includes(state.phase)) return state;
  if (state.toCall > state.chips) return foldPoker(state);
  return advanceStreet({
    ...state,
    chips: state.chips - state.toCall,
    pot: state.pot + state.toCall,
    toCall: 0,
  });
}

export function raisePoker(state: PokerState, amount: number): PokerState {
  if (["settled", "bankrupt"].includes(state.phase)) return state;
  const raise = Math.max(BIG_BLIND, Math.floor(amount));
  const playerCost = state.toCall + raise;
  if (playerCost > state.chips || raise > state.rivalChips) {
    return { ...state, message: "Não há fichas suficientes para esse aumento." };
  }
  return advanceStreet({
    ...state,
    chips: state.chips - playerCost,
    rivalChips: state.rivalChips - raise,
    pot: state.pot + playerCost + raise,
    toCall: 0,
    message: `Você aumenta ${raise}; o rival paga.`,
  });
}

export function foldPoker(state: PokerState): PokerState {
  if (["settled", "bankrupt"].includes(state.phase)) return state;
  return {
    ...state,
    phase: "settled",
    rivalChips: state.rivalChips + state.pot,
    outcome: "fold",
    message: "Você correu. O rival recolheu o pote.",
  };
}

export function nextPokerRound(
  state: PokerState,
  random: RandomSource = Math.random,
): PokerState {
  if (state.phase !== "settled") return state;
  return dealRound(state.chips, state.rivalChips, state.round + 1, random);
}
