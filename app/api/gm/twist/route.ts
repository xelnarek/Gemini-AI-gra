import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { TwistArchetypeSchema, TwistRequestSchema, type TwistResponse } from '@/src/types/game';
import { CryptoConfigError, unsealSolution } from '@/src/lib/crypto';
import { verifyFirebaseRoomHost } from '@/src/lib/auth';
import { computeTwistEffect, evaluateConfrontation, stingerForArchetype } from '@/src/lib/escalation';
import { buildFallbackTwist, sealLeaksForRound } from '@/src/lib/fallback';
import { callGeminiStructured } from '@/src/lib/gemini';
import { readBoundedJson } from '@/src/lib/http-guard';
import { enforceAiRateLimit } from '@/src/lib/rate-limit';
import { buildSystemPrompt, TWIST_JSON_SCHEMA, wrapPlayerData } from '@/src/lib/prompts';
import {
  evaluateSuspectScan,
  getInterrogationReaction,
  INTERROGATION_APPROACHES,
  pickContextualFallbackInterrogation,
} from '@/src/lib/solo-mechanics';

export const runtime = 'nodejs';
export const maxDuration = 30;

const AiTwistRawSchema = z.object({
  archetype: TwistArchetypeSchema.optional(),
  headline: z.string().min(2).max(100),
  narration: z.string().min(4).max(360),
  detail: z.string().max(220).default(''),
  stamp: z.string().max(30).default('AMBUSH'),
  hotSeatQuestion: z.string().max(200).default(''),
  leakHint: z.string().max(200).default(''),
  npcAnswer: z.string().max(320).optional(),
  tensionDelta: z.number().int().min(-15).max(30).optional(),
  suspicionShift: z.number().int().min(-2).max(2).default(0),
});

