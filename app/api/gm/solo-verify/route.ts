import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { CryptoConfigError, unsealSolution } from '@/src/lib/crypto';
import { readBoundedJson } from '@/src/lib/http-guard';
import {
  DARK_HUMOR_BLUFF_QUIPS,
  scoreEvidenceLinks,
  scoreTimelineOrder,
  shuffleTimelineEvents,
} from '@/src/lib/solo-new-mechanics';

export const runtime = 'nodejs';
export const maxDuration = 15;

const SoloVerifySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('timeline_load'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
  }),
  z.object({
    action: z.literal('timeline_check'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    submitted: z.array(z.string().max(200)).min(2).max(6),
  }),
  z.object({
    action: z.literal('ace_bluff'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    suspectId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('ace_fake_evidence'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    suspectId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('ace_expose_lie'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    suspectId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('ace_counter_alibi'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    suspectId: z.string().min(1).max(80),
  }),
  z.object({
    action: z.literal('threads_check'),
    gameId: z.string().min(1).max(80),
    solutionBlob: z.string().min(10),
    links: z.array(
      z.object({
        id: z.string().max(120),
        evidenceId: z.string().max(80),
        suspectId: z.string().max(80),
        label: z.enum(['Kłamie o godzinie', 'Miał klucz / dostęp', 'Motyw osobisty', 'Fałszywy trop']),
      })
    ).max(10),
  }),
]);

export async function POST(req: NextRequest) {
  const bodyRes = await readBoundedJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = SoloVerifySchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nieprawidłowe dane weryfikacji.' }, { status: 400 });
  }

  const input = parsed.data;

  try {
    const solution = unsealSolution(input.solutionBlob, 'solo', input.gameId);

    if (input.action === 'timeline_load') {
      const seed = input.gameId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 17);
      const events = shuffleTimelineEvents(solution.plan.timeline, seed);
      return NextResponse.json({ events });
    }

    if (input.action === 'timeline_check') {
      const result = scoreTimelineOrder(input.submitted, solution.plan.timeline);
      return NextResponse.json({
        ...result,
        revealedContradiction: result.hits >= Math.ceil(result.total * 0.5)
          ? solution.contradiction
          : '',
      });
    }

    if (input.action === 'threads_check') {
      const result = scoreEvidenceLinks(input.links, solution.plan);
      return NextResponse.json(result);
    }

    if (input.action === 'ace_fake_evidence') {
      const isCulprit = input.suspectId === solution.culpritId;
      const lieHit = solution.plan.lieMatrix.find((entry) => entry.npcId === input.suspectId);
      const cracked = Boolean(isCulprit || lieHit);
      const quipIdx = Math.abs(input.gameId.length + input.suspectId.length) % DARK_HUMOR_BLUFF_QUIPS.length;
      if (cracked) {
        return NextResponse.json({
          cracked: true,
          witnessState: 'cornered' as const,
          reaction: isCulprit
            ? `Fikcyjny dowód trafił w nerw! ${DARK_HUMOR_BLUFF_QUIPS[quipIdx]} Świadek zaczął się plątać w godzinach.`
            : `Świadek zbledł na wzmiankę o zmyślonym kwicie i niechcący potwierdził lukę przy „${lieHit?.claim ?? 'swoim alibi'}”.`,
          memoryNote: isCulprit
            ? 'Nerwowo zareagował na fikcyjny dowód — sprawdź go mocno.'
            : `Zareagował na fikcyjny dowód (${lieHit?.claim ?? 'luka w alibi'}).`,
          tensionDelta: -4,
          suspicionDelta: 4,
          pointsDelta: 30,
        });
      }
      return NextResponse.json({
        cracked: false,
        witnessState: 'defensive' as const,
        reaction: 'Świadek uśmiechnął się chłodno: „Ładna bajka, inspektorze, ale papier nawet nie pachnie tuszem.” Blef spalony!',
        memoryNote: 'Przejrzał próbę podrzucenia fikcyjnego dowodu.',
        tensionDelta: 14,
        suspicionDelta: 12,
        pointsDelta: 0,
      });
    }

    if (input.action === 'ace_expose_lie') {
      const isCulprit = input.suspectId === solution.culpritId;
      const lieHit = solution.plan.lieMatrix.find((entry) => entry.npcId === input.suspectId);
      const exposed = Boolean(isCulprit || lieHit);
      if (exposed) {
        return NextResponse.json({
          exposed: true,
          verdict: isCulprit
            ? `Cios prosto między oczy! Ten świadek jest w centrum sprawy — trzymaj kurs na motyw i metodę.`
            : `Zdemaskowano kłamstwo: „${lieHit?.claim ?? 'sprzeczność'}”. ${lieHit?.contradictionReason ?? 'To ważny trop.'}`,
          contradictionHint: lieHit?.contradictionReason ?? solution.contradiction,
          tensionDelta: -6,
          suspicionDelta: 0,
          pointsDelta: 45,
          mistakeDelta: 0,
        });
      }
      return NextResponse.json({
        exposed: false,
        verdict: 'Pudło o pełnej stawce! Świadek wyprostował marynarkę i oskarżył Cię o zastraszanie niewinnego.',
        contradictionHint: '',
        tensionDelta: 18,
        suspicionDelta: 14,
        pointsDelta: 0,
        mistakeDelta: 1,
      });
    }

    if (input.action === 'ace_counter_alibi') {
      const isCulprit = input.suspectId === solution.culpritId;
      const lieHit = solution.plan.lieMatrix.find((entry) => entry.npcId === input.suspectId);
      const constraint = solution.plan.physicalConstraint;
      const cracked = Boolean(isCulprit || lieHit);
      return NextResponse.json({
        cracked,
        witnessState: cracked ? ('cornered' as const) : ('calm' as const),
        note: cracked
          ? `Kontr-alibi trafia w mur: ${constraint} ${lieHit ? `Zgrzyt przy „${lieHit.claim}”: ${lieHit.contradictionReason}` : solution.contradiction}`
          : `Zderzenie z ograniczeniem fizycznym (${constraint}) nie wykazuje u tej osoby luki czasowej — szukaj dalej wśród pozostałych.`,
        memoryNote: cracked
          ? `Kontr-alibi obnażyło zgrzyt logistyczny (${constraint}).`
          : 'Alibi wytrzymało test ograniczenia fizycznego.',
        tensionDelta: -6,
        pointsDelta: 20,
      });
    }

    // action === 'ace_bluff' (legacy)
    const isCulprit = input.suspectId === solution.culpritId;
    const lieHit = solution.plan.lieMatrix.find((entry) => entry.npcId === input.suspectId);
    const quipIdx = Math.abs(input.gameId.length + input.suspectId.length) % DARK_HUMOR_BLUFF_QUIPS.length;
    const verdict = isCulprit
      ? `Trafienie w punkt: ${DARK_HUMOR_BLUFF_QUIPS[quipIdx]} To nazwisko gryzie się z kluczowym punktem zbrodni.`
      : lieHit
        ? `Świadek drgnął na wzmiankę o „${lieHit.claim}”. Sprawdź dowód powiązany z tym kłamstwem.`
        : 'Pudło albo pokerowa twarz — brak wyraźnej luki u tej osoby. Poszukaj sprzeczności gdzie indziej.';

    return NextResponse.json({
      cracked: Boolean(isCulprit || lieHit),
      verdict,
    });
  } catch (err) {
    if (err instanceof CryptoConfigError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json({ error: 'Nie udało się zweryfikować akt.' }, { status: 400 });
  }
}
