import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CryptoConfigError,
  sealJson,
  secretAad,
  solutionAad,
  unsealJson,
} from './crypto';

test('sealJson/unsealJson round-trips with matching AAD and rejects tamper or AAD swap', () => {
  process.env.APP_SECRET = 'unit-test-secret-key-lobo';
  const aad = secretAad('K7M4P', 'game-42', 'uid-1');
  const otherAad = solutionAad('K7M4P', 'game-42');
  const data = { uid: 'uid-1', role: 'Świadek' };

  const blob = sealJson(data, aad);
  assert.deepEqual(unsealJson(blob, aad), data);

  assert.throws(() => unsealJson(blob, otherAad));
  assert.throws(() => unsealJson(`${blob}x`, aad));

  delete process.env.APP_SECRET;
  delete process.env.GEMINI_API_KEY;
  assert.throws(() => sealJson(data, aad), CryptoConfigError);
});
