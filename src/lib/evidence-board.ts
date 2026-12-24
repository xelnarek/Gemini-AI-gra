import type { EvidenceCard } from '@/src/types/game';

export const MAX_PINNED_EVIDENCE = 4;

export interface BoardRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BoardPoint {
  x: number;
  y: number;
}

export function normalizePinnedIds(
  pinnedIds: readonly string[],
  evidence: readonly EvidenceCard[],
  burnedIds: readonly string[],
  maxPinned = MAX_PINNED_EVIDENCE
): string[] {
  const validIds = new Set(evidence.map((item) => item.id));
  const burnedSet = new Set(burnedIds);
  const result: string[] = [];

  for (const id of pinnedIds) {
    if (!validIds.has(id) || burnedSet.has(id) || result.includes(id)) continue;
    result.push(id);
    if (result.length >= maxPinned) break;
  }

  return result;
}

export function pinEvidenceAt(
  pinnedIds: readonly string[],
  id: string,
  targetIndex?: number,
  burnedIds: readonly string[] = [],
  maxPinned = MAX_PINNED_EVIDENCE
): string[] {
  if (!id || burnedIds.includes(id) || maxPinned <= 0) {
    return [...pinnedIds];
  }

  const next = pinnedIds.filter((item) => item !== id);
  if (next.length >= maxPinned) {
    next.shift();
  }

  if (typeof targetIndex === 'number' && Number.isFinite(targetIndex)) {
    const clampedIndex = Math.max(0, Math.min(next.length, Math.round(targetIndex)));
    next.splice(clampedIndex, 0, id);
  } else {
    next.push(id);
  }

  return next;
}

export function unpinEvidence(pinnedIds: readonly string[], id: string): string[] {
  return pinnedIds.filter((item) => item !== id);
}

export function togglePinnedEvidence(
  pinnedIds: readonly string[],
  id: string,
  burnedIds: readonly string[] = [],
  maxPinned = MAX_PINNED_EVIDENCE
): string[] {
  if (pinnedIds.includes(id)) {
    return unpinEvidence(pinnedIds, id);
  }
  return pinEvidenceAt(pinnedIds, id, undefined, burnedIds, maxPinned);
}

export function reorderPinnedEvidence(
  pinnedIds: readonly string[],
  fromId: string,
  toId: string
): string[] {
  if (fromId === toId) return [...pinnedIds];
  const fromIndex = pinnedIds.indexOf(fromId);
  const toIndex = pinnedIds.indexOf(toId);
  if (fromIndex === -1 || toIndex === -1) return [...pinnedIds];

  const next = [...pinnedIds];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function partitionEvidenceForBoard(
  evidence: readonly EvidenceCard[],
  pinnedIds: readonly string[],
  burnedIds: readonly string[],
  maxPinned = MAX_PINNED_EVIDENCE
): {
  pinnedCards: EvidenceCard[];
  poolCards: EvidenceCard[];
  activeCount: number;
  burnedCount: number;
} {
  const byId = new Map(evidence.map((card) => [card.id, card]));
  const normalizedPinned = normalizePinnedIds(pinnedIds, evidence, burnedIds, maxPinned);
  const pinnedSet = new Set(normalizedPinned);

  const pinnedCards = normalizedPinned
    .map((id) => byId.get(id))
    .filter((card): card is EvidenceCard => Boolean(card));

  const poolCards = evidence.filter((card) => !pinnedSet.has(card.id));
  const burnedCount = evidence.filter(
    (card) => Boolean(card.burned) || burnedIds.includes(card.id)
  ).length;

  return {
    pinnedCards,
    poolCards,
    activeCount: Math.max(0, evidence.length - burnedCount),
    burnedCount,
  };
}

export function isPointInsideRect(
  point: BoardPoint,
  rect: BoardRect,
  padding = 16
): boolean {
  return (
    point.x >= rect.left - padding &&
    point.x <= rect.right + padding &&
    point.y >= rect.top - padding &&
    point.y <= rect.bottom + padding
  );
}
