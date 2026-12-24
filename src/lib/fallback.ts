import crypto from 'node:crypto';
import type {
  GameMode,
  GameSettings,
  IntroResponse,
  PassPlayActiveState,
  PlayerSecretPayload,
  PlayerSummaryInput,
  SealedLeakEntry,
  SolutionPayload,
  ThemeSlug,
  TwistBeat,
  TwistResponse,
} from '@/src/types/game';
import { SCHEMA_VERSION } from '@/src/types/game';
import { sealLeak, sealPlayerSecret, sealSolution } from './crypto';
import { computeTwistEffect, pickCausalTwist } from './escalation';
import { FALLBACK_CASES_A } from './fallback-cases-a';
import { FALLBACK_CASES_B } from './fallback-cases-b';
import { FALLBACK_CASES_C } from './fallback-cases-c';
import { FALLBACK_CASES_EXTRA } from './fallback-cases-extra';
import { FALLBACK_CASES_EXTRA_B } from './fallback-cases-extra-b';
import { FALLBACK_CASES_UNITY } from './fallback-cases-unity';
import { FALLBACK_CASES_UNITY_B } from './fallback-cases-unity-b';
import {
  ABILITY_POOL,
  FALLBACK_TWISTS,
  FORBIDDEN_WORD_POOL,
  HOT_SEAT_QUESTIONS,
  ITEM_POOL,
  PENALTIES_18_PLUS,
  PENALTIES_FUNNY,
  type FallbackCaseBlueprint,
} from './fallback-extras';
import { formatPlayerFallback } from './rules';
import { getActivePlayers } from './scoring';
import { pickContextualFallbackInterrogation, selectNextFallbackCase } from './solo-mechanics';

export const ALL_FALLBACK_CASES: FallbackCaseBlueprint[] = [
  ...FALLBACK_CASES_A,
  ...FALLBACK_CASES_B,
  ...FALLBACK_CASES_C,
  ...FALLBACK_CASES_EXTRA,
  ...FALLBACK_CASES_EXTRA_B,
  ...FALLBACK_CASES_UNITY,
  ...FALLBACK_CASES_UNITY_B,
];

function pickCase(theme: ThemeSlug, pastThemes: readonly string[] = [], seed: number): FallbackCaseBlueprint {
  return selectNextFallbackCase(ALL_FALLBACK_CASES, theme, pastThemes, seed);
}

export function pickPenalty(settings: GameSettings, seed: number = 0): string {
  if (!settings.penaltiesEnabled) return 'Brak kary — gracie wyłącznie o honor.';
  const isHot = settings.humor === '18+' || settings.intensity >= 4;
  const pool = isHot ? PENALTIES_18_PLUS : PENALTIES_FUNNY;
  return pool[Math.abs(seed) % pool.length];
}

export function pickFallbackTwists(mode: GameMode, count: number, seed: number = 0): TwistBeat[] {
  const tag: '1p' | '2p' | '3+' = mode.startsWith('solo_') ? '1p' : mode.startsWith('duo_') ? '2p' : '3+';
  const filtered = FALLBACK_TWISTS.filter((t) => t.tag === 'all' || t.tag === tag);
  const pool = filtered.length >= count ? filtered : FALLBACK_TWISTS;
  return Array.from({ length: count }, (_, i) => {
    const item = pool[(Math.abs(seed) + i) % pool.length];
    return {
      round: Math.min(5, i + 1),
      archetype: item.archetype,
      headline: item.headline,
      narration: item.narration,
      detail: item.detail,
      stamp: item.stamp,
      hotSeatQuestion: item.hotSeatQuestion,
      leakHint: item.leakHint,
      tensionDelta: item.tensionDelta,
      timePenaltySeconds: item.timePenaltySeconds,
    };
  });
}

export function pickHotSeatQuestions(count: number, seed: number = 0): string[] {
  return Array.from({ length: count }, (_, i) => HOT_SEAT_QUESTIONS[(Math.abs(seed) + i) % HOT_SEAT_QUESTIONS.length]);
}

