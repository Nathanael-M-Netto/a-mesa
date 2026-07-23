export type Suit = "clubs" | "diamonds" | "hearts" | "spades";
export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type RandomSource = () => number;

export const SUITS: Suit[] = ["clubs", "diamonds", "hearts", "spades"];
export const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

export const SUIT_SYMBOL: Record<Suit, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};

export function makeCard(rank: Rank, suit: Suit, id = `${rank}-${suit}`): PlayingCard {
  return { id, rank, suit };
}

export function createShoe(deckCount = 4): PlayingCard[] {
  return Array.from({ length: deckCount }, (_, deckIndex) =>
    SUITS.flatMap((suit) =>
      RANKS.map((rank) => makeCard(rank, suit, `d${deckIndex}-${rank}-${suit}`)),
    ),
  ).flat();
}

export function shuffled<T>(values: T[], random: RandomSource = Math.random): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}
