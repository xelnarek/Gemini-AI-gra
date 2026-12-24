import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CryptoConfigError, unsealSolution } from '@/src/lib/crypto';
import {
  evaluateInterrogationAnswer,
  pickEliminatedStatementIndex,
} from '@/src/lib/game-stages';
import { readBoundedJson } from '@/src/lib/http-guard';

export const runtime = 'nodejs';
export const maxDuration = 15;

const InterrogateCheckRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('check'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    round: z.number().int().min(1).max(5),
    pickedIndex: z.number().int().min(-1).max(3),
    currentStreak: z.number().int().min(0).max(10).default(0),
    secondsLeft: z.number().min(0).max(60).default(0),
    statementCount: z.number().int().min(2).max(4).default(4),
  }),
  z.object({
    action: z.literal('hint'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    round: z.number().int().min(1).max(5),
    statementCount: z.number().int().min(2).max(4).default(4),
  }),
]);

export async function POST(req: NextRequest) {
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = InterrogateCheckRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane serii przesłuchania.' }, { status: 400 });
  }

  const input = parsed.data;

  try {
    const solution = unsealSolution(input.solutionBlob, 'solo', input.gameId);
    const key = solution.interrogationKeys.find((entry) => entry.round === input.round);
    if (!key) {
      return NextResponse.json({ error: 'Nie znaleziono klucza dla tej serii.' }, { status: 404 });
    }

    const statements = Array.from({ length: input.statementCount }, (_, i) => String(i));

    if (input.action === 'hint') {
      const eliminatedIndex = pickEliminatedStatementIndex(
        { statements, lieIndex: key.lieIndex },
        input.round + input.gameId.length
      );
      return NextResponse.json({ eliminatedIndex });
    }

    const evalResult = evaluateInterrogationAnswer({
      round: {
        round: key.round,
        evidenceHint: '',
        statements,
        lieIndex: key.lieIndex,
        explanation: key.reason,
      },
      pickedIndex: input.pickedIndex,
      currentStreak: input.currentStreak,
      secondsLeft: input.secondsLeft,
    });

    return NextResponse.json({ evalResult });
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Nie udało się zweryfikować odpowiedzi.' },
      { status: 400 }
    );
  }
}