export function sealLeaksForRound(params: {
  roomCode: string;
  gameId: string;
  round: number;
  players: PlayerSummaryInput[];
  baseHint: string;
  culpritName?: string;
}): SealedLeakEntry[] {
  const active = getActivePlayers(params.players);
  if (active.length === 0) return [];
  return active.map((p, idx) => {
    const id = `leak-${params.round}-${p.uid.slice(0, 6)}`;
    const text =
      idx === 0 && params.culpritName
        ? `Poufny trop: patrz uważnie na ruchy osoby ${params.culpritName}. ${params.baseHint}`
        : `Poufny trop rundy ${params.round} dla ${formatPlayerFallback(p.nick)}: ${params.baseHint}`;
    const blob = sealLeak({ id, gameId: params.gameId, uid: p.uid, round: params.round, text: text.slice(0, 250) }, params.roomCode);
    return { id, round: params.round, targetUid: p.uid, blob };
  });
}

export function buildFallbackIntro(params: {
  settings: GameSettings;
  players: PlayerSummaryInput[];
  pastThemes?: string[];
  roomCode?: string;
  gameId?: string;
  reason?: string;
  seed?: number;
  presetId?: string;
}): IntroResponse {
  const gameId = params.gameId ?? crypto.randomUUID();
  const roomOrSolo = params.roomCode || 'solo';
  const seed = params.seed ?? Math.floor(Date.now() / 1000);
  const bp = params.presetId ? ALL_FALLBACK_CASES.find(c => c.id === params.presetId && c.theme === params.settings.theme) : pickCase(params.settings.theme, params.pastThemes ?? [], seed);
  if (!bp) throw new Error("Nie znaleziono scenariusza dla wybranego świata.");
  const activePlayers = getActivePlayers(params.players);
  const isParty =
    !params.settings.mode.startsWith('solo_') &&
    params.settings.mode !== 'duo_coop' &&
    params.settings.mode !== 'party_coop' &&
    activePlayers.length >= 2;

  let culpritId = bp.plan.culpritId;
  let culpritName = bp.plan.culpritName;
  const sealedSecrets: Record<string, string> = {};

  if (params.settings.mode === 'duo_coop' && activePlayers.length >= 2) {
    const clues = [bp.coopClues.packA, bp.coopClues.packB];
    activePlayers.slice(0, 2).forEach((p, idx) => {
      const payload: PlayerSecretPayload = {
        gameId,
        uid: p.uid,
        nick: p.nick,
        roleTitle: idx === 0 ? 'Śledczy A' : 'Śledczy B',
        isCulprit: false,
        objective: 'Połącz swoją tajną poszlakę z partnerem i wskażcie winnego.',
        secret: clues[idx],
        item: params.settings.mechanics.evidenceAndItems ? ITEM_POOL[idx % ITEM_POOL.length] : '',
        ability: params.settings.mechanics.specialAbility ? ABILITY_POOL[idx % ABILITY_POOL.length] : '',
        forbiddenWord: params.settings.mechanics.forbiddenWord ? FORBIDDEN_WORD_POOL[idx % FORBIDDEN_WORD_POOL.length] : '',
        targetNick: '',
        partnerNick: activePlayers[idx === 0 ? 1 : 0].nick,
        courtRole: '',
        clue: clues[idx],
      };
      sealedSecrets[p.uid] = sealPlayerSecret(payload, roomOrSolo);
    });
  } else if (params.settings.mode === 'party_coop' && activePlayers.length >= 2) {
    const suspects = bp.suspects;
    activePlayers.forEach((p, idx) => {
      const suspect = suspects[idx % Math.max(1, suspects.length)];
      const privateSecret = suspect
        ? bp.plan.npcSecrets.find((item) => item.npcId === suspect.id)?.secret
        : undefined;
      const pack = idx % 2 === 0 ? bp.coopClues.packA : bp.coopClues.packB;
      const evidence = bp.evidence[(seed + idx) % Math.max(1, bp.evidence.length)];
      const secret: PlayerSecretPayload = {
        gameId,
        uid: p.uid,
        nick: p.nick,
        roleTitle: `Współśledczy ${idx + 1}`,
        isCulprit: false,
        objective: 'Zbierz własny fragment prawdy, porównaj go z zespołem i nie pozwól, by jedna osoba zamknęła sprawę na skróty.',
        secret: [pack, privateSecret || '', evidence ? `Sprawdź ślad: ${evidence.title}.` : ''].filter(Boolean).join(' '),
        item: params.settings.mechanics.evidenceAndItems ? ITEM_POOL[(seed + idx) % ITEM_POOL.length] : '',
        ability: params.settings.mechanics.specialAbility ? ABILITY_POOL[(seed + idx) % ABILITY_POOL.length] : '',
        forbiddenWord: params.settings.mechanics.forbiddenWord ? FORBIDDEN_WORD_POOL[(seed + idx) % FORBIDDEN_WORD_POOL.length] : '',
        targetNick: '',
        partnerNick: '',
        courtRole: '',
        clue: pack,
      };
      sealedSecrets[p.uid] = sealPlayerSecret(secret, roomOrSolo);
    });
  } else if (isParty) {
    const culpritIdx = Math.abs(seed) % activePlayers.length;
    culpritId = activePlayers[culpritIdx].uid;
    culpritName = activePlayers[culpritIdx].nick;

    activePlayers.forEach((p, idx) => {
      const isCulprit = idx === culpritIdx;
      const target = activePlayers[(idx + 1) % activePlayers.length];
      const partner = activePlayers.length % 2 === 0 ? activePlayers[idx ^ 1] : undefined;
      const courtRoles = ['Oskarżyciel', 'Obrońca', 'Świadek', 'Sędzia'];
      const suspect = bp.suspects[idx % Math.max(1, bp.suspects.length)];
      const privateSecret = suspect
        ? bp.plan.npcSecrets.find((item) => item.npcId === suspect.id)?.secret
        : undefined;
      const witnessPack = idx % 2 === 0 ? bp.coopClues.packA : bp.coopClues.packB;
      const evidence = bp.evidence[(seed + idx) % Math.max(1, bp.evidence.length)];
      const payload: PlayerSecretPayload = {
        gameId,
        uid: p.uid,
        nick: p.nick,
        roleTitle: isCulprit
          ? (params.settings.mode === 'party_liars' ? 'KŁAMCA GŁÓWNY' : 'Sabotażysta w cieniu')
          : params.settings.mode === 'party_court'
            ? courtRoles[idx % courtRoles.length]
            : suspect ? `Świadek · ${suspect.role}` : 'Świadek z tajemnicą',
        isCulprit,
        objective: isCulprit
          ? `Odwróć podejrzenia i nie daj się wskazać. Kieruj uwagę na ${formatPlayerFallback(target.nick)}; nie przyznawaj się do metody ani godziny.`
          : params.settings.mode === 'party_chain'
            ? `Masz własny sekret i hak na ${formatPlayerFallback(target.nick)}. Ustal, kto ma informacje o tobie.`
            : params.settings.mode === 'party_double' && partner
              ? `Nie zdradzaj układu z ${formatPlayerFallback(partner.nick)}. Ustalcie, kiedy warto działać razem, a kiedy odciąć się od partnera.`
              : 'Wykryjcie winnego, ale chrońcie własne tajemnice i weryfikujcie cudze alibi.',
        secret: isCulprit
          ? `To Ty stoisz za sprawą „${bp.title}”. Metoda: ${bp.plan.crimeMethod}. Motyw: ${bp.plan.motive}.`
          : [
              suspect ? `Znasz szczegół dotyczący ${suspect.name} (${suspect.role}).` : '',
              privateSecret || witnessPack,
              evidence ? `Twój punkt zaczepienia: ${evidence.title}.` : '',
            ].filter(Boolean).join(' '),
        item: params.settings.mechanics.evidenceAndItems ? ITEM_POOL[(seed + idx) % ITEM_POOL.length] : '',
        ability: params.settings.mechanics.specialAbility ? ABILITY_POOL[(seed + idx) % ABILITY_POOL.length] : '',
        forbiddenWord: params.settings.mechanics.forbiddenWord ? FORBIDDEN_WORD_POOL[(seed + idx) % FORBIDDEN_WORD_POOL.length] : '',
        targetNick: target.nick,
        partnerNick: params.settings.mode === 'party_double' && partner ? partner.nick : '',
        courtRole: params.settings.mode === 'party_court' ? courtRoles[idx % courtRoles.length] : '',
        clue: isCulprit ? 'Uważaj na pytania o metodę i okno czasowe.' : witnessPack,
      };
      sealedSecrets[p.uid] = sealPlayerSecret(payload, roomOrSolo);
    });
  }

  const solution: SolutionPayload = {
    gameId,
    caseId: bp.id,
    mode: params.settings.mode,
    plan: {
      ...bp.plan,
      culpritId,
      culpritRef: culpritId,
      culpritName,
    },
    culpritId,
    culpritName,
    motive: bp.plan.motive,
    method: bp.plan.crimeMethod,
    contradiction: bp.plan.contradiction,
    redHerringId: bp.plan.redHerring?.suspectId || bp.plan.falseLeadRef,
    rebuttal: bp.plan.redHerring?.rebuttal || bp.plan.rebuttal,
    truthSummary: bp.truthSummary,
    penaltySuggestion: pickPenalty(params.settings, seed),
    motivesOptions: bp.motiveOptions,
    methodsOptions: bp.methodOptions,
    interrogationKeys: bp.interrogationRounds.map((r) => ({
      round: r.round,
      lieIndex: r.lieIndex,
      reason: r.explanation,
    })),
    duelKeys: bp.duelQuestions.map((q) => ({ id: q.id, correctIndex: q.correctIndex })),
  };

  const solutionBlob = sealSolution(solution, roomOrSolo);

  return {
    schemaVersion: SCHEMA_VERSION,
    gameId,
    caseId: bp.id,
    title: bp.title,
    themeKey: bp.themeKey,
    spark: bp.spark,
    narration: bp.narration,
    settingLabel:
      params.settings.theme === 'custom' && params.settings.customTheme.trim()
        ? params.settings.customTheme.trim()
        : bp.settingLabel,
    suspects: bp.suspects,
    evidence: params.settings.mechanics.redHerrings ? bp.evidence : bp.evidence.slice(0, 3),
    motiveOptions: bp.motiveOptions,
    methodOptions: bp.methodOptions,
    twists: pickFallbackTwists(params.settings.mode, 6, seed),
    hotSeatQuestions: params.settings.mechanics.hotSeat ? pickHotSeatQuestions(6, seed) : [],
    actionScenes: params.settings.mode === 'solo_action' ? bp.actionScenes : [],
    interrogationRounds:
      params.settings.mode === 'solo_interrogate'
        ? bp.interrogationRounds.map((r) => ({ round: r.round, evidenceHint: r.evidenceHint, statements: r.statements }))
        : [],
    duelQuestions:
      params.settings.mode === 'duo_duel' || params.settings.mode === 'duo_blackmail'
        ? bp.duelQuestions.map((q) => ({ id: q.id, question: q.question, options: q.options }))
        : [],
    solutionBlob,
    sealedSecrets,
    fallbackUsed: true,
    fallbackReason: params.reason,
  };
}

