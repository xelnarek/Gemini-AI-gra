import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isPointInsideRect,
  normalizePinnedIds,
  partitionEvidenceForBoard,
  pinEvidenceAt,
  reorderPinnedEvidence,
  togglePinnedEvidence,
  unpinEvidence,
} from './evidence-board';
import type { EvidenceCard } from '@/src/types/game';

const sampleEvidence: EvidenceCard[] = [
  { id: 'ev-1', title: 'Klucz', category: 'klucz', description: 'Klucz do piwnicy', foundAt: 'Hol', isRevealed: true, unlockRound: 1 },
  { id: 'ev-2', title: 'Paragon', category: 'paragon', description: 'Rachunek z 21:15', foundAt: 'Kasa', isRevealed: false, unlockRound: 1 },
  { id: 'ev-3', title: 'Telefon', category: 'telefon', description: 'Pęknięty ekran', foundAt: 'Biuro', isRevealed: true, unlockRound: 1 },
  { id: 'ev-4', title: 'Notatka', category: 'notatka', description: 'Krótki gryps', foundAt: 'Kosz', isRevealed: false, unlockRound: 2 },
  { id: 'ev-5', title: 'Koperta', category: 'koperta', description: 'Puste wnętrze', foundAt: 'Sejf', isRevealed: false, unlockRound: 2 },
];

test('pinEvidenceAt pins, inserts at targetIndex, and enforces maxPinned cap', () => {
  let pinned = pinEvidenceAt([], 'ev-1');
  pinned = pinEvidenceAt(pinned, 'ev-2');
  pinned = pinEvidenceAt(pinned, 'ev-3', 0);
  assert.deepEqual(pinned, ['ev-3', 'ev-1', 'ev-2']);

  pinned = pinEvidenceAt(pinned, 'ev-4');
  assert.deepEqual(pinned, ['ev-3', 'ev-1', 'ev-2', 'ev-4']);

  // 5th pin rotates out oldest item cleanly
  pinned = pinEvidenceAt(pinned, 'ev-5');
  assert.deepEqual(pinned, ['ev-1', 'ev-2', 'ev-4', 'ev-5']);

  // Burned item cannot be pinned
  const afterBurnedAttempt = pinEvidenceAt(pinned, 'ev-3', undefined, ['ev-3']);
  assert.deepEqual(afterBurnedAttempt, ['ev-1', 'ev-2', 'ev-4', 'ev-5']);
});

test('togglePinnedEvidence and unpinEvidence update board state deterministically', () => {
  const afterAdd = togglePinnedEvidence(['ev-1'], 'ev-2');
  assert.deepEqual(afterAdd, ['ev-1', 'ev-2']);

  const afterToggleOff = togglePinnedEvidence(afterAdd, 'ev-1');
  assert.deepEqual(afterToggleOff, ['ev-2']);

  assert.deepEqual(unpinEvidence(['ev-2', 'ev-3'], 'ev-2'), ['ev-3']);
});

test('reorderPinnedEvidence moves items without losing entries', () => {
  assert.deepEqual(
    reorderPinnedEvidence(['ev-1', 'ev-2', 'ev-3'], 'ev-3', 'ev-1'),
    ['ev-3', 'ev-1', 'ev-2']
  );
  assert.deepEqual(reorderPinnedEvidence(['ev-1', 'ev-2'], 'ev-1', 'missing'), ['ev-1', 'ev-2']);
});

test('normalizePinnedIds and partitionEvidenceForBoard strip burned or unknown cards', () => {
  const normalized = normalizePinnedIds(['ev-1', 'ev-1', 'ev-2', 'unknown', 'ev-3'], sampleEvidence, ['ev-2']);
  assert.deepEqual(normalized, ['ev-1', 'ev-3']);

  const { pinnedCards, poolCards, activeCount, burnedCount } = partitionEvidenceForBoard(
    sampleEvidence,
    ['ev-2', 'ev-3'],
    ['ev-2']
  );
  assert.deepEqual(
    pinnedCards.map((c) => c.id),
    ['ev-3']
  );
  assert.deepEqual(
    poolCards.map((c) => c.id),
    ['ev-1', 'ev-2', 'ev-4', 'ev-5']
  );
  assert.equal(activeCount, 4);
  assert.equal(burnedCount, 1);
});

test('isPointInsideRect checks hit bounds with optional forgiving padding', () => {
  const rect = { left: 100, right: 500, top: 120, bottom: 280 };
  assert.equal(isPointInsideRect({ x: 300, y: 200 }, rect), true);
  assert.equal(isPointInsideRect({ x: 90, y: 200 }, rect, 16), true);
  assert.equal(isPointInsideRect({ x: 50, y: 200 }, rect, 16), false);
});
