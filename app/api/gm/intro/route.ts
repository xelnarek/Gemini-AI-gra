import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ActionSceneSchema,
  AiPlayerSecretItemSchema,
  DeductionPlanSchema,
  EvidenceCardSchema,
  InterrogationRoundFullSchema,
  IntroRequestSchema,
  NpcSuspectSchema,
  SCHEMA_VERSION,
  TwistBeatSchema,
  type IntroResponse,
  type PlayerSecretPayload,
  type SolutionPayload,
} from '@/src/types/game';
import { CryptoConfigError, sealPlayerSecret, sealSolution } from '@/src/lib/crypto';
import { verifyFirebaseRoomHost } from '@/src/lib/auth';
import { validateMystery } from '@/src/lib/deduction-validator';
import { ABILITY_POOL, FORBIDDEN_WORD_POOL, ITEM_POOL } from '@/src/lib/fallback-extras';
import { ALL_FALLBACK_CASES, buildFallbackIntro, pickHotSeatQuestions, pickPenalty } from '@/src/lib/fallback';
import { callGeminiStructured } from '@/src/lib/gemini';
import { readBoundedJson } from '@/src/lib/http-guard';
import { enforceAiRateLimit } from '@/src/lib/rate-limit';
import {
  buildIntroJsonSchema,
  buildIntroUserPrompt,
  buildSystemPrompt,
  temperatureForIntensity,
} from '@/src/lib/prompts';
import { formatPlayerFallback, recommendedApiUsage } from '@/src/lib/rules';
import { getActivePlayers } from '@/src/lib/scoring';

export const runtime = 'nodejs';
export const maxDuration = 45;

