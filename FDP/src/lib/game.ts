import { GameState, Player, PlayedCard, RoundResult, Value } from './types';
import { createDeck, getCardStrength, getManilhaValue, getTrickWinnerId, shuffle } from './deck';

export function getActivePlayers(players: Player[]): Player[] {
  return players.filter((p) => !p.eliminated);
}

export function nextActivePlayerId(players: Player[], currentId: number): number {
  const active = getActivePlayers(players);
  const idx = active.findIndex((p) => p.id === currentId);
  return active[(idx + 1) % active.length].id;
}

// The active player at/after `fromId` (in seat order) who still holds cards.
// Card counts only ever go uneven when someone is eliminated mid-round, which
// can leave the intended leader with an empty hand — the turn must skip past
// them instead of freezing on a player who cannot act. Returns null when no
// active player has cards left (the round is over).
export function nextActiveWithCards(players: Player[], fromId: number): number | null {
  const n = players.length;
  if (!n) return null;
  const fromIdx = players.findIndex((p) => p.id === fromId);
  const from = fromIdx === -1 ? -1 : fromIdx;
  // Walk seats in order starting just after `fromId` (so the turn passes to the
  // next seat, even when fromId itself was eliminated), then consider fromId last.
  for (let i = 1; i <= n; i++) {
    const p = players[(from + i + n) % n];
    if (!p.eliminated && p.hand.length > 0) return p.id;
  }
  return null;
}

// Keeps whose-turn pointers on someone who can actually act. Called after a
// player is removed mid-game so the table never gets stuck on an eliminated or
// cardless seat.
export function normalizeTurn(state: GameState): GameState {
  const active = getActivePlayers(state.players);
  if (active.length <= 1) return state;

  if (state.phase === 'bidding') {
    if (!active.some((p) => p.id === state.currentBidderId)) {
      return { ...state, currentBidderId: nextActivePlayerId(state.players, state.currentBidderId) };
    }
    return state;
  }

  if (state.phase === 'playing' || state.phase === 'trick-end') {
    const cur = active.find((p) => p.id === state.currentPlayerId);
    if (!cur || cur.hand.length === 0) {
      const nextId = nextActiveWithCards(state.players, state.currentPlayerId);
      if (nextId !== null) {
        return {
          ...state,
          currentPlayerId: nextId,
          trickLeaderId: active.some((p) => p.id === state.trickLeaderId) ? state.trickLeaderId : nextId,
        };
      }
    }
  }
  return state;
}

export function isLastBidder(state: GameState, playerId: number): boolean {
  const active = getActivePlayers(state.players);
  const dealerIdx = active.findIndex((p) => p.id === state.dealerPlayerId);
  // Dealer bids last
  return active[dealerIdx].id === playerId;
}

// Seconds a player has before the table plays for them.
export const TURN_SECONDS = 15;

// The weakest card in a hand — what we auto-play when someone's clock runs out.
export function weakestCardId(player: Player, manilhaValue: Value | null): string | null {
  if (!player.hand.length) return null;
  if (!manilhaValue) return player.hand[0].id;
  return [...player.hand].sort(
    (a, b) => getCardStrength(a, manilhaValue) - getCardStrength(b, manilhaValue)
  )[0].id;
}

// The lowest bid a player is allowed to make (0, unless the dealer is forced off it).
export function lowestAllowedBid(state: GameState, playerId: number): number {
  const forbidden = state.dealerPlayerId === playerId ? getForbiddenBid(state) : null;
  for (let b = 0; b <= state.round; b++) {
    if (b !== forbidden) return b;
  }
  return 0;
}

export function getForbiddenBid(state: GameState): number | null {
  const active = getActivePlayers(state.players);
  const nonDealerBidders = active.filter((p) => p.id !== state.dealerPlayerId);
  const allNonDealerBid = nonDealerBidders.every((p) => p.bid !== null);
  if (!allNonDealerBid) return null;

  const sum = active.reduce((acc, p) => acc + (p.bid ?? 0), 0);
  const forbidden = state.round - sum;
  if (forbidden < 0 || forbidden > state.round) return null;
  return forbidden;
}

