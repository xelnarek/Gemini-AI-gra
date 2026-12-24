import type {
  GameMode,
  GamePhase,
  PassPlayPlayer,
  SolutionPayload,
  VerdictInput,
  VoteTallyItem,
} from '@/src/types/game';

const PHASE_TRANSITIONS: Record<GamePhase, GamePhase[]> = {
  lobby: ['intro'],
  intro: ['round', 'vote', 'finale'],
  round: ['twist', 'vote', 'finale'],
  twist: ['round', 'vote', 'finale'],
  vote: ['runoff', 'finale'],
  runoff: ['finale'],
  finale: ['lobby'],
};

export function canTransition(from: GamePhase, to: GamePhase): boolean {
  return PHASE_TRANSITIONS[from].includes(to);
}

export function canTransitionPhase(from: GamePhase, to: GamePhase): boolean {
  return canTransition(from, to);
}

export function pauseRoundTimer(roundEndsAt: number | null, nowMs: number = Date.now()): number | null {
  if (roundEndsAt === null) return null;
  return Math.max(0, roundEndsAt - nowMs);
}

export function resumeRoundTimer(pausedRemainingMs: number | null, nowMs: number = Date.now()): number | null {
  if (pausedRemainingMs === null) return null;
  return nowMs + Math.max(1000, pausedRemainingMs);
}

export interface ActivePlayerRef {
  uid: string;
  nick: string;
  isSpectator?: boolean;
}

export function getActivePlayers<T extends ActivePlayerRef>(players: T[]): T[] {
  return players.filter((p) => !p.isSpectator);
}

export function pickHotSeatTarget(
  players: ActivePlayerRef[],
  round: number,
  seed: number = 0
): ActivePlayerRef | null {
  const active = getActivePlayers(players);
  if (active.length === 0) return null;
  return active[Math.abs(round + seed) % active.length];
}

// 18 sharp Polish finale titles
export const FINALE_TITLES: string[] = [
  'Legenda Archiwum',
  'Komisarz Bez Litości',
  'Kat Wymówek',
  'Szary Kardynał',
  'Oczy Dokoła Głowy',
  'Mistrz Półprawdy',
  'Szybki Donosiciel',
  'Zimna Krew',
  'Księgowy Chaosu',
  'Duch Bez Odcisków',
  'Przyłapany na Gorącym',
  'Sokole Oko',
  'Asystent od Kawy',
  'Świadek Przypadkowy',
  'Strażnik Pieczątki',
  'Szeptacz Korytarza',
  'Cień przy Aktach',
  'Rzeźnik Alibi',
];

export function rankTitleFromScore(score: number, maxScore: number): string {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.9) return 'Legenda Archiwum';
  if (ratio >= 0.72) return 'Komisarz Bez Litości';
  if (ratio >= 0.5) return 'Strażnik Pieczątki';
  if (ratio >= 0.25) return 'Asystent od Kawy';
  return 'Świadek Przypadkowy';
}

export interface SoloScoreResult {
  won: boolean;
  score: number;
  maxScore: number;
  rankTitle: string;
  breakdown: Array<{ label: string; points: number }>;
  interrogationFeedback: Array<{ round: number; correct: boolean; reason: string }>;
}

