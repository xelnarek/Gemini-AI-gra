'use client';

import { NightFile } from './NightFile';

import { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { normalizePinnedIds, pinEvidenceAt, unpinEvidence } from '@/src/lib/evidence-board';
import {
  computeNoirStages,
  type InterrogationEval,
} from '@/src/lib/game-stages';
import { computeInvestigationProgress } from '@/src/lib/solo-mechanics';
import { generateCaseEvent, getCaseEventRevealIds } from '@/src/lib/case-events';
import { useSoloActions } from '@/src/lib/use-solo-actions';
import { useSoloTimers } from '@/src/lib/use-solo-timers';
import {
  SoloActionToolbar,
  SoloCaseHeroBanner,
  SoloErrorBanner,
  SoloPhaseTabs,
  type SoloTabId,
} from './SoloCaseChrome';
import { SoloDossierBoard } from './SoloDossierBoard';
import { SoloNotesPanel, SoloSuspectsPanel, type SuspectMark } from './SoloNoirPanels';
import { SoloVerdictPanel } from './SoloVerdictPanel';
import { SoloRedThreadsPanel } from './SoloRedThreadsPanel';
import { InvestigatorCardFan } from './InvestigatorCardFan';
import { SoloTimelineGame } from './SoloTimelineGame';
import { SoloForensicsPanel } from './SoloForensicsPanel';
import { SoloActionView } from './SoloSubModes';
import { SoloInterrogateView } from './SoloInterrogateView';
import { StingerOverlay } from './StingerOverlay';
import { CaseEventPanel } from './CaseEventPanel';
import { Teleprompter } from './Teleprompter';
import { TensionMeter } from './TensionMeter';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import {
  applyInterrogationModifiers,
  normalizeUsedAceIds,
  type AceOutcomeEntry,
  type TacticalAceId,
} from '@/src/lib/solo-new-mechanics';
import type { FinaleResponse, InterrogationApproach, SoloActiveState } from '@/src/types/game';

interface SoloGameViewProps {
  active: SoloActiveState;
  onSceneStageChange?: (stage: NoirCameraStage) => void;
  onUpdate: (next: SoloActiveState) => void;
  onFinished: (finale: FinaleResponse) => void;
  onExit: () => void;
}

export function SoloGameView({
  active,
  onSceneStageChange,
  onUpdate,
  onFinished,
  onExit,
}: SoloGameViewProps) {
  const { caseData, settings } = active;
  const [tab, setTab] = useState<SoloTabId>('akta');
  const [aceFeedback, setAceFeedback] = useState('');
  const [aceTone, setAceTone] = useState<'hit' | 'backfire' | 'safe' | null>(null);
  const [aceBusy, setAceBusy] = useState(false);

  useEffect(() => {
    if (!onSceneStageChange) return;
    if (settings.mode === 'solo_interrogate' || tab === 'podejrzani') {
      onSceneStageChange('solo_podejrzani');
    } else if (tab === 'werdykt') {
      onSceneStageChange('solo_werdykt');
    } else {
      onSceneStageChange('solo_akta');
    }
  }, [tab, settings.mode, onSceneStageChange]);
  const [culpritId, setCulpritId] = useState(caseData.suspects[0]?.id ?? '');
  const [motive, setMotive] = useState(caseData.motiveOptions[0] ?? '');
  const [method, setMethod] = useState(caseData.methodOptions[0] ?? '');
  const [askNpcId, setAskNpcId] = useState(caseData.suspects[0]?.id ?? '');
  const [askText, setAskText] = useState('');
  const [askApproach, setAskApproach] = useState<InterrogationApproach>('calm');
  const [confrontEvId, setConfrontEvId] = useState(caseData.evidence.find((item) => item.isRevealed)?.id ?? '');
  const [suspectMarks, setSuspectMarks] = useState<Record<string, SuspectMark>>({});
  const [eventModalOpen, setEventModalOpen] = useState(false);

  // Wyłap kłamstwo (solo_interrogate) interactive round feedback + 50/50 hint
  const [pendingInterroEval, setPendingInterroEval] = useState<InterrogationEval | null>(null);
  const [interroHintUsed, setInterroHintUsed] = useState(false);
  const [interroEliminatedMap, setInterroEliminatedMap] = useState<Record<number, number>>({});
  const [interroChecking, setInterroChecking] = useState(false);
  const [interroScore, setInterroScore] = useState(0);

  const handleSetSuspectMark = (npcId: string, mark: SuspectMark) => {
    setSuspectMarks((prev) => ({
      ...prev,
      [npcId]: prev[npcId] === mark ? 'none' : mark,
    }));
  };

  const tension = active.tension ?? settings.intensity * 8;
  const isInterroTimerFrozen =
    settings.mode === 'solo_interrogate' &&
    active.interroFrozenRound === active.interrogationIndex;
  const {
    autoplayBlocked,
    setAutoplayBlocked,
    interroTimer,
    extendInterroTimer,
    hotSeatLeft,
    setHotSeatLeft,
    roundSecondsLeft,
  } = useSoloTimers(active, tension, {
    pauseTimers: eventModalOpen || Boolean(pendingInterroEval) || interroChecking,
    freezeInterroTimer: isInterroTimerFrozen,
    onInterroExpired: () => {
      if (pendingInterroEval || interroChecking) return;
      void verifyInterrogationChoice(-1, 0);
    },
  });

  const {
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
    submitFinale,
    triggerTwist,
    confrontNpc,
    scanNpc,
    askDynamicNpc,
    upgradeSuspectPortrait,
    upgradeAllPortraits,
  } = useSoloActions({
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
  });

  const errorAlert = <SoloErrorBanner errorMsg={errorMsg} onDismiss={() => setErrorMsg('')} />;

  const resolveSoloEvent = (choiceId: string) => {
    const event = active.activeEvent;
    const option = event?.options.find((candidate) => candidate.id === choiceId);
    if (!event || !option || busy) return;
    const effects = option.effects;
    const newlyRevealed = getCaseEventRevealIds(
      caseData.evidence,
      option,
      event.round,
      active.revealedEvidenceIds,
      active.burnedEvidenceIds
    );
    const revealedSet = new Set([...active.revealedEvidenceIds, ...newlyRevealed]);
    const nextEvidence = caseData.evidence.map((item) =>
      revealedSet.has(item.id) ? { ...item, isRevealed: true } : item
    );
    const clamp = (value: number) => Math.max(0, Math.min(100, value));
    audioEngine.playSfx('stampSlam', settings.sfxEnabled);
    audioEngine.vibrate(45);
    setEventModalOpen(false);
    const revealedTitles = caseData.evidence
      .filter((item) => newlyRevealed.includes(item.id))
      .map((item) => item.title);
    const outcome =
      event.title +
      ': ' +
      option.consequence +
      (revealedTitles.length ? ' Odtajniono: ' + revealedTitles.join(', ') + '.' : '');
    onUpdate({
      ...active,
      caseData: { ...caseData, evidence: nextEvidence },
      activeEvent: null,
      caseEventIndex: event.round,
      caseEventLog: [outcome, ...(active.caseEventLog ?? [])].slice(0, 8),
      revealedEvidenceIds: Array.from(revealedSet),
      tension: clamp(tension + effects.tensionDelta),
      nerves: clamp(active.nerves + effects.nervesDelta),
      suspicion: clamp(active.suspicion + effects.suspicionDelta),
      actionScore: Math.max(0, active.actionScore + effects.scoreDelta),
      startedAt: active.startedAt + effects.timeDeltaSeconds * 1000,
      actionLog: [outcome, ...active.actionLog].slice(0, 12),
    });
  };

  const eventBanner = active.activeEvent ? (
    <button
      type="button"
      onClick={() => setEventModalOpen(true)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--accent)]/60 bg-amber-950/20 px-3.5 py-2.5 text-left transition hover:border-[var(--accent)] hover:bg-amber-950/35"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <div className="min-w-0">
          <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">
            Opcjonalne zdarzenie · Runda {active.activeEvent.round}
          </div>
          <div className="truncate text-sm font-semibold text-zinc-100">
            {active.activeEvent.title}
          </div>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1 font-mono-dossier text-[11px] font-bold text-[var(--accent)]">
        Rozstrzygnij <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </button>
  ) : active.caseEventLog?.[0] ? (
    <CaseEventPanel lastOutcome={active.caseEventLog[0]} />
  ) : null;

  const eventModal =
    eventModalOpen && active.activeEvent ? (
      <CaseEventPanel
        event={active.activeEvent}
        onChoose={resolveSoloEvent}
        onDismiss={() => setEventModalOpen(false)}
      />
    ) : null;

  const verifyInterrogationChoice = async (idx: number, secondsLeft: number) => {
    if (busy || interroChecking || pendingInterroEval) return;
    const currentRound = caseData.interrogationRounds[active.interrogationIndex];
    if (!currentRound) return;
    setInterroChecking(true);
    try {
      const res = await fetch('/api/gm/interrogate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'check',
          gameId: active.gameId,
          solutionBlob: caseData.solutionBlob,
          round: currentRound.round,
          pickedIndex: idx,
          currentStreak: active.interrogationStreak ?? 0,
          secondsLeft,
          statementCount: currentRound.statements.length,
        }),
      });
      const payload = (await res.json()) as { evalResult?: InterrogationEval; error?: string };
      if (!res.ok || !payload.evalResult) {
        setErrorMsg(payload.error || 'Nie udało się sprawdzić odpowiedzi.');
        return;
      }
      const modded = applyInterrogationModifiers(
        payload.evalResult,
        active.interrogationStreak ?? 0,
        {
          doubleStakes: Boolean(active.interroDoubleStakes),
          shieldActive: Boolean(active.interroShieldActive),
        }
      );
      const mergedEval: InterrogationEval = {
        ...payload.evalResult,
        pointsAwarded: modded.pointsAwarded,
        nextStreak: modded.nextStreak,
        headline: modded.headline,
      };
      audioEngine.playSfx(
        mergedEval.correct ? 'stampSlam' : 'sabotageGlitch',
        settings.sfxEnabled
      );
      setInterroScore((prev) => prev + mergedEval.pointsAwarded);
      setPendingInterroEval(mergedEval);
      if (modded.consumedDoubleStakes || modded.consumedShield || modded.outcome) {
        const nextOutcomes = modded.outcome
          ? [...(active.aceOutcomes ?? []), modded.outcome]
          : active.aceOutcomes ?? [];
        onUpdate({
          ...active,
          interroDoubleStakes: modded.consumedDoubleStakes ? false : active.interroDoubleStakes,
          interroShieldActive: modded.consumedShield ? false : active.interroShieldActive,
          tension: Math.max(0, Math.min(100, tension + modded.tensionDelta)),
          aceOutcomes: nextOutcomes,
        });
      }
    } catch {
      setErrorMsg('Błąd połączenia podczas sprawdzania odpowiedzi.');
    } finally {
      setInterroChecking(false);
    }
  };

  const requestInterrogationHint = async (): Promise<boolean> => {
    if (busy || interroChecking || interroHintUsed || pendingInterroEval) return false;
    const currentRound = caseData.interrogationRounds[active.interrogationIndex];
    if (!currentRound) return false;
    setInterroChecking(true);
    try {
      const res = await fetch('/api/gm/interrogate-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'hint',
          gameId: active.gameId,
          solutionBlob: caseData.solutionBlob,
          round: currentRound.round,
          statementCount: currentRound.statements.length,
        }),
      });
      const payload = (await res.json()) as { eliminatedIndex?: number | null; error?: string };
      if (!res.ok || typeof payload.eliminatedIndex !== 'number') {
        setErrorMsg(payload.error || 'Nie udało się pobrać podpowiedzi 50/50.');
        return false;
      }
      setInterroEliminatedMap((prev) => ({
        ...prev,
        [active.interrogationIndex]: payload.eliminatedIndex!,
      }));
      setInterroHintUsed(true);
      return true;
    } catch {
      setErrorMsg('Błąd połączenia podczas pobierania podpowiedzi.');
      return false;
    } finally {
      setInterroChecking(false);
    }
  };

  const selectInterrogationChoice = (idx: number) => {
    void verifyInterrogationChoice(idx, interroTimer);
  };

  const advanceInterrogationRound = () => {
    if (!pendingInterroEval || busy) return;
    const nextChoices = [...active.interrogationChoices, pendingInterroEval.pickedIndex];
    const nextHits = (active.interrogationHits ?? 0) + (pendingInterroEval.correct ? 1 : 0);
    const nextStreak = pendingInterroEval.nextStreak;
    const nextMaxStreak = Math.max(active.maxStreak ?? 0, nextStreak);
    const nextIndex = active.interrogationIndex + 1;
    setPendingInterroEval(null);

    if (nextIndex >= caseData.interrogationRounds.length) {
      void submitFinale({ interrogationChoices: nextChoices });
      return;
    }

    const nextEventIndex = (active.caseEventIndex ?? 0) + 1;
    onUpdate({
      ...active,
      interrogationIndex: nextIndex,
      interrogationChoices: nextChoices,
      interrogationHits: nextHits,
      interrogationStreak: nextStreak,
      maxStreak: nextMaxStreak,
      interrogationFeedback: '',
      interroFrozenRound: active.interroFrozenRound === active.interrogationIndex ? null : active.interroFrozenRound,
      tension: Math.max(0, Math.min(100, tension + (pendingInterroEval.correct ? -4 : 10))),
      activeEvent: active.activeEvent ?? generateCaseEvent(active.gameId, nextEventIndex, 'solo', {
        caseTitle: caseData.title,
        theme: settings.theme,
        settingLabel: caseData.settingLabel,
        suspects: caseData.suspects,
        evidence: caseData.evidence,
        revealedEvidenceIds: active.revealedEvidenceIds,
        burnedEvidenceIds: active.burnedEvidenceIds,
      }),
      caseEventIndex: active.activeEvent ? (active.caseEventIndex ?? 1) : nextEventIndex,
    });
  };

  if (settings.mode === 'solo_action') {
    return (
      <div className="noir-investigation-shell mx-auto max-w-5xl space-y-3 rounded-xl px-2 py-3 sm:px-3">
        {errorAlert}
        {eventModal}
        {eventBanner}
        <NightFile key={active.gameId} mode={settings.mode} gameId={active.gameId} />
        <SoloActionView
          interactionLocked={eventModalOpen}
          active={active}
          tension={tension}
          shaking={shaking}
          busy={busy}
          onUpdate={onUpdate}
          onSubmitFinale={(o) => void submitFinale(o)}
          onExit={onExit}
        />
      </div>
    );
  }

  const normalizedUsedAces = normalizeUsedAceIds(active.usedAces);
  const activeInterroWitness =
    caseData.suspects.length > 0
      ? caseData.suspects[active.interrogationIndex % caseData.suspects.length]
      : null;
  const currentBluffTarget =
    settings.mode === 'solo_interrogate'
      ? activeInterroWitness
      : caseData.suspects.find((s) => s.id === askNpcId) ?? caseData.suspects[0] ?? null;

  const appendOutcome = (entry: AceOutcomeEntry): AceOutcomeEntry[] => [
    ...(active.aceOutcomes ?? []),
    entry,
  ];

  const handlePlayTacticalCard = (cardId: TacticalAceId) => {
    if (normalizedUsedAces.includes(cardId) || busy || aceBusy) return;
    const isInterro = settings.mode === 'solo_interrogate';
    const markUsed: Array<'blef' | TacticalAceId> = [...normalizedUsedAces, cardId];

    if (cardId === 'zimny_pot') {
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      setStinger({ label: 'ZIMNY POT', sub: isInterro ? 'Zegar zamrożony' : '+30 s na analizę' });
      setTimeout(() => setStinger(null), 900);
      const note = isInterro
        ? 'Zimny pot: zegar bieżącej serii został zamrożony do odpowiedzi, a napięcie spadło o 12%.'
        : 'Zimny pot: napięcie spadło o 12% i zyskujesz 30 sekund spokoju na analizę tropów.';
      setAceTone('safe');
      setAceFeedback(note);
      onUpdate({
        ...active,
        usedAces: markUsed,
        tension: Math.max(0, tension - 12),
        startedAt: isInterro ? active.startedAt : active.startedAt + 30_000,
        interroFrozenRound: isInterro ? active.interrogationIndex : active.interroFrozenRound,
        aceOutcomes: appendOutcome({
          cardId: 'zimny_pot',
          title: 'Zimny pot',
          status: 'safe',
          note: isInterro ? 'Zamrożono zegar serii (-12% napięcia).' : 'Dodano +30 s spokoju (-12% napięcia).',
          pointsDelta: 0,
        }),
      });
      return;
    }

    if (cardId === 'pieczec') {
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      if (isInterro) {
        setStinger({ label: 'PIECZĘĆ', sub: 'Tarcza serii aktywna' });
        setTimeout(() => setStinger(null), 900);
        setAceTone('safe');
        setAceFeedback('Żelazna pieczęć założona: pierwsza pomyłka nie przerwie Twojej serii trafień.');
        onUpdate({
          ...active,
          usedAces: markUsed,
          interroShieldActive: true,
          tension: Math.max(0, tension - 8),
          aceOutcomes: appendOutcome({
            cardId: 'pieczec',
            title: 'Żelazna pieczęć',
            status: 'safe',
            note: 'Aktywowano tarczę chroniącą serię trafień.',
            pointsDelta: 0,
          }),
        });
        return;
      }
      const pinnedList = normalizePinnedIds(active.pinnedEvidenceIds ?? [], caseData.evidence, active.burnedEvidenceIds);
      const targetEv = pinnedList[0] ?? active.revealedEvidenceIds[0];
      setStinger({ label: 'PIECZĘĆ', sub: 'Dowód zabezpieczony' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('safe');
      setAceFeedback(
        targetEv
          ? 'Żelazna pieczęć założona — dowód zabezpieczony przed spaleniem, a napięcie spada o 14%.'
          : 'Żelazna pieczęć uspokoiła salę — napięcie spada o 14%.'
      );
      onUpdate({
        ...active,
        usedAces: markUsed,
        protectedEvidenceId: targetEv ?? active.protectedEvidenceId,
        tension: Math.max(0, tension - 14),
        aceOutcomes: appendOutcome({
          cardId: 'pieczec',
          title: 'Żelazna pieczęć',
          status: 'safe',
          note: targetEv ? 'Zabezpieczono kluczowy dowód (-14% napięcia).' : 'Obniżono napięcie o 14%.',
          pointsDelta: 0,
        }),
      });
      return;
    }

    if (cardId === 'skan') {
      if (isInterro) {
        if (pendingInterroEval) {
          setAceTone('safe');
          setAceFeedback('Poczekaj na następną serię, aby odrzucić fałszywe zdanie.');
          return;
        }
        setAceBusy(true);
        void requestInterrogationHint().then((ok) => {
          setAceBusy(false);
          if (!ok) return;
          audioEngine.playSfx('leakRadio', settings.sfxEnabled);
          setStinger({ label: 'PRZECIEK', sub: 'Odrzucono fałszywe zdanie' });
          setTimeout(() => setStinger(null), 900);
          setAceTone('safe');
          setAceFeedback('Skan z centrali wykreślił jedno fałszywe zeznanie z bieżącej serii.');
          onUpdate({
            ...active,
            usedAces: markUsed,
            aceOutcomes: appendOutcome({
              cardId: 'skan',
              title: 'Skan z centrali',
              status: 'safe',
              note: 'Odrzucono jedną zmyłkę w przesłuchaniu.',
              pointsDelta: 0,
            }),
          });
        });
        return;
      }

      const hidden = caseData.evidence.find(
        (item) => !active.revealedEvidenceIds.includes(item.id) && !active.burnedEvidenceIds.includes(item.id)
      );
      audioEngine.playSfx('leakRadio', settings.sfxEnabled);
      setStinger({ label: 'PRZECIEK', sub: hidden ? hidden.title : 'Analiza centrali' });
      setTimeout(() => setStinger(null), 950);
      setAceTone('hit');
      setAceFeedback(
        hidden
          ? `Skan z centrali odsłonił ukryty trop: „${hidden.title}” — ${hidden.description}`
          : 'Centrala potwierdza: wszystkie aktywne tropy są już na stole (+25 pkt bonusu).'
      );
      onUpdate({
        ...active,
        usedAces: markUsed,
        revealedEvidenceIds: hidden ? [...active.revealedEvidenceIds, hidden.id] : active.revealedEvidenceIds,
        tension: Math.min(100, tension + 6),
        confrontBonus: (active.confrontBonus ?? 0) + 25,
        aceOutcomes: appendOutcome({
          cardId: 'skan',
          title: 'Skan z centrali',
          status: 'hit',
          note: hidden ? `Odsłonięto dowód „${hidden.title}”.` : 'Potwierdzono komplet tropów.',
          pointsDelta: 25,
        }),
      });
      return;
    }

    if (cardId === 'zdemaskuj' && isInterro) {
      if (pendingInterroEval) {
        setAceTone('safe');
        setAceFeedback('Zagraj Podwójną stawkę przed wyborem odpowiedzi w nowej serii.');
        return;
      }
      audioEngine.playSfx('stampSlam', settings.sfxEnabled);
      setStinger({ label: 'RYZYKO!', sub: 'Podwójna stawka 2×' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('backfire');
      setAceFeedback('Podwójna stawka uzbrojona: trafienie da 2× punktów, ale błąd zeruje serię i podbije napięcie (+16%).');
      onUpdate({
        ...active,
        usedAces: markUsed,
        interroDoubleStakes: true,
      });
      return;
    }

    if (cardId === 'kontralibi' && isInterro) {
      extendInterroTimer(10);
      audioEngine.playSfx('lampClick', settings.sfxEnabled);
      setStinger({ label: 'KONTRA!', sub: '+10 s zegara · -10% napięcia' });
      setTimeout(() => setStinger(null), 900);
      setAceTone('safe');
      setAceFeedback('Kontr-alibi: zegar serii wydłużony o +10 s, a napięcie w pokoju spada o 10%.');
      onUpdate({
        ...active,
        usedAces: markUsed,
        tension: Math.max(0, tension - 10),
        aceOutcomes: appendOutcome({
          cardId: 'kontralibi',
          title: 'Kontr-alibi',
          status: 'safe',
          note: 'Wydłużono czas na odpowiedź o +10 s (-10% napięcia).',
          pointsDelta: 0,
        }),
      });
      return;
    }

    // Server-verified bluff & logic cards: blef_dowod (both modes), zdemaskuj & kontralibi (solo_noir)
    const targetId = currentBluffTarget?.id ?? '';
    if (!targetId) {
      setErrorMsg('Brak aktywnego świadka do zagrania blefu.');
      return;
    }

    setAceBusy(true);
    void (async () => {
      try {
        if (cardId === 'blef_dowod') {
          const res = await fetch('/api/gm/solo-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'ace_fake_evidence',
              gameId: active.gameId,
              solutionBlob: caseData.solutionBlob,
              suspectId: targetId,
            }),
          });
          const data = (await res.json()) as {
            cracked?: boolean;
            witnessState?: 'cornered' | 'defensive';
            reaction?: string;
            memoryNote?: string;
            tensionDelta?: number;
            suspicionDelta?: number;
            pointsDelta?: number;
            error?: string;
          };
          if (!res.ok || !data.reaction) {
            setErrorMsg(data.error || 'Blef fikcyjnym dowodem nie zadziałał.');
            return;
          }
          const hit = Boolean(data.cracked);
          audioEngine.playSfx(hit ? 'stampSlam' : 'sabotageGlitch', settings.sfxEnabled);
          setStinger({ label: 'BLEF!', sub: hit ? 'Świadek się potknął' : 'Blef spalony!' });
          setTimeout(() => setStinger(null), 950);
          setAceTone(hit ? 'hit' : 'backfire');
          setAceFeedback(data.reaction);
          if (isInterro && hit) {
            setInterroScore((prev) => prev + (data.pointsDelta ?? 30));
          }
          const prevMem = active.npcMemory[targetId] ?? [];
          onUpdate({
            ...active,
            usedAces: markUsed,
            tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0))),
            suspicion: Math.max(0, Math.min(100, active.suspicion + (data.suspicionDelta ?? 0))),
            confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 0),
            npcStates: {
              ...active.npcStates,
              [targetId]: data.witnessState ?? (hit ? 'cornered' : 'defensive'),
            },
            npcMemory: data.memoryNote
              ? { ...active.npcMemory, [targetId]: [...prevMem, data.memoryNote].slice(-5) }
              : active.npcMemory,
            aceOutcomes: appendOutcome({
              cardId: 'blef_dowod',
              title: 'Fikcyjny dowód',
              status: hit ? 'hit' : 'backfire',
              note: hit
                ? `${currentBluffTarget?.name ?? 'Świadek'} pękł pod naciskiem.`
                : `${currentBluffTarget?.name ?? 'Świadek'} przejrzał blef.`,
              pointsDelta: data.pointsDelta ?? 0,
            }),
          });
          return;
        }

        if (cardId === 'kontralibi') {
          const res = await fetch('/api/gm/solo-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'ace_counter_alibi',
              gameId: active.gameId,
              solutionBlob: caseData.solutionBlob,
              suspectId: targetId,
            }),
          });
          const data = (await res.json()) as {
            cracked?: boolean;
            witnessState?: 'cornered' | 'calm';
            note?: string;
            memoryNote?: string;
            tensionDelta?: number;
            pointsDelta?: number;
            error?: string;
          };
          if (!res.ok || !data.note) {
            setErrorMsg(data.error || 'Nie udało się zweryfikować kontr-alibi.');
            return;
          }
          const hit = Boolean(data.cracked);
          audioEngine.playSfx('lampClick', settings.sfxEnabled);
          setStinger({ label: 'KONTRA!', sub: hit ? 'Zgrzyt logistyczny!' : 'Alibi sprawdzone' });
          setTimeout(() => setStinger(null), 950);
          setAceTone(hit ? 'hit' : 'safe');
          setAceFeedback(data.note);
          const prevMem = active.npcMemory[targetId] ?? [];
          onUpdate({
            ...active,
            usedAces: markUsed,
            tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? -6))),
            confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 20),
            npcStates: hit ? { ...active.npcStates, [targetId]: 'cornered' } : active.npcStates,
            npcMemory: data.memoryNote
              ? { ...active.npcMemory, [targetId]: [...prevMem, data.memoryNote].slice(-5) }
              : active.npcMemory,
            aceOutcomes: appendOutcome({
              cardId: 'kontralibi',
              title: 'Kontr-alibi',
              status: hit ? 'hit' : 'safe',
              note: hit
                ? `${currentBluffTarget?.name ?? 'Świadek'} — wykryto zgrzyt logistyczny.`
                : `${currentBluffTarget?.name ?? 'Świadek'} — sprawdzone pod kątem fizycznym.`,
              pointsDelta: data.pointsDelta ?? 20,
            }),
          });
          return;
        }

        // cardId === 'zdemaskuj' in solo_noir
        const res = await fetch('/api/gm/solo-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'ace_expose_lie',
            gameId: active.gameId,
            solutionBlob: caseData.solutionBlob,
            suspectId: targetId,
          }),
        });
        const data = (await res.json()) as {
          exposed?: boolean;
          verdict?: string;
          contradictionHint?: string;
          tensionDelta?: number;
          suspicionDelta?: number;
          pointsDelta?: number;
          mistakeDelta?: number;
          error?: string;
        };
        if (!res.ok || !data.verdict) {
          setErrorMsg(data.error || 'Nie udało się rozstrzygnąć ryzykownego zarzutu.');
          return;
        }
        const hit = Boolean(data.exposed);
        audioEngine.playSfx(hit ? 'stampSlam' : 'sabotageGlitch', settings.sfxEnabled);
        setStinger({ label: 'RYZYKO!', sub: hit ? 'Kłamstwo obnażone' : 'Zarzut odbity!' });
        setTimeout(() => setStinger(null), 950);
        setAceTone(hit ? 'hit' : 'backfire');
        setAceFeedback(data.verdict);
        onUpdate({
          ...active,
          usedAces: markUsed,
          tension: Math.max(0, Math.min(100, tension + (data.tensionDelta ?? 0))),
          suspicion: Math.max(0, Math.min(100, active.suspicion + (data.suspicionDelta ?? 0))),
          confrontBonus: (active.confrontBonus ?? 0) + (data.pointsDelta ?? 0),
          confrontMistakes: active.confrontMistakes + (data.mistakeDelta ?? 0),
          npcStates: hit ? { ...active.npcStates, [targetId]: 'cornered' } : active.npcStates,
          aceOutcomes: appendOutcome({
            cardId: 'zdemaskuj',
            title: 'Zdemaskuj kłamstwo',
            status: hit ? 'hit' : 'backfire',
            note: hit
              ? `Celne uderzenie w ${currentBluffTarget?.name ?? 'świadka'}.`
              : `Chybione oskarżenie wobec ${currentBluffTarget?.name ?? 'świadka'}.`,
            pointsDelta: data.pointsDelta ?? 0,
          }),
        });
      } catch {
        setErrorMsg('Błąd połączenia podczas weryfikacji blefu.');
      } finally {
        setAceBusy(false);
      }
    })();
  };

  if (settings.mode === 'solo_interrogate') {
    return (
      <div className="noir-investigation-shell mx-auto max-w-5xl space-y-3 rounded-xl px-2 py-3 pb-6 sm:px-3">
        <StingerOverlay label={stinger?.label ?? null} subtext={stinger?.sub} onDismiss={() => setStinger(null)} />
        {errorAlert}
        {eventModal}
        {eventBanner}
        <NightFile key={active.gameId} mode={settings.mode} gameId={active.gameId} />
        <SoloInterrogateView
          interactionLocked={eventModalOpen}
          active={active}
          tension={tension}
          interroTimer={interroTimer}
          busy={busy}
          pendingEval={pendingInterroEval}
          hintUsed={interroHintUsed}
          eliminatedIdx={interroEliminatedMap[active.interrogationIndex] ?? null}
          checking={interroChecking}
          roundScore={interroScore}
          timerFrozen={isInterroTimerFrozen}
          shieldActive={Boolean(active.interroShieldActive)}
          doubleStakesActive={Boolean(active.interroDoubleStakes)}
          portraitBusyId={portraitBusyId}
          portraitError={portraitError}
          onUseHint={() => void requestInterrogationHint()}
          onUpgradePortrait={(id) => void upgradeSuspectPortrait(id)}
          onDismissPortraitError={() => setPortraitError('')}
          onSelectChoice={selectInterrogationChoice}
          onAdvanceRound={advanceInterrogationRound}
          onSubmitFinale={() => void submitFinale()}
          onExit={onExit}
        />
        <InvestigatorCardFan
          mode="solo_interrogate"
          usedAces={normalizedUsedAces}
          targetName={activeInterroWitness?.name}
          busy={busy || aceBusy || interroChecking}
          feedback={aceFeedback}
          feedbackTone={aceTone}
          activeModifiers={{
            timerFrozen: isInterroTimerFrozen,
            shieldActive: Boolean(active.interroShieldActive),
            doubleStakesActive: Boolean(active.interroDoubleStakes),
          }}
          onPlayCard={handlePlayTacticalCard}
          onDismissFeedback={() => setAceFeedback('')}
        />
      </div>
    );
  }

  const revealEvidence = (evId: string) => {
    if (active.lupyLeft <= 0 || active.revealedEvidenceIds.includes(evId)) return;
    audioEngine.playSfx('click', settings.sfxEnabled);
    audioEngine.vibrate(25);
    setConfrontEvId(evId);
    onUpdate({
      ...active,
      lupyLeft: active.lupyLeft - 1,
      revealedEvidenceIds: [...active.revealedEvidenceIds, evId],
    });
  };

  const pinnedIds = normalizePinnedIds(
    active.pinnedEvidenceIds ?? [],
    caseData.evidence,
    active.burnedEvidenceIds
  );

  const handlePinEvidence = (evId: string) => {
    const nextPinned = pinEvidenceAt(pinnedIds, evId, undefined, active.burnedEvidenceIds);
    onUpdate({ ...active, pinnedEvidenceIds: nextPinned });
  };

  const handleUnpinEvidence = (evId: string) => {
    const nextPinned = unpinEvidence(pinnedIds, evId);
    onUpdate({
      ...active,
      pinnedEvidenceIds: nextPinned,
      protectedEvidenceId: active.protectedEvidenceId === evId ? undefined : active.protectedEvidenceId,
    });
  };

  const handleToggleProtectEvidence = (evId: string) => {
    if (!pinnedIds.includes(evId)) return;
    onUpdate({
      ...active,
      protectedEvidenceId: active.protectedEvidenceId === evId ? undefined : evId,
    });
  };

  const handleReorderPinned = (nextOrder: string[]) => {
    const normalized = normalizePinnedIds(nextOrder, caseData.evidence, active.burnedEvidenceIds);
    onUpdate({ ...active, pinnedEvidenceIds: normalized });
  };

  const handleConfrontWithEvidence = (evId: string) => {
    setConfrontEvId(evId);
    setTab('podejrzani');
  };

  const totalActiveEvidence = caseData.evidence.filter(
    (item) => !active.burnedEvidenceIds.includes(item.id) && !item.burned
  ).length;
  const revealedActiveCount = caseData.evidence.filter(
    (item) =>
      (active.revealedEvidenceIds.includes(item.id) || item.isRevealed) &&
      !active.burnedEvidenceIds.includes(item.id) &&
      !item.burned
  ).length;
  const testedPairs = active.testedPairs ?? [];
  const crackedCount = testedPairs.filter((p) => p.outcome === 'hit').length;

  const investigationProgress = computeInvestigationProgress({
    totalEvidence: totalActiveEvidence,
    revealedCount: revealedActiveCount,
    pinnedCount: pinnedIds.length,
    testedPairs,
    abilityUsed: Boolean(active.abilityUsed),
    abilityAvailable: settings.mechanics.specialAbility,
  });

  const stageSummary = computeNoirStages({
    totalEvidence: totalActiveEvidence,
    revealedCount: revealedActiveCount,
    pinnedCount: pinnedIds.length,
    testedCount: testedPairs.length,
    crackedCount,
    notesLength: active.notes.trim().length,
    twistCount: active.twistHistory.length,
    eventsResolved: (active.caseEventLog ?? []).length,
    currentTab: tab,
  });

  const hiddenCount = Math.max(0, totalActiveEvidence - revealedActiveCount);
  const nextObjective =
    active.lupyLeft > 0 && hiddenCount > 0
      ? `Odtajnij kolejny trop lupą na etapie Oględziny (zostało lup: ${active.lupyLeft}).`
      : crackedCount === 0
        ? 'Przejdź do etapu Przesłuchanie i uderz dowodem w alibi świadka.'
        : investigationProgress.readinessPct < 70
          ? 'Sprawdź pozostałych świadków i oznacz ich status (Podejrzany / Oczyszczony / Główny cel).'
          : 'Materiał jest mocny — przejdź do Werdyktu i porównaj Matrycę dedukcji.';

  const boardEase = [0.16, 1, 0.3, 1] as const;

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <motion.div
        key={active.gameId}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: boardEase }}
        className={`noir-investigation-shell mx-auto max-w-5xl space-y-4 pb-20 ${shaking ? 'screen-shake' : ''}`}
      >
        <StingerOverlay label={stinger?.label ?? null} subtext={stinger?.sub} onDismiss={() => setStinger(null)} />
        {errorAlert}
        {eventModal}

        <NightFile key={active.gameId} mode={settings.mode} gameId={active.gameId} />
        <SoloCaseHeroBanner
          settings={settings}
          caseData={caseData}
          roundSecondsLeft={roundSecondsLeft}
          lupyLeft={active.lupyLeft}
          readinessPct={investigationProgress.readinessPct}
          round={active.round}
          maxRounds={settings.rounds}
        />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: boardEase }}
          className="space-y-4"
        >
          <TensionMeter value={tension} />

          <Teleprompter
            headline={`Runda ${active.round}/${settings.rounds}`}
            text={active.twistHistory[0]?.narration || caseData.narration}
            subtitlesOnly={settings.subtitlesOnly}
            sfxEnabled={settings.sfxEnabled}
            autoplayBlocked={autoplayBlocked}
            onReplay={() => {
              setAutoplayBlocked(false);
              audioEngine.speak(
                active.twistHistory[0]?.narration || caseData.narration,
                settings.subtitlesOnly,
                () => setAutoplayBlocked(true),
                settings.speechRate,
                settings.narrator
              );
            }}
          />
        </motion.div>

        <SoloActionToolbar
          busy={busy}
          twistCount={active.twistHistory.length}
          maxRounds={settings.rounds}
          showHotSeat={settings.mechanics.hotSeat && caseData.hotSeatQuestions.length > 0}
          hotSeatLeft={hotSeatLeft}
          hotSeatQuestion={
            caseData.hotSeatQuestions.length > 0
              ? caseData.hotSeatQuestions[active.twistHistory.length % caseData.hotSeatQuestions.length]
              : undefined
          }
          onTriggerTwist={() => {
            if (active.activeEvent) setEventModalOpen(true);
            else void triggerTwist(false);
          }}
          onTriggerHotSeat={() => {
            setHotSeatLeft(20);
            audioEngine.playSfx('gong', settings.sfxEnabled);
          }}
          onExit={onExit}
        />

        <SoloPhaseTabs
          tab={tab}
          evidenceCount={totalActiveEvidence}
          stages={stageSummary.stages}
          onSelect={setTab}
        />

        {eventBanner}

        <div className="border-l-2 border-[var(--accent)]/70 pl-3 py-0.5 text-xs text-zinc-400">
          <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
            Cel etapu:{' '}
          </span>
          {nextObjective}
        </div>

        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: boardEase }}
        >
          {tab === 'akta' && (
            <SoloDossierBoard
              evidence={caseData.evidence}
              revealedEvidenceIds={active.revealedEvidenceIds}
              burnedEvidenceIds={active.burnedEvidenceIds}
              pinnedEvidenceIds={pinnedIds}
              protectedEvidenceId={active.protectedEvidenceId}
              canProtectEvidence={pinnedIds.length > 0}
              leaksUnlocked={active.leaksUnlocked ?? []}
              lupyLeft={active.lupyLeft}
              sfxEnabled={settings.sfxEnabled}
              onRevealEvidence={revealEvidence}
              onPinEvidence={handlePinEvidence}
              onUnpinEvidence={handleUnpinEvidence}
              onReorderPinned={handleReorderPinned}
              onToggleProtect={handleToggleProtectEvidence}
              onConfrontWithEvidence={handleConfrontWithEvidence}
            />
          )}
          {tab === 'podejrzani' && (
            <SoloSuspectsPanel
              active={active}
              askNpcId={askNpcId}
              confrontEvId={confrontEvId}
              askText={askText}
              askApproach={askApproach}
              confrontNote={confrontNote}
              confrontTone={confrontTone}
              busy={busy}
              portraitBusyId={portraitBusyId}
              portraitError={portraitError}
              suspectMarks={suspectMarks}
              onSetSuspectMark={handleSetSuspectMark}
              onAskNpcChange={setAskNpcId}
              onConfrontEvChange={setConfrontEvId}
              onAskTextChange={setAskText}
              onAskApproachChange={setAskApproach}
              onConfront={() => void confrontNpc()}
              onScanNpc={() => void scanNpc()}
              onAskDynamic={() => void askDynamicNpc()}
              onUpgradePortrait={(id) => void upgradeSuspectPortrait(id)}
              onUpgradeAllPortraits={() => void upgradeAllPortraits()}
              onDismissPortraitError={() => setPortraitError('')}
            />
          )}
          {tab === 'notatka' && (
            <div className="space-y-4">
              <SoloForensicsPanel
                active={active}
                sfxEnabled={settings.sfxEnabled}
                onUpdate={onUpdate}
              />
              <SoloRedThreadsPanel
                evidence={caseData.evidence.filter((e) => !active.burnedEvidenceIds.includes(e.id))}
                suspects={caseData.suspects}
                links={active.evidenceLinks ?? []}
                sfxEnabled={settings.sfxEnabled}
                onChange={(nextLinks) => onUpdate({ ...active, evidenceLinks: nextLinks })}
              />
              <SoloTimelineGame
                gameId={active.gameId}
                solutionBlob={caseData.solutionBlob}
                sfxEnabled={settings.sfxEnabled}
                existingResult={active.timelineResult ?? null}
                onResult={(result) => {
                  onUpdate({
                    ...active,
                    timelineResult: result,
                    timelineBonus: result.bonusPoints,
                    confrontBonus: (active.confrontBonus ?? 0) + result.bonusPoints,
                    actionLog: [`Rekonstrukcja osi czasu: ${result.hits}/${result.total} (+${result.bonusPoints} pkt)`, ...active.actionLog].slice(0, 12),
                  });
                }}
              />
              <SoloNotesPanel active={active} onUpdateNotes={(notes) => onUpdate({ ...active, notes })} />
            </div>
          )}
          {tab === 'werdykt' && (
            <SoloVerdictPanel
              active={active}
              pinnedIds={pinnedIds}
              suspectMarks={suspectMarks}
              culpritId={culpritId}
              motive={motive}
              method={method}
              busy={busy}
              onCulpritChange={setCulpritId}
              onMotiveChange={setMotive}
              onMethodChange={setMethod}
              onSubmit={() => void submitFinale()}
            />
          )}
        </motion.div>

        {stageSummary.nextTarget && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setTab(stageSummary.nextTarget!)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 font-display text-sm font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110"
            >
              {stageSummary.nextCtaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <InvestigatorCardFan
          mode="solo_noir"
          usedAces={normalizedUsedAces}
          targetName={currentBluffTarget?.name}
          busy={busy || aceBusy}
          feedback={aceFeedback}
          feedbackTone={aceTone}
          onPlayCard={handlePlayTacticalCard}
          onDismissFeedback={() => setAceFeedback('')}
        />
      </motion.div>
    </MotionConfig>
  );
}
