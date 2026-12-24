'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, Shield, Timer, Zap } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { generateCaseEvent } from '@/src/lib/case-events';
import { describeActionChoice } from '@/src/lib/game-stages';
import { computeActionMomentumBonus } from '@/src/lib/solo-new-mechanics';
import { Teleprompter } from './Teleprompter';
import { TensionMeter } from './TensionMeter';
import { ThemeArtwork } from './ThemeArtwork';
import type { ActionChoice, SoloActiveState } from '@/src/types/game';

interface SoloActionViewProps {
  active: SoloActiveState;
  tension: number;
  shaking: boolean;
  busy: boolean;
  interactionLocked?: boolean;
  onUpdate: (next: SoloActiveState) => void;
  onSubmitFinale: (override?: {
    actionScore?: number;
    nerves?: number;
    suspicion?: number;
  }) => void;
  onExit: () => void;
}

interface PendingOutcome {
  sceneTitle: string;
  choice: ActionChoice;
  nextTension: number;
  nextNerves: number;
  nextSuspicion: number;
  nextScore: number;
  momentumLabel: string;
  isFinal: boolean;
}

export function SoloActionView({
  active,
  tension,
  shaking,
  busy,
  interactionLocked = false,
  onUpdate,
  onSubmitFinale,
  onExit,
}: SoloActionViewProps) {
  const { caseData, settings } = active;
  const scenes = caseData.actionScenes;
  const scene = scenes[active.sceneIndex];
  const [pendingOutcome, setPendingOutcome] = useState<PendingOutcome | null>(null);

  if (!scene) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 rounded-xl border border-[var(--accent)]/60 bg-[var(--surface)] p-6 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
          Koniec scenariusza akcji
        </h2>
        <button
          type="button"
          disabled={busy || interactionLocked}
          onClick={() => onSubmitFinale()}
          className="min-h-[50px] w-full rounded-lg bg-[var(--accent)] font-display text-lg font-bold uppercase tracking-widest text-[var(--accent-ink)]"
        >
          {busy ? 'Podliczanie…' : 'Pokaż raport finałowy'}
        </button>
      </div>
    );
  }

  const pickChoice = (ch: ActionChoice) => {
    if (busy || interactionLocked || pendingOutcome) return;
    audioEngine.playSfx('click', settings.sfxEnabled);
    const nextTension = Math.max(0, Math.min(100, tension + (ch.tensionDelta ?? 8)));
    const nextNerves = Math.max(0, Math.min(100, active.nerves + ch.nervesDelta));
    const nextSuspicion = Math.max(0, Math.min(100, active.suspicion + ch.suspicionDelta));
    const momentum = computeActionMomentumBonus(ch, nextNerves, nextSuspicion);
    const nextScore = Math.max(0, active.actionScore + ch.scoreDelta + momentum.bonusPoints);
    setPendingOutcome({
      sceneTitle: scene.title,
      choice: ch,
      nextTension,
      nextNerves,
      nextSuspicion,
      nextScore,
      momentumLabel: momentum.label,
      isFinal: active.sceneIndex + 1 >= scenes.length,
    });
  };

  const confirmOutcome = () => {
    if (!pendingOutcome || busy) return;
    const { sceneTitle, choice, nextTension, nextNerves, nextSuspicion, nextScore, isFinal } =
      pendingOutcome;
    setPendingOutcome(null);

    if (isFinal) {
      onSubmitFinale({
        actionScore: nextScore,
        nerves: nextNerves,
        suspicion: nextSuspicion,
      });
      return;
    }

    const nextIdx = active.sceneIndex + 1;
    const nextEventIndex = (active.caseEventIndex ?? active.sceneIndex) + 1;
    onUpdate({
      ...active,
      sceneIndex: nextIdx,
      activeEvent:
        active.activeEvent ??
        generateCaseEvent(active.gameId, nextEventIndex, 'solo', {
          caseTitle: caseData.title,
          theme: active.settings.theme,
          settingLabel: caseData.settingLabel,
          suspects: caseData.suspects,
          evidence: caseData.evidence,
          revealedEvidenceIds: active.revealedEvidenceIds,
          burnedEvidenceIds: active.burnedEvidenceIds,
        }),
      caseEventIndex: active.activeEvent ? (active.caseEventIndex ?? 1) : nextEventIndex,
      tension: nextTension,
      nerves: nextNerves,
      suspicion: nextSuspicion,
      actionScore: nextScore,
      actionLog: [`${sceneTitle} [${choice.id}]: ${choice.consequence}`, ...active.actionLog],
    });
  };

  const displayNerves = pendingOutcome ? pendingOutcome.nextNerves : active.nerves;
  const displaySuspicion = pendingOutcome ? pendingOutcome.nextSuspicion : active.suspicion;
  const displayScore = pendingOutcome ? pendingOutcome.nextScore : active.actionScore;
  const displayTension = pendingOutcome ? pendingOutcome.nextTension : tension;

  return (
    <div className={`mx-auto max-w-3xl space-y-4 pb-16 ${shaking ? 'screen-shake' : ''}`}>
      {/* Visual scene stepper */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4" aria-label="Etapy scenariusza akcji">
        {scenes.map((item, idx) => {
          const done = idx < active.sceneIndex || (idx === active.sceneIndex && Boolean(pendingOutcome));
          const current = idx === active.sceneIndex && !pendingOutcome;
          return (
            <div
              key={item.id}
              className={`rounded-lg border px-2.5 py-2 font-mono-dossier text-[10px] transition ${
                current
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-bold'
                  : done
                    ? 'border-emerald-700/60 bg-emerald-950/25 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950/90 text-zinc-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span>Scena {idx + 1}</span>
                {done && <Check className="h-3 w-3 shrink-0" />}
              </div>
              <div className={`mt-0.5 truncate text-[10px] ${current ? 'text-[var(--accent-ink)]/85' : 'text-zinc-400'}`}>
                {item.title}
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative overflow-hidden rounded-xl border border-zinc-800">
        <ThemeArtwork slug={settings.theme} className="h-32 w-full sm:h-40" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-3.5">
          <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">
            Scena {active.sceneIndex + 1}/{scenes.length} · Interaktywna akcja
          </div>
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
            {scene.title}
          </h1>
        </div>
      </div>

      {/* Live status bars */}
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono-dossier">
          <div className="flex items-center justify-between text-[9px] uppercase text-zinc-500">
            <span>Nerwy</span>
            <span className={`font-bold tabular-nums ${displayNerves >= 70 ? 'text-red-400' : 'text-[var(--accent)]'}`}>
              {displayNerves}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-900">
            <div
              className={`h-full transition-all duration-300 ${displayNerves >= 70 ? 'bg-red-500' : 'bg-[var(--accent)]'}`}
              style={{ width: `${Math.max(0, Math.min(100, displayNerves))}%` }}
            />
          </div>
        </div>
        <div className="space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono-dossier">
          <div className="flex items-center justify-between text-[9px] uppercase text-zinc-500">
            <span>Podejrzenie</span>
            <span className="font-bold tabular-nums text-red-400">{displaySuspicion}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full bg-red-500 transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, displaySuspicion))}%` }}
            />
          </div>
        </div>
        <div className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono-dossier">
          <div className="text-[9px] uppercase text-zinc-500">Punkty</div>
          <div className="text-base font-bold tabular-nums text-zinc-100">{displayScore}</div>
        </div>
      </div>

      <TensionMeter value={displayTension} />

      <Teleprompter
        headline={`Scena ${active.sceneIndex + 1}/${scenes.length}`}
        text={scene.narration}
        subtitlesOnly={settings.subtitlesOnly}
        sfxEnabled={settings.sfxEnabled}
        onReplay={() =>
          audioEngine.speak(scene.narration, settings.subtitlesOnly, undefined, settings.speechRate, settings.narrator)
        }
      />

      {pendingOutcome ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3 rounded-xl border border-[var(--accent)]/70 bg-[var(--surface)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-dossier text-[10px] uppercase">
            <span className="font-bold text-[var(--accent)]">
              Ruch {pendingOutcome.choice.id} · Rezultat decyzji
            </span>
            <span className="text-zinc-400">
              {describeActionChoice(pendingOutcome.choice).chips.join(' · ')}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-100">{pendingOutcome.choice.consequence}</p>
          {pendingOutcome.momentumLabel && (
            <p className="font-mono-dossier text-[11px] font-bold text-emerald-400">
              Premia taktyczna: {pendingOutcome.momentumLabel}
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={confirmOutcome}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] font-display text-base font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-50"
          >
            {pendingOutcome.isFinal ? 'Zobacz raport finałowy' : `Następna scena (${active.sceneIndex + 2}/${scenes.length})`}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </motion.div>
      ) : (
        <motion.div
          key={scene.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="grid gap-2.5"
        >
          {scene.choices.map((ch) => {
            const meta = describeActionChoice(ch);
            const iconColor =
              meta.tone === 'safe'
                ? 'text-emerald-400'
                : meta.tone === 'direct'
                  ? 'text-[var(--accent)]'
                  : 'text-red-400';
            return (
              <button
                key={ch.id}
                type="button"
                disabled={busy || interactionLocked}
                onClick={() => pickChoice(ch)}
                className="flex min-h-[72px] flex-col items-start gap-2 rounded-xl border border-zinc-800 bg-[var(--surface)] p-4 text-left transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between gap-2 text-[10px] font-mono-dossier">
                  <span className={`inline-flex items-center gap-1.5 font-bold uppercase ${iconColor}`}>
                    {meta.tone === 'safe' ? (
                      <Shield className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Zap className="h-3.5 w-3.5 shrink-0" />
                    )}
                    {ch.id}. {meta.styleLabel}
                  </span>
                  <span className="text-zinc-500">Ryzyko: {meta.riskLevel}</span>
                </div>
                <span className="text-sm font-semibold leading-snug text-zinc-100">{ch.label}</span>
                <span className="font-mono-dossier text-[10px] text-zinc-400">
                  {meta.chips.join(' · ')}
                </span>
              </button>
            );
          })}
        </motion.div>
      )}

      {active.actionLog[0] && !pendingOutcome && (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/85 px-3.5 py-2.5">
          <div className="font-mono-dossier text-[9px] uppercase tracking-wider text-zinc-500">
            Ostatni skutek
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-300">{active.actionLog[0]}</p>
        </div>
      )}

      <button
        type="button"
        onClick={onExit}
        className="min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-950 px-4 font-mono-dossier text-xs text-zinc-400 hover:border-zinc-600"
      >
        Wróć do menu
      </button>
    </div>
  );
}

interface SoloInterrogateViewLegacyProps {
  active: SoloActiveState;
  interroTimer: number;
  busy: boolean;
  onUpdate: (next: SoloActiveState) => void;
  onSubmitFinale: (override?: { interrogationChoices?: number[] }) => void;
  onExit: () => void;
}

export function SoloInterrogateView({
  active,
  interroTimer,
  busy,
  onUpdate,
  onSubmitFinale,
  onExit,
}: SoloInterrogateViewLegacyProps) {
  const { caseData, settings } = active;
  const item = caseData.interrogationRounds[active.interrogationIndex];

  if (!item) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-[var(--accent)]/60 bg-[var(--surface)] p-6 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
          Przesłuchanie zamknięte
        </h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => onSubmitFinale()}
          className="min-h-[50px] w-full rounded-lg bg-[var(--accent)] font-display text-lg font-bold uppercase tracking-widest text-[var(--accent-ink)]"
        >
          Pokaż wynik
        </button>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (interroTimer / 25) * 100));
  const urgent = interroTimer <= 7;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-16">
      <div className="space-y-2 rounded-xl border border-zinc-800 bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between font-mono-dossier">
          <span className="text-xs font-bold uppercase text-[var(--accent)]">
            Seria {active.interrogationIndex + 1}/{caseData.interrogationRounds.length}
          </span>
          <span className={`flex items-center gap-1.5 text-sm font-bold ${urgent ? 'text-red-400 tension-pulse' : 'text-[var(--accent)]'}`}>
            <Timer className="h-4 w-4" />
            {interroTimer}s
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
          <div className={`h-full transition-all duration-700 ${urgent ? 'bg-red-500' : 'bg-[var(--accent)]'}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="rounded-xl border border-[var(--accent)]/50 bg-[var(--surface)] p-4 text-sm font-semibold leading-relaxed text-zinc-100">
        {item.evidenceHint}
      </div>
      <div className="grid gap-2.5">
        {item.statements.map((st, idx) => (
          <button
            key={idx}
            type="button"
            disabled={busy}
            onClick={() => {
              audioEngine.playSfx('click', settings.sfxEnabled);
              const nextChoices = [...active.interrogationChoices, idx];
              const nextIdx = active.interrogationIndex + 1;
              if (nextIdx >= caseData.interrogationRounds.length) {
                onSubmitFinale({ interrogationChoices: nextChoices });
              } else {
                onUpdate({ ...active, interrogationIndex: nextIdx, interrogationChoices: nextChoices });
              }
            }}
            className="min-h-[54px] rounded-lg border border-zinc-800 bg-[var(--surface)] p-4 text-left text-sm text-zinc-100 transition hover:border-[var(--accent)]"
          >
            <span className="mr-2 font-mono-dossier font-bold text-[var(--accent)]">#{idx + 1}</span>
            {st}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onExit}
        className="min-h-[42px] rounded-lg border border-zinc-800 bg-zinc-950 px-4 font-mono-dossier text-xs text-zinc-400"
      >
        Wróć do menu
      </button>
    </div>
  );
}
