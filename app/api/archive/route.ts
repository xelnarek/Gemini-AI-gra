import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyBearerRequest } from '@/src/lib/auth-server.ts';
import {
  ArchiveDbError,
  clearUserArchiveFromDb,
  getLeaderboardFromDb,
  getUserArchiveFromDb,
  recordPassPlayInDb,
  recordSoloCaseInDb,
} from '@/src/db/archive.ts';
import { readBoundedJson } from '@/src/lib/http-guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SaveArchiveBodySchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('solo'),
    gameId: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(120),
    theme: z.string().trim().min(1).max(40),
    mode: z.string().trim().min(1).max(40),
    won: z.boolean(),
    score: z.number().int().min(0).max(5000),
    maxScore: z.number().int().min(1).max(5000).default(300),
    rankTitle: z.string().trim().min(1).max(80),
    culpritName: z.string().trim().max(80).default(''),
    motive: z.string().trim().max(180).default(''),
    method: z.string().trim().max(180).default(''),
  }),
  z.object({
    kind: z.literal('pass_play'),
    gameId: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(120),
    theme: z.string().trim().min(1).max(40),
    playerCount: z.number().int().min(2).max(8),
    modeVariant: z.enum(['saboteur', 'coop_npc']).default('coop_npc'),
    won: z.boolean(),
    culpritName: z.string().trim().max(80).default(''),
  }),
]);

export async function GET(req: NextRequest) {
  const scope = req.nextUrl.searchParams.get('scope');
  if (scope === 'leaderboard') {
    try {
      const leaderboard = await getLeaderboardFromDb(10);
      return NextResponse.json({ leaderboard }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return NextResponse.json(
        { error: 'Ranking jest chwilowo niedostępny.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  const auth = await verifyBearerRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const [archive, leaderboard] = await Promise.all([
      getUserArchiveFromDb(auth.user.uid),
      getLeaderboardFromDb(10),
    ]);
    return NextResponse.json(
      { ...archive, leaderboard },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message =
      err instanceof ArchiveDbError ? err.message : 'Nie udało się pobrać archiwum.';
    return NextResponse.json(
      { error: message },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyBearerRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = SaveArchiveBodySchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane archiwum.' }, { status: 400 });
  }

  const user = {
    uid: auth.user.uid,
    email: auth.user.email,
    displayName: auth.user.name,
  };

  try {
    if (parsed.data.kind === 'solo') {
      const result = await recordSoloCaseInDb(user, parsed.data);
      return NextResponse.json({ ok: true, ...result });
    }
    const result = await recordPassPlayInDb(user, parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message =
      err instanceof ArchiveDbError ? err.message : 'Nie udało się zapisać wpisu.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyBearerRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const result = await clearUserArchiveFromDb(auth.user.uid);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message =
      err instanceof ArchiveDbError ? err.message : 'Nie udało się wyczyścić archiwum.';
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
