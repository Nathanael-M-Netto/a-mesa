import {
  createShoe,
  shuffled,
  type PlayingCard,
  type RandomSource,
} from "@/lib/cards";

export const STARTING_CHIPS = 500;
export const MIN_BET = 10;
export const MAX_BET = 200;
const RESHUFFLE_AT = 32;

export type BlackjackPhase = "betting" | "player-turn" | "settled" | "bankrupt";
export type RoundOutcome = "blackjack" | "win" | "lose" | "push";

export interface HandValue {
  total: number;
  soft: boolean;
  blackjack: boolean;
  bust: boolean;
}

export interface BlackjackHand {
  cards: PlayingCard[];
  bet: number;
}

export interface BlackjackState {
  phase: BlackjackPhase;
  shoe: PlayingCard[];
  discard: PlayingCard[];
  player: BlackjackHand;
  dealer: PlayingCard[];
  chips: number;
  round: number;
  outcome: RoundOutcome | null;
  message: string;
}

function cardPoints(card: PlayingCard): number {
  if (card.rank === "A") return 11;
  if (["K", "Q", "J"].includes(card.rank)) return 10;
  return Number(card.rank);
}

export function evaluateHand(cards: PlayingCard[]): HandValue {
  let total = cards.reduce((sum, card) => sum + cardPoints(card), 0);
  let acesAsEleven = cards.filter((card) => card.rank === "A").length;
  while (total > 21 && acesAsEleven > 0) {
    total -= 10;
    acesAsEleven -= 1;
  }
  return {
    total,
    soft: acesAsEleven > 0,
    blackjack: cards.length === 2 && total === 21,
    bust: total > 21,
  };
}

export function createBlackjackGame(random: RandomSource = Math.random): BlackjackState {
  return {
    phase: "betting",
    shoe: shuffled(createShoe(4), random),
    discard: [],
    player: { cards: [], bet: 0 },
    dealer: [],
    chips: STARTING_CHIPS,
    round: 1,
    outcome: null,
    message: "Escolha sua aposta para abrir a mesa.",
  };
}

function prepareShoe(state: BlackjackState, random: RandomSource): BlackjackState {
  if (state.shoe.length >= RESHUFFLE_AT) return state;
  const recycledCards = [...state.shoe, ...state.discard];
  return {
    ...state,
    shoe: shuffled(
      recycledCards.length >= 52 ? recycledCards : createShoe(4),
      random,
    ),
    discard: [],
  };
}

function draw(shoe: PlayingCard[]): { card: PlayingCard; shoe: PlayingCard[] } {
  const card = shoe.at(-1);
  if (!card) throw new Error("O shoe ficou sem cartas.");
  return { card, shoe: shoe.slice(0, -1) };
}

function payout(
  state: BlackjackState,
  outcome: RoundOutcome,
  message: string,
): BlackjackState {
  const multiplier: Record<RoundOutcome, number> = {
    blackjack: 2.5,
    win: 2,
    push: 1,
    lose: 0,
  };
  return {
    ...state,
    phase: "settled",
    chips: state.chips + state.player.bet * multiplier[outcome],
    outcome,
    message,
  };
}

function settleAgainstDealer(state: BlackjackState): BlackjackState {
  let next = state;
  let dealerValue = evaluateHand(next.dealer);

  while (dealerValue.total < 17) {
    const drawn = draw(next.shoe);
    next = { ...next, shoe: drawn.shoe, dealer: [...next.dealer, drawn.card] };
    dealerValue = evaluateHand(next.dealer);
  }

  const playerValue = evaluateHand(next.player.cards);
  if (dealerValue.bust) return payout(next, "win", "A banca estourou. A mesa é sua.");
  if (playerValue.total > dealerValue.total) return payout(next, "win", "Você venceu a banca.");
  if (playerValue.total < dealerValue.total) return payout(next, "lose", "A banca levou esta mão.");
  return payout(next, "push", "Empate. Sua aposta voltou para a pilha.");
}

