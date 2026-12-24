import { NextRequest, NextResponse } from 'next/server';
import { UnsealRequestSchema } from '@/src/types/game';
import { verifyFirebaseBearerToken } from '@/src/lib/auth';
import { CryptoConfigError, unsealLeak, unsealPlayerSecret } from '@/src/lib/crypto';
import { readBoundedJson } from '@/src/lib/http-guard';

export const runtime = 'nodejs';
export const maxDuration = 15;

export async function POST(req: NextRequest) {
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = UnsealRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane koperty.' }, { status: 400 });
  }

  const { kind, sealed, roomCode, gameId, uid, round } = parsed.data;

  // Verify Firebase RS256 ID token when Firebase project is configured (0 Firebase Admin SDK!)
  const authResult = await verifyFirebaseBearerToken(req.headers.get('authorization'), uid);
  if (!authResult.ok) {
    return NextResponse.json({ error: authResult.error }, { status: authResult.status });
  }

  try {
    if (kind === 'leak') {
      if (!round) {
        return NextResponse.json({ error: 'Brak numeru rundy dla przecieku.' }, { status: 400 });
      }
      const leak = unsealLeak(sealed, roomCode, gameId, uid, round);
      return NextResponse.json({ kind: 'leak', leak });
    }

    const secret = unsealPlayerSecret(sealed, roomCode, gameId, uid);
    return NextResponse.json({ kind: 'secret', secret });
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: 'Odmowa dostępu lub uszkodzona pieczęć kryptograficzna.' },
      { status: 403 }
    );
  }
}
