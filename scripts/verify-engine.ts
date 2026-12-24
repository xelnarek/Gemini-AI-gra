import assert from 'node:assert/strict';
import { verifyFirebaseBearerToken } from '../src/lib/auth';
import {
  CryptoConfigError,
  leakAad,
  sealJson,
  secretAad,
  solutionAad,
  unsealJson,
} from '../src/lib/crypto';
import { validateMystery } from '../src/lib/deduction-validator';
import { computeTension, evaluateConfrontation } from '../src/lib/escalation';
import { ALL_FALLBACK_CASES, buildFallbackIntro, buildPassPlaySession } from '../src/lib/fallback';
import {
  FALLBACK_TWISTS,
  HOT_SEAT_QUESTIONS,
  PENALTIES_18_PLUS,
  PENALTIES_FUNNY,
} from '../src/lib/fallback-extras';
import {
  canTransition,
  FINALE_TITLES,
  pickHotSeatTarget,
  scoreDuoDuel,
  scorePassPlayVotes,
  scoreSoloGame,
  tallyMultiVotes,
} from '../src/lib/scoring';
import { DEFAULT_SETTINGS } from '../src/lib/constants';
import { buildIntroUserPrompt, buildSystemPrompt } from '../src/lib/prompts';
import { IntroResponseSchema, SCHEMA_VERSION, SolutionPayloadSchema, TwistArchetypeSchema } from '../src/types/game';
import { importArchiveJson, loadPassPlay, loadProfile, loadSoloActive, saveProfile } from '../src/lib/storage';

