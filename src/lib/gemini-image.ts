import { GoogleGenAI } from '@google/genai';
import { buildMugshotPrompt } from './mugshot';
import { hasGeminiKey } from './gemini';
import type { NpcState, NpcSuspect, ThemeSlug } from '@/src/types/game';

export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

function getImageErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.code === 'number') return rec.code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b/.test(msg) || /RESOURCE_EXHAUSTED|quota/i.test(msg)) return 429;
  if (/\b402\b/.test(msg) || /prepayment|credits|billing/i.test(msg)) return 402;
  if (/\b403\b/.test(msg) || /PERMISSION_DENIED/i.test(msg)) return 403;
  if (/\b400\b/.test(msg) || /API_KEY_INVALID/i.test(msg)) return 400;
  return undefined;
}

function extractImageFromInteraction(interaction: unknown): { data: string; mimeType: string } | null {
  if (!interaction || typeof interaction !== 'object') return null;
  const rec = interaction as {
    output_image?: { data?: string; mime_type?: string };
    steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string; mime_type?: string }> }>;
  };
  if (rec.output_image?.data) {
    return {
      data: rec.output_image.data,
      mimeType: rec.output_image.mime_type || 'image/png',
    };
  }
  for (const step of rec.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block.type === 'image' && block.data) {
        return {
          data: block.data,
          mimeType: block.mime_type || 'image/png',
        };
      }
    }
  }
  return null;
}

export async function generateSuspectMugshot(params: {
  suspect: NpcSuspect;
  theme: ThemeSlug;
  caseTitle: string;
  state?: NpcState;
}): Promise<
  | { ok: true; dataUrl: string; model: string }
  | { ok: false; status: number; error: string }
> {
  if (!hasGeminiKey()) {
    return {
      ok: false,
      status: 503,
      error: 'Brak aktywnego klucza GEMINI_API_KEY po stronie serwera. Zostawiono akta wektorowe.',
    };
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 24000);

  try {
    const prompt = buildMugshotPrompt(params);
    const interaction = await ai.interactions.create(
      {
        model: DEFAULT_IMAGE_MODEL,
        input: prompt,
        store: false,
        response_format: {
          type: 'image',
          aspect_ratio: '1:1',
        } as never,
      },
      { signal: controller.signal }
    );

    const img = extractImageFromInteraction(interaction);
    if (!img) {
      return {
        ok: false,
        status: 502,
        error: 'Model obrazów nie zwrócił pliku portretu.',
      };
    }

    return {
      ok: true,
      dataUrl: `data:${img.mimeType};base64,${img.data}`,
      model: DEFAULT_IMAGE_MODEL,
    };
  } catch (err) {
    const status = getImageErrorStatus(err);
    if (status === 429) {
      return {
        ok: false,
        status: 429,
        error: 'Przekroczono limit zapytań generatora portretów (429). Odczekaj chwilę.',
      };
    }
    if (status === 402) {
      return {
        ok: false,
        status: 402,
        error: 'Wyczerpano kredyty API dla modelu obrazów (402). Pozostawiono szkic akt.',
      };
    }
    if (status === 403 || status === 400) {
      return {
        ok: false,
        status,
        error: 'Brak uprawnień lub nieprawidłowy klucz API dla modelu obrazów (sprawdź Settings > Secrets).',
      };
    }
    return {
      ok: false,
      status: 502,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Przekroczono limit czasu generowania portretu.'
          : 'Nie udało się wygenerować portretu AI. Pozostawiono szkic akt.',
    };
  } finally {
    clearTimeout(timer);
  }
}