export function scoreSoloGame(
  mode: GameMode,
  solution: SolutionPayload,
  verdict: VerdictInput
): SoloScoreResult {
  const breakdown: Array<{ label: string; points: number }> = [];

  if (verdict.hardcoreFailed) {
    breakdown.push({ label: 'Przekroczony limit błędów (Hardcore)', points: 0 });
    return {
      won: false,
      score: Math.max(0, verdict.confrontBonus),
      maxScore: 300,
      rankTitle: 'Świadek Przypadkowy',
      breakdown,
      interrogationFeedback: [],
    };
  }

  if (mode === 'solo_action') {
    const base = Math.max(0, verdict.actionScore);
    const composureBonus = Math.max(0, Math.round((100 - verdict.nerves) * 0.6));
    const stealthBonus = Math.max(0, Math.round((100 - verdict.suspicion) * 0.6));
    // The win condition already fails at 95%; keep the finale rank in sync with it.
    const coverBlown = verdict.suspicion >= 95;
    breakdown.push({ label: 'Decyzje w terenie', points: base });
    breakdown.push({ label: 'Opanowanie (Nerwy)', points: composureBonus });
    breakdown.push({ label: 'Dyskrecja (Podejrzenie)', points: stealthBonus });
    if (coverBlown) {
      breakdown.push({ label: 'Przykrywka spalona (Podejrzenie ≥95%)', points: 0 });
    }
    const score = base + composureBonus + stealthBonus;
    const maxScore = 360;
    const won = !coverBlown && verdict.suspicion < 95 && score >= 120;
    return {
      won,
      score,
      maxScore,
      rankTitle: coverBlown ? 'Przyłapany na Gorącym' : rankTitleFromScore(score, maxScore),
      breakdown,
      interrogationFeedback: [],
    };
  }

  if (mode === 'solo_interrogate') {
    const keys = solution.interrogationKeys;
    let hits = 0;
    let streak = 0;
    let maxStreak = 0;
    const interrogationFeedback: Array<{ round: number; correct: boolean; reason: string }> = [];

    if (keys.length > 0 && verdict.interrogationChoices.length > 0) {
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const choice = verdict.interrogationChoices[i];
        const timedOut = choice === -1;
        const correct = choice === key.lieIndex;
        if (correct) {
          hits += 1;
          streak += 1;
          if (streak > maxStreak) maxStreak = streak;
        } else {
          streak = 0;
        }
        interrogationFeedback.push({
          round: key.round,
          correct,
          reason: timedOut ? `Czas minął — ${key.reason}` : key.reason,
        });
      }
    } else {
      hits = Math.min(keys.length || 3, Math.max(0, verdict.interrogationHits));
      maxStreak = Math.min(hits, Math.max(0, verdict.maxStreak));
    }

    const totalRounds = keys.length || 3;
    const hitsPoints = hits * 100;
    const streakBonus = maxStreak >= 2 ? maxStreak * 25 : 0;
    const timeBonus = Math.max(0, 60 - Math.floor(verdict.elapsedSeconds / 2));
    breakdown.push({ label: `Trafione kłamstwa (${hits}/${totalRounds})`, points: hitsPoints });
    breakdown.push({ label: 'Premia za serię', points: streakBonus });
    breakdown.push({ label: 'Refleks przy przesłuchaniu', points: timeBonus });
    const score = hitsPoints + streakBonus + timeBonus;
    const maxScore = totalRounds * 100 + totalRounds * 25 + 60;
    return {
      won: hits >= Math.ceil(totalRounds * 0.66),
      score,
      maxScore,
      rankTitle: rankTitleFromScore(score, maxScore),
      breakdown,
      interrogationFeedback,
    };
  }

  const culpritHit = verdict.culpritId === solution.culpritId;
  const motiveHit = verdict.motive.trim().toLowerCase() === solution.motive.trim().toLowerCase();
  const methodHit = verdict.method.trim().toLowerCase() === solution.method.trim().toLowerCase();
  const culpritPts = culpritHit ? 140 : 0;
  const motivePts = motiveHit ? 80 : 0;
  const methodPts = methodHit ? 80 : 0;
  const lupySaved = Math.max(0, 3 - verdict.cluesUsed);
  const efficiencyBonus = culpritHit ? lupySaved * 20 : 0;
  const speedBonus = culpritHit ? Math.max(0, 30 - Math.floor(verdict.elapsedSeconds / 15)) : 0;
  const confrontPts = Math.max(0, verdict.confrontBonus);

  breakdown.push({ label: culpritHit ? 'Trafny sprawca' : 'Błędny sprawca', points: culpritPts });
  breakdown.push({ label: motiveHit ? 'Trafny motyw' : 'Błędny motyw', points: motivePts });
  breakdown.push({ label: methodHit ? 'Trafna metoda' : 'Błędna metoda', points: methodPts });
  if (confrontPts > 0) breakdown.push({ label: 'Rozbite kłamstwa (Konfrontacja)', points: confrontPts });
  if (efficiencyBonus > 0) breakdown.push({ label: `Oszczędzone lupy (${lupySaved})`, points: efficiencyBonus });
  if (speedBonus > 0) breakdown.push({ label: 'Tempo dochodzenia', points: speedBonus });

  const score = culpritPts + motivePts + methodPts + confrontPts + efficiencyBonus + speedBonus;
  const maxScore = 300;
  return {
    won: culpritHit,
    score,
    maxScore,
    rankTitle: rankTitleFromScore(score, Math.max(maxScore, score)),
    breakdown,
    interrogationFeedback: [],
  };
}

export interface MultiTallyResult {
  awards: VoteTallyItem[];
  topVotedUids: string[];
  isTie: boolean;
  culpritCaught: boolean;
}

