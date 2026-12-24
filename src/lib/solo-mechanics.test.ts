import assert from 'node:assert/strict';
import test from 'node:test';
import { validateMystery } from './deduction-validator';
import { ALL_FALLBACK_CASES } from './fallback';
import { scoreSoloGame, tallyCooperativeVotes } from './scoring';
import {
  computeInvestigationProgress,
  evaluateSuspectScan,
  getConfrontableEvidence,
  getInterrogationReaction,
  INTERROGATION_APPROACHES,
  getTestedForNpc,
  isPairTested,
  pickContextualFallbackInterrogation,
  selectNextFallbackCase,
} from './solo-mechanics';
import { GameSettingsSchema, type SolutionPayload, type VerdictInput } from '@/src/types/game';

test('every fallback case passes validateMystery with zero errors', () => {
  assert.ok(ALL_FALLBACK_CASES.length >= 9, 'expected full catalog of fallback cases');
  for (const bp of ALL_FALLBACK_CASES) {
    const res = validateMystery({
      caseTitle: bp.title,
      narration: bp.narration,
      plan: bp.plan,
      suspects: bp.suspects,
      evidence: bp.evidence,
      interrogationRounds: bp.interrogationRounds,
    });
    assert.equal(
      res.valid,
      true,
      `Fallback case ${bp.id} failed validateMystery: ${res.errors.join('; ')}`
    );
  }
});

test('GameSettingsSchema supports exact 90-second round duration', () => {
  const parsed = GameSettingsSchema.safeParse({
    roundMinutes: 1.5,
    tempoPreset: 'blitz90',
  });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.roundMinutes * 60, 90);
});

test('selectNextFallbackCase avoids recently played cases for the same theme', () => {
  const first = selectNextFallbackCase(ALL_FALLBACK_CASES, 'prl', [], 0);
  const second = selectNextFallbackCase(
    ALL_FALLBACK_CASES,
    'prl',
    [first.id, first.themeKey],
    0
  );
  assert.notEqual(second.id, first.id);

  // When all cases for theme were played, falls back cleanly without throwing
  const wrapped = selectNextFallbackCase(
    ALL_FALLBACK_CASES,
    'prl',
    ['case-prl-01', 'case-prl-02'],
    1
  );
  assert.equal(wrapped.theme, 'prl');
});

test('evaluateSuspectScan reveals lie gap, red herring rebuttal, and dirty secret accurately', () => {
  const bp = ALL_FALLBACK_CASES.find((c) => c.id === 'case-prl-02')!;
  const solution: SolutionPayload = {
    gameId: 'g-1',
    caseId: bp.id,
    mode: 'solo_noir',
    plan: bp.plan,
    culpritId: bp.plan.culpritId,
    culpritName: bp.plan.culpritName,
    motive: bp.plan.motive,
    method: bp.plan.crimeMethod,
    contradiction: bp.plan.contradiction,
    redHerringId: bp.plan.redHerring?.suspectId || bp.plan.falseLeadRef,
    rebuttal: bp.plan.redHerring?.rebuttal || bp.plan.rebuttal,
    truthSummary: bp.truthSummary,
    penaltySuggestion: '',
    motivesOptions: bp.motiveOptions,
    methodsOptions: bp.methodOptions,
    interrogationKeys: [],
    duelKeys: [],
  };

  const culpritScan = evaluateSuspectScan({
    solution,
    npcId: bp.plan.culpritId,
    npcName: bp.plan.culpritName,
  });
  assert.equal(culpritScan.npcNewState, 'cornered');
  assert.ok(culpritScan.npcMemoryNote.includes('SKAN:'));

  const redHerringScan = evaluateSuspectScan({
    solution,
    npcId: solution.redHerringId,
    npcName: 'Jurek Stefański',
  });
  assert.equal(redHerringScan.npcNewState, 'defensive');
  assert.equal(redHerringScan.tensionDelta, -4);

  const secretOnlyNpc = bp.plan.npcSecrets.find(
    (s) => s.npcId !== bp.plan.culpritId && s.npcId !== solution.redHerringId
  )!;
  const bystanderScan = evaluateSuspectScan({
    solution,
    npcId: secretOnlyNpc.npcId,
    npcName: 'Bożena Król',
  });
  assert.equal(bystanderScan.scanSecret, secretOnlyNpc.secret);
});

