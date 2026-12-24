import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildContradictionMatrix } from './contradiction-matrix';

const suspects = [
  { id: 's1', name: 'Jan Kurek', role: 'Portier' },
  { id: 's2', name: 'Nina Kowal', role: 'Księgowa' },
];

const evidence = [
  { id: 'e1', title: 'Bilet kolejowy', foundAt: 'Biuro', isRevealed: true },
  { id: 'e2', title: 'Klucz zapasowy', foundAt: 'Szatnia', isRevealed: false },
  { id: 'e3', title: 'Spalony paragon', foundAt: 'Kosz', isRevealed: true, burned: true },
];

test('buildContradictionMatrix exposes only revealed or tested rows and tracks hits/misses', () => {
  const matrix = buildContradictionMatrix({
    suspects,
    evidence,
    revealedEvidenceIds: ['e1', 'e3'],
    burnedEvidenceIds: ['e3'],
    testedPairs: [
      { npcId: 's1', evidenceId: 'e1', outcome: 'hit', note: 'Złamane alibi' },
      { npcId: 's2', evidenceId: 'e1', outcome: 'miss', note: 'Czysto' },
    ],
  });

  assert.equal(matrix.rows.length, 2);
  assert.equal(matrix.rows[0].evidence.id, 'e1');
  assert.equal(matrix.rows[0].hitCount, 1);
  assert.equal(matrix.rows[0].cells[0].status, 'hit');
  assert.equal(matrix.rows[0].cells[1].status, 'miss');
  assert.equal(matrix.rows[1].cells[0].status, 'burned');
  assert.equal(matrix.testedCount, 2);
  assert.equal(matrix.totalActionablePairs, 2);
  assert.equal(matrix.recommendedPair, null);
});

test('buildContradictionMatrix prioritizes zero-hit suspects for recommendedPair', () => {
  const matrix = buildContradictionMatrix({
    suspects,
    evidence,
    revealedEvidenceIds: ['e1', 'e2'],
    burnedEvidenceIds: [],
    testedPairs: [
      { npcId: 's1', evidenceId: 'e1', outcome: 'hit', note: 'Trafienie' },
    ],
  });

  assert.deepEqual(matrix.recommendedPair, { npcId: 's2', evidenceId: 'e1' });
  const s1Summary = matrix.suspectSummaries.find((s) => s.npcId === 's1');
  const s2Summary = matrix.suspectSummaries.find((s) => s.npcId === 's2');
  assert.equal(s1Summary?.hitCount, 1);
  assert.equal(s1Summary?.untestedCount, 1);
  assert.equal(s2Summary?.hitCount, 0);
  assert.equal(s2Summary?.untestedCount, 2);
});