export function dealRound(state: GameState): GameState {
  const active = getActivePlayers(state.players);
  const deck = shuffle(createDeck());
  const vira = deck[0];
  const manilhaValue = getManilhaValue(vira.value);
  const remaining = deck.slice(1);

  // slice() just returns short/empty hands if we ask for more cards than the
  // deck holds, which would corrupt the round silently instead of failing.
  if (active.length * state.round > remaining.length) {
    throw new Error(
      `Baralho insuficiente: ${active.length} jogadores × ${state.round} cartas > ${remaining.length} disponíveis`
    );
  }

  const newPlayers = state.players.map((p) => {
    if (p.eliminated) return { ...p, hand: [], bid: null, tricksWon: 0 };
    const activeIdx = active.findIndex((ap) => ap.id === p.id);
    const hand = remaining.slice(
      activeIdx * state.round,
      (activeIdx + 1) * state.round
    );
    return { ...p, hand, bid: null, tricksWon: 0 };
  });

  const dealerIdx = active.findIndex((p) => p.id === state.dealerPlayerId);
  const firstBidderIdx = (dealerIdx + 1) % active.length;
  const firstBidderId = active[firstBidderIdx].id;

  return {
    ...state,
    phase: 'bidding',
    players: newPlayers,
    vira,
    manilhaValue,
    currentTrick: [],
    roundResults: [],
    trickWinnerId: null,
    currentBidderId: firstBidderId,
    currentPlayerId: firstBidderId,
    trickLeaderId: firstBidderId,
  };
}

export function applyBid(
  state: GameState,
  playerId: number,
  bid: number
): GameState {
  const active = getActivePlayers(state.players);
  const newPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, bid } : p
  );

  const updatedActive = active.map((p) =>
    p.id === playerId ? { ...p, bid } : p
  );
  const allBid = updatedActive.every((p) => p.bid !== null);

  if (allBid) {
    const dealerIdx = active.findIndex((p) => p.id === state.dealerPlayerId);
    const leaderIdx = (dealerIdx + 1) % active.length;
    const leaderId = active[leaderIdx].id;

    return {
      ...state,
      phase: 'playing',
      players: newPlayers,
      currentPlayerId: leaderId,
      trickLeaderId: leaderId,
      currentTrick: [],
    };
  }

  const nextBidderId = nextActivePlayerId(newPlayers, playerId);

  return {
    ...state,
    players: newPlayers,
    currentBidderId: nextBidderId,
  };
}

export function applyCardPlay(
  state: GameState,
  playerId: number,
  cardId: string
): GameState {
  const player = state.players.find((p) => p.id === playerId)!;
  const card = player.hand.find((c) => c.id === cardId)!;
  const active = getActivePlayers(state.players);

  const newPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, hand: p.hand.filter((c) => c.id !== cardId) } : p
  );

  const newTrick: PlayedCard[] = [...state.currentTrick, { playerId, card }];

  if (newTrick.length < active.length) {
    const leaderIdx = active.findIndex((p) => p.id === state.trickLeaderId);
    const nextPlayerIdx = (leaderIdx + newTrick.length) % active.length;
    const nextPlayerId = active[nextPlayerIdx].id;

    return {
      ...state,
      players: newPlayers,
      currentTrick: newTrick,
      currentPlayerId: nextPlayerId,
    };
  }

  // Trick complete
  const winnerId = getTrickWinnerId(newTrick, state.manilhaValue!);
  const playersAfterTrick = newPlayers.map((p) =>
    p.id === winnerId ? { ...p, tricksWon: p.tricksWon + 1 } : p
  );

  const handsEmpty = getActivePlayers(playersAfterTrick).every(
    (p) => p.hand.length === 0
  );

  if (handsEmpty) {
    return resolveRoundEnd(state, playersAfterTrick, newTrick, winnerId);
  }

  // The winner leads the next trick — unless they just played their last card
  // (possible when someone was eliminated mid-round and hands went uneven), in
  // which case the lead passes to the next player who still has cards.
  const winnerHasCards = playersAfterTrick.find((p) => p.id === winnerId)?.hand.length;
  const nextLeader = winnerHasCards
    ? winnerId
    : nextActiveWithCards(playersAfterTrick, winnerId) ?? winnerId;

  return {
    ...state,
    phase: 'trick-end',
    players: playersAfterTrick,
    currentTrick: newTrick,
    trickWinnerId: winnerId,
    trickLeaderId: nextLeader,
    currentPlayerId: nextLeader,
  };
}

export function startNextTrick(state: GameState): GameState {
  // Quem levou a vaza sai na próxima — `trickLeaderId` já é ele. Mandar direto
  // pro `nextActiveWithCards` passava a saída pro seguinte, porque essa função
  // anda a partir do próximo assento de propósito. Ela só entra aqui como
  // saída de emergência, quando o vencedor ficou sem carta na mão.
  const leader = state.players.find((p) => p.id === state.trickLeaderId);
  const leadId = leader && !leader.eliminated && leader.hand.length > 0
    ? leader.id
    : nextActiveWithCards(state.players, state.trickLeaderId) ?? state.trickLeaderId;
  return {
    ...state,
    phase: 'playing',
    currentTrick: [],
    trickWinnerId: null,
    trickLeaderId: leadId,
    currentPlayerId: leadId,
  };
}

