'use client';

import { useState } from 'react';
import { audioEngine } from '@/src/lib/audio';
import { computeTension, shouldArmAmbush } from '@/src/lib/escalation';
import { normalizePinnedIds } from '@/src/lib/evidence-board';
import {
  requestSoloConfront,
  requestSoloFinale,
  requestSoloInterrogate,
  requestSoloScan,
  requestSoloTwist,
  requestSuspectPortrait,
} from '@/src/lib/solo-api';
import type { FinaleResponse, InterrogationApproach, SoloActiveState } from '@/src/types/game';
import { getConfrontableEvidence } from './solo-mechanics';
import { generateCaseEvent } from './case-events';

interface UseSoloActionsParams {
  active: SoloActiveState;
  culpritId: string;
  motive: string;
  method: string;
  askNpcId: string;
  confrontEvId: string;
  askText: string;
  askApproach: InterrogationApproach;
  onUpdate: (next: SoloActiveState) => void;
  onFinished: (finale: FinaleResponse) => void;
  setAskText: (val: string) => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  setHotSeatLeft: (seconds: number) => void;
}

export function useSoloActions({
  active,
  culpritId,
  motive,
  method,
  askNpcId,
  confrontEvId,
  askText,
  askApproach,
  onUpdate,
  onFinished,
  setAskText,
  setAutoplayBlocked,
  setHotSeatLeft,
}: UseSoloActionsParams) {
  const { caseData, settings } = active;
  const tension = active.tension ?? settings.intensity * 8;
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [stinger, setStinger] = useState<{ label: string; sub?: string } | null>(null);
  const [shaking, setShaking] = useState(false);
  const [confrontNote, setConfrontNote] = useState('');
  const [confrontTone, setConfrontTone] = useState<'hit' | 'miss' | null>(null);
  const [portraitBusyId, setPortraitBusyId] = useState<string | null>(null);
  const [portraitError, setPortraitError] = useState('');

  const fireStinger = (label: string, sub?: string) => {
    setStinger({ label, sub });
    setShaking(true);
    setTimeout(() => setShaking(false), 380);
    setTimeout(() => setStinger(null), 1150);
  };

  const submitFinale = async (override?: {
    culpritId?: string;
    motive?: string;
    method?: string;
    actionScore?: number;
    nerves?: number;
    suspicion?: number;
    interrogationChoices?: number[];
    hardcoreFailed?: boolean;
  }) => {
    if (busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const finale = await requestSoloFinale(active, {
        culpritId: override?.culpritId ?? culpritId,
        motive: override?.motive ?? motive,
        method: override?.method ?? method,
        actionScore: override?.actionScore,
        nerves: override?.nerves,
        suspicion: override?.suspicion,
        interrogationChoices: override?.interrogationChoices,
        hardcoreFailed: override?.hardcoreFailed,
      });
      const matchedSuspect =
        caseData.suspects.find((s) => s.id === finale.culpritId) ??
        caseData.suspects.find((s) => s.name === finale.culpritName);
      onFinished({
        ...finale,
        aceOutcomes: active.aceOutcomes ?? finale.aceOutcomes ?? [],
        ...(matchedSuspect ? { culpritSuspect: matchedSuspect } : {}),
      });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zamknąć sprawy.');
    } finally {
      setBusy(false);
    }
  };

  const triggerTwist = async (isAmbush = false) => {
    if (busy || active.activeEvent) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const { nextRound, twist, elapsedSeconds } = await requestSoloTwist(active);
      const nextBurned = twist.burnedEvidenceId
        ? Array.from(new Set([...active.burnedEvidenceIds, twist.burnedEvidenceId]))
        : active.burnedEvidenceIds;
      const nextTension = Math.max(
        computeTension({
          elapsedSeconds,
          mistakes: active.confrontMistakes,
          burnedCount: nextBurned.length,
          intensity: settings.intensity,
          ambushActive: isAmbush,
        }),
        Math.min(100, tension + (twist.tensionDelta ?? 12))
      );
      const prevLeaks = active.leaksUnlocked ?? [];
      const nextLeaks =
        settings.mechanics.secretLeaks && twist.leakHint && !prevLeaks.includes(twist.leakHint)
          ? [...prevLeaks, twist.leakHint]
          : prevLeaks;
      const nextProtected =
        active.protectedEvidenceId && !nextBurned.includes(active.protectedEvidenceId)
          ? active.protectedEvidenceId
          : undefined;

      audioEngine.playSfx(twist.burnedEvidenceId ? 'sabotageGlitch' : 'twistDrop', settings.sfxEnabled);
      fireStinger(twist.burnedEvidenceId ? 'SPALONE' : twist.stamp || 'AMBUSH', twist.headline);
      audioEngine.speak(twist.narration, settings.subtitlesOnly, () => setAutoplayBlocked(true), settings.speechRate, settings.narrator);
      if (twist.spotlightSeconds > 0) setHotSeatLeft(twist.spotlightSeconds);

      const nextEventIndex = (active.caseEventIndex ?? 0) + 1;
      onUpdate({
        ...active,
        round: nextRound,
        activeEvent: generateCaseEvent(active.gameId, nextEventIndex, 'solo', {
          caseTitle: caseData.title,
          theme: settings.theme,
          settingLabel: caseData.settingLabel,
          suspects: caseData.suspects,
          evidence: caseData.evidence,
          revealedEvidenceIds: active.revealedEvidenceIds,
          burnedEvidenceIds: active.burnedEvidenceIds,
        }),
        caseEventIndex: nextEventIndex,
        twistHistory: [twist, ...active.twistHistory],
        burnedEvidenceIds: nextBurned,
        pinnedEvidenceIds: normalizePinnedIds(active.pinnedEvidenceIds ?? [], caseData.evidence, nextBurned),
        protectedEvidenceId: nextProtected,
        leaksUnlocked: nextLeaks,
        tension: nextTension,
        ambushFired: active.ambushFired || isAmbush,
      });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się wygenerować zwrotu akcji.');
    } finally {
      setBusy(false);
    }
  };

  const confrontNpc = async () => {
    if (busy || !askNpcId || !confrontEvId) return;
    const confrontable = getConfrontableEvidence(
      caseData.evidence,
      active.revealedEvidenceIds,
      active.burnedEvidenceIds
    );
    if (!confrontable.some((item) => item.id === confrontEvId)) return;
    setErrorMsg('');
    const npc = caseData.suspects.find((s) => s.id === askNpcId);
    if (!npc) return;
    setBusy(true);
    try {
      const data = await requestSoloConfront(active, npc.id, npc.name, confrontEvId);
      const isHit = data.confrontOutcome === 'hit';
      const nextMistakes = isHit ? active.confrontMistakes : active.confrontMistakes + 1;
      const nextBonus = active.confrontBonus + (data.bonusPoints ?? 0);
      const nextTension = Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0)));
      const nextStates = data.npcNewState ? { ...active.npcStates, [npc.id]: data.npcNewState } : active.npcStates;
      const prevNotes = active.npcMemory[npc.id] ?? [];
      const nextMem = data.npcMemoryNote
        ? { ...active.npcMemory, [npc.id]: [...prevNotes, data.npcMemoryNote].slice(-4) }
        : active.npcMemory;
      const nextTested = [
        ...(active.testedPairs ?? []).filter((p) => !(p.npcId === npc.id && p.evidenceId === confrontEvId)),
        { npcId: npc.id, evidenceId: confrontEvId, outcome: (isHit ? 'hit' : 'miss') as 'hit' | 'miss', note: data.headline },
      ];

      audioEngine.playSfx(isHit ? 'stampSlam' : 'sabotageGlitch', settings.sfxEnabled);
      fireStinger(data.stamp || (isHit ? 'KŁAMSTWO!' : 'SPALONE'), data.headline);
      setConfrontTone(isHit ? 'hit' : 'miss');
      setConfrontNote(`${npc.name}: ${data.npcAnswer || data.narration}`);

      onUpdate({
        ...active,
        confrontMistakes: nextMistakes,
        confrontBonus: nextBonus,
        tension: nextTension,
        npcStates: nextStates,
        npcMemory: nextMem,
        testedPairs: nextTested,
      });

      if (data.hardcoreFail) {
        setTimeout(() => void submitFinale({ hardcoreFailed: true }), 900);
      } else if (!active.ambushFired && shouldArmAmbush(nextTension, settings.intensity, settings.ambushEnabled)) {
        setTimeout(() => void triggerTwist(true), 1200);
      }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się skonfrontować świadka.');
    } finally {
      setBusy(false);
    }
  };

  const scanNpc = async () => {
    if (busy || !askNpcId || active.abilityUsed || !settings.mechanics.specialAbility) return;
    const npc = caseData.suspects.find((s) => s.id === askNpcId);
    if (!npc) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const data = await requestSoloScan(active, npc.id, npc.name);
      const nextStates = data.npcNewState ? { ...active.npcStates, [npc.id]: data.npcNewState } : active.npcStates;
      const prevNotes = active.npcMemory[npc.id] ?? [];
      const nextMem = data.npcMemoryNote
        ? { ...active.npcMemory, [npc.id]: [...prevNotes, data.npcMemoryNote].slice(-4) }
        : active.npcMemory;
      const prevLeaks = active.leaksUnlocked ?? [];
      const secretText = data.scanSecret ? `${npc.name}: ${data.scanSecret}` : '';
      const nextLeaks = secretText && !prevLeaks.includes(secretText) ? [...prevLeaks, secretText] : prevLeaks;

      audioEngine.playSfx('leakRadio', settings.sfxEnabled);
      fireStinger('PRZEŚWIETLENIE', data.headline);
      setConfrontTone(data.npcNewState === 'cornered' ? 'hit' : 'miss');
      setConfrontNote(`${npc.name}: ${data.npcAnswer || data.narration}`);

      onUpdate({
        ...active,
        abilityUsed: true,
        tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0))),
        npcStates: nextStates,
        npcMemory: nextMem,
        leaksUnlocked: nextLeaks,
      });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się prześwietlić alibi.');
    } finally {
      setBusy(false);
    }
  };

  const askDynamicNpc = async () => {
    if (busy || !askText.trim() || active.customQuestionsUsed >= 5) return;
    setErrorMsg('');
    const npc = caseData.suspects.find((s) => s.id === askNpcId);
    if (!npc) return;
    setBusy(true);
    try {
      const data = await requestSoloInterrogate(active, npc.id, npc.name, askText, askApproach);
      audioEngine.playSfx('leakRadio', settings.sfxEnabled);
      const nextStates = data.npcNewState
        ? { ...active.npcStates, [npc.id]: data.npcNewState }
        : active.npcStates;
      const previousMemory = active.npcMemory[npc.id] ?? [];
      const nextMemory = data.npcMemoryNote
        ? { ...active.npcMemory, [npc.id]: [...previousMemory, data.npcMemoryNote].slice(-4) }
        : active.npcMemory;
      onUpdate({
        ...active,
        customQuestionsUsed: active.customQuestionsUsed + 1,
        tension: Math.min(100, tension + (data.tensionDelta ?? 6)),
        npcStates: nextStates,
        npcMemory: nextMemory,
        dynamicAnswers: [
          { npcName: npc.name, question: askText.trim(), answer: data.npcAnswer || data.narration, approach: askApproach },
          ...active.dynamicAnswers,
        ],
      });
      setAskText('');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się uzyskać odpowiedzi świadka.');
    } finally {
      setBusy(false);
    }
  };

  const upgradeSuspectPortrait = async (suspectId: string) => {
    if (portraitBusyId) return;
    const target = caseData.suspects.find((s) => s.id === suspectId);
    if (!target) return;
    setPortraitError('');
    setPortraitBusyId(suspectId);
    try {
      const res = await requestSuspectPortrait(active, target, active.npcStates[target.id]);
      const nextSuspects = caseData.suspects.map((s) =>
        s.id === res.suspectId ? { ...s, portraitUrl: res.portraitUrl } : s
      );
      audioEngine.playSfx('click', settings.sfxEnabled);
      onUpdate({ ...active, caseData: { ...caseData, suspects: nextSuspects } });
    } catch (error) {
      setPortraitError(error instanceof Error ? error.message : 'Nie udało się wygenerować portretu AI.');
    } finally {
      setPortraitBusyId(null);
    }
  };

  const upgradeAllPortraits = async () => {
    if (portraitBusyId) return;
    const pending = caseData.suspects.filter((s) => !s.portraitUrl);
    if (pending.length === 0) return;
    setPortraitError('');
    setPortraitBusyId('all');
    let latestSuspects = caseData.suspects;
    let firstError = '';
    try {
      for (const npc of pending) {
        try {
          const res = await requestSuspectPortrait(active, npc, active.npcStates[npc.id]);
          latestSuspects = latestSuspects.map((s) =>
            s.id === res.suspectId ? { ...s, portraitUrl: res.portraitUrl } : s
          );
          onUpdate({ ...active, caseData: { ...caseData, suspects: latestSuspects } });
        } catch (error) {
          if (!firstError) {
            firstError = error instanceof Error ? error.message : 'Nie udało się wygenerować portretu AI.';
          }
          break;
        }
      }
      if (firstError) setPortraitError(firstError);
      else audioEngine.playSfx('stamp', settings.sfxEnabled);
    } finally {
      setPortraitBusyId(null);
    }
  };

  return {
    busy,
    portraitBusyId,
    portraitError,
    setPortraitError,
    errorMsg,
    setErrorMsg,
    stinger,
    setStinger,
    shaking,
    confrontNote,
    confrontTone,
    fireStinger,
    submitFinale,
    triggerTwist,
    confrontNpc,
    scanNpc,
    askDynamicNpc,
    upgradeSuspectPortrait,
    upgradeAllPortraits,
  };
}