export function buildFallbackTwist(params: {
  settings: GameSettings;
  mode: GameMode;
  round: number;
  gameId: string;
  roomCode?: string;
  players?: PlayerSummaryInput[];
  evidenceIds?: string[];
  mistakes?: number;
  burnedCount?: number;
  reportsCount?: number;
  npcName?: string;
  question?: string;
  caseTitle?: string;
  existingTwist?: TwistBeat;
}): TwistResponse {
  if (params.npcName && params.question) {
    const reply = pickContextualFallbackInterrogation({
      npcName: params.npcName,
      question: params.question,
      round: params.round,
      caseTitle: params.caseTitle || 'Akta sprawy',
    });
    return {
      archetype: 'dirty_leak',
      headline: `Przesłuchanie: ${params.npcName}`,
      narration: reply.narration,
      detail: reply.detail,
      stamp: 'KŁAMSTWO!',
      hotSeatQuestion: '',
      leakHint: '',
      sealedLeaks: [],
      npcAnswer: reply.npcAnswer,
      timePenaltySeconds: 0,
      tensionDelta: 8,
      spotlightSeconds: 0,
      bonusPoints: 0,
      hardcoreFail: false,
      suspicionShift: 0,
      fallbackUsed: true,
    };
  }

  const allModeTwists = pickFallbackTwists(params.mode, 6, params.round);
  const beat =
    params.existingTwist ??
    pickCausalTwist(allModeTwists, {
      mistakes: params.mistakes ?? 0,
      burnedCount: params.burnedCount ?? 0,
      reportsCount: params.reportsCount ?? 0,
      round: params.round,
    }) ??
    allModeTwists[0];

  const effect = computeTwistEffect(beat.archetype, params.evidenceIds ?? [], params.settings.intensity);
  const sealedLeaks =
    params.settings.mechanics.secretLeaks && params.roomCode && (params.players?.length ?? 0) > 0
      ? sealLeaksForRound({
          roomCode: params.roomCode,
          gameId: params.gameId,
          round: params.round,
          players: params.players ?? [],
          baseHint: beat.leakHint || beat.detail,
        })
      : [];

  return {
    archetype: beat.archetype,
    headline: beat.headline,
    narration: beat.narration,
    detail: beat.detail,
    stamp: beat.stamp,
    hotSeatQuestion: params.settings.mechanics.hotSeat ? beat.hotSeatQuestion : '',
    leakHint: params.settings.mechanics.secretLeaks ? beat.leakHint : '',
    sealedLeaks,
    burnedEvidenceId: effect.burnedEvidenceId,
    timePenaltySeconds: effect.timePenaltySeconds,
    tensionDelta: effect.tensionDelta,
    spotlightSeconds: effect.spotlightSeconds,
    disabledButton: effect.disabledButton,
    bonusPoints: 0,
    hardcoreFail: false,
    suspicionShift: 0,
    fallbackUsed: true,
  };
}

