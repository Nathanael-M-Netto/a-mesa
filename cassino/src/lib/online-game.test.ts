import assert from "node:assert/strict";
import test from "node:test";
import { seededRandom } from "./cards";
import {
  applyOnlineAction,
  createOnlineGame,
  projectOnlineGame,
  type OnlinePokerState,
} from "./table-room/online-game";
import type { TableSeat } from "./table-room/logic";
import {
  createEncryptionIdentity,
  decryptFrom,
  encryptFor,
} from "./table-room/secure-channel";

const seats: TableSeat[] = [
  { id: "ana", name: "Ana", connected: true, ready: true, chips: 500, joinedAt: 1 },
  { id: "bia", name: "Bia", connected: true, ready: true, chips: 500, joinedAt: 2 },
];

test("poker online não projeta a mão dos adversários", () => {
  const game = createOnlineGame("poker", seats, false, seededRandom(42)) as OnlinePokerState;
  const ana = projectOnlineGame(game, "ana");
  assert.equal(ana.kind, "poker");
  const own = ana.players.find((player) => player.id === "ana");
  const rival = ana.players.find((player) => player.id === "bia");
  assert.ok(own?.cards.every(Boolean));
  assert.ok(rival?.cards.every((card) => card === null));
});

test("poker online rejeita ação fora da vez", () => {
  const game = createOnlineGame("poker", seats, false, seededRandom(12));
  const wrong = game.players.find((player) => player.id !== game.actingPlayerId)!;
  assert.equal(applyOnlineAction(game, wrong.id, { type: "call" }), game);
});

test("blackjack online percorre jogadores e chega à banca", () => {
  let game = createOnlineGame("blackjack", seats, false, seededRandom(7));
  for (let guard = 0; guard < 20 && game.phase !== "settled"; guard += 1) {
    if (!game.actingPlayerId) break;
    game = applyOnlineAction(game, game.actingPlayerId, { type: "stand" });
  }
  assert.equal(game.phase, "settled");
  assert.equal(game.players.length, 2);
});

test("blackjack mantém a carta fechada da banca fora do encerramento", () => {
  const game = createOnlineGame("blackjack", seats, false, seededRandom(99));
  const view = projectOnlineGame(game, "ana");
  assert.equal(view.kind, "blackjack");
  if (game.phase !== "settled") assert.equal(view.dealer[1], null);
});

test("canal ECDH entrega a projeção apenas à identidade destinatária", async () => {
  const host = await createEncryptionIdentity();
  const player = await createEncryptionIdentity();
  const encrypted = await encryptFor(host, player.publicKey, { cards: ["A♠", "K♥"] });
  const decrypted = await decryptFrom<{ cards: string[] }>(player, host.publicKey, encrypted);
  assert.deepEqual(decrypted.cards, ["A♠", "K♥"]);
});
