import crypto from 'node:crypto';
import {
  DecryptedLeakPayloadSchema,
  PlayerSecretPayloadSchema,
  SolutionPayloadSchema,
  type DecryptedLeakPayload,
  type PlayerSecretPayload,
  type SolutionPayload,
} from '@/src/types/game';

const ALGORITHM = 'aes-256-gcm';
const KEY_SUFFIX = ':gm-seal-v1';

export class CryptoConfigError extends Error {
  public readonly status = 500;
  constructor(message: string) {
    super(message);
    this.name = 'CryptoConfigError';
  }
}

function deriveKey(): Buffer {
  const appSecret = process.env.APP_SECRET?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (process.env.NODE_ENV === 'production' && !appSecret) {
    throw new CryptoConfigError('W środowisku produkcyjnym wymagany jest stały APP_SECRET.');
  }
  const source = appSecret || (process.env.NODE_ENV !== 'production' && geminiKey && geminiKey !== 'MY_GEMINI_API_KEY' ? geminiKey : '');
  if (!source) {
    throw new CryptoConfigError('Brak konfiguracji klucza szyfrowania. Ustaw APP_SECRET na serwerze.');
  }
  return crypto.createHash('sha256').update(`${source}${KEY_SUFFIX}`).digest();
}

export function solutionAad(roomOrSolo: string, gameId: string): string {
  return `solution:${roomOrSolo}:${gameId}`;
}

export function secretAad(roomCode: string, gameId: string, uid: string): string {
  return `secret:${roomCode}:${gameId}:${uid}`;
}

export function leakAad(roomCode: string, gameId: string, uid: string, round: number): string {
  return `leak:${roomCode}:${gameId}:${uid}:${round}`;
}

export function sealJson(data: unknown, aad: string): string {
  if (!aad) throw new Error('Wymagany kontekst AAD.');
  const key = deriveKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
}

export function unsealJson(blob: string, aad: string): unknown {
  if (!aad) throw new Error('Wymagany kontekst AAD.');
  const parts = blob.split('.');
  if (parts.length !== 3) {
    throw new Error('Nieprawidłowy format zaszyfrowanych akt.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const data = Buffer.from(dataB64, 'base64url');
  if (iv.length !== 12 || tag.length !== 16 || data.length === 0) {
    throw new Error('Uszkodzona pieczęć kryptograficzna.');
  }
  if (
    iv.toString('base64url') !== ivB64 ||
    tag.toString('base64url') !== tagB64 ||
    data.toString('base64url') !== dataB64
  ) {
    throw new Error('Wykryto modyfikację zaszyfrowanych akt.');
  }
  const key = deriveKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

export function sealSolution(solution: SolutionPayload, roomOrSolo: string): string {
  const valid = SolutionPayloadSchema.parse(solution);
  return sealJson(valid, solutionAad(roomOrSolo, valid.gameId));
}

export function unsealSolution(blob: string, roomOrSolo: string, gameId: string): SolutionPayload {
  const raw = unsealJson(blob, solutionAad(roomOrSolo, gameId));
  const parsed = SolutionPayloadSchema.parse(raw);
  if (parsed.gameId !== gameId) {
    throw new Error('Niezgodny identyfikator partii w rozwiązaniu.');
  }
  return parsed;
}

export function sealPlayerSecret(secret: PlayerSecretPayload, roomCode: string): string {
  const valid = PlayerSecretPayloadSchema.parse(secret);
  return sealJson(valid, secretAad(roomCode, valid.gameId, valid.uid));
}

export function unsealPlayerSecret(
  blob: string,
  roomCode: string,
  gameId: string,
  requesterUid: string
): PlayerSecretPayload {
  const raw = unsealJson(blob, secretAad(roomCode, gameId, requesterUid));
  const parsed = PlayerSecretPayloadSchema.parse(raw);
  if (parsed.uid !== requesterUid || parsed.gameId !== gameId) {
    throw new Error('Brak uprawnień do odszyfrowania cudzych akt.');
  }
  return parsed;
}

export function sealLeak(leak: DecryptedLeakPayload, roomCode: string): string {
  const valid = DecryptedLeakPayloadSchema.parse(leak);
  return sealJson(valid, leakAad(roomCode, valid.gameId, valid.uid, valid.round));
}

export function unsealLeak(
  blob: string,
  roomCode: string,
  gameId: string,
  requesterUid: string,
  round: number
): DecryptedLeakPayload {
  const raw = unsealJson(blob, leakAad(roomCode, gameId, requesterUid, round));
  const parsed = DecryptedLeakPayloadSchema.parse(raw);
  if (parsed.uid !== requesterUid || parsed.gameId !== gameId || parsed.round !== round) {
    throw new Error('Brak uprawnień do odszyfrowania tego przecieku.');
  }
  return parsed;
}
