import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeNoirStages,
  describeActionChoice,
  evaluateInterrogationAnswer,
  getPassPlaySteps,
  pickEliminatedStatementIndex,
} from './game-stages';

test('computeNoirStages marks evidence and witness milestones progressively', () => {
  const start = computeNoirStages({
    totalEvidence: 4,
    revealedCount: 1,
    pinnedCount: 0,
    testedCount: 0,
    crackedCount: 0,
    notesLength: 0,
    twistCount: 0,
    eventsResolved: 0,
    currentTab: 'akta',
  });
  assert.equal(start.stages[0].done, false);
  assert.equal(start.recommendedStage, 'akta');
  assert.equal(start.nextTarget, 'podejrzani');

  const mid = computeNoirStages({
    totalEvidence: 4,
    revealedCount: 2,
    pinnedCount: 1,
    testedCount: 1,
    crackedCount: 0,
    notesLength: 0,
    twistCount: 0,
    eventsResolved: 1,
    currentTab: 'podejrzani',
  });
  assert.equal(mid.stages[0].done, true);
  assert.equal(mid.stages[1].done, false);
  assert.equal(mid.stages[2].done, true);
  assert.equal(mid.recommendedStage, 'podejrzani');

  const ready = computeNoirStages({
    totalEvidence: 4,
    revealedCount: 3,
    pinnedCount: 2,
    testedCount: 2,
    crackedCount: 1,
    notesLength: 20,
    twistCount: 1,
    eventsResolved: 1,
    currentTab: 'podejrzani',
  });
  assert.equal(ready.stages[1].done, true);
  assert.equal(ready.recommendedStage, 'werdykt');
  assert.equal(ready.nextTarget, 'werdykt');
});

test('describeActionChoice labels risk levels and signed deltas clearly', () => {
  const safe = describeActionChoice({
    id: 'A',
    label: 'Zabezpiecz',
    consequence: 'Spokojny ruch.',
    nervesDelta: -2,
    suspicionDelta: 2,
    tensionDelta: 4,
    scoreDelta: 20,
  });
  assert.equal(safe.styleLabel, 'Ostrożny');
  assert.equal(safe.riskLevel, 'niskie');
  assert.ok(safe.chips.includes('Pkt +20'));
  assert.ok(safe.chips.includes('Nerwy -2'));

  const risky = describeActionChoice({
    id: 'C',
    label: 'Prowokacja',
    consequence: 'Duży hałas.',
    nervesDelta: 10,
    suspicionDelta: 14,
    tensionDelta: 12,
    scoreDelta: 55,
  });
  assert.equal(risky.styleLabel, 'Ryzykowny');
  assert.equal(risky.riskLevel, 'wysokie');
});

test('evaluateInterrogationAnswer rewards speed and streaks and resets on miss', () => {
  const round = {
    round: 1,
    evidenceHint: 'Bilet z 20:15.',
    statements: ['A', 'B', 'C', 'D'],
    lieIndex: 2,
    explanation: 'Świadek minął się z czasem.',
  };

  const hit1 = evaluateInterrogationAnswer({ round, pickedIndex: 2, currentStreak: 0, secondsLeft: 18 });
  assert.equal(hit1.correct, true);
  assert.equal(hit1.nextStreak, 1);
  assert.equal(hit1.pointsAwarded, 68);

  const hit2 = evaluateInterrogationAnswer({ round, pickedIndex: 2, currentStreak: 1, secondsLeft: 10 });
  assert.equal(hit2.nextStreak, 2);
  assert.equal(hit2.pointsAwarded, 80);
  assert.ok(hit2.headline.includes('x2'));

  const miss = evaluateInterrogationAnswer({ round, pickedIndex: 0, currentStreak: 2, secondsLeft: 12 });
  assert.equal(miss.correct, false);
  assert.equal(miss.nextStreak, 0);
  assert.equal(miss.pointsAwarded, 0);
});

test('pickEliminatedStatementIndex never eliminates the lie', () => {
  const round = { statements: ['A', 'B', 'C', 'D'], lieIndex: 1 };
  for (let seed = 0; seed < 12; seed += 1) {
    const eliminated = pickEliminatedStatementIndex(round, seed);
    assert.notEqual(eliminated, null);
    assert.notEqual(eliminated, round.lieIndex);
  }
});

test('getPassPlaySteps marks completed, active, and pending table stages', () => {
  const steps = getPassPlaySteps('vote');
  assert.deepEqual(
    steps.map((s) => [s.id, s.state]),
    [
      ['deal', 'done'],
      ['play', 'done'],
      ['court', 'done'],
      ['vote', 'active'],
      ['finale', 'pending'],
    ]
  );
});
