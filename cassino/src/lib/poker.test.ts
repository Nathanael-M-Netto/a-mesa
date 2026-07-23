import assert from "node:assert/strict";
import test from "node:test";
import { callOrCheck, createPokerGame, evaluatePokerHand } from "./poker";
import { makeCard, seededRandom, type Rank, type Suit } from "./cards";

const card = (rank: Rank, suit: Suit) => makeCard(rank, suit, `${rank}-${suit}`);

test("reconhece straight flush", () => {
  const value = evaluatePokerHand([
    card("10", "spades"), card("J", "spades"), card("Q", "spades"),
    card("K", "spades"), card("A", "spades"), card("2", "clubs"), card("3", "hearts"),
  ]);
  assert.equal(value.category, 8);
  assert.equal(value.name, "straight flush");
});

test("ás pode fechar sequência baixa", () => {
  const value = evaluatePokerHand([
    card("A", "spades"), card("2", "clubs"), card("3", "hearts"),
    card("4", "diamonds"), card("5", "spades"), card("K", "clubs"), card("9", "hearts"),
  ]);
  assert.equal(value.category, 4);
  assert.deepEqual(value.kickers, [5]);
});

test("dois pares desempata pelo par mais alto", () => {
  const value = evaluatePokerHand([
    card("K", "spades"), card("K", "clubs"), card("4", "hearts"),
    card("4", "diamonds"), card("A", "spades"), card("2", "clubs"), card("3", "hearts"),
  ]);
  assert.equal(value.category, 2);
  assert.deepEqual(value.kickers, [13, 4, 14]);
});

test("uma mão completa termina com cinco cartas comunitárias", () => {
  let game = createPokerGame(seededRandom(2108));
  game = callOrCheck(game);
  game = callOrCheck(game);
  game = callOrCheck(game);
  game = callOrCheck(game);
  assert.equal(game.phase, "settled");
  assert.equal(game.board.length, 5);
});
