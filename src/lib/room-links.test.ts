import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLegacyRoomInvite, shouldUseLegacyWeb } from './room-links.ts';

test('ordinary entry remains Unity-first and explicit web client stays available', () => {
  assert.equal(shouldUseLegacyWeb({}), false);
  assert.equal(shouldUseLegacyWeb({client: 'unity'}), false);
  assert.equal(shouldUseLegacyWeb({client: 'web'}), true);
  assert.equal(shouldUseLegacyWeb({room: ''}), false);
});

test('older QR and shared room links continue opening the legacy lobby', () => {
  assert.equal(shouldUseLegacyWeb({room: 'AB234'}), true);
  assert.equal(shouldUseLegacyWeb({client: 'web', room: 'AB234'}), true);
  assert.equal(shouldUseLegacyWeb({room: ['AB234', 'ZZ999']}), true);
});

test('new invitation encodes its room and explicitly chooses the web client', () => {
  const invite = new URL(buildLegacyRoomInvite('https://lobo.example', 'AB234'));
  assert.equal(invite.pathname, '/');
  assert.equal(invite.searchParams.get('client'), 'web');
  assert.equal(invite.searchParams.get('room'), 'AB234');
  const unusual = new URL(buildLegacyRoomInvite('https://lobo.example', 'A&B 1'));
  assert.equal(unusual.searchParams.get('room'), 'A&B 1');
});
