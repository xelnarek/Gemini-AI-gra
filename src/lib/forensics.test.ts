import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BLUFF_CARDS,
  generateForensicSamples,
  evaluateForensicChoice,
  generateRoundObjective,
  updateObjectiveProgress,
} from './forensics';

test('DEFAULT_BLUFF_CARDS contains valid tactical cards with tension costs', () => {
  assert.ok(DEFAULT_BLUFF_CARDS.length >= 4);
  const kontralibi = DEFAULT_BLUFF_CARDS.find((c) => c.id === 'kontralibi');
  assert.ok(kontralibi);
  assert.equal(kontralibi.tag, 'Obrona');
  assert.equal(kontralibi.effect, 'shield');
  assert.ok(kontralibi.tensionCost > 0);
});

test('generateForensicSamples builds structured forensic puzzles for evidence', () => {
  const mockEvidence = [
    { id: 'ev-1', title: 'Pistolet P-64', category: 'noz' as const, description: 'Broń służbowa z magazynu' },
    { id: 'ev-2', title: 'Szklanka po herbacie', category: 'butelka' as const, description: 'Ślady na krawędzi' },
  ];

  const samples = generateForensicSamples(mockEvidence);
  assert.equal(samples.length, 2);
  assert.equal(samples[0].evidenceId, 'ev-1');
  assert.equal(samples[0].options.length, 3);
  const correctOption = samples[0].options.find((o) => o.isMatch);
  assert.ok(correctOption);
});

test('evaluateForensicChoice validates correct and incorrect options accurately', () => {
  const sample = generateForensicSamples([
    { id: 'ev-1', title: 'Szklanka', category: 'butelka' as const, description: 'Ślady' },
  ])[0];

  const matchOpt = sample.options.find((o) => o.isMatch)!;
  const wrongOpt = sample.options.find((o) => !o.isMatch)!;

  const hitRes = evaluateForensicChoice(sample, matchOpt.id);
  assert.equal(hitRes.isCorrect, true);
  assert.equal(hitRes.bonusPoints, 25);
  assert.equal(hitRes.sample.resolved, true);

  const missRes = evaluateForensicChoice(sample, wrongOpt.id);
  assert.equal(missRes.isCorrect, false);
  assert.equal(missRes.bonusPoints, 0);
});

test('generateRoundObjective and updateObjectiveProgress track progress and completion', () => {
  const obj = generateRoundObjective(1);
  assert.equal(obj.completed, false);
  assert.equal(obj.targetCount, 1);

  const step1 = updateObjectiveProgress(obj, 'confront', 1);
  assert.equal(step1.completedNow, true);
  assert.equal(step1.objective.completed, true);
  assert.equal(step1.objective.currentCount, 1);

  // Irrelevant event does not advance count
  const nonEvent = updateObjectiveProgress(obj, 'bluff', 1);
  assert.equal(nonEvent.completedNow, false);
});