const AiIntroRawSchema = z.object({
  _plan: DeductionPlanSchema,
  caseTitle: z.string().min(2).max(80),
  themeKey: z.string().min(1).max(80),
  hook: z.string().min(4).max(180),
  narration: z.string().min(4).max(420),
  settingLabel: z.string().min(2).max(100),
  publicEvidence: z.array(EvidenceCardSchema).min(2).max(4),
  motiveOptions: z.array(z.string()).default([]),
  methodOptions: z.array(z.string()).default([]),
  penaltySuggestion: z.string().max(180).default(''),
  suspects: z.array(NpcSuspectSchema).optional(),
  coopClues: z
    .object({
      packA: z.string().min(4).max(260),
      packB: z.string().min(4).max(260),
    })
    .optional(),
  scenes: z.array(ActionSceneSchema).optional(),
  interrogation: z.array(InterrogationRoundFullSchema).optional(),
  voteQuestions: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        question: z.string().min(4).max(200),
        options: z.array(z.string().min(1).max(100)).length(4),
        correctIndex: z.number().int().min(0).max(3),
      })
    )
    .optional(),
  playerSecrets: z.array(AiPlayerSecretItemSchema).optional(),
  prebakedTwists: z.array(TwistBeatSchema).optional(),
  hotSeatQuestions: z.array(z.string().max(200)).optional(),
});

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceAiRateLimit(req);
  if (rateLimitResponse) return rateLimitResponse;
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = IntroRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Nieprawidłowe dane startowe partii.' },
      { status: 400 }
    );
  }

  const { settings, players, pastThemes, roomCode, presetId } = parsed.data;
  if (roomCode) {
    const hostAuth = await verifyFirebaseRoomHost(req.headers.get('authorization'), roomCode);
    if (!hostAuth.ok) {
      return NextResponse.json({ error: hostAuth.error }, { status: hostAuth.status });
    }
  }
  const activePlayers = getActivePlayers(players);
  const effectiveApiUsage = recommendedApiUsage(activePlayers.length, settings.apiUsage);
  const effectiveSettings = { ...settings, apiUsage: effectiveApiUsage };
  const gameId = crypto.randomUUID();
  const roomOrSolo = roomCode || 'solo';

  try {
    if (presetId) {
      if (!ALL_FALLBACK_CASES.some(c => c.id === presetId && c.theme === settings.theme)) {
        return NextResponse.json({error:'Nie znaleziono scenariusza dla wybranego świata.'},{status:400});
      }
      return NextResponse.json(buildFallbackIntro({settings:effectiveSettings,players,pastThemes,roomCode,gameId,presetId,reason:'Wybrany scenariusz z archiwum LOBO.'}));
    }
    const aiResult = await callGeminiStructured({
      systemInstruction: buildSystemPrompt(effectiveSettings),
      userPrompt: buildIntroUserPrompt(effectiveSettings, activePlayers, pastThemes),
      jsonSchema: buildIntroJsonSchema(effectiveSettings.mode, effectiveSettings),
      zodSchema: AiIntroRawSchema,
      temperature: temperatureForIntensity(effectiveSettings.intensity, effectiveSettings.mode),
      timeoutMs: 19000,
      postValidate: (data) => {
        const result = validateMystery({
          caseTitle: data.caseTitle,
          narration: data.narration,
          plan: data._plan,
          suspects: data.suspects,
          evidence: data.publicEvidence,
          interrogationRounds: data.interrogation,
        });
        const duelMode = effectiveSettings.mode === 'duo_duel' || effectiveSettings.mode === 'duo_blackmail';
        if (duelMode && (!data.voteQuestions || data.voteQuestions.length < 3)) {
          return { valid: false, errors: ['Tryb pojedynku wymaga co najmniej trzech pytań A/B/C/D.'] };
        }
        if (effectiveSettings.mode === 'solo_action' && (!data.scenes || data.scenes.length < 2)) {
          return { valid: false, errors: ['Tryb akcji wymaga co najmniej dwóch scen decyzyjnych.'] };
        }
        if (
          effectiveSettings.mode === 'solo_interrogate' &&
          (!data.interrogation || data.interrogation.length < 2)
        ) {
          return { valid: false, errors: ['Tryb przesłuchania wymaga co najmniej dwóch rund pytań.'] };
        }
        return result;
      },
    });

    if (!aiResult.ok) {
      const fb = buildFallbackIntro({
        settings: effectiveSettings,
        players,
        pastThemes,
        roomCode,
        gameId,
        reason: 'Generowanie AI jest chwilowo niedostępne. Otwierasz gotową sprawę z archiwum.',
      });
      return NextResponse.json(fb);
    }

    const ai = aiResult.data;
    const sealedSecrets: Record<string, string> = {};
    const culpritId = ai._plan.culpritId || ai._plan.culpritRef;

    if (
      (effectiveSettings.mode === 'duo_coop' || effectiveSettings.mode === 'party_coop') &&
      ai.coopClues &&
      activePlayers.length >= 2
    ) {
      const packs = [ai.coopClues.packA, ai.coopClues.packB];
      const recipients = effectiveSettings.mode === 'duo_coop' ? activePlayers.slice(0, 2) : activePlayers;
      recipients.forEach((p, idx) => {
        const pack = packs[idx % packs.length];
        const npcSecret = ai._plan.npcSecrets[idx % Math.max(1, ai._plan.npcSecrets.length)];
        const secret: PlayerSecretPayload = {
          gameId,
          uid: p.uid,
          nick: p.nick,
          roleTitle: effectiveSettings.mode === 'duo_coop' ? (idx === 0 ? 'Śledczy A' : 'Śledczy B') : `Współśledczy ${idx + 1}`,
          isCulprit: false,
          objective: effectiveSettings.mode === 'duo_coop'
            ? 'Połącz swoją tajną poszlakę z partnerem i wskażcie prawdziwego sprawcę.'
            : 'Zbierz własny fragment prawdy. Porównaj go z ekipą i połączcie ślady przed werdyktem.',
          secret: [pack, npcSecret?.secret || 'Zwróć uwagę na rozbieżność w osi czasu.'].join(' '),
          item: effectiveSettings.mechanics.evidenceAndItems ? ITEM_POOL[idx % ITEM_POOL.length] : '',
          ability: effectiveSettings.mechanics.specialAbility ? ABILITY_POOL[idx % ABILITY_POOL.length] : '',
          forbiddenWord: effectiveSettings.mechanics.forbiddenWord ? FORBIDDEN_WORD_POOL[idx % FORBIDDEN_WORD_POOL.length] : '',
          targetNick: '',
          partnerNick: effectiveSettings.mode === 'duo_coop' ? activePlayers[idx === 0 ? 1 : 0].nick : '',
          courtRole: '',
          clue: pack,
        };
        sealedSecrets[p.uid] = sealPlayerSecret(secret, roomOrSolo);
      });
    } else if (Array.isArray(ai.playerSecrets) && ai.playerSecrets.length > 0) {
      const byId = new Map(ai.playerSecrets.map((s) => [s.playerId, s]));
      activePlayers.forEach((p, idx) => {
        const raw = byId.get(p.uid) ?? ai.playerSecrets?.[idx];
        if (!raw) return;
        const secret: PlayerSecretPayload = {
          gameId,
          uid: p.uid,
          nick: p.nick,
          roleTitle: raw.role,
          isCulprit: raw.isSaboteur || p.uid === culpritId,
          objective: raw.goal,
          secret: raw.secretTruth,
          item: effectiveSettings.mechanics.evidenceAndItems ? raw.startingItem : '',
          ability: effectiveSettings.mechanics.specialAbility ? raw.ability : '',
          forbiddenWord: effectiveSettings.mechanics.forbiddenWord ? raw.forbiddenWord : '',
          targetNick: raw.targetNick,
          partnerNick: raw.partnerNick,
          courtRole: raw.courtRole,
          clue: `Wskazówka dla ${formatPlayerFallback(p.nick)}.`,
        };
        sealedSecrets[p.uid] = sealPlayerSecret(secret, roomOrSolo);
      });
    }

    const truthSummary = `${ai._plan.culpritName}: ${ai._plan.crimeMethod}. Motyw: ${ai._plan.motive}. ${ai._plan.contradiction}`;
    const solution: SolutionPayload = {
      gameId,
      caseId: `ai-${gameId.slice(0, 8)}`,
      mode: effectiveSettings.mode,
      plan: {
        ...ai._plan,
        culpritId,
        culpritRef: culpritId,
      },
      culpritId,
      culpritName: ai._plan.culpritName,
      motive: ai._plan.motive,
      method: ai._plan.crimeMethod,
      contradiction: ai._plan.contradiction,
      redHerringId: ai._plan.redHerring?.suspectId || ai._plan.falseLeadRef,
      rebuttal: ai._plan.redHerring?.rebuttal || ai._plan.rebuttal,
      truthSummary: truthSummary.slice(0, 420),
      penaltySuggestion: ai.penaltySuggestion || pickPenalty(effectiveSettings, gameId.length),
      motivesOptions: ai.motiveOptions,
      methodsOptions: ai.methodOptions,
      interrogationKeys: (ai.interrogation ?? []).map((r) => ({
        round: r.round,
        lieIndex: r.lieIndex,
        reason: r.explanation,
      })),
      duelKeys: (ai.voteQuestions ?? []).map((q) => ({
        id: q.id,
        correctIndex: q.correctIndex,
      })),
    };

    const solutionBlob = sealSolution(solution, roomOrSolo);

    // Public response ONLY: _plan, culpritId, lieMatrix, coopClues, lieIndex, correctIndex are STRIPPED!
    const response: IntroResponse = {
      schemaVersion: SCHEMA_VERSION,
      gameId,
      caseId: solution.caseId,
      title: ai.caseTitle,
      themeKey: ai.themeKey,
      spark: ai.hook,
      narration: ai.narration,
      settingLabel: ai.settingLabel,
      suspects: ai.suspects ?? [],
      evidence: ai.publicEvidence,
      motiveOptions: ai.motiveOptions,
      methodOptions: ai.methodOptions,
      twists: ai.prebakedTwists ?? [],
      hotSeatQuestions: effectiveSettings.mechanics.hotSeat
        ? ai.hotSeatQuestions?.length
          ? ai.hotSeatQuestions
          : pickHotSeatQuestions(5, Date.now())
        : [],
      actionScenes: effectiveSettings.mode === 'solo_action' ? ai.scenes ?? [] : [],
      interrogationRounds:
        effectiveSettings.mode === 'solo_interrogate'
          ? (ai.interrogation ?? []).map((r) => ({
              round: r.round,
              evidenceHint: r.evidenceHint,
              statements: r.statements,
            }))
          : [],
      duelQuestions:
        effectiveSettings.mode === 'duo_duel' || effectiveSettings.mode === 'duo_blackmail'
          ? (ai.voteQuestions ?? []).map((q) => ({
              id: q.id,
              question: q.question,
              options: q.options,
            }))
          : [],
      solutionBlob,
      sealedSecrets,
      fallbackUsed: false,
    };

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    const fb = buildFallbackIntro({
      settings: effectiveSettings,
      players,
      pastThemes,
      roomCode,
      gameId,
      reason: 'Awaria generowania — użyto rezerwowych akt.',
    });
    return NextResponse.json(fb);
  }
}
