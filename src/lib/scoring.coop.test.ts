import assert from 'node:assert/strict';
import test from 'node:test';
import { tallyCooperativeVotes } from './scoring';

const players = [
  { uid: 'p1', nick: 'Ada' },
  { uid: 'p2', nick: 'Borys' },
  { uid: 'p3', nick: 'Celina' },
];

test('cooperative verdict counts NPC suspect IDs, not player IDs', () => {
  const result = tallyCooperativeVotes(
    players,
    { p1: 'npc-real', p2: 'npc-real', p3: 'npc-false' },
    'npc-real',
    ['npc-real', 'npc-false', 'npc-third']
  );
  assert.equal(result.culpritCaught, true);
  assert.deepEqual(result.topVotedUids, ['npc-real']);
  assert.equal(result.awards.find((award) => award.uid === 'p1')?.points, 100);
  assert.equal(result.awards.find((award) => award.uid === 'p3')?.points, 25);
});

test('cooperative tie returns only the leading NPC suspects', () => {
  const result = tallyCooperativeVotes(
    players,
    { p1: 'npc-a', p2: 'npc-b', p3: 'not-an-npc' },
    'npc-a',
    ['npc-a', 'npc-b', 'npc-c']
  );
  assert.equal(result.isTie, true);
  assert.equal(result.culpritCaught, false);
  assert.deepEqual(new Set(result.topVotedUids), new Set(['npc-a', 'npc-b']));
});

test('cooperative tally ignores invalid targets and spectators', () => {
  const result = tallyCooperativeVotes(
    [...players, { uid: 'spectator', nick: 'Widmo', isSpectator: true }],
    { p1: 'npc-a', p2: 'player-id', p3: 'npc-b', spectator: 'npc-a' },
    'npc-a',
    ['npc-a', 'npc-b']
  );
  assert.equal(result.isTie, true);
  assert.equal(result.culpritCaught, false);
  assert.equal(result.awards.length, 3);
});
