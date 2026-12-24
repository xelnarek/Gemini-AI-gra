import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
import { extractJson } from './rules';

export const DEFAULT_GEMINI_MODEL = 'gemini-helium';
export const DEFAULT_OPENAI_MODEL = 'gpt-4.1-mini';

type AiProvider = 'gemini' | 'openai';

export function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key !== 'ci-build-placeholder');
}

export function hasOpenAiKey(): boolean {
  const key = process.env.OPENAI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_OPENAI_API_KEY' && key !== 'ci-build-placeholder');
}

export function hasAnyAiKey(): boolean {
  return hasGeminiKey() || hasOpenAiKey();
}

function preferredProvider(): AiProvider {
  return process.env.AI_PROVIDER?.trim().toLowerCase() === 'openai' ? 'openai' : 'gemini';
}

export function getConfiguredProvider(): AiProvider {
  const preferred = preferredProvider();
  if (preferred === 'gemini') {
    if (hasGeminiKey()) return 'gemini';
    if (hasOpenAiKey()) return 'openai';
  } else {
    if (hasOpenAiKey()) return 'openai';
    if (hasGeminiKey()) return 'gemini';
  }
  return preferred;
}

export function getConfiguredModel(): string {
  return getConfiguredProvider() === 'openai'
    ? process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL
    : process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function getGeminiClient(): GoogleGenAI | null {
  if (!hasGeminiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY?.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function supportsTemperature(model: string): boolean {
  const lower = model.toLowerCase();
  if (lower.includes('helium') || lower.startsWith('gemini-4')) return false;
  return true;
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

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const rec = interaction as Record<string, unknown>;

  if (typeof rec.output_text === 'string' && rec.output_text.trim().length > 0) {
    return rec.output_text;
  }

  if (Array.isArray(rec.steps)) {
    const texts: string[] = [];
    for (const step of rec.steps) {
      if (!step || typeof step !== 'object') continue;
      const stepRec = step as Record<string, unknown>;
      if (stepRec.type !== 'model_output' || !Array.isArray(stepRec.content)) continue;
      for (const block of stepRec.content) {
        if (block && typeof block === 'object') {
          const b = block as Record<string, unknown>;
          if (b.type === 'text' && typeof b.text === 'string') {
            texts.push(b.text);
          }
        }
      }
    }
    if (texts.length > 0) return texts.join('\n');
  }

  if (Array.isArray(rec.outputs)) {
    const texts: string[] = [];
    for (const out of rec.outputs) {
      if (out && typeof out === 'object' && (out as Record<string, unknown>).type === 'text') {
        const t = (out as Record<string, unknown>).text;
        if (typeof t === 'string') texts.push(t);
      }
    }
    if (texts.length > 0) return texts.join('\n');
  }

  if (typeof rec.text === 'string') return rec.text;
  return '';
}

export interface GeminiStructuredResult<T> {
  ok: true;
  data: T;
  model: string;
}

export interface GeminiStructuredError {
  ok: false;
  reason: string;
  rateLimited?: boolean;
}

type StructuredParams<T> = {
  systemInstruction: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  temperature?: number;
  timeoutMs?: number;
  postValidate?: (data: T) => { valid: boolean; errors: string[] };
};

type StructuredResult<T> = GeminiStructuredResult<T> | GeminiStructuredError;

function validateStructuredText<T>(
  rawText: string,
  params: StructuredParams<T>
): { ok: true; data: T } | GeminiStructuredError {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJson(rawText));
  } catch {
    return { ok: false, reason: 'Model zwrócił niepoprawny JSON.' };
  }

  const validated = params.zodSchema.safeParse(parsedJson);
  if (!validated.success) {
    return { ok: false, reason: 'Odpowiedź modelu nie przeszła walidacji kontraktu.' };
  }

  if (params.postValidate) {
    const logicCheck = params.postValidate(validated.data);
    if (!logicCheck.valid) {
      return { ok: false, reason: logicCheck.errors[0] || 'Walidacja dedukcyjna nie powiodła się.' };
    }
  }

  return { ok: true, data: validated.data };
}

async function callGeminiProvider<T>(
  params: StructuredParams<T>
): Promise<StructuredResult<T>> {
  const client = getGeminiClient();
  if (!client) return { ok: false, reason: 'Brak klucza GEMINI_API_KEY.' };

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const timeoutMs = params.timeoutMs ?? 19000;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const generationConfig: Record<string, unknown> = {};
      if (typeof params.temperature === 'number' && supportsTemperature(model)) {
        generationConfig.temperature = params.temperature;
      }

      const interaction = await client.interactions.create(
        {
          model,
          system_instruction: params.systemInstruction,
          input: params.userPrompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.jsonSchema,
          } as never,
          ...(Object.keys(generationConfig).length > 0 ? { generation_config: generationConfig } : {}),
        },
        { signal: controller.signal }
      );

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        if (attempt < maxAttempts) continue;
        return { ok: false, reason: 'Gemini zwróciło pustą odpowiedź.' };
      }

      const checked = validateStructuredText(rawText, params);
      if (checked.ok) return { ok: true, data: checked.data, model };
      if (attempt < maxAttempts) continue;
      return checked;
    } catch (err) {
      const status = getErrorStatus(err);
      if (status === 429) {
        return { ok: false, reason: 'Limit zapytań Gemini API (429).', rateLimited: true };
      }
      const retryable = status === 500 || status === 503 || (err instanceof Error && err.name === 'AbortError');
      if (retryable && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      return {
        ok: false,
        reason: err instanceof Error ? err.message.slice(0, 120) : 'Błąd połączenia z Gemini.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: 'Nie udało się uzyskać poprawnej odpowiedzi Gemini.' };
}

type OpenAiChatResponse = {
  choices?: Array<{
    finish_reason?: string | null;
    message?: { content?: string | null; refusal?: string | null };
  }>;
  error?: { message?: string };
};

async function callOpenAiProvider<T>(
  params: StructuredParams<T>
): Promise<StructuredResult<T>> {
  if (!hasOpenAiKey()) return { ok: false, reason: 'Brak klucza OPENAI_API_KEY.' };

  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  const timeoutMs = params.timeoutMs ?? 19000;
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'system',
              content: [
                params.systemInstruction,
                'Zwróć wyłącznie poprawny obiekt JSON, bez markdown i bez tekstu przed lub po obiekcie.',
              ].join('\n\n'),
            },
            {
              role: 'user',
              content: [
                params.userPrompt,
                'Wymagany JSON Schema:',
                JSON.stringify(params.jsonSchema),
              ].join('\n\n'),
            },
          ],
          response_format: { type: 'json_object' },
          ...(typeof params.temperature === 'number' ? { temperature: params.temperature } : {}),
          max_completion_tokens: 6000,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as OpenAiChatResponse;
      if (!response.ok) {
        const status = response.status;
        const message = payload.error?.message?.slice(0, 100) || `HTTP ${status}`;
        if (status === 429) {
          return { ok: false, reason: `Limit zapytań OpenAI API (429): ${message}`, rateLimited: true };
        }
        if (status >= 500 && attempt < maxAttempts) continue;
        return { ok: false, reason: `OpenAI API: ${message}` };
      }

      const choice = payload.choices?.[0];
      const rawText = choice?.message?.content;
      if (typeof rawText !== 'string' || rawText.trim().length === 0) {
        if (attempt < maxAttempts) continue;
        return {
          ok: false,
          reason: choice?.message?.refusal || 'OpenAI zwróciło pustą odpowiedź.',
        };
      }

      const checked = validateStructuredText(rawText, params);
      if (checked.ok) return { ok: true, data: checked.data, model };
      if (attempt < maxAttempts) continue;
      return checked;
    } catch (err) {
      const retryable = err instanceof Error && (err.name === 'AbortError' || /fetch failed|network/i.test(err.message));
      if (retryable && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      return {
        ok: false,
        reason: err instanceof Error ? err.message.slice(0, 120) : 'Błąd połączenia z OpenAI.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: 'Nie udało się uzyskać poprawnej odpowiedzi OpenAI.' };
}

/**
 * Keeps the existing call site API so the game routes can use Gemini first
 * and automatically fail over to OpenAI when Gemini is unavailable or fails.
 */
export async function callGeminiStructured<T>(
  params: StructuredParams<T>
): Promise<StructuredResult<T>> {
  const first = getConfiguredProvider();
  const providers: AiProvider[] = first === 'gemini' ? ['gemini', 'openai'] : ['openai', 'gemini'];
  const available = providers.filter((provider) =>
    provider === 'gemini' ? hasGeminiKey() : hasOpenAiKey()
  );

  if (available.length === 0) {
    return {
      ok: false,
      reason: 'Brak kluczy GEMINI_API_KEY i OPENAI_API_KEY po stronie serwera.',
    };
  }

  let lastError: GeminiStructuredError = { ok: false, reason: 'Nie udało się uruchomić dostawcy AI.' };
  for (const provider of available) {
    const result =
      provider === 'gemini'
        ? await callGeminiProvider(params)
        : await callOpenAiProvider(params);
    if (result.ok) return result;
    console.warn("Case generation unavailable", { provider, rateLimited: Boolean(result.rateLimited) });
    lastError = result;
  }

  return lastError;
}
