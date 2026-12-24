import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransition,
  extractJson,
  generateRoomCode,
  isValidRoomCode,
  recommendedApiUsage,
  tallyMultiVotes,
} from './rules';

test('generateRoomCode excludes ambiguous characters (0/O/1/I/L)', () => {
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode();
    assert.equal(code.length, 5);
    assert.equal(isValidRoomCode(code), true);
    assert.equal(/[0O1IL]/.test(code), false);
  }
});

test('canTransition allows vote -> runoff -> finale and blocks lobby -> finale', () => {
  assert.equal(canTransition('lobby', 'intro'), true);
  assert.equal(canTransition('lobby', 'finale'), false);
  assert.equal(canTransition('vote', 'runoff'), true);
  assert.equal(canTransition('runoff', 'finale'), true);
});

test('extractJson strips markdown fences cleanly', () => {
  const raw = '```json\n{"ok":true}\n```';
  assert.equal(extractJson(raw), '{"ok":true}');
});

test('recommendedApiUsage promotes ultra to eco at 7+ players', () => {
  assert.equal(recommendedApiUsage(6, 'ultra'), 'ultra');
  assert.equal(recommendedApiUsage(7, 'ultra'), 'eco');
});

test('tallyMultiVotes detects tie and excludes spectators', () => {
  const res = tallyMultiVotes(
    [
      { uid: 'a', nick: 'Ala' },
      { uid: 'b', nick: 'Jan' },
      { uid: 's', nick: 'Widz', isSpectator: true },
    ],
    { a: 'b', b: 'a', s: 'a' },
    'a'
  );
  assert.equal(res.isTie, true);
  assert.equal(res.awards.length, 2);
});