function buildInterrogationFallback(input: z.infer<typeof TwistRequestSchema>): TwistResponse {
  const approach = INTERROGATION_APPROACHES[input.interrogationApproach];
  const base = pickContextualFallbackInterrogation({
    npcName: input.npcName || 'Świadek',
    question: input.question || '',
    round: input.round,
    caseTitle: input.caseTitle,
  });
  const npcAnswer = `${approach.opening} ${base.npcAnswer}`.slice(0, 320);
  const reaction = getInterrogationReaction(input.interrogationApproach, input.question || '', npcAnswer);
  return {
    archetype: 'dirty_leak',
    headline: `${approach.label}: odpowiedź świadka`,
    narration: `${approach.opening} ${base.narration}`.slice(0, 360),
    detail: `${approach.description} ${base.detail}`.slice(0, 220),
    stamp: 'PRZESŁUCHANIE',
    hotSeatQuestion: '',
    leakHint: '',
    sealedLeaks: [],
    npcAnswer,
    npcNewState: reaction.npcNewState,
    npcMemoryNote: reaction.npcMemoryNote,
    timePenaltySeconds: 0,
    tensionDelta: approach.tensionDelta,
    spotlightSeconds: 0,
    bonusPoints: 0,
    hardcoreFail: false,
    suspicionShift: 0,
    fallbackUsed: true,
  };
}

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceAiRateLimit(req);
  if (rateLimitResponse) return rateLimitResponse;
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = TwistRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe żądanie zwrotu akcji.' }, { status: 400 });
  }

  const input = parsed.data;
  if (input.roomCode) {
    const hostAuth = await verifyFirebaseRoomHost(req.headers.get('authorization'), input.roomCode);
    if (!hostAuth.ok) {
      return NextResponse.json({ error: hostAuth.error }, { status: hostAuth.status });
    }
  }
  const roomOrSolo = input.roomCode || 'solo';

  try {
    // 1. Confrontation ("PRZYCIŚNIJ NPC"): 100% deterministic server check against lieMatrix!
    if (input.type === 'confront') {
      if (!input.solutionBlob || !input.npcId || !input.evidenceId) {
        return NextResponse.json(
          { error: 'Wybierz świadka i dowód do konfrontacji.' },
          { status: 400 }
        );
      }
      const sol = unsealSolution(input.solutionBlob, roomOrSolo, input.gameId);
      const evalRes = evaluateConfrontation({
        solution: sol,
        npcId: input.npcId,
        npcName: input.npcName || 'Świadek',
        evidenceId: input.evidenceId,
        hardcoreLimit: input.settings.hardcoreLimit,
        priorMistakes: input.mistakes,
      });

      const resp: TwistResponse = {
        archetype: evalRes.outcome === 'hit' ? 'burned_alibi' : 'live_sabotage',
        headline: evalRes.headline,
        narration: evalRes.npcAnswer,
        detail:
          evalRes.outcome === 'hit'
            ? `Trafione kłamstwo! Bonus +${evalRes.bonusPoints} pkt.`
            : evalRes.hardcoreFail
            ? 'Limit błędów wyczerpany — sprawa przegrana!'
            : 'Chybione oskarżenie: -25 s i napięcie +20%.',
        stamp: evalRes.stamp,
        hotSeatQuestion: '',
        leakHint: '',
        sealedLeaks: [],
        npcAnswer: evalRes.npcAnswer,
        confrontOutcome: evalRes.outcome,
        npcNewState: evalRes.npcNewState,
        npcMemoryNote: evalRes.npcMemoryNote,
        timePenaltySeconds: evalRes.timePenaltySeconds,
        tensionDelta: evalRes.tensionDelta,
        spotlightSeconds: 0,
        bonusPoints: evalRes.bonusPoints,
        hardcoreFail: evalRes.hardcoreFail,
        suspicionShift: evalRes.outcome === 'hit' ? 2 : -1,
        fallbackUsed: false,
      };
      return NextResponse.json(resp);
    }

    // 1b. Detective Special Ability ("PRZEŚWIETL ALIBI"): deterministic server scan
    if (input.type === 'scan') {
      if (!input.solutionBlob || !input.npcId) {
        return NextResponse.json(
          { error: 'Wybierz świadka do prześwietlenia alibi.' },
          { status: 400 }
        );
      }
      const sol = unsealSolution(input.solutionBlob, roomOrSolo, input.gameId);
      const scanRes = evaluateSuspectScan({
        solution: sol,
        npcId: input.npcId,
        npcName: input.npcName || 'Świadek',
      });
      const resp: TwistResponse = {
        archetype: 'dirty_leak',
        headline: scanRes.headline,
        narration: scanRes.narration,
        detail: scanRes.detail,
        stamp: 'PRZEŚWIETLENIE',
        hotSeatQuestion: '',
        leakHint: '',
        sealedLeaks: [],
        npcAnswer: scanRes.narration,
        npcNewState: scanRes.npcNewState,
        npcMemoryNote: scanRes.npcMemoryNote,
        scanSecret: scanRes.scanSecret,
        timePenaltySeconds: 0,
        tensionDelta: scanRes.tensionDelta,
        spotlightSeconds: 0,
        bonusPoints: 0,
        hardcoreFail: false,
        suspicionShift: 0,
        fallbackUsed: false,
      };
      return NextResponse.json(resp);
    }

    // 2. Interrogation mode (solo): only DYNAMIC may spend extra Gemini calls.
    if (input.type === 'interrogate') {
      const approach = INTERROGATION_APPROACHES[input.interrogationApproach];
      if (input.settings.apiUsage !== 'dynamic') {
        return NextResponse.json(buildInterrogationFallback(input));
      }
      if (input.previousQuestions.length >= 5) {
        return NextResponse.json(
          { error: 'Wykorzystano limit 5 własnych pytań w tej sprawie.' },
          { status: 400 }
        );
      }

      let solutionHint = '';
      if (input.solutionBlob) {
        const sol = unsealSolution(input.solutionBlob, roomOrSolo, input.gameId);
        const memNote = input.npcMemory.slice(-3).join(' | ');
        solutionHint =
          `TAJNA PRAWDA (nie zdradzaj wprost, tylko bądź z nią spójny): sprawca=${sol.culpritName}, metoda=${sol.method}, motyw=${sol.motive}, sprzeczność=${sol.contradiction}.` +
          (memNote ? ` Pamięć świadka z wcześniejszych konfrontacji: ${wrapPlayerData(memNote, 160)}.` : '');
      }
      const prev = input.previousQuestions
        .slice(-5)
        .map((q, i) => `${i + 1}. ${wrapPlayerData(q, 140)}`)
        .join('\n');

      const aiRes = await callGeminiStructured({
        systemInstruction: buildSystemPrompt(input.settings),
        userPrompt: [
          `Przesłuchujesz świadka: ${wrapPlayerData(input.npcName || 'Świadek', 60)}. Sprawa: ${wrapPlayerData(input.caseTitle, 100)}.`,
          solutionHint,
          input.npcContext ? `Kartoteka wybranego świadka: ${wrapPlayerData(input.npcContext, 560)}.` : '',
          input.evidenceContext.length > 0
            ? `Dowody już ujawnione graczowi: ${input.evidenceContext.map((item) => wrapPlayerData(item, 190)).join(' | ')}.`
            : 'Gracz nie ujawnił jeszcze żadnego dowodu. Nie udawaj, że widział materiały, których nie zna.',
          `Wybrana taktyka: ${approach.label}. ${approach.instruction}`,
          prev ? `Poprzednie pytania:\n${prev}` : '',
          `Nowe pytanie gracza: ${wrapPlayerData(input.question || '', 140)}.`,
          'Odpowiedź musi odnosić się do alibi, roli świadka lub ujawnionego dowodu. Nie dodawaj nowych faktów sprzecznych z aktami. Maksymalnie 2 zdania. NIGDY nie przyznawaj się wprost do winy ani nie podawaj pełnego rozwiązania.',
        ]
          .filter(Boolean)
          .join('\n'),
        jsonSchema: TWIST_JSON_SCHEMA,
        zodSchema: AiTwistRawSchema,
        temperature: 0.35,
        timeoutMs: 12000,
      });

      if (!aiRes.ok) {
        return NextResponse.json(buildInterrogationFallback(input));
      }

      const d = aiRes.data;
      const npcAnswer = d.npcAnswer || d.narration;
      const reaction = getInterrogationReaction(input.interrogationApproach, input.question || '', npcAnswer);
      const resp: TwistResponse = {
        archetype: 'dirty_leak',
        headline: d.headline,
        narration: d.narration,
        detail: d.detail,
        stamp: 'PRZESŁUCHANIE',
        hotSeatQuestion: '',
        leakHint: '',
        sealedLeaks: [],
        npcAnswer,
        npcNewState: reaction.npcNewState,
        npcMemoryNote: reaction.npcMemoryNote,
        timePenaltySeconds: 0,
        tensionDelta: approach.tensionDelta,
        spotlightSeconds: 0,
        bonusPoints: 0,
        hardcoreFail: false,
        suspicionShift: d.suspicionShift,
        fallbackUsed: false,
      };
      return NextResponse.json(resp);
    }

    // 3. ULTRA/ECO never spend additional Gemini calls on round twists.
    if (input.settings.apiUsage !== 'dynamic') {
      const fb = buildFallbackTwist({
        settings: input.settings,
        mode: input.settings.mode,
        round: input.round,
        gameId: input.gameId,
        roomCode: input.roomCode,
        players: input.players,
        evidenceIds: input.evidenceIds,
        mistakes: input.mistakes,
        burnedCount: input.burnedEvidenceIds.length,
        reportsCount: input.reports.length,
        existingTwist: input.existingTwist,
      });
      return NextResponse.json({ ...fb, fallbackUsed: !input.existingTwist });
    }

    // 4. Dynamic twist (1 Gemini call) with causal context & server-side effect computation
    let secretContext = '';
    let culpritName: string | undefined;
    if (input.solutionBlob) {
      const sol = unsealSolution(input.solutionBlob, roomOrSolo, input.gameId);
      culpritName = sol.culpritName;
      secretContext = `Tajny kontekst (NIE wypisuj wprost sprawcy!): metoda=${sol.method}, sprzeczność=${sol.contradiction}.`;
    }

    const reportLines = input.reports.slice(-8).map((r) => `- ${wrapPlayerData(r, 180)}`).join('\n');
    const aiRes = await callGeminiStructured({
      systemInstruction: buildSystemPrompt(input.settings),
      userPrompt: [
        `Sprawa: ${wrapPlayerData(input.caseTitle, 100)}. Runda ${input.round}. Błędy gracza: ${input.mistakes}. Spalone dowody: ${input.burnedEvidenceIds.length}.`,
        secretContext,
        reportLines ? `Ciche donosy / zdarzenia:\n${reportLines}` : '',
        'Wybierz archetype pasujący do sytuacji: betrayal, burned_alibi, live_sabotage, dirty_leak, double_stakes, countdown_trap.',
        input.settings.mechanics.hotSeat
          ? 'Dodaj ostre pytanie na gorące krzesło (hotSeatQuestion).'
          : 'Zostaw hotSeatQuestion puste.',
        input.settings.mechanics.secretLeaks
          ? 'Dodaj subtelną wskazówkę do przecieku (leakHint).'
          : 'Zostaw leakHint puste.',
        'Nie zdradzaj rozwiązania ani cudzych tajnych ról.',
      ]
        .filter(Boolean)
        .join('\n'),
      jsonSchema: TWIST_JSON_SCHEMA,
      zodSchema: AiTwistRawSchema,
      temperature: 0.85,
      timeoutMs: 13000,
    });

    if (!aiRes.ok) {
      return NextResponse.json(
        buildFallbackTwist({
          settings: input.settings,
          mode: input.settings.mode,
          round: input.round,
          gameId: input.gameId,
          roomCode: input.roomCode,
          players: input.players,
          evidenceIds: input.evidenceIds,
          mistakes: input.mistakes,
          burnedCount: input.burnedEvidenceIds.length,
          reportsCount: input.reports.length,
          existingTwist: input.existingTwist,
        })
      );
    }

    const d = aiRes.data;
    const archetype = d.archetype ?? 'dirty_leak';
    const effect = computeTwistEffect(archetype, input.evidenceIds, input.settings.intensity);

    const sealedLeaks =
      input.settings.mechanics.secretLeaks && input.roomCode && input.players.length > 0
        ? sealLeaksForRound({
            roomCode: input.roomCode,
            gameId: input.gameId,
            round: input.round,
            players: input.players,
            baseHint: d.leakHint || d.detail,
            culpritName,
          })
        : [];

    const resp: TwistResponse = {
      archetype,
      headline: d.headline,
      narration: d.narration,
      detail: d.detail,
      stamp: stingerForArchetype(archetype),
      hotSeatQuestion: input.settings.mechanics.hotSeat ? d.hotSeatQuestion : '',
      leakHint: input.settings.mechanics.secretLeaks ? d.leakHint : '',
      sealedLeaks,
      burnedEvidenceId: effect.burnedEvidenceId,
      timePenaltySeconds: effect.timePenaltySeconds,
      tensionDelta: d.tensionDelta ?? effect.tensionDelta,
      spotlightSeconds: effect.spotlightSeconds,
      disabledButton: effect.disabledButton,
      bonusPoints: 0,
      hardcoreFail: false,
      suspicionShift: d.suspicionShift,
      fallbackUsed: false,
    };
    return NextResponse.json(resp);
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Nie udało się odszyfrować lub przetworzyć zwrotu akcji.' },
      { status: 400 }
    );
  }
}
