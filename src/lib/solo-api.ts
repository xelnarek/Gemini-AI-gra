import type { FinaleResponse, InterrogationApproach, SoloActiveState, TwistResponse } from '@/src/types/game';

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

export async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit,
  options?: { timeoutMs?: number; retries?: number }
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 25000;
  const maxRetries = options?.retries ?? 1;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const signal =
      init.signal && 'any' in AbortSignal
        ? AbortSignal.any([init.signal, controller.signal])
        : controller.signal;

    try {
      const response = await fetch(url, { ...init, signal });
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        if (TRANSIENT_STATUSES.has(response.status) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 380));
          continue;
        }
        if (response.status === 404) {
          throw new Error(
            'Serwerowe API gry nie jest dostępne pod tym adresem. Sprawdź wdrożenie aplikacji.'
          );
        }
        const serverMessage =
          payload &&
          typeof payload === 'object' &&
          'error' in payload &&
          typeof payload.error === 'string'
            ? payload.error
            : `Serwer zwrócił błąd HTTP ${response.status}.`;
        throw new Error(serverMessage);
      }

      if (!payload || typeof payload !== 'object') {
        throw new Error('Serwer zwrócił nieprawidłową odpowiedź. Spróbuj ponownie.');
      }
      return payload as T;
    } catch (error) {
      const isTimeoutOrNet =
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === 'AbortError');
      if (isTimeoutOrNet && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 380));
        continue;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('Przekroczono czas oczekiwania na odpowiedź serwera.');
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Nie udało się pobrać odpowiedzi z serwera.');
}

export async function requestSoloFinale(
  active: SoloActiveState,
  verdict: {
    culpritId: string;
    motive: string;
    method: string;
    actionScore?: number;
    nerves?: number;
    suspicion?: number;
    interrogationChoices?: number[];
    hardcoreFailed?: boolean;
  }
): Promise<FinaleResponse> {
  const elapsedSeconds = Math.max(1, Math.round((Date.now() - active.startedAt) / 1000));
  return fetchJsonWithRetry<FinaleResponse>('/api/gm/finale', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gameId: active.gameId,
      settings: active.settings,
      caseTitle: active.caseData.title,
      solutionBlob: active.caseData.solutionBlob,
      verdict: {
        culpritId: verdict.culpritId,
        motive: verdict.motive,
        method: verdict.method,
        cluesUsed: 3 - active.lupyLeft,
        elapsedSeconds,
        nerves: verdict.nerves ?? active.nerves,
        suspicion: verdict.suspicion ?? active.suspicion,
        actionScore: verdict.actionScore ?? active.actionScore,
        interrogationChoices: verdict.interrogationChoices ?? active.interrogationChoices,
        interrogationHits: active.interrogationHits,
        maxStreak: active.maxStreak,
        confrontBonus: active.confrontBonus,
        hardcoreFailed: Boolean(verdict.hardcoreFailed),
      },
      reports: active.notes ? [active.notes.slice(0, 200)] : [],
      players: [],
      votes: {},
      actionNotes: active.actionLog,
    }),
  });
}

export async function requestSoloTwist(active: SoloActiveState): Promise<{
  nextRound: number;
  twist: TwistResponse;
  elapsedSeconds: number;
}> {
  const { caseData, settings } = active;
  if (active.twistHistory.length >= settings.rounds) {
    throw new Error('Wykorzystano limit zwrotów akcji w tej sprawie.');
  }
  const nextRound = active.twistHistory.length + 1;
  const existingTwist = caseData.twists[nextRound - 1];
  const nonBurnedIds = caseData.evidence
    .map((e) => e.id)
    .filter((id) => !active.burnedEvidenceIds.includes(id));
  const unprotectedIds = nonBurnedIds.filter((id) => id !== active.protectedEvidenceId);
  const availableEvIds = unprotectedIds.length > 0 ? unprotectedIds : nonBurnedIds;

  const twist = await fetchJsonWithRetry<TwistResponse>('/api/gm/twist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'twist',
      gameId: active.gameId,
      settings,
      caseTitle: caseData.title,
      round: nextRound,
      solutionBlob: caseData.solutionBlob,
      reports: active.notes ? [active.notes.slice(0, 200)] : [],
      evidenceIds: availableEvIds,
      mistakes: active.confrontMistakes,
      burnedCount: active.burnedEvidenceIds.length,
      existingTwist,
    }),
  });
  return {
    nextRound,
    twist,
    elapsedSeconds: Math.round((Date.now() - active.startedAt) / 1000),
  };
}

export async function requestSoloConfront(
  active: SoloActiveState,
  npcId: string,
  npcName: string,
  evidenceId: string
): Promise<TwistResponse> {
  return fetchJsonWithRetry<TwistResponse>('/api/gm/twist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'confront',
      gameId: active.gameId,
      settings: active.settings,
      caseTitle: active.caseData.title,
      round: active.round,
      solutionBlob: active.caseData.solutionBlob,
      npcId,
      npcName,
      evidenceId,
      mistakes: active.confrontMistakes,
      npcMemory: (active.npcMemory[npcId] ?? []).slice(-3),
    }),
  });
}

export async function requestSoloInterrogate(
  active: SoloActiveState,
  npcId: string,
  npcName: string,
  question: string,
  approach: InterrogationApproach = 'calm'
): Promise<TwistResponse> {
  const suspect = active.caseData.suspects.find((item) => item.id === npcId);
  const npcContext = suspect
    ? `Rola: ${suspect.role}. Alibi: ${suspect.alibi}. Pierwotne zeznanie: ${suspect.testimony}`.slice(0, 600)
    : '';
  const evidenceContext = active.caseData.evidence
    .filter((item) => !item.burned && !active.burnedEvidenceIds.includes(item.id))
    .filter((item) => item.isRevealed || active.revealedEvidenceIds.includes(item.id))
    .slice(0, 4)
    .map((item) => `${item.title}: ${item.description}`.slice(0, 200));
  return fetchJsonWithRetry<TwistResponse>('/api/gm/twist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'interrogate',
      gameId: active.gameId,
      settings: active.settings,
      caseTitle: active.caseData.title,
      round: active.round,
      solutionBlob: active.caseData.solutionBlob,
      npcId,
      npcName,
      npcMemory: (active.npcMemory[npcId] ?? []).slice(-3),
      question: question.trim().slice(0, 140),
      interrogationApproach: approach,
      npcContext,
      evidenceContext,
      previousQuestions: active.dynamicAnswers.map((a) => a.question.slice(0, 140)).slice(0, 5),
    }),
  });
}

export async function requestSoloScan(
  active: SoloActiveState,
  npcId: string,
  npcName: string
): Promise<TwistResponse> {
  return fetchJsonWithRetry<TwistResponse>('/api/gm/twist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'scan',
      gameId: active.gameId,
      settings: active.settings,
      caseTitle: active.caseData.title,
      round: active.round,
      solutionBlob: active.caseData.solutionBlob,
      npcId,
      npcName,
    }),
  });
}

export async function requestSuspectPortrait(
  active: SoloActiveState,
  suspect: SoloActiveState['caseData']['suspects'][number],
  state?: SoloActiveState['npcStates'][string]
): Promise<{ suspectId: string; portraitUrl: string }> {
  const { portraitUrl: _omitPortrait, ...suspectPayload } = suspect;
  void _omitPortrait;
  return fetchJsonWithRetry<{ suspectId: string; portraitUrl: string }>('/api/gm/portrait', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gameId: active.gameId,
      caseTitle: active.caseData.title,
      theme: active.settings.theme,
      suspect: suspectPayload,
      state,
    }),
  });
}
