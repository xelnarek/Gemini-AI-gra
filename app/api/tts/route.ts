import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceAiRateLimit } from '@/src/lib/rate-limit';
import { readBoundedJson } from '@/src/lib/http-guard';
import { NarratorStyleSchema, type NarratorStyle } from '@/src/types/game';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 45;

const PRIMARY_TTS_MODEL = 'gemini-3.8-flash-tts';
const FALLBACK_TTS_MODEL = 'gemini-3.8-flash-lite-tts';

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(2400),
  narrator: NarratorStyleSchema.default('noir'),
  rate: z.number().min(0.75).max(1.35).default(1),
});

const VOICE_PROFILES: Record<NarratorStyle, { voice: string; style: string }> = {
  noir: {
    voice: 'Alnilam',
    style:
      'Niski, dojrzały głos polskiego lektora kryminalnego. Chłodny, opanowany, z lekkim cieniem napięcia i naturalną chrypką. Wyraźna polska dykcja, celowe pauzy po kropkach, zero patosu i zero radiowej reklamy.',
  },
  kronikarz: {
    voice: 'Algenib',
    style:
      'Inteligentny, lekko złośliwy narrator kroniki śledczej. Sucha ironia, precyzyjna artykulacja, subtelny dystans i wyraziste akcentowanie point, bez kabaretowej przesady.',
  },
  przyrodniczy: {
    voice: 'Rasalgethi',
    style:
      'Spokojny, ciepły, dojrzały lektor filmu dokumentalnego. Równy oddech, obserwacyjny ton i naturalne budowanie napięcia ciszą oraz spokojem.',
  },
  reporter: {
    voice: 'Iapetus',
    style:
      'Dynamiczny głos dziennikarza śledczego z wieczornego wydania wiadomości. Wyraziste spółgłoski, kontrolowana pilność, pewne wejścia i czytelny rytm.',
  },
  wujek: {
    voice: 'Gacrux',
    style:
      'Niski, lekko szorstki, rozmowny głos z nutą cynizmu. Naturalny jak żywy świadek siedzący naprzeciwko przy stole, wyraźna polska wymowa bez sztywności.',
  },
};

function hasGeminiTtsKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key !== 'ci-build-placeholder');
}

function getTtsClient(): GoogleGenAI | null {
  if (!hasGeminiTtsKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getConfiguredTtsModel(): string {
  return process.env.GEMINI_TTS_MODEL?.trim() || PRIMARY_TTS_MODEL;
}

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.code === 'number') return rec.code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b/.test(msg) || /RESOURCE_EXHAUSTED|quota/i.test(msg)) return 429;
  if (/\b503\b/.test(msg)) return 503;
  if (/\b500\b/.test(msg)) return 500;
  return undefined;
}

function extractAudioBase64(interaction: unknown): string | undefined {
  if (!interaction || typeof interaction !== 'object') return undefined;
  const rec = interaction as {
    output_audio?: { data?: unknown };
    outputs?: Array<{ type?: string; data?: unknown }>;
    steps?: Array<{
      type?: unknown;
      content?: Array<{ type?: unknown; data?: unknown }>;
    }>;
  };

  if (typeof rec.output_audio?.data === 'string' && rec.output_audio.data.length > 0) {
    return rec.output_audio.data;
  }

  if (Array.isArray(rec.outputs)) {
    const audio = rec.outputs.find(part => part?.type === 'audio' && typeof part.data === 'string');
    if (typeof audio?.data === 'string' && audio.data.length) return audio.data;
  }
  if (Array.isArray(rec.steps)) {
    for (let i = rec.steps.length - 1; i >= 0; i -= 1) {
      const step = rec.steps[i];
      if (!step || step.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (const part of step.content) {
        if (part && part.type === 'audio' && typeof part.data === 'string' && part.data.length > 0) {
          return part.data;
        }
      }
    }
  }
  return undefined;
}

export async function GET() {
  return NextResponse.json(
    { available: hasGeminiTtsKey(), model: getConfiguredTtsModel() },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}

export async function POST(req: NextRequest) {
  const client = getTtsClient();
  if (!client) {
    return NextResponse.json(
      { error: 'Lektor AI nie jest skonfigurowany na serwerze.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rateLimitResponse = await enforceAiRateLimit(req);
  if (rateLimitResponse) return rateLimitResponse;

  const bodyResult = await readBoundedJson(req);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = TtsRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane syntezy mowy.' }, { status: 400 });
  }

  const { text, narrator, rate } = parsed.data;
  const profile = VOICE_PROFILES[narrator];
  const pace =
    rate <= 0.9
      ? 'Mów wolniej, spokojnie, z wyraźnymi przerwami między zdaniami.'
      : rate >= 1.15
        ? 'Mów nieco szybciej, ale zachowaj czystą artykulację wszystkich końcówek.'
        : 'Mów w naturalnym, równym tempie opowieści.';
  const style = [
    'Język: polski (pl-PL). Naturalna polska wymowa, poprawne akcenty wyrazowe i intonacja zdaniowa.',
    profile.style,
    pace,
    'Odczytaj wyłącznie podany tekst słowo w słowo, bez dopowiadania, bez komentarzy i bez pomijania zdań.',
  ].join(' ');

  const primaryModel = getConfiguredTtsModel();
  const modelsToTry =
    primaryModel === FALLBACK_TTS_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_TTS_MODEL];

  let lastStatus = 502;
  for (const model of modelsToTry) {
    try {
      const interaction = await client.interactions.create(
        {
          model,
          input: [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style,
                      language: 'pl-PL',
                    },
                  ],
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [{ voice: profile.voice }],
          },
        } as never,
        { signal: AbortSignal.timeout(30_000) }
      );

      const audioBase64 = extractAudioBase64(interaction);
      if (!audioBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
        continue;
      }

      const audio = Buffer.from(audioBase64, 'base64');
      if (audio.byteLength < 1000) {
        continue;
      }

      return new Response(audio, {
        status: 200,
        headers: {
          'Content-Type': 'audio/wav',
          'Content-Length': String(audio.byteLength),
          'Cache-Control': 'private, no-store, max-age=0',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch (err) {
      const status = getErrorStatus(err);
      console.warn("Narration request failed", { model, status: status ?? "unknown" });
      if (status === 429) {
        lastStatus = 429;
        break;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        lastStatus = 504;
      } else {
        lastStatus = 502;
      }
    }
  }

  return NextResponse.json(
    {
      error:
        lastStatus === 429
          ? 'Limit lektora AI został chwilowo osiągnięty.'
          : lastStatus === 504
            ? 'Przekroczono czas oczekiwania na lektora AI.'
            : 'Lektor AI chwilowo nie wygenerował nagrania.',
    },
    { status: lastStatus, headers: { 'Cache-Control': 'no-store' } }
  );
}
