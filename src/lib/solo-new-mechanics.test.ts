import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addEvidenceLink,
  moveTimelineItem,
  removeEvidenceLink,
  scoreEvidenceLinks,
  scoreTimelineOrder,
  shuffleTimelineEvents,
} from './solo-new-mechanics';

test('addEvidenceLink and removeEvidenceLink manage unique connections cleanly', () => {
  const once = addEvidenceLink([], 'ev-1', 'npc-1', 'Kłamie o godzinie');
  assert.equal(once.length, 1);

  const updated = addEvidenceLink(once, 'ev-1', 'npc-1', 'Motyw osobisty');
  assert.equal(updated.length, 1);
  assert.equal(updated[0].label, 'Motyw osobisty');

  const two = addEvidenceLink(updated, 'ev-2', 'npc-2', 'Fałszywy trop');
  assert.equal(two.length, 2);

  const trimmed = removeEvidenceLink(two, two[0].id);
  assert.equal(trimmed.length, 1);
  assert.equal(trimmed[0].evidenceId, 'ev-2');
});

test('scoreEvidenceLinks rewards lie-matrix and red-herring hits', () => {
  const plan = {
    culpritId: 'npc-1',
    lieMatrix: [
      { npcId: 'npc-1', claim: 'Wyszedłem o 20:00', evidenceId: 'ev-1', contradictionReason: 'Kamera' },
    ],
    redHerring: {
      suspectId: 'npc-2',
      evidenceId: 'ev-2',
      looksLike: 'Dług',
      rebuttalEvidenceId: 'ev-3',
      rebuttal: 'Spłacony wcześniej',
    },
  };
  const links = [
    { id: '1', evidenceId: 'ev-1', suspectId: 'npc-1', label: 'Kłamie o godzinie' as const },
    { id: '2', evidenceId: 'ev-2', suspectId: 'npc-2', label: 'Fałszywy trop' as const },
  ];
  const scored = scoreEvidenceLinks(links, plan);
  assert.equal(scored.exactHits, 2);
  assert.equal(scored.culpritLinks, 1);
  assert.equal(scored.bonusPoints, 60);
});

test('shuffleTimelineEvents changes order deterministically and moveTimelineItem reorders safely', () => {
  const canonical = ['20:00 Spotkanie', '20:15 Awaria zamka', '20:30 Wejście do gabinetu', '20:45 Alarm'];
  const shuffledA = shuffleTimelineEvents(canonical, 42);
  const shuffledB = shuffleTimelineEvents(canonical, 42);
  assert.deepEqual(shuffledA, shuffledB);
  assert.equal(shuffledA.length, canonical.length);
  assert.notDeepEqual(shuffledA, canonical);

  const moved = moveTimelineItem(['A', 'B', 'C'], 2, 0);
  assert.deepEqual(moved, ['C', 'A', 'B']);
  assert.deepEqual(moveTimelineItem(['A', 'B'], 0, 99), ['A', 'B']);
});

test('scoreTimelineOrder awards perfect bonus and partial credit accurately', () => {
  const canonical = ['A', 'B', 'C', 'D'];
  const perfect = scoreTimelineOrder(['A', 'B', 'C', 'D'], canonical);
  assert.equal(perfect.perfect, true);
  assert.equal(perfect.bonusPoints, 85);

  const partial = scoreTimelineOrder(['A', 'C', 'B', 'D'], canonical);
  assert.equal(partial.perfect, false);
  assert.equal(partial.hits, 2);
  assert.equal(partial.bonusPoints, 36);
});

import {
  applyInterrogationModifiers,
  computeActionMomentumBonus,
  getDeckForMode,
  normalizeUsedAceIds,
  summarizeAceOutcomes,
} from './solo-new-mechanics';

test('normalizeUsedAceIds maps legacy blef ID, accepts kontralibi, and deduplicates safely', () => {
  assert.deepEqual(normalizeUsedAceIds(['blef', 'blef_dowod', 'skan', 'kontralibi', 'unknown']), [
    'blef_dowod',
    'skan',
    'kontralibi',
  ]);
  const deckNoir = getDeckForMode('solo_noir');
  const deckInterro = getDeckForMode('solo_interrogate');
  assert.equal(deckNoir.length, 6);
  assert.equal(deckInterro.length, 6);
  assert.notEqual(deckNoir[0].activeEffect, deckInterro[0].activeEffect);
});

test('applyInterrogationModifiers handles double stakes hit, backfire, and streak shield', () => {
  const hitDouble = applyInterrogationModifiers(
    { correct: true, pointsAwarded: 40, nextStreak: 2, headline: 'Trafienie!', explanation: 'Ok' },
    1,
    { doubleStakes: true, shieldActive: false }
  );
  assert.equal(hitDouble.pointsAwarded, 80);
  assert.equal(hitDouble.tensionDelta, -8);
  assert.equal(hitDouble.consumedDoubleStakes, true);
  assert.equal(hitDouble.outcome?.status, 'hit');

  const missShield = applyInterrogationModifiers(
    { correct: false, pointsAwarded: 0, nextStreak: 0, headline: 'Pudło!', explanation: 'Złe' },
    3,
    { doubleStakes: false, shieldActive: true }
  );
  assert.equal(missShield.nextStreak, 3);
  assert.equal(missShield.consumedShield, true);
  assert.equal(missShield.tensionDelta, 4);
  assert.equal(missShield.outcome?.status, 'safe');

  const missDouble = applyInterrogationModifiers(
    { correct: false, pointsAwarded: 10, nextStreak: 0, headline: 'Pudło!', explanation: 'Złe' },
    2,
    { doubleStakes: true, shieldActive: false }
  );
  assert.equal(missDouble.pointsAwarded, 0);
  assert.equal(missDouble.tensionDelta, 16);
  assert.equal(missDouble.nextStreak, 0);
  assert.equal(missDouble.outcome?.status, 'backfire');
});

test('summarizeAceOutcomes tallies hits, backfires, safes, and net points', () => {
  const summary = summarizeAceOutcomes([
    { cardId: 'blef_dowod', title: 'Fikcyjny dowód', status: 'hit', note: 'Ok', pointsDelta: 30 },
    { cardId: 'zdemaskuj', title: 'Zdemaskuj kłamstwo', status: 'backfire', note: 'Pudło', pointsDelta: -20 },
    { cardId: 'zimny_pot', title: 'Zimny pot', status: 'safe', note: 'Pauza', pointsDelta: 0 },
  ]);
  assert.deepEqual(summary, { total: 3, hits: 1, backfires: 1, safes: 1, netPoints: 10 });
});

test('computeActionMomentumBonus rewards composed high-impact choices', () => {
  const bold = computeActionMomentumBonus({ nervesDelta: 8, suspicionDelta: 5, scoreDelta: 40 }, 45, 50);
  assert.equal(bold.bonusPoints, 15);

  const clean = computeActionMomentumBonus({ nervesDelta: -5, suspicionDelta: 0, scoreDelta: 20 }, 75, 80);
  assert.equal(clean.bonusPoints, 10);

  const reckless = computeActionMomentumBonus({ nervesDelta: 25, suspicionDelta: 20, scoreDelta: 40 }, 85, 70);
  assert.equal(reckless.bonusPoints, 0);
});
