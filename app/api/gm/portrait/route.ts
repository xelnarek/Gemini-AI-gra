import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { generateSuspectMugshot } from '@/src/lib/gemini-image';
import { readBoundedJson } from '@/src/lib/http-guard';
import { enforceAiRateLimit } from '@/src/lib/rate-limit';
import { NpcStateSchema, NpcSuspectSchema, ThemeSlugSchema } from '@/src/types/game';

export const runtime = 'nodejs';
export const maxDuration = 35;

const PortraitRequestSchema = z.object({
  gameId: z.string().min(1).max(80),
  caseTitle: z.string().min(1).max(120),
  theme: ThemeSlugSchema,
  suspect: NpcSuspectSchema,
  state: NpcStateSchema.optional(),
});

export async function POST(req: NextRequest) {
  const rateLimitResponse = await enforceAiRateLimit(req);
  if (rateLimitResponse) return rateLimitResponse;

  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = PortraitRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Nieprawidłowe dane podejrzanego do wygenerowania portretu.' },
      { status: 400 }
    );
  }

  const result = await generateSuspectMugshot({
    suspect: parsed.data.suspect,
    theme: parsed.data.theme,
    caseTitle: parsed.data.caseTitle,
    state: parsed.data.state,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    suspectId: parsed.data.suspect.id,
    portraitUrl: result.dataUrl,
    model: result.model,
  });
}
