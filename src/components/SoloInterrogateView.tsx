'use client';

import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Camera, Check, Flame, Timer } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import type { InterrogationEval } from '@/src/lib/game-stages';
import { NpcPortrait } from './NpcPortrait';
import { ThemeArtwork } from './ThemeArtwork';
import { TensionMeter } from './TensionMeter';
import type { SoloActiveState } from '@/src/types/game';

interface SoloInterrogateViewProps {
  active: SoloActiveState;
  tension: number;
  interroTimer: number;
  busy: boolean;
  interactionLocked?: boolean;
  pendingEval?: InterrogationEval | null;
  hintUsed?: boolean;
  eliminatedIdx?: number | null;
  checking?: boolean;
  roundScore?: number;
  timerFrozen?: boolean;
  shieldActive?: boolean;
  doubleStakesActive?: boolean;
  portraitBusyId?: string | null;
  portraitError?: string;
  onUseHint?: () => void;
  onUpgradePortrait?: (npcId: string) => void;
  onDismissPortraitError?: () => void;
  onSelectChoice: (idx: number) => void;
  onAdvanceRound?: () => void;
  onSubmitFinale: () => void;
  onExit: () => void;
}

export function SoloInterrogateView({
  active,
  tension,
  interroTimer,
  busy,
  interactionLocked = false,
  pendingEval = null,
  hintUsed = false,
  eliminatedIdx = null,
  checking = false,
  roundScore = 0,
  timerFrozen = false,
  shieldActive = false,
  doubleStakesActive = false,
  portraitBusyId = null,
  portraitError,
  onUseHint,
  onUpgradePortrait,
  onDismissPortraitError,
  onSelectChoice,
  onAdvanceRound,
  onSubmitFinale,
  onExit,
}: SoloInterrogateViewProps) {
  const { caseData, settings } = active;
  const rounds = caseData.interrogationRounds;
  const item = rounds[active.interrogationIndex];
  const witness =
    caseData.suspects.length > 0
      ? caseData.suspects[active.interrogationIndex % caseData.suspects.length]
      : null;

  useEffect(() => {
    if (!item || busy || checking || interactionLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (pendingEval && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onAdvanceRound?.();
        return;
      }
      if (pendingEval) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && idx < item.statements.length && idx !== eliminatedIdx) {
        e.preventDefault();
        onSelectChoice(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, busy, checking, interactionLocked, pendingEval, eliminatedIdx, onSelectChoice, onAdvanceRound]);

  if (!item) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-xl border border-[var(--accent)]/60 bg-[var(--surface)] p-6 text-center">
        <h2 className="font-display text-2xl font-bold uppercase text-[var(--ink)]">
          Przesłuchanie zamknięte
        </h2>
        <button
          type="button"
          disabled={busy || interactionLocked}
          onClick={onSubmitFinale}
          className="min-h-[50px] w-full rounded-lg bg-[var(--accent)] font-display text-lg font-bold uppercase tracking-widest text-[var(--accent-ink)]"
        >
          {busy ? 'Podliczanie…' : 'Pokaż wynik'}
        </button>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (interroTimer / 25) * 100));
  const urgent = interroTimer <= 7 && !pendingEval;
  const isFinalRound = active.interrogationIndex + 1 >= rounds.length;
  const displayStreak = pendingEval ? pendingEval.nextStreak : (active.interrogationStreak ?? 0);
  const displayHits = (active.interrogationHits ?? 0) + (pendingEval?.correct ? 1 : 0);

  return (
    <div className="noir-investigation-shell interrogation-room mx-auto max-w-3xl space-y-4 rounded-xl px-2 py-3 pb-6 sm:px-3">
      {/* Round progress stepper */}
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4" aria-label="Etapy przesłuchania">
        {rounds.map((r, idx) => {
          const past = idx < active.interrogationIndex;
          const activeStep = idx === active.interrogationIndex;
          return (
            <div
              key={r.round}
              className={`rounded-lg border px-2.5 py-2 font-mono-dossier text-[10px] ${
                activeStep
                  ? 'border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--accent-ink)]'
                  : past
                    ? 'border-emerald-700/60 bg-emerald-950/20 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950/90 text-zinc-500'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span>Seria {idx + 1}</span>
                {past && <Check className="h-3 w-3 shrink-0" />}
              </div>
              <div className={`mt-0.5 text-[9px] ${activeStep ? 'text-[var(--accent-ink)]/80' : 'text-zinc-500'}`}>
                {activeStep ? (pendingEval ? 'Rozstrzygnięta' : 'W toku') : past ? 'Zapisana' : 'Oczekuje'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Timer & HUD */}
      <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-[var(--surface)] p-4 shadow-[0_16px_34px_rgba(0,0,0,.3)]">
        <ThemeArtwork slug={settings.theme} className="absolute inset-0 h-full w-full opacity-45" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-zinc-950/95 via-zinc-950/85 to-zinc-950/60" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 font-mono-dossier text-xs">
            <div>
              <span className="text-[9px] uppercase text-zinc-500">Trafienia </span>
              <span className="font-bold tabular-nums text-zinc-100">
                {displayHits}/{rounds.length}
              </span>
            </div>
            <div className="inline-flex items-center gap-1">
              <Flame className={`h-3.5 w-3.5 ${displayStreak >= 2 ? 'text-[var(--accent)]' : 'text-zinc-500'}`} />
              <span className={`font-bold tabular-nums ${displayStreak >= 2 ? 'text-[var(--accent)]' : 'text-zinc-300'}`}>
                Seria x{displayStreak}
              </span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-zinc-500">Punkty </span>
              <span className="font-bold tabular-nums text-emerald-400">{roundScore}</span>
            </div>
          </div>

          <span
            className={`flex items-center gap-1.5 font-mono-dossier text-sm font-bold tabular-nums ${
              timerFrozen
                ? 'text-sky-300'
                : urgent
                  ? 'text-red-400 tension-pulse'
                  : 'text-[var(--accent)]'
            }`}
          >
            <Timer className="h-4 w-4" />
            {pendingEval ? 'Pauza' : timerFrozen ? `Zamrożony (${interroTimer}s)` : `${interroTimer}s`}
          </span>
        </div>

        {(timerFrozen || shieldActive || doubleStakesActive) && (
          <div className="relative z-10 mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-dossier text-[10px] font-bold uppercase tracking-wider">
            {timerFrozen && <span className="text-sky-300">Zimny pot · Zegar stoi</span>}
            {shieldActive && <span className="text-emerald-300">Żelazna pieczęć · Tarcza serii</span>}
            {doubleStakesActive && <span className="text-red-300">Podwójna stawka 2× aktywna</span>}
          </div>
        )}

        <div className="relative z-10 mt-3 h-2 w-full overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-inset ring-zinc-700/80">
          <div
            className={`h-full transition-all duration-700 ${
              timerFrozen ? 'bg-sky-400' : urgent ? 'bg-red-500' : 'bg-[var(--accent)]'
            }`}
            style={{ width: `${pendingEval || timerFrozen ? 100 : pct}%` }}
          />
        </div>
      </div>

      <TensionMeter value={tension} />

      {witness && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[var(--surface)]/95 p-3.5">
          <div className="flex min-w-0 items-center gap-3.5">
            <NpcPortrait
              suspect={witness}
              state={
                pendingEval
                  ? pendingEval.correct
                    ? 'cornered'
                    : 'calm'
                  : urgent
                    ? 'cornered'
                    : tension >= 60
                      ? 'breaking'
                      : 'defensive'
              }
              size="lg"
              loading={portraitBusyId === witness.id}
            />
            <div className="min-w-0">
              <div className="font-mono-dossier text-[10px] uppercase text-[var(--accent)]">
                Przesłuchiwany · {witness.role}
              </div>
              <div className="truncate font-display text-xl font-bold uppercase text-zinc-100">
                {witness.name}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onUpgradePortrait && (
              <button
                type="button"
                disabled={Boolean(portraitBusyId)}
                onClick={() => onUpgradePortrait(witness.id)}
                aria-label={`Wygeneruj portret AI: ${witness.name}`}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 font-mono-dossier text-[10px] text-zinc-300 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-45"
              >
                <Camera className="h-3.5 w-3.5" />
                {witness.portraitUrl ? 'Odśwież' : 'Portret'}
              </button>
            )}
          </div>
        </div>
      )}

      {portraitError && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-amber-700/70 bg-amber-950/35 px-3 py-2 font-mono-dossier text-xs text-amber-200"
        >
          <span>{portraitError}</span>
          {onDismissPortraitError && (
            <button
              type="button"
              onClick={onDismissPortraitError}
              className="shrink-0 text-[11px] underline hover:text-zinc-100"
            >
              OK
            </button>
          )}
        </div>
      )}

      <div className="evidence-document relative overflow-hidden rounded-xl border border-[var(--accent)]/55 bg-[var(--surface)] p-4">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-zinc-800 pb-2 font-mono-dossier text-[9px] uppercase tracking-[0.18em] text-[var(--accent)]">
          <span>Wskazówka z akt</span>
          <span className="text-zinc-500">Znajdź 1 kłamstwo (klawisze 1–4)</span>
        </div>
        <p className="relative z-10 text-sm font-semibold leading-relaxed text-zinc-100">
          {item.evidenceHint}
        </p>
      </div>

      <motion.div
        key={active.interrogationIndex}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="grid gap-2.5"
      >
        {item.statements.map((st, idx) => {
          const isEliminated = eliminatedIdx === idx && !pendingEval;
          const isLie = pendingEval?.lieIndex === idx;
          const isWrongPick = Boolean(pendingEval && !pendingEval.correct && pendingEval.pickedIndex === idx);

          let cardClass =
            'border-zinc-800 bg-[var(--surface)]/95 text-zinc-100 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:bg-[var(--surface-2)]';
          if (isEliminated) {
            cardClass = 'border-zinc-900 bg-zinc-950/60 text-zinc-500 line-through opacity-55';
          } else if (isLie) {
            cardClass = 'border-emerald-500 bg-emerald-950/35 text-emerald-100';
          } else if (isWrongPick) {
            cardClass = 'border-red-500 bg-red-950/35 text-red-100';
          } else if (pendingEval) {
            cardClass = 'border-zinc-800 bg-zinc-950/75 text-zinc-400 opacity-75';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={busy || checking || interactionLocked || Boolean(pendingEval) || isEliminated}
              onClick={() => onSelectChoice(idx)}
              className={`group flex min-h-[62px] items-start gap-3 rounded-lg border p-3.5 text-left text-sm leading-snug shadow-[0_8px_18px_rgba(0,0,0,.16)] transition duration-200 disabled:translate-y-0 ${cardClass}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center border font-mono-dossier text-xs font-bold ${
                  isLie
                    ? 'border-emerald-400 bg-emerald-500 text-zinc-950'
                    : isWrongPick
                      ? 'border-red-400 bg-red-500 text-zinc-950'
                      : 'border-[var(--accent)]/55 bg-zinc-950 text-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]'
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="flex-1 pt-1">
                {st}
                {isEliminated && (
                  <span className="ml-2 font-mono-dossier text-[10px] not-italic text-zinc-500">
                    (odrzuc. 50/50)
                  </span>
                )}
                {isLie && (
                  <span className="mt-1 block font-mono-dossier text-[10px] font-bold uppercase text-emerald-300">
                    To było kłamstwo
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </motion.div>

      {pendingEval && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`space-y-3 rounded-xl border p-4 ${
            pendingEval.correct
              ? 'border-emerald-600/70 bg-emerald-950/25'
              : 'border-red-700/70 bg-red-950/25'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-dossier text-xs font-bold">
            <span className={pendingEval.correct ? 'text-emerald-300' : 'text-red-300'}>
              {pendingEval.headline}
            </span>
            <span className="tabular-nums text-[var(--accent)]">
              +{pendingEval.pointsAwarded} pkt
            </span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-200">{pendingEval.explanation}</p>
          <button
            type="button"
            disabled={busy}
            onClick={onAdvanceRound}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] font-display text-base font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-50"
          >
            {isFinalRound ? 'Zobacz wynik końcowy' : `Następna seria (${active.interrogationIndex + 2}/${rounds.length})`}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </motion.div>
      )}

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
