import type { EvidenceCard, NpcSuspect } from '@/src/types/game';
import type { TestedPair } from '@/src/lib/solo-mechanics';

export type ContradictionCellStatus = 'untested' | 'hit' | 'miss' | 'burned';

export interface ContradictionCell {
  npcId: string;
  evidenceId: string;
  status: ContradictionCellStatus;
  note?: string;
}

export interface ContradictionMatrixRow {
  evidence: Pick<EvidenceCard, 'id' | 'title' | 'foundAt' | 'isRevealed' | 'burned'>;
  cells: ContradictionCell[];
  hitCount: number;
}

export interface ContradictionSuspectSummary {
  npcId: string;
  hitCount: number;
  missCount: number;
  untestedCount: number;
}

export interface ContradictionMatrixResult {
  suspects: Array<Pick<NpcSuspect, 'id' | 'name' | 'role'>>;
  rows: ContradictionMatrixRow[];
  suspectSummaries: ContradictionSuspectSummary[];
  recommendedPair: { npcId: string; evidenceId: string } | null;
  testedCount: number;
  totalActionablePairs: number;
}

export function buildContradictionMatrix(params: {
  suspects: readonly Pick<NpcSuspect, 'id' | 'name' | 'role'>[];
  evidence: readonly Pick<EvidenceCard, 'id' | 'title' | 'foundAt' | 'isRevealed' | 'burned'>[];
  revealedEvidenceIds: readonly string[];
  burnedEvidenceIds: readonly string[];
  testedPairs: readonly TestedPair[];
}): ContradictionMatrixResult {
  const revealedSet = new Set([
    ...params.revealedEvidenceIds,
    ...params.evidence.filter((e) => e.isRevealed).map((e) => e.id),
  ]);
  const burnedSet = new Set([
    ...params.burnedEvidenceIds,
    ...params.evidence.filter((e) => e.burned).map((e) => e.id),
  ]);

  const pairMap = new Map<string, TestedPair>();
  for (const pair of params.testedPairs) {
    pairMap.set(`${pair.npcId}::${pair.evidenceId}`, pair);
  }

  // Show revealed active evidence plus any burned item that had already been tested
  const matrixEvidence = params.evidence.filter(
    (ev) =>
      revealedSet.has(ev.id) ||
      params.suspects.some((s) => pairMap.has(`${s.id}::${ev.id}`))
  );

  const rows: ContradictionMatrixRow[] = matrixEvidence.map((ev) => {
    const isBurned = burnedSet.has(ev.id);
    let hitCount = 0;
    const cells: ContradictionCell[] = params.suspects.map((npc) => {
      const tested = pairMap.get(`${npc.id}::${ev.id}`);
      if (tested) {
        if (tested.outcome === 'hit') hitCount += 1;
        return {
          npcId: npc.id,
          evidenceId: ev.id,
          status: tested.outcome,
          note: tested.note,
        };
      }
      return {
        npcId: npc.id,
        evidenceId: ev.id,
        status: isBurned ? 'burned' : 'untested',
      };
    });
    return { evidence: ev, cells, hitCount };
  });

  const suspectSummaries: ContradictionSuspectSummary[] = params.suspects.map((npc) => {
    let hitCount = 0;
    let missCount = 0;
    let untestedCount = 0;
    for (const row of rows) {
      const cell = row.cells.find((c) => c.npcId === npc.id);
      if (!cell) continue;
      if (cell.status === 'hit') hitCount += 1;
      else if (cell.status === 'miss') missCount += 1;
      else if (cell.status === 'untested') untestedCount += 1;
    }
    return { npcId: npc.id, hitCount, missCount, untestedCount };
  });

  // Recommend an untested pair prioritizing suspects without hits yet
  let recommendedPair: { npcId: string; evidenceId: string } | null = null;
  const zeroHitSuspectIds = new Set(
    suspectSummaries.filter((s) => s.hitCount === 0).map((s) => s.npcId)
  );
  for (const row of rows) {
    if (burnedSet.has(row.evidence.id)) continue;
    const candidate =
      row.cells.find((c) => c.status === 'untested' && zeroHitSuspectIds.has(c.npcId)) ??
      row.cells.find((c) => c.status === 'untested');
    if (candidate) {
      recommendedPair = { npcId: candidate.npcId, evidenceId: candidate.evidenceId };
      break;
    }
  }

  let testedCount = 0;
  let totalActionablePairs = 0;
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell.status !== 'burned') totalActionablePairs += 1;
      if (cell.status === 'hit' || cell.status === 'miss') testedCount += 1;
    }
  }

  return {
    suspects: [...params.suspects],
    rows,
    suspectSummaries,
    recommendedPair,
    testedCount,
    totalActionablePairs,
  };
}
