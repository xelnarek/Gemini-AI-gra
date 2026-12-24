import { NextResponse } from 'next/server';
import { hasSqlConfig, netlifyConnection } from '@/src/db';
import {
  getConfiguredModel,
  getConfiguredProvider,
  hasGeminiKey,
  hasOpenAiKey,
} from '@/src/lib/gemini';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REQUIRED_FIREBASE_ENV = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
  'NEXT_PUBLIC_FIREBASE_DATABASE_ID',
] as const;

const REQUIRED_SQL_ENV = [
  'SQL_HOST',
  'SQL_USER',
  'SQL_PASSWORD',
  'SQL_DB_NAME',
] as const;

export async function GET() {
  const geminiConfigured = hasGeminiKey();
  const openaiConfigured = hasOpenAiKey();
  const aiConfigured = geminiConfigured || openaiConfigured;
  const rawAppSecret = process.env.APP_SECRET?.trim() ?? '';
  const appSecretConfigured =
    rawAppSecret.length >= 32 &&
    !/^(replace_with_|ci-only|my_|changeme|secret|test)/i.test(rawAppSecret);
  // AI provider keys do not replace the dedicated key used to encrypt game secrets.
  const encryptionConfigured = appSecretConfigured;
  const missingFirebaseVariables = REQUIRED_FIREBASE_ENV.filter(
    (key) => !process.env[key]?.trim()
  );
  const managedDb = netlifyConnection();
  const missingSqlVariables = managedDb ? [] : REQUIRED_SQL_ENV.filter(
    (key) => !process.env[key]?.trim()
  );
  const firebaseConfigured = missingFirebaseVariables.length === 0;
  const sqlConfigured = hasSqlConfig();
  const ttsModel = process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-tts';

  return NextResponse.json(
    {
      ok: encryptionConfigured,
      service: 'lobo-api',
      aiConfigured,
      aiProvider: getConfiguredProvider(),
      geminiConfigured,
      openaiConfigured,
      ttsConfigured: geminiConfigured,
      ttsModel,
      appSecretConfigured,
      encryptionConfigured,
      firebaseConfigured,
      multiplayerAvailable: firebaseConfigured,
      missingFirebaseVariables,
      sqlConfigured,
      sqlSslEnabled: managedDb ? /[?&]sslmode=(require|verify-ca|verify-full)/.test(managedDb) : process.env.SQL_SSL === 'true',
      missingSqlVariables,
      model: getConfiguredModel(),
    },
    {
      status: encryptionConfigured ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
}