export function buildPassPlaySession(
  settings: GameSettings,
  nicks: string[],
  seed: number = Math.floor(Date.now() / 1000)
): PassPlayActiveState {
  const cleanNicks = nicks.map((n) => n.trim()).filter(Boolean).slice(0, 8);
  const bp = pickCase(settings.theme, [], seed);
  const culpritIdx = Math.abs(seed) % cleanNicks.length;
  const culpritId = `pp-${culpritIdx}`;
  const culpritName = cleanNicks[culpritIdx];
  const twists = pickFallbackTwists('party_saboteur', 4, seed);

  return {
    schemaVersion: SCHEMA_VERSION,
    gameId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `pp-${seed}`,
    settings,
    caseTitle: bp.title,
    settingLabel: bp.settingLabel,
    spark: bp.spark,
    narration: bp.narration,
    culpritId,
    culpritName,
    motive: bp.plan.motive,
    method: bp.plan.crimeMethod,
    truthSummary: bp.truthSummary,
    penaltySuggestion: pickPenalty(settings, seed),
    twists,
    activeTwistIndex: -1,
    stage: 'deal',
    players: cleanNicks.map((nick, idx) => {
      const isCulprit = idx === culpritIdx;
      return {
        id: `pp-${idx}`,
        nick,
        roleTitle: isCulprit ? 'SPRAWCA / SABOTAŻYSTA' : 'ŚWIADEK Z SEKRETEM',
        isCulprit,
        secret: isCulprit
          ? `To Ty stoisz za sprawą „${bp.title}”. Motyw: ${bp.plan.motive}. Zmyśl twarde alibi!`
          : `Widziałeś podejrzany ruch przy miejscu zdarzenia. ${bp.coopClues.packA}`,
        objective: isCulprit
          ? 'Przetrwaj głosowanie i przerzuć winę na innego gracza.'
          : 'Wspólnie wskażcie prawdziwego sprawcę przy stole.',
        item: settings.mechanics.evidenceAndItems ? ITEM_POOL[(seed + idx) % ITEM_POOL.length] : '',
        forbiddenWord: settings.mechanics.forbiddenWord ? FORBIDDEN_WORD_POOL[(seed + idx) % FORBIDDEN_WORD_POOL.length] : '',
        voteTarget: '',
      };
    }),
    currentIndex: 0,
    tension: settings.intensity * 8,
    finale: null,
  };
}