test('isPairTested, getTestedForNpc and computeInvestigationProgress track investigation state', () => {
  const pairs = [
    { npcId: 'npc-1', evidenceId: 'ev-1', outcome: 'miss' as const, note: 'Brak sprzeczności' },
    { npcId: 'npc-2', evidenceId: 'ev-2', outcome: 'hit' as const, note: 'Złamane alibi' },
  ];
  assert.equal(isPairTested(pairs, 'npc-1', 'ev-1'), true);
  assert.equal(isPairTested(pairs, 'npc-1', 'ev-2'), false);
  assert.equal(getTestedForNpc(pairs, 'npc-2').length, 1);

  const progress = computeInvestigationProgress({
    totalEvidence: 4,
    revealedCount: 2,
    pinnedCount: 2,
    testedPairs: pairs,
    abilityUsed: true,
    abilityAvailable: true,
  });
  assert.equal(progress.hitsCount, 1);
  assert.ok(progress.readinessPct >= 80);
});

test('pickContextualFallbackInterrogation tailors reply to question topic', () => {
  const timeReply = pickContextualFallbackInterrogation({
    npcName: 'Czesław',
    question: 'Gdzie byłeś o tej godzinie?',
    round: 2,
    caseTitle: 'Sprawa testowa',
  });
  assert.ok(timeReply.narration.includes('godzin'));

  const keyReply = pickContextualFallbackInterrogation({
    npcName: 'Czesław',
    question: 'Kto zabrał klucz od zamka?',
    round: 2,
    caseTitle: 'Sprawa testowa',
  });
  assert.ok(keyReply.detail.toLowerCase().includes('dost'));
});

test('scoreSoloGame marks suspicion>=100 as cover-blown and -1 interrogation choice as timeout miss', () => {
  const bp = ALL_FALLBACK_CASES[0];
  const solution: SolutionPayload = {
    gameId: 'g-2',
    caseId: bp.id,
    mode: 'solo_action',
    plan: bp.plan,
    culpritId: bp.plan.culpritId,
    culpritName: bp.plan.culpritName,
    motive: bp.plan.motive,
    method: bp.plan.crimeMethod,
    contradiction: bp.plan.contradiction,
    redHerringId: '',
    rebuttal: '',
    truthSummary: bp.truthSummary,
    penaltySuggestion: '',
    motivesOptions: bp.motiveOptions,
    methodsOptions: bp.methodOptions,
    interrogationKeys: bp.interrogationRounds.map((r) => ({
      round: r.round,
      lieIndex: r.lieIndex,
      reason: r.explanation,
    })),
    duelKeys: [],
  };

  const baseVerdict: VerdictInput = {
    culpritId: '',
    motive: '',
    method: '',
    cluesUsed: 0,
    elapsedSeconds: 30,
    nerves: 40,
    suspicion: 100,
    actionScore: 220,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    confrontBonus: 0,
    duelAnswers: {},
    hardcoreFailed: false,
  };

  const blownRes = scoreSoloGame('solo_action', solution, baseVerdict);
  assert.equal(blownRes.won, false);
  assert.equal(blownRes.rankTitle, 'Przyłapany na Gorącym');
  assert.ok(blownRes.breakdown.some((b) => b.label.includes('Przykrywka spalona')));

  const thresholdLoss = scoreSoloGame('solo_action', solution, {
    ...baseVerdict,
    suspicion: 95,
  });
  assert.equal(thresholdLoss.won, false);
  assert.equal(thresholdLoss.rankTitle, 'Przyłapany na Gorącym');
  assert.ok(thresholdLoss.breakdown.some((b) => b.label.includes('≥95%')));

  const belowThreshold = scoreSoloGame('solo_action', solution, {
    ...baseVerdict,
    suspicion: 94,
  });
  assert.notEqual(belowThreshold.rankTitle, 'Przyłapany na Gorącym');

  const interroRes = scoreSoloGame('solo_interrogate', solution, {
    ...baseVerdict,
    suspicion: 10,
    interrogationChoices: [
      solution.interrogationKeys[0].lieIndex,
      -1,
      solution.interrogationKeys[2].lieIndex,
    ],
  });
  assert.equal(interroRes.won, true);
  assert.ok(interroRes.interrogationFeedback[1].reason.startsWith('Czas minął'));
  assert.equal(interroRes.interrogationFeedback[1].correct, false);
});


