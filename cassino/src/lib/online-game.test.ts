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

// Espionando o canal Realtime numa mesa de verdade, a projeção do showdown
// abria a mão de quem tinha corrido. Ninguém é obrigado a virar carta depois
// de desistir — e mostrar entrega leitura de graça pras mãos seguintes.
test("showdown abre só a mão de quem foi até o fim", () => {
  let game = createOnlineGame("poker", seats, false, seededRandom(42)) as OnlinePokerState;
  const desistente = game.actingPlayerId!;
  game = applyOnlineAction(game, desistente, { type: "fold" }) as OnlinePokerState;
  assert.equal(game.phase, "settled");

  const espiao = projectOnlineGame(game, null);
  assert.equal(espiao.kind, "poker");
  const correu = espiao.players.find((player) => player.id === desistente);
  const ficou = espiao.players.find((player) => player.id !== desistente);
  assert.ok(correu?.cards.every((card) => card === null), "mão de quem correu ficou exposta");
  assert.ok(ficou?.cards.every(Boolean), "vencedor precisa virar as cartas");

  // O próprio dono continua vendo o que tinha na mão.
  const dele = projectOnlineGame(game, desistente);
  assert.equal(dele.kind, "poker");
  assert.ok(dele.players.find((player) => player.id === desistente)?.cards.every(Boolean));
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

// Regressão: o `shoe` viajava no broadcast público porque `Omit<..., "shoe">`
// só existe em tempo de compilação. Um espião no canal Realtime lia a ordem
// das próximas cartas — trapaça completa. A projeção precisa remover o
// baralho de verdade, nas duas modalidades e em qualquer projeção.
test("projeção nunca leva o baralho — nem pública nem privada", () => {
  for (const kind of ["blackjack", "poker"] as const) {
    const game = createOnlineGame(kind, seats, false, seededRandom(7));
    assert.ok(
      (game as unknown as { shoe: unknown[] }).shoe.length > 0,
      `${kind}: o estado autoritativo deve ter baralho`,
    );
    for (const observer of [null, "ana", "bia"]) {
      const view = projectOnlineGame(game, observer);
      assert.equal(
        (view as unknown as { shoe?: unknown }).shoe,
        undefined,
        `${kind}: baralho vazou na projeção de ${observer ?? "público"}`,
      );
      assert.ok(
        !JSON.stringify(view).includes('"shoe"'),
        `${kind}: baralho serializado na projeção de ${observer ?? "público"}`,
      );
    }
  }
});