export function scoreDuoDuel(
  players: ActivePlayerRef[],
  solution: SolutionPayload,
  duelAnswers: Record<string, Record<string, number>>
): MultiTallyResult {
  const active = getActivePlayers(players);
  const awards: VoteTallyItem[] = active.map((p) => {
    const answers = duelAnswers[p.uid] ?? {};
    let hits = 0;
    for (const qKey of solution.duelKeys) {
      if (answers[qKey.id] === qKey.correctIndex) hits += 1;
    }
    const points = hits * 100;
    return {
      uid: p.uid,
      nick: p.nick,
      votes: hits,
      correct: hits >= Math.ceil(Math.max(1, solution.duelKeys.length) * 0.66),
      points,
      titleAward: hits === solution.duelKeys.length && hits > 0 ? 'Sokole Oko' : hits >= 1 ? 'Zimna Krew' : 'Mistrz Półprawdy',
    };
  });

  const maxPts = Math.max(-1, ...awards.map((a) => a.points));
  const topVotedUids = maxPts > 0 ? awards.filter((a) => a.points === maxPts).map((a) => a.uid) : [];
  const isTie = topVotedUids.length > 1;
  return { awards, topVotedUids, isTie, culpritCaught: !isTie && topVotedUids.length === 1 };
}

export function tallyMultiVotes(
  players: ActivePlayerRef[],
  votes: Record<string, string>,
  culpritId: string
): MultiTallyResult {
  const active = getActivePlayers(players);
  const activeSet = new Set(active.map((p) => p.uid));
  const counts = new Map<string, number>();
  for (const p of active) counts.set(p.uid, 0);

  const validVotes: Record<string, string> = {};
  for (const [voterUid, targetUid] of Object.entries(votes)) {
    if (!activeSet.has(voterUid)) continue;
    validVotes[voterUid] = targetUid;
    if (counts.has(targetUid)) counts.set(targetUid, (counts.get(targetUid) ?? 0) + 1);
  }

  const maxVotes = Math.max(0, ...counts.values());
  const topVotedUids =
    maxVotes > 0 ? [...counts.entries()].filter(([, c]) => c === maxVotes).map(([uid]) => uid) : [];
  const isTie = topVotedUids.length > 1;
  const culpritCaught = !isTie && topVotedUids.length === 1 && topVotedUids[0] === culpritId;

  const awards: VoteTallyItem[] = active.map((p, idx) => {
    const picked = validVotes[p.uid];
    const correct = picked === culpritId;
    const isCulprit = p.uid === culpritId;
    const points = isCulprit ? (culpritCaught ? 40 : 220) : correct ? 140 : 30;
    const titleAward = isCulprit
      ? culpritCaught
        ? 'Przyłapany na Gorącym'
        : 'Duch Bez Odcisków'
      : correct
      ? 'Sokole Oko'
      : FINALE_TITLES[(idx + 2) % FINALE_TITLES.length];
    return { uid: p.uid, nick: p.nick, votes: counts.get(p.uid) ?? 0, correct, points, titleAward };
  });

  return { awards, topVotedUids, isTie, culpritCaught };
}

export function tallyCooperativeVotes(
  players: ActivePlayerRef[],
  votes: Record<string, string>,
  culpritId: string = '',
  candidateIds?: readonly string[]
): MultiTallyResult {
  const active = getActivePlayers(players);
  const activeSet = new Set(active.map((player) => player.uid));
  const candidateSet = candidateIds ? new Set(candidateIds) : null;
  const counts = new Map<string, number>();
  const validVotes: Record<string, string> = {};

  for (const [voterUid, targetId] of Object.entries(votes)) {
    if (!activeSet.has(voterUid) || !targetId || (candidateSet && !candidateSet.has(targetId))) continue;
    validVotes[voterUid] = targetId;
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  }

  const maxVotes = Math.max(0, ...counts.values());
  const topVotedUids = maxVotes > 0
    ? [...counts.entries()].filter(([, count]) => count === maxVotes).map(([candidateId]) => candidateId)
    : [];
  const isTie = topVotedUids.length > 1;
  const culpritCaught = Boolean(culpritId) && !isTie && topVotedUids.length === 1 && topVotedUids[0] === culpritId;

  const awards: VoteTallyItem[] = active.map((player) => {
    const correct = Boolean(culpritId) && validVotes[player.uid] === culpritId;
    return {
      uid: player.uid,
      nick: player.nick,
      votes: validVotes[player.uid] ? 1 : 0,
      correct,
      points: culpritId ? (correct ? 100 : 25) : 0,
      titleAward: culpritId ? (correct ? 'Łącznik Dowodów' : 'Świadek Zespołu') : 'Współśledczy',
    };
  });

  return { awards, topVotedUids, isTie, culpritCaught };
}

export function scorePassPlayVotes(players: PassPlayPlayer[], culpritId: string): MultiTallyResult {
  const refs: ActivePlayerRef[] = players.map((p) => ({ uid: p.id, nick: p.nick }));
  const votes: Record<string, string> = {};
  for (const p of players) {
    if (p.voteTarget) votes[p.id] = p.voteTarget;
  }
  const tally = tallyMultiVotes(refs, votes, culpritId);
  return Object.keys(votes).length === 0 ? { ...tally, isTie: true } : tally;
}
