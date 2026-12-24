import crypto from 'node:crypto';
import appletFirebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const JWK_ENDPOINT =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface CachedJwks {
  keys: Array<crypto.JsonWebKey & { kid?: string }>;
  expiresAt: number;
}

let jwkCache: CachedJwks | null = null;

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return 3600_000;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600_000;
  const secs = Math.max(60, Math.min(86400, Number(match[1])));
  return secs * 1000;
}

async function fetchGoogleJwks(forceRefresh = false): Promise<Array<crypto.JsonWebKey & { kid?: string }>> {
  const now = Date.now();
  if (!forceRefresh && jwkCache && jwkCache.expiresAt > now) {
    return jwkCache.keys;
  }
  const res = await fetch(JWK_ENDPOINT, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Nie udało się pobrać kluczy publicznych Google JWK.');
  }
  const data = (await res.json()) as { keys?: Array<crypto.JsonWebKey & { kid?: string }> };
  if (!Array.isArray(data.keys) || data.keys.length === 0) {
    throw new Error('Pusta lista kluczy JWK.');
  }
  jwkCache = {
    keys: data.keys,
    expiresAt: now + parseMaxAgeMs(res.headers.get('cache-control')),
  };
  return data.keys;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface JwtPayload {
  iss?: string;
  aud?: string;
  exp?: number;
  iat?: number;
  sub?: string;
}

export interface VerifyTokenResult {
  ok: true;
  uid: string;
}

export interface VerifyTokenError {
  ok: false;
  status: 401 | 403 | 503;
  error: string;
}

export async function verifyFirebaseBearerToken(
  authHeader: string | null,
  expectedUid?: string
): Promise<VerifyTokenResult | VerifyTokenError> {
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || appletFirebaseConfig.projectId || '';
  if (!projectId) {
    return {
      ok: false,
      status: 503,
      error: 'Weryfikacja Firebase jest niedostępna. Skonfiguruj projekt Firebase dla trybu multiplayer.',
    };
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Wymagany nagłówek Authorization: Bearer <idToken>.' };
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    return { ok: false, status: 401, error: 'Nieprawidłowa długość tokenu.' };
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Nieprawidłowy format tokenu.' };
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: JwtHeader;
  let payload: JwtPayload;
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as JwtHeader;
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as JwtPayload;
  } catch {
    return { ok: false, status: 401, error: 'Uszkodzony token JWT.' };
  }

  if (header.alg !== 'RS256' || !header.kid) {
    return { ok: false, status: 401, error: 'Niedozwolony algorytm lub brak kid w tokenie.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  if (payload.iss !== expectedIss || payload.aud !== projectId) {
    return { ok: false, status: 401, error: 'Nieprawidłowy wydawca lub odbiorca tokenu.' };
  }
  if (!payload.exp || payload.exp <= nowSec) {
    return { ok: false, status: 401, error: 'Token wygasł.' };
  }
  if (!payload.iat || payload.iat > nowSec + 60) {
    return { ok: false, status: 401, error: 'Nieprawidłowy czas wystawienia tokenu.' };
  }
  if (!payload.sub) {
    return { ok: false, status: 401, error: 'Brak sub w tokenie.' };
  }

  let keys: Array<crypto.JsonWebKey & { kid?: string }>;
  let jwk: (crypto.JsonWebKey & { kid?: string }) | undefined;
  try {
    keys = await fetchGoogleJwks(false);
    jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      keys = await fetchGoogleJwks(true);
      jwk = keys.find((k) => k.kid === header.kid);
    }
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Nie można zweryfikować tokenu Firebase. Spróbuj ponownie.',
    };
  }
  if (!jwk) {
    return { ok: false, status: 401, error: 'Nieznany klucz podpisujący token.' };
  }

  try {
    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signature = Buffer.from(sigB64, 'base64url');
    const valid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
    if (!valid) {
      return { ok: false, status: 401, error: 'Nieprawidłowy podpis RS256 tokenu.' };
    }
  } catch {
    return { ok: false, status: 401, error: 'Błąd weryfikacji podpisu tokenu.' };
  }

  if (expectedUid && payload.sub !== expectedUid) {
    return { ok: false, status: 403, error: 'Token nie należy do podanego użytkownika.' };
  }

  return { ok: true, uid: payload.sub };
}


/**
 * Verifies that a Firebase-authenticated caller is the actual host of a room.
 * Firestore REST requests made with Firebase ID tokens are evaluated against
 * the project's Firestore Security Rules (no Admin SDK or service account).
 */
export async function verifyFirebaseRoomHost(
  authHeader: string | null,
  roomCode: string
): Promise<VerifyTokenResult | VerifyTokenError> {
  const identity = await verifyFirebaseBearerToken(authHeader);
  if (!identity.ok) return identity;

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || appletFirebaseConfig.projectId || '';
  if (!projectId) {
    return {
      ok: false,
      status: 503,
      error: 'Nie skonfigurowano projektu Firebase dla trybu multiplayer.',
    };
  }

  if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(roomCode)) {
    return { ok: false, status: 403, error: 'Nieprawidłowy kod pokoju.' };
  }

  const databaseId = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() || appletFirebaseConfig.databaseId || '(default)';
  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/rooms/${encodeURIComponent(roomCode)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Authorization: authHeader as string },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (response.status === 404) {
      return { ok: false, status: 403, error: 'Pokój nie istnieje lub nie jest dostępny.' };
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, status: 403, error: 'Brak dostępu do danych tego pokoju w Firebase.' };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: 503,
        error: 'Nie udało się potwierdzić gospodarza pokoju w Firebase.',
      };
    }

    const document = (await response.json()) as {
      fields?: { hostUid?: { stringValue?: string } };
    };
    const hostUid = document.fields?.hostUid?.stringValue;
    if (!hostUid || hostUid !== identity.uid) {
      return { ok: false, status: 403, error: 'Tylko gospodarz pokoju może wykonać tę operację.' };
    }

    return identity;
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Nie można połączyć się z Firebase w celu weryfikacji gospodarza.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