function resolveRoundEnd(
  state: GameState,
  players: Player[],
  lastTrick: PlayedCard[],
  lastWinnerId: number
): GameState {
  const active = getActivePlayers(players);
  const roundResults: RoundResult[] = active.map((p) => {
    const lostPoint = p.bid !== p.tricksWon;
    const newPoints = lostPoint ? p.points - 1 : p.points;
    return {
      playerId: p.id,
      name: p.name,
      bid: p.bid!,
      tricksWon: p.tricksWon,
      lostPoint,
      newlyEliminated: newPoints <= 0,
    };
  });

  const finalPlayers = players.map((p) => {
    const result = roundResults.find((r) => r.playerId === p.id);
    if (!result) return p;
    const newPoints = result.lostPoint ? p.points - 1 : p.points;
    return {
      ...p,
      points: Math.max(0, newPoints),
      eliminated: newPoints <= 0,
    };
  });

  const activeFinal = getActivePlayers(finalPlayers);
  const isGameOver =
    activeFinal.length <= 1 || state.round >= state.maxRounds;

  const winner = isGameOver
    ? activeFinal.sort((a, b) => b.points - a.points)[0] ?? null
    : null;

  return {
    ...state,
    phase: isGameOver ? 'game-end' : 'round-end',
    players: finalPlayers,
    currentTrick: lastTrick,
    trickWinnerId: lastWinnerId,
    roundResults,
    winner,
  };
}

/**
 * Seats latecomers the host approved. They only ever enter between rounds, so
 * the caller must run this before dealing the next one.
 *
 * A newcomer starts with the same lives as the current leader (never more), so
 * joining late is neither a free win nor a handicap. Newcomers are dropped if
 * the deck could not deal the next round to the bigger table.
 */
export function seatNewcomers(
  state: GameState,
  newcomers: { id: number; name: string }[]
): GameState {
  if (!newcomers.length) return state;

  const active = getActivePlayers(state.players);
  const nextRound = state.round + 1;
  const fits = (extra: number) => (active.length + extra) * nextRound <= 51;

  const admitted = newcomers.filter((_, i) => fits(i + 1));
  if (!admitted.length) return state;

  const leaderPoints = active.length ? Math.max(...active.map((p) => p.points)) : 5;
  const players: Player[] = [
    ...state.players,
    ...admitted.map((n) => ({
      id: n.id,
      name: n.name,
      isHuman: true,
      points: Math.min(5, leaderPoints),
      hand: [],
      bid: null,
      tricksWon: 0,
      eliminated: false,
    })),
  ];

  // A bigger table burns more cards per round — never promise more rounds
  // than the deck can still deal.
  const maxRounds = Math.min(
    state.maxRounds,
    maxRoundsFor(getActivePlayers(players).length)
  );

  return { ...state, players, maxRounds };
}

export function advanceToNextRound(state: GameState): GameState {
  const active = getActivePlayers(state.players);

  if (active.length <= 1 || state.round >= state.maxRounds) {
    const winner = [...active].sort((a, b) => b.points - a.points)[0] ?? null;
    return { ...state, phase: 'game-end', winner };
  }

  const dealerIdx = active.findIndex((p) => p.id === state.dealerPlayerId);
  const nextDealerId = active[(dealerIdx + 1) % active.length].id;

  return dealRound({
    ...state,
    round: state.round + 1,
    dealerPlayerId: nextDealerId,
  });
}

// A round deals `round` cards to every active player out of the 51 left after
// the vira, so no game can go past this many rounds without running dry.
export function maxRoundsFor(playerCount: number): number {
  return Math.max(1, Math.min(Math.floor(51 / playerCount), 10));
}

export function initGame(
  playerCount: number,
  humanCount: number,
  roundLimit?: number
): GameState {
  const botNames = ['João', 'Maria', 'Pedro', 'Ana', 'Carlos', 'Júlia', 'Lucas'];
  const players: Player[] = Array.from({ length: playerCount }, (_, i) => ({
    id: i,
    name: i < humanCount ? (i === 0 ? 'Você' : `Jogador ${i + 1}`) : botNames[i - humanCount],
    isHuman: i < humanCount,
    points: 5,
    hand: [],
    bid: null,
    tricksWon: 0,
    eliminated: false,
  }));

  // The host can shorten the match, but never past what the deck can deal.
  const deckLimit = maxRoundsFor(playerCount);
  const maxRounds = roundLimit
    ? Math.max(1, Math.min(roundLimit, deckLimit))
    : deckLimit;
  const dealerPlayerId = Math.floor(Math.random() * playerCount);

  return dealRound({
    phase: 'setup',
    players,
    round: 1,
    maxRounds,
    dealerPlayerId,
    currentBidderId: 0,
    currentPlayerId: 0,
    trickLeaderId: 0,
    vira: null,
    manilhaValue: null,
    currentTrick: [],
    roundResults: [],
    trickWinnerId: null,
    winner: null,
  });
}
