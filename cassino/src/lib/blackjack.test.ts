import assert from "node:assert/strict";
import test from "node:test";
import { evaluateHand, placeBet, STARTING_CHIPS, type BlackjackState } from "./blackjack";
import { createShoe, makeCard, type PlayingCard } from "./cards";

test("ás vale 1 quando 11 estouraria", () => {
  const hand = [makeCard("A", "spades"), makeCard("9", "hearts"), makeCard("8", "clubs")];
  assert.deepEqual(evaluateHand(hand), {
    total: 18,
    soft: false,
    blackjack: false,
    bust: false,
  });
});

test("ás + figura é blackjack natural", () => {
  const value = evaluateHand([makeCard("A", "spades"), makeCard("K", "hearts")]);
  assert.equal(value.total, 21);
  assert.equal(value.blackjack, true);
});

test("blackjack paga três para dois", () => {
  // draw() remove do fim: jogador, dealer, jogador, dealer.
  const filler = Array.from({ length: 32 }, (_, index) =>
    makeCard("2", "clubs", `filler-${index}`),
  );
  const rigged: PlayingCard[] = [
    ...filler,
    makeCard("9", "clubs", "dealer-2"),
    makeCard("K", "hearts", "player-2"),
    makeCard("7", "diamonds", "dealer-1"),
    makeCard("A", "spades", "player-1"),
  ];
  const state: BlackjackState = {
    phase: "betting",
    shoe: rigged,
    discard: [],
    player: { cards: [], bet: 0 },
    dealer: [],
    chips: STARTING_CHIPS,
    round: 1,
    outcome: null,
    message: "",
  };
  const result = placeBet(state, 20, () => 0.5);
  assert.equal(result.outcome, "blackjack");
  assert.equal(result.chips, STARTING_CHIPS + 30);
});

test("embaralha novamente sem duplicar cartas físicas", () => {
  const fullShoe = createShoe(4);
  const state: BlackjackState = {
    phase: "betting",
    shoe: fullShoe.slice(0, 20),
    discard: fullShoe.slice(20),
    player: { cards: [], bet: 0 },
    dealer: [],
    chips: STARTING_CHIPS,
    round: 12,
    outcome: null,
    message: "",
  };

  const result = placeBet(state, 20, () => 0.5);
  const inPlay = [...result.shoe, ...result.player.cards, ...result.dealer];

  assert.equal(inPlay.length, fullShoe.length);
  assert.equal(new Set(inPlay.map((card) => card.id)).size, fullShoe.length);
});