test('confrontation only exposes revealed, unburned evidence', () => {
  const bp = ALL_FALLBACK_CASES[0];
  const revealedId = bp.evidence[1].id;
  const burnedId = bp.evidence[2]?.id ?? 'burned-test-id';
  const evidence = bp.evidence.map((item) => ({ ...item, isRevealed: item.id === revealedId }));
  const available = getConfrontableEvidence(evidence, [revealedId, burnedId], [burnedId]);
  assert.deepEqual(available.map((item) => item.id), [revealedId]);
});

test('interrogation approaches have distinct, deliberate pressure costs', () => {
  assert.equal(INTERROGATION_APPROACHES.calm.tensionDelta, 3);
  assert.equal(INTERROGATION_APPROACHES.pressure.tensionDelta, 10);
  assert.equal(INTERROGATION_APPROACHES.bluff.tensionDelta, 7);
  assert.equal(new Set(Object.values(INTERROGATION_APPROACHES).map((item) => item.label)).size, 3);
});


test('interrogation reactions change witness posture and preserve a bounded memory note', () => {
  const calm = getInterrogationReaction('calm', 'Gdzie byłeś?', 'W domu.');
  const pressure = getInterrogationReaction('pressure', 'Kto widział wejście?', 'Nie pamiętam.');
  const bluff = getInterrogationReaction('bluff', 'Znam drugi telefon.', 'To nie mój telefon.');
  assert.equal(calm.npcNewState, undefined);
  assert.equal(pressure.npcNewState, 'hostile');
  assert.equal(bluff.npcNewState, 'defensive');
  assert.ok(pressure.npcMemoryNote.includes('Kto widział wejście?'));
  assert.ok(pressure.npcMemoryNote.length <= 175);
});


test('cooperative verdict votes for NPC suspects, excludes spectators and detects tie', () => {
  const players = [
    { uid: 'p1', nick: 'Ala' },
    { uid: 'p2', nick: 'Bartek' },
    { uid: 'p3', nick: 'Celina' },
    { uid: 'spectator', nick: 'Obserwator', isSpectator: true },
  ];
  const caught = tallyCooperativeVotes(
    players,
    {
      p1: 'suspect-real',
      p2: 'suspect-real',
      p3: 'suspect-false',
      spectator: 'suspect-real',
      unknown: 'suspect-real',
    },
    'suspect-real',
    ['suspect-real', 'suspect-false']
  );
  assert.equal(caught.culpritCaught, true);
  assert.deepEqual(caught.topVotedUids, ['suspect-real']);
  assert.equal(caught.awards.length, 3);
  assert.equal(caught.awards.find((award) => award.uid === 'p1')?.points, 100);
  assert.equal(caught.awards.find((award) => award.uid === 'p3')?.points, 25);

  const tied = tallyCooperativeVotes(
    players,
    { p1: 'suspect-real', p2: 'suspect-false', p3: 'unknown-suspect' },
    'suspect-real',
    ['suspect-real', 'suspect-false']
  );
  assert.equal(tied.isTie, true);
  assert.equal(tied.culpritCaught, false);
  assert.deepEqual(new Set(tied.topVotedUids), new Set(['suspect-real', 'suspect-false']));
});
