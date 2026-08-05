import assert from "node:assert/strict";
import test from "node:test";
import { QualityGovernor, QUALITY_ORDER } from "./autoQuality";

/** Alimenta N quadros do mesmo tempo e devolve as quedas que aconteceram. */
function feed(governor: QualityGovernor, frameMs: number, frames: number): string[] {
  const drops: string[] = [];
  for (let i = 0; i < frames; i += 1) {
    const next = governor.record(frameMs);
    if (next) drops.push(next);
  }
  return drops;
}

test("mesa que sustenta o quadro nunca perde qualidade", () => {
  const governor = new QualityGovernor({ quality: "cinematic", onDowngrade: () => {} });
  assert.deepEqual(feed(governor, 12, 2_000), []);
});

test("quadro ruim sustentado derruba um degrau de cada vez", () => {
  const drops: string[] = [];
  const governor = new QualityGovernor({
    quality: "cinematic",
    onDowngrade: (next) => drops.push(next),
  });
  feed(governor, 40, 1_000);
  assert.deepEqual(drops, ["balanced", "performance"]);
});

test("no nível mais leve não tem pra onde descer", () => {
  let called = 0;
  const governor = new QualityGovernor({
    quality: "performance",
    onDowngrade: () => { called += 1; },
  });
  feed(governor, 60, 1_000);
  assert.equal(called, 0);
});

test("engasgo curto não derruba — só sequência longa derruba", () => {
  let called = 0;
  const governor = new QualityGovernor({
    quality: "cinematic",
    onDowngrade: () => { called += 1; },
    patience: 45,
    warmupFrames: 0,
  });
  // 44 ruins seguidos, depois um bom: a sequência zera e ninguém cai.
  for (let cycle = 0; cycle < 20; cycle += 1) {
    feed(governor, 40, 44);
    governor.record(10);
  }
  assert.equal(called, 0);
});

// Compilar shader e subir textura sempre trava os primeiros quadros; punir a
// máquina por isso derrubaria a qualidade de todo mundo logo na entrada.
test("os quadros de aquecimento não contam", () => {
  let called = 0;
  const governor = new QualityGovernor({
    quality: "cinematic",
    onDowngrade: () => { called += 1; },
    warmupFrames: 90,
    patience: 45,
  });
  feed(governor, 300, 90);
  assert.equal(called, 0, "aquecimento não pode derrubar a qualidade");
});

// Aba em segundo plano devolve quadros de segundos; isso não é a placa sofrendo.
test("quadro absurdo de aba escondida é descartado", () => {
  let called = 0;
  const governor = new QualityGovernor({
    quality: "cinematic",
    onDowngrade: () => { called += 1; },
    warmupFrames: 0,
  });
  feed(governor, 5_000, 500);
  assert.equal(called, 0);
});

test("subir no botão zera a contagem do regulador", () => {
  const drops: string[] = [];
  const governor = new QualityGovernor({
    quality: "cinematic",
    onDowngrade: (next) => drops.push(next),
    warmupFrames: 0,
    patience: 45,
  });
  feed(governor, 40, 44);      // quase derrubando
  governor.setQuality("cinematic"); // o dono mexeu no botão
  feed(governor, 40, 44);      // de novo quase — mas a contagem recomeçou
  assert.deepEqual(drops, []);
});

test("a ordem vai do mais pesado pro mais leve", () => {
  assert.deepEqual(QUALITY_ORDER, ["cinematic", "balanced", "performance"]);
});
