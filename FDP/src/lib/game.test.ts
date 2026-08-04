import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyBid,
  applyCardPlay,
  dealRound,
  getActivePlayers,
  getForbiddenBid,
  initGame,
  lowestAllowedBid,
  startNextTrick,
} from './game';
import type { GameState } from './types';

/** Monta a mesa e distribui a rodada pedida (o `initGame` já dá a primeira). */
function rodada(jogadores: number, round: number): GameState {
  const base = initGame(jogadores, jogadores);
  return dealRound({ ...base, round });
}

/** Todo mundo palpita, em ordem, com o valor que vier da função. */
function todosPalpitam(state: GameState, escolha: (s: GameState, id: number) => number): GameState {
  let cur = state;
  const ativos = getActivePlayers(cur.players);
  for (let i = 0; i < ativos.length; i++) {
    const id = cur.currentBidderId;
    cur = applyBid(cur, id, escolha(cur, id));
  }
  return cur;
}

test('a soma dos palpites nunca fecha o número de vazas', () => {
  // O carteador é o último a falar justamente pra ficar com a conta na mão.
  // Se ele pudesse fechar, ninguém precisaria perder ponto na rodada.
  for (let round = 1; round <= 4; round++) {
    const state = rodada(3, round);
    const fechado = todosPalpitam(state, (s, id) => lowestAllowedBid(s, id));
    const soma = getActivePlayers(fechado.players).reduce((acc, p) => acc + (p.bid ?? 0), 0);
    assert.notEqual(soma, round, `rodada ${round}: a mesa fechou a conta em ${soma}`);
  }
});

test('o palpite proibido é sempre o do carteador, e só quando ele fecha a conta', () => {
  const state = rodada(3, 3);
  assert.equal(getForbiddenBid(state), null, 'ninguém falou ainda — nada proibido');

  // Todos menos o carteador palpitam 1: faltando 1 pra fechar 3.
  let cur = state;
  const ativos = getActivePlayers(cur.players);
  for (const p of ativos) {
    if (p.id === cur.dealerPlayerId) continue;
    cur = applyBid(cur, p.id, 1);
  }
  assert.equal(getForbiddenBid(cur), 1, 'o carteador não pode dizer 1 aqui');
  assert.notEqual(lowestAllowedBid(cur, cur.dealerPlayerId), 1);
});

test('quem leva a vaza é quem sai na próxima', () => {
  let cur = rodada(3, 2);
  cur = todosPalpitam(cur, (s, id) => lowestAllowedBid(s, id));
  assert.equal(cur.phase, 'playing');

  const ativos = getActivePlayers(cur.players);
  for (let i = 0; i < ativos.length; i++) {
    const quem = cur.currentPlayerId;
    const mao = cur.players.find((p) => p.id === quem)!.hand;
    cur = applyCardPlay(cur, quem, mao[0].id);
  }

  assert.equal(cur.phase, 'trick-end');
  assert.ok(cur.trickWinnerId !== null);
  const depois = startNextTrick(cur);
  assert.equal(depois.currentPlayerId, cur.trickWinnerId, 'a saída não foi pra quem ganhou');
  assert.equal(depois.trickLeaderId, cur.trickWinnerId);
});

test('a vaza corre sempre no sentido da mesa, a partir de quem saiu', () => {
  let cur = rodada(4, 2);
  cur = todosPalpitam(cur, (s, id) => lowestAllowedBid(s, id));

  const ativos = getActivePlayers(cur.players);
  const ordemEsperada: number[] = [];
  const inicio = ativos.findIndex((p) => p.id === cur.trickLeaderId);
  for (let i = 0; i < ativos.length; i++) {
    ordemEsperada.push(ativos[(inicio + i) % ativos.length].id);
  }

  const ordemReal: number[] = [];
  for (let i = 0; i < ativos.length; i++) {
    ordemReal.push(cur.currentPlayerId);
    const mao = cur.players.find((p) => p.id === cur.currentPlayerId)!.hand;
    cur = applyCardPlay(cur, cur.currentPlayerId, mao[0].id);
  }

  assert.deepEqual(ordemReal, ordemEsperada);
});

test('o palpite também corre no sentido da mesa, começando depois do carteador', () => {
  const state = rodada(4, 3);
  const ativos = getActivePlayers(state.players);
  const dealerIdx = ativos.findIndex((p) => p.id === state.dealerPlayerId);
  assert.equal(state.currentBidderId, ativos[(dealerIdx + 1) % ativos.length].id);

  let cur = state;
  const ordem: number[] = [];
  for (let i = 0; i < ativos.length; i++) {
    ordem.push(cur.currentBidderId);
    cur = applyBid(cur, cur.currentBidderId, lowestAllowedBid(cur, cur.currentBidderId));
  }
  const esperada = ativos.map((_, i) => ativos[(dealerIdx + 1 + i) % ativos.length].id);
  assert.deepEqual(ordem, esperada);
});

test('na rodada 1 cada um recebe uma carta só', () => {
  const state = rodada(3, 1);
  for (const p of getActivePlayers(state.players)) {
    assert.equal(p.hand.length, 1, `${p.name} recebeu ${p.hand.length} cartas`);
  }
  assert.ok(state.vira, 'a vira precisa sair pra definir a manilha');
});
