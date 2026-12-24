import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

interface Bucket { count: number; resetAt: number; }
const memoryBuckets = new Map<string, Bucket>();
const WINDOW_SECONDS = 60;
const AI_REQUESTS_PER_MINUTE = 20;
const UPSTASH_SCRIPT =
  "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return count";

function remoteAddress(req: NextRequest): string {
  return (
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('x-real-ip')?.trim()
    || 'unknown'
  );
}

function denied(retryAfter: number): NextResponse {
  return NextResponse.json(
    { error: 'Zbyt wiele zapytań do generatora. Odczekaj chwilę i spróbuj ponownie.' },
    { status: 429, headers: { 'Retry-After': String(retryAfter), 'Cache-Control': 'no-store' } }
  );
}

export async function enforceAiRateLimit(req: NextRequest): Promise<NextResponse | null> {
  const addressHash = crypto.createHash('sha256').update(remoteAddress(req)).digest('hex').slice(0, 32);
  const key = 'lobo:ai:minute:' + addressHash;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/$/, '');
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (redisUrl && redisToken) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    try {
      const response = await fetch(redisUrl, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + redisToken, 'Content-Type': 'application/json' },
        body: JSON.stringify(['EVAL', UPSTASH_SCRIPT, '1', key, String(WINDOW_SECONDS)]),
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) {
        return NextResponse.json({ error: 'Limit zapytań jest chwilowo niedostępny.' }, { status: 503 });
      }
      const payload = await response.json() as { result?: unknown };
      const count = Number(payload.result);
      if (!Number.isFinite(count)) {
        return NextResponse.json({ error: 'Nie udało się sprawdzić limitu zapytań.' }, { status: 503 });
      }
      return count > AI_REQUESTS_PER_MINUTE ? denied(WINDOW_SECONDS) : null;
    } catch {
      return NextResponse.json({ error: 'Nie udało się sprawdzić limitu zapytań.' }, { status: 503 });
    } finally {
      clearTimeout(timeout);
    }
  }

  const now = Date.now();
  const current = memoryBuckets.get(key);
  if (!current || current.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 });
  } else {
    current.count += 1;
    if (current.count > AI_REQUESTS_PER_MINUTE) {
      return denied(Math.max(1, Math.ceil((current.resetAt - now) / 1000)));
    }
  }
  if (memoryBuckets.size > 5000) {
    for (const [bucketKey, bucket] of memoryBuckets) {
      if (bucket.resetAt <= now) memoryBuckets.delete(bucketKey);
    }
  }
  return null;
}