async function run(): Promise<void> {
  const prevSecret = process.env.APP_SECRET;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevFirebaseProject = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  // The committed AI Studio Firebase config supplies projectId when the env override is absent.
  // With a configured project, a missing bearer token must be rejected before any remote JWKS request.
  delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const missingBearer = await verifyFirebaseBearerToken(null, 'test-user');
  assert.equal(missingBearer.ok, false);
  if (!missingBearer.ok) assert.equal(missingBearer.status, 401);

  // Reject oversized bearer tokens before any remote JWKS request.
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'verify-engine-project';
  const oversizedToken = await verifyFirebaseBearerToken(
    `Bearer ${'x'.repeat(8193)}`,
    'test-user'
  );
  assert.equal(oversizedToken.ok, false);
  if (!oversizedToken.ok) assert.equal(oversizedToken.status, 401);
  delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  // 1. Missing env throws CryptoConfigError
  delete process.env.APP_SECRET;
  delete process.env.GEMINI_API_KEY;
  assert.throws(() => sealJson({ hello: 'world' }, solutionAad('solo', 'g1')), CryptoConfigError);

  process.env.APP_SECRET = 'verify-engine-ephemeral-secret-v1';

  // 2. Crypto round-trip, 1-char tamper, and AAD swap
  const payload = { secret: 'Tajna wiadomość', gameId: 'game-1' };
  const sAad = secretAad('AB234', 'game-1', 'uid-a');
  const solAad = solutionAad('AB234', 'game-1');
  const lkAad = leakAad('AB234', 'game-1', 'uid-a', 1);
  const sealed = sealJson(payload, sAad);
  assert.deepEqual(unsealJson(sealed, sAad), payload);

  const parts = sealed.split('.');
  const lastChar = parts[2].slice(-1);
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -1)}${lastChar === 'A' ? 'B' : 'A'}`;
  assert.throws(() => unsealJson(tampered, sAad));
  assert.throws(() => unsealJson(sealed, solAad));
  assert.throws(() => unsealJson(sealed, lkAad));

  // 3. State machine transitions (including runoff)
  assert.equal(canTransition('lobby', 'intro'), true);
  assert.equal(canTransition('lobby', 'finale'), false);
  assert.equal(canTransition('round', 'twist'), true);
  assert.equal(canTransition('vote', 'runoff'), true);
  assert.equal(canTransition('runoff', 'finale'), true);
  assert.equal(canTransition('runoff', 'round'), false);
  assert.equal(canTransition('finale', 'lobby'), true);

  // 4. Escalation & tension computation
  const tCool = computeTension({ elapsedSeconds: 0, mistakes: 0, burnedCount: 0, intensity: 1, ambushActive: false });
  const tHot = computeTension({ elapsedSeconds: 300, mistakes: 2, burnedCount: 1, intensity: 4, ambushActive: true });
  assert.equal(tCool, 8);
  assert.equal(tHot, 100);
  assert.ok(tHot > tCool);

  // 5. Scoring across solo, duel, tie/spectator, Pass & Play, and confrontation
  const bp0 = ALL_FALLBACK_CASES[0];
  const sampleSolution = SolutionPayloadSchema.parse({
    gameId: 'g-test',
    caseId: bp0.id,
    mode: 'solo_noir',
    plan: bp0.plan,
    culpritId: bp0.plan.culpritId,
    culpritName: bp0.plan.culpritName,
    motive: bp0.plan.motive,
    method: bp0.plan.crimeMethod,
    contradiction: bp0.plan.contradiction,
    redHerringId: bp0.plan.falseLeadRef,
    rebuttal: bp0.plan.rebuttal,
    truthSummary: bp0.truthSummary,
    penaltySuggestion: 'test',
    interrogationKeys: bp0.interrogationRounds.map((r) => ({
      round: r.round,
      lieIndex: r.lieIndex,
      reason: r.explanation,
    })),
    duelKeys: bp0.duelQuestions.map((q) => ({ id: q.id, correctIndex: q.correctIndex })),
  });

  // Confrontation hit & miss
  const lieEntry = bp0.plan.lieMatrix[0];
  const hit = evaluateConfrontation({
    solution: sampleSolution,
    npcId: lieEntry.npcId,
    npcName: bp0.plan.culpritName,
    evidenceId: lieEntry.evidenceId,
    hardcoreLimit: true,
    priorMistakes: 0,
  });
  assert.equal(hit.outcome, 'hit');
  assert.equal(hit.npcNewState, 'breaking');
  assert.ok(hit.bonusPoints > 0);

  const miss = evaluateConfrontation({
    solution: sampleSolution,
    npcId: 'no-such-npc',
    npcName: 'Świadek',
    evidenceId: 'no-such-ev',
    hardcoreLimit: true,
    priorMistakes: 1,
  });
  assert.equal(miss.outcome, 'miss');
  assert.equal(miss.hardcoreFail, true);
  assert.equal(miss.timePenaltySeconds, 25);

  const noirWin = scoreSoloGame('solo_noir', sampleSolution, {
    culpritId: bp0.plan.culpritId,
    motive: bp0.plan.motive,
    method: bp0.plan.crimeMethod,
    cluesUsed: 1,
    elapsedSeconds: 30,
    nerves: 0,
    suspicion: 0,
    actionScore: 0,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    confrontBonus: 75,
    hardcoreFailed: false,
    duelAnswers: {},
  });
  assert.equal(noirWin.won, true);
  assert.ok(noirWin.score >= 375);

  // Hardcore failure forces loss
  const hcLoss = scoreSoloGame('solo_noir', sampleSolution, {
    culpritId: bp0.plan.culpritId,
    motive: bp0.plan.motive,
    method: bp0.plan.crimeMethod,
    cluesUsed: 0,
    elapsedSeconds: 20,
    nerves: 0,
    suspicion: 0,
    actionScore: 0,
    interrogationChoices: [],
    interrogationHits: 0,
    maxStreak: 0,
    confrontBonus: 0,
    hardcoreFailed: true,
    duelAnswers: {},
  });
  assert.equal(hcLoss.won, false);

  // Pass & Play session & scoring
  const pp = buildPassPlaySession(DEFAULT_SETTINGS, ['Ala', 'Bartek', 'Kasia'], 7);
  assert.equal(pp.players.length, 3);
  const ppVotes = pp.players.map((p) => ({
    ...p,
    voteTarget: p.id === pp.culpritId ? pp.players.find((x) => x.id !== pp.culpritId)!.id : pp.culpritId,
  }));
  const ppScore = scorePassPlayVotes(ppVotes, pp.culpritId);
  assert.equal(ppScore.culpritCaught, true);

  const duelRes = scoreDuoDuel(
    [{ uid: 'u1', nick: 'Ala' }, { uid: 'u2', nick: 'Jan' }],
    sampleSolution,
    { u1: Object.fromEntries(bp0.duelQuestions.map((q) => [q.id, q.correctIndex])), u2: {} }
  );
  assert.equal(duelRes.culpritCaught, true);
  assert.equal(duelRes.awards[0].points, 300);

  const tieRes = tallyMultiVotes(
    [
      { uid: 'p1', nick: 'Ola' },
      { uid: 'p2', nick: 'Ewa' },
      { uid: 'p3', nick: 'Kuba' },
      { uid: 'spec', nick: 'Widz', isSpectator: true },
    ],
    { p1: 'p2', p2: 'p1', spec: 'p1' },
    'p1'
  );
  assert.equal(tieRes.isTie, true);
  assert.equal(tieRes.awards.some((a) => a.uid === 'spec'), false);

  assert.equal(pickHotSeatTarget([{ uid: 'spec', nick: 'Widz', isSpectator: true }, { uid: 'p1', nick: 'Ola' }], 1)?.uid, 'p1');

  // Prompt guardrails: evidence must add distinct facts and story decisions must remain causal.
  const systemPrompt = buildSystemPrompt(DEFAULT_SETTINGS);
  const introPrompt = buildIntroUserPrompt(DEFAULT_SETTINGS, [], []);
  assert.ok(systemPrompt.includes('Unikalność materiału:'), 'system prompt must prevent duplicate evidence functions');
  assert.ok(systemPrompt.includes('Ciągłość decyzji:'), 'system prompt must preserve consequences across acts');
  assert.ok(introPrompt.includes('sprawca, metoda i oś czasu pozostają niezmienne'), 'intro prompt must lock the mystery solution');

  // 6. Complete fallback catalog + validateMystery() + 30 twists with all 6 archetypes
  assert.ok(
    ALL_FALLBACK_CASES.length >= 13,
    `expected at least 13 fallback cases, got ${ALL_FALLBACK_CASES.length}`
  );
  assert.equal(
    new Set(ALL_FALLBACK_CASES.map((c) => c.id)).size,
    ALL_FALLBACK_CASES.length,
    'fallback case IDs must be unique'
  );
  assert.equal(FALLBACK_TWISTS.length, 30, `expected 30 twists, got ${FALLBACK_TWISTS.length}`);
  const archetypesSeen = new Set(FALLBACK_TWISTS.map((t) => TwistArchetypeSchema.parse(t.archetype)));
  assert.equal(archetypesSeen.size, 6, 'all 6 twist archetypes must be represented');
  assert.ok(HOT_SEAT_QUESTIONS.length >= 20);
  assert.ok(PENALTIES_FUNNY.length >= 15);
  assert.ok(PENALTIES_18_PLUS.length >= 15);
  assert.ok(FINALE_TITLES.length >= 15);

  for (const c of ALL_FALLBACK_CASES) {
    const val = validateMystery({
      caseTitle: c.title,
      narration: c.narration,
      plan: c.plan,
      suspects: c.suspects,
      evidence: c.evidence,
      interrogationRounds: c.interrogationRounds,
    });
    assert.equal(val.valid, true, `validateMystery failed for ${c.id}: ${val.errors.join(' | ')}`);

    const intro = buildFallbackIntro({
      settings: { ...DEFAULT_SETTINGS, theme: c.theme, mode: 'solo_interrogate' },
      players: [],
      seed: 1,
    });
    const parsedIntro = IntroResponseSchema.parse(intro);
    assert.equal('_plan' in parsedIntro, false);
    assert.equal('culpritId' in parsedIntro, false);
    assert.equal('lieIndex' in (parsedIntro.interrogationRounds[0] ?? {}), false);
  }

  const coopIntro = buildFallbackIntro({
    settings: { ...DEFAULT_SETTINGS, mode: 'duo_coop' },
    players: [{ uid: 'a', nick: 'Ala', trait: '' }, { uid: 'b', nick: 'Jan', trait: '' }],
    roomCode: 'AB234',
    seed: 2,
  });
  assert.equal('coopClues' in coopIntro, false);
  assert.ok(coopIntro.sealedSecrets.a && coopIntro.sealedSecrets.b);


  // 7. Local profile validation and atomic archive import rollback
  const globalWithWindow = globalThis as unknown as { window?: unknown };
  const hadPreviousWindow = Object.prototype.hasOwnProperty.call(globalWithWindow, 'window');
  const previousWindow = globalWithWindow.window;
  const localValues = new Map<string, string>();
  let failingStorageKey: string | null = null;
  const localStorageMock = {
    getItem(key: string) {
      return localValues.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (key === failingStorageKey) throw new Error('simulated storage quota failure');
      localValues.set(key, value);
    },
    removeItem(key: string) {
      localValues.delete(key);
    },
  } as unknown as Storage;
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: localStorageMock },
    configurable: true,
    writable: true,
  });

  localValues.set('lobo_profile_v1', JSON.stringify('invalid-profile'));
  assert.deepEqual(loadProfile(), {
    nick: '',
    trait: 'Trzyma pokerową twarz',
    color: '#d97706',
    avatar: '',
  });

  saveProfile({ nick: 'Poprzedni', trait: 'Test', color: '#123456', avatar: '' });

  localValues.set(
    'lobo_soloActive_v1',
    JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      gameId: 'damaged',
      startedAt: Date.now(),
      settings: 'not-settings',
      caseData: {},
      phase: 'round',
    })
  );
  assert.equal(loadSoloActive(), null);

  localValues.set(
    'lobo_passPlay_v1',
    JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      gameId: 'damaged',
      players: [{}],
      twists: [],
    })
  );
  assert.equal(loadPassPlay(), null);

  const archive = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    history: [],
    stats: {
      schemaVersion: SCHEMA_VERSION,
      played: 2,
      won: 1,
      bestScore: 200,
      totalScore: 240,
      currentStreak: 1,
      bestStreak: 1,
    },
    pastThemes: ['prl', 'hotel'],
    profile: { nick: 'Nowy', trait: 'Archiwum', color: '#abcdef', avatar: '' },
  };
  failingStorageKey = 'lobo_profile_v1';
  const failedImport = importArchiveJson(JSON.stringify(archive));
  assert.equal(failedImport.ok, false);
  assert.equal(loadProfile().nick, 'Poprzedni');
  assert.equal(localValues.has('lobo_soloStats_v1'), false);
  assert.equal(localValues.has('lobo_pastThemes_v1'), false);

  failingStorageKey = null;
  const successfulImport = importArchiveJson(JSON.stringify(archive));
  assert.equal(successfulImport.ok, true);
  assert.equal(loadProfile().nick, 'Nowy');

  if (hadPreviousWindow) {
    Object.defineProperty(globalThis, 'window', {
      value: previousWindow,
      configurable: true,
      writable: true,
    });
  } else {
    Reflect.deleteProperty(globalThis, 'window');
  }

  if (prevSecret !== undefined) process.env.APP_SECRET = prevSecret;
  else delete process.env.APP_SECRET;
  if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
  else delete process.env.GEMINI_API_KEY;
  if (prevFirebaseProject !== undefined) process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = prevFirebaseProject;
  else delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  console.log('verify-engine: OK (auth fail-closed, archive rollback, profile validation, crypto AAD, state machine, tension, confrontation, Pass&Play, 13 cases, 30 twists/6 archetypes)');
}

run();