export function placeBet(
  state: BlackjackState,
  amount: number,
  random: RandomSource = Math.random,
): BlackjackState {
  if (state.phase !== "betting") return state;
  const normalized = Math.floor(amount);
  if (normalized < MIN_BET || normalized > MAX_BET || normalized > state.chips) {
    return { ...state, message: `Aposta entre ${MIN_BET} e ${Math.min(MAX_BET, state.chips)} fichas.` };
  }

  let next = prepareShoe(state, random);
  const hands = { player: [] as PlayingCard[], dealer: [] as PlayingCard[] };
  for (let index = 0; index < 4; index += 1) {
    const drawn = draw(next.shoe);
    next = { ...next, shoe: drawn.shoe };
    if (index % 2 === 0) hands.player.push(drawn.card);
    else hands.dealer.push(drawn.card);
  }

  next = {
    ...next,
    phase: "player-turn",
    chips: next.chips - normalized,
    player: { cards: hands.player, bet: normalized },
    dealer: hands.dealer,
    outcome: null,
    message: "Sua vez: peça, pare ou dobre.",
  };

  const playerValue = evaluateHand(next.player.cards);
  const dealerValue = evaluateHand(next.dealer);
  if (playerValue.blackjack && dealerValue.blackjack) {
    return payout(next, "push", "Dois blackjacks. A mão empatou.");
  }
  if (playerValue.blackjack) {
    return payout(next, "blackjack", "Blackjack natural. Pagamento de 3 para 2.");
  }
  if (dealerValue.blackjack) {
    return payout(next, "lose", "Blackjack da banca.");
  }
  return next;
}

export function hit(state: BlackjackState): BlackjackState {
  if (state.phase !== "player-turn") return state;
  const drawn = draw(state.shoe);
  const next = {
    ...state,
    shoe: drawn.shoe,
    player: { ...state.player, cards: [...state.player.cards, drawn.card] },
  };
  const value = evaluateHand(next.player.cards);
  if (value.bust) return payout(next, "lose", `Você estourou com ${value.total}.`);
  if (value.total === 21) return settleAgainstDealer(next);
  return { ...next, message: `${value.total}. Pedir outra ou parar?` };
}

export function stand(state: BlackjackState): BlackjackState {
  if (state.phase !== "player-turn") return state;
  return settleAgainstDealer(state);
}

export function canDouble(state: BlackjackState): boolean {
  return (
    state.phase === "player-turn" &&
    state.player.cards.length === 2 &&
    state.chips >= state.player.bet
  );
}

export function doubleDown(state: BlackjackState): BlackjackState {
  if (!canDouble(state)) return state;
  const extraBet = state.player.bet;
  const drawn = draw(state.shoe);
  const next: BlackjackState = {
    ...state,
    shoe: drawn.shoe,
    chips: state.chips - extraBet,
    player: {
      cards: [...state.player.cards, drawn.card],
      bet: state.player.bet + extraBet,
    },
  };
  const value = evaluateHand(next.player.cards);
  if (value.bust) return payout(next, "lose", `Você dobrou e estourou com ${value.total}.`);
  return settleAgainstDealer(next);
}

export function nextRound(state: BlackjackState): BlackjackState {
  if (state.phase !== "settled") return state;
  const discard = [...state.discard, ...state.player.cards, ...state.dealer];
  if (state.chips < MIN_BET) {
    return {
      ...state,
      phase: "bankrupt",
      discard,
      player: { cards: [], bet: 0 },
      dealer: [],
      message: "Suas fichas acabaram. A casa oferece uma nova sessão.",
    };
  }
  return {
    ...state,
    phase: "betting",
    discard,
    player: { cards: [], bet: 0 },
    dealer: [],
    round: state.round + 1,
    outcome: null,
    message: "Nova mão. Faça sua aposta.",
  };
}
