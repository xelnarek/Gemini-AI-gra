import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { FinaleRequestSchema, type FinaleResponse } from '@/src/types/game';
import { CryptoConfigError, unsealSolution } from '@/src/lib/crypto';
import { verifyFirebaseRoomHost } from '@/src/lib/auth';
import { pickPenalty } from '@/src/lib/fallback';
import { callGeminiStructured } from '@/src/lib/gemini';
import { readBoundedJson } from '@/src/lib/http-guard';
import { enforceAiRateLimit } from '@/src/lib/rate-limit';
import { buildSystemPrompt, FINALE_JSON_SCHEMA, wrapPlayerData } from '@/src/lib/prompts';
import {
  rankTitleFromScore,
  scoreDuoDuel,
  scoreSoloGame,
  tallyCooperativeVotes,
  tallyMultiVotes,
} from '@/src/lib/scoring';

export const runtime = 'nodejs';
export const maxDuration = 30;

const AiFinaleRawSchema = z.object({
  epilogueNarration: z.string().min(4).max(420),
  truthSummary: z.string().min(4).max(420),
  timelineBullets: z.array(z.string().max(180)).min(3).max(5),
  falseLeadReveal: z.string().max(260),
  chronicleText: z.string().max(600),
});

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceAiRateLimit(req);
  if (rateLimitResponse) return rateLimitResponse;
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = FinaleRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane finałowe.' }, { status: 400 });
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
    const solution = unsealSolution(input.solutionBlob, roomOrSolo, input.gameId);
    const isSolo = input.settings.mode.startsWith('solo_') || input.players.length <= 1;
    const isDuel = input.settings.mode === 'duo_duel' || input.settings.mode === 'duo_blackmail';

    let won = false;
    let score = 0;
    let maxScore = 300;
    let rankTitle = 'Świadek Przypadkowy';
    let breakdown: Array<{ label: string; points: number }> = [];
    let interrogationFeedback: Array<{ round: number; correct: boolean; reason: string }> = [];
    let awards = [] as FinaleResponse['awards'];

    if (isSolo) {
      const res = scoreSoloGame(input.settings.mode, solution, input.verdict);
      won = res.won;
      score = res.score;
      maxScore = res.maxScore;
      rankTitle = res.rankTitle;
      breakdown = res.breakdown;
      interrogationFeedback = res.interrogationFeedback;
      if (!isSolo) {
        awards = input.players
          .filter((p) => !p.isSpectator)
          .map((p) => ({
            uid: p.uid,
            nick: p.nick,
            votes: 0,
            correct: won,
            points: won ? score : Math.max(30, Math.round(score / 2)),
            titleAward: won ? 'Sokole Oko' : 'Świadek Przypadkowy',
          }));
      }
    } else if (input.settings.mode === 'duo_coop' || input.settings.mode === 'party_coop') {
      const sealedSuspectIds = new Set([
        solution.culpritId,
        ...solution.plan.lieMatrix.map((entry) => entry.npcId),
        ...solution.plan.npcSecrets.map((secret) => secret.npcId),
        solution.plan.redHerring?.suspectId ?? '',
        solution.plan.falseLeadRef,
      ].filter(Boolean));
      const candidateIds = input.suspectIds.length > 0
        ? input.suspectIds.filter((id) => sealedSuspectIds.has(id))
        : Array.from(sealedSuspectIds);
      const res = tallyCooperativeVotes(
        input.players,
        input.votes,
        solution.culpritId,
        candidateIds
      );
      awards = res.awards;
      won = res.culpritCaught;
      score = awards.reduce((total, award) => total + award.points, 0);
      maxScore = Math.max(100, input.players.filter((player) => !player.isSpectator).length * 100);
      rankTitle = won ? 'Zespół Nieomylnych' : 'Zespół z Luką';
      breakdown = awards.map((award) => ({
        label: `${award.nick} · ${award.correct ? 'wskazał sprawcę' : 'nietrafiony trop'}`,
        points: award.points,
      }));
    } else if (isDuel) {
      const res = scoreDuoDuel(input.players, solution, input.verdict.duelAnswers);
      awards = res.awards;
      const top = Math.max(0, ...awards.map((a) => a.points));
      score = top;
      maxScore = Math.max(100, solution.duelKeys.length * 100);
      won = res.culpritCaught;
      rankTitle = rankTitleFromScore(score, maxScore);
      breakdown = awards.map((a) => ({ label: a.nick, points: a.points }));
    } else {
      const res = tallyMultiVotes(input.players, input.votes, solution.culpritId);
      awards = res.awards;
      won = res.culpritCaught;
      score = won ? 140 : 40;
      maxScore = 220;
      rankTitle = won ? 'Komisarz Bez Litości' : 'Duch Bez Odcisków';
      breakdown = awards.map((a) => ({ label: `${a.nick} (${a.votes} gł.)`, points: a.points }));
    }

    const defaultFalseLead = solution.rebuttal
      ? `Fałszywy trop został obalony: ${solution.rebuttal}`
      : 'Sprawa nie miała dodatkowego fałszywego tropu.';
    const defaultChronicle = `${input.caseTitle} — sprawca: ${solution.culpritName}. ${solution.truthSummary}`;

    let epilogueNarration = won
      ? `Sprawa zamknięta. Prawdziwym sprawcą okazał się ${solution.culpritName}. ${solution.contradiction}`
      : `Tym razem akta wymknęły się z rąk. Za wszystkim stał ${solution.culpritName}.`;
    let truthSummary = solution.truthSummary;
    let timelineBullets = solution.plan.timeline;
    let falseLeadReveal = defaultFalseLead;
    let chronicleText = defaultChronicle;
    let fallbackUsed = input.settings.apiUsage === 'ultra';

    // ultra = 0 Gemini calls; eco/dynamic = 1 concise call with deterministic template fallback
    if (input.settings.apiUsage !== 'ultra') {
      const reports = input.reports.slice(-6).map((r) => wrapPlayerData(r, 140)).join('; ');
      const aiRes = await callGeminiStructured({
        systemInstruction: buildSystemPrompt(input.settings),
        userPrompt: [
          `Napisz krótkie podsumowanie finału sprawy: ${wrapPlayerData(input.caseTitle, 100)}.`,
          `Wynik: ${won ? 'Sprawcę złapano' : 'Sprawca uciekł'}. Sprawca: ${solution.culpritName}. Metoda: ${solution.method}. Motyw: ${solution.motive}.`,
          `Sprzeczność: ${solution.contradiction}. Obalenie fałszywego tropu: ${solution.rebuttal || 'brak'}.`,
          `Oś czasu: ${solution.plan.timeline.join(' | ')}.`,
          reports ? `Donosy i działania uczestników: ${reports}.` : '',
          input.actionNotes.length > 0
            ? `Jawne wydarzenia przy stole: ${input.actionNotes.slice(-10).map((note) => wrapPlayerData(note, 140)).join('; ')}.`
            : '',
          'Stwórz epilogueNarration (maks. 3 krótkie zdania pod głos), truthSummary, timelineBullets (3-4 punkty), falseLeadReveal i chronicleText.',
        ]
          .filter(Boolean)
          .join('\n'),
        jsonSchema: FINALE_JSON_SCHEMA,
        zodSchema: AiFinaleRawSchema,
        temperature: 0.35,
        timeoutMs: 10000,
      });

      if (aiRes.ok) {
        epilogueNarration = aiRes.data.epilogueNarration;
        truthSummary = aiRes.data.truthSummary;
        timelineBullets = aiRes.data.timelineBullets;
        falseLeadReveal = aiRes.data.falseLeadReveal;
        chronicleText = aiRes.data.chronicleText;
        fallbackUsed = false;
      } else {
        fallbackUsed = true;
      }
    }

    const response: FinaleResponse = {
      gameId: input.gameId,
      caseTitle: input.caseTitle,
      won,
      score,
      maxScore,
      rankTitle,
      culpritId: solution.culpritId,
      culpritName: solution.culpritName,
      motive: solution.motive,
      method: solution.method,
      contradiction: solution.contradiction,
      falseLeadReveal,
      timelineBullets,
      truthSummary,
      epilogueNarration,
      penaltySuggestion: solution.penaltySuggestion || pickPenalty(input.settings, score),
      chronicleText,
      breakdown,
      awards,
      interrogationFeedback,
      intensity: input.settings.intensity,
      fallbackUsed,
    };

    return NextResponse.json(response);
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json({ error: 'Nie udało się odszyfrować rozwiązania partii.' }, { status: 400 });
  }
}
