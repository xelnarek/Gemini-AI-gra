import { verifyFirebaseBearerToken } from './auth.ts';

export interface VerifiedAuthUser {
  uid: string;
  email: string | null;
  name: string | null;
}

export type VerifyAuthResult =
  | { ok: true; user: VerifiedAuthUser }
  | { ok: false; status: 401 | 403 | 503; error: string };

export async function verifyBearerRequest(req: Request): Promise<VerifyAuthResult> {
  const header = req.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Wymagane logowanie, aby uzyskać dostęp do archiwum.',
    };
  }

  const verified = await verifyFirebaseBearerToken(header);
  if (!verified.ok) return verified;

  // Read profile fields only after verification of this same signed payload.
  const payload = JSON.parse(Buffer.from(header.slice(7).trim().split('.')[1], 'base64url').toString('utf8'));
  return {
    ok: true,
    user: {
      uid: verified.uid,
      email: typeof payload.email === 'string' ? payload.email : null,
      name: typeof payload.name === 'string' ? payload.name : null,
    },
  };
}
