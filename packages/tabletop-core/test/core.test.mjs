import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyViewport, resolveCameraDefinition } from '../viewport.js';
import { clampAboveTable, quadraticBezier } from '../physics.js';
import { createEncryptionIdentity, decryptFrom, encryptFor } from '../secure-channel.js';
import {
  TABLE_VIEW_PREFERENCE_KEY,
  normalizePreference,
  readViewPreference,
  writePreference,
} from '../preferences.js';

test('classifica retrato, paisagem e celular deitado pelo mesmo contrato', () => {
  assert.equal(classifyViewport(390, 844), 'portrait');
  assert.equal(classifyViewport(1440, 900), 'landscape');
  assert.equal(classifyViewport(844, 390), 'compact-landscape');
});

test('resolve a câmera específica sem perder defaults', () => {
  const camera = resolveCameraDefinition({
    position: [0, 3, 7], target: [0, 0, 0], fov: 48,
    compactLandscape: { position: [0, 4, 9], fov: 54 },
  }, 'compact-landscape');
  assert.deepEqual(camera, { position: [0, 4, 9], target: [0, 0, 0], fov: 54 });
});

test('trajetória é determinística e nunca atravessa o tampo', () => {
  const point = quadraticBezier(
    { x: -2, y: 1, z: 0 }, { x: 0, y: -2, z: 0 }, { x: 2, y: 1, z: 0 }, 0.5,
  );
  const clamped = clampAboveTable(point, {
    radiusX: 3, radiusZ: 2, surfaceY: 1, clearance: 0.08,
  });
  assert.equal(clamped.y, 1.08);
});

test('projeção privada cifra e decifra entre identidades ECDH', async () => {
  const host = await createEncryptionIdentity();
  const guest = await createEncryptionIdentity();
  const message = await encryptFor(host, guest.publicKey, { hand: ['A', 'K'] });
  assert.deepEqual(await decryptFrom(guest, host.publicKey, message), { hand: ['A', 'K'] });
});

test('preferências de visualização e tema usam um contrato estável', () => {
  const values = new Map([[TABLE_VIEW_PREFERENCE_KEY, '2d']]);
  const scope = {
    location: { href: 'https://a.mesa/3d/cassino' },
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
    history: { replaceState() {} },
  };

  assert.equal(readViewPreference({ key: TABLE_VIEW_PREFERENCE_KEY, scope }), '2d');
  assert.equal(normalizePreference('noir', ['classic', 'noir'], 'classic'), 'noir');
  assert.equal(writePreference('invalid', {
    key: 'theme',
    allowed: ['classic', 'noir'],
    fallback: 'classic',
    scope,
  }), 'classic');
  assert.equal(values.get('theme'), 'classic');
});
