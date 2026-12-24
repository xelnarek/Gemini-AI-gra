'use client';

import { motion } from 'motion/react';
import { Check, Clock, Flame, Search, ShieldAlert } from 'lucide-react';
import { StampBadge } from './DossierSvg';
import { ThemeArtwork } from './ThemeArtwork';
import type { NoirStageMeta } from '@/src/lib/game-stages';
import type { IntroResponse, GameSettings } from '@/src/types/game';

const CHROME_EASE = [0.16, 1, 0.3, 1] as const;

export function SoloErrorBanner({
  errorMsg,
  onDismiss,
}: {
  errorMsg: string;
  onDismiss: () => void;
}) {
  if (!errorMsg) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-start justify-between gap-3 rounded-xl border border-red-800/80 bg-red-950/70 px-3.5 py-3 text-sm text-red-100"
    >
      <p className="min-w-0 leading-relaxed">{errorMsg}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Zamknij komunikat"
        className="shrink-0 rounded px-2 py-1 font-mono-dossier text-xs text-red-200 hover:bg-red-900/70"
      >
        Zamknij
      </button>
    </div>
  );
}

interface SoloCaseHeroBannerProps {
  settings: GameSettings;
  caseData: IntroResponse;
  roundSecondsLeft: number;
  lupyLeft: number;
  readinessPct?: number;
  round: number;
  maxRounds: number;
}

export function SoloCaseHeroBanner({
  settings,
  caseData,
  roundSecondsLeft,
  lupyLeft,
  readinessPct,
  round,
  maxRounds,
}: SoloCaseHeroBannerProps) {
  const timerText = `${Math.floor(roundSecondsLeft / 60)}:${String(roundSecondsLeft % 60).padStart(2, '0')}`;
  const fileCode = (caseData.caseId || caseData.gameId).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toUpperCase();
  const roundPct = Math.max(0, Math.min(100, (round / Math.max(1, maxRounds)) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.26, ease: CHROME_EASE }}
      className="case-folio relative flex min-h-[12.5rem] flex-col justify-between overflow-hidden rounded-xl border border-zinc-800 sm:min-h-[14rem]"
    >
      <div className="pointer-events-none absolute inset-0">
        <ThemeArtwork slug={settings.theme} className="h-full w-full" />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(112deg,rgba(0,0,0,.62),transparent_58%),radial-gradient(circle_at_82%_20%,var(--glow),transparent_38%)]" />
      <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-3">
        <div className="flex items-center gap-2">
          <span className="rounded border border-[var(--accent)]/55 bg-zinc-950/85 px-2 py-1 font-mono-dossier text-[9px] font-bold tracking-[0.18em] text-[var(--accent)]">LOBO / CASE FILE</span>
          {caseData.fallbackUsed && <StampBadge label="OFFLINE" tone="muted" />}
        </div>
        <span className="font-mono-dossier text-[9px] tracking-[0.14em] text-zinc-400">REF. {fileCode}</span>
        <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono-dossier text-[11px] font-bold">
          {settings.roundMinutes > 0 && (
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                roundSecondsLeft <= 20
                  ? 'border-red-600 bg-red-950/85 text-red-300 tension-pulse'
                  : 'border-zinc-700 bg-zinc-950/90 text-zinc-200'
              }`}
            >
              <Clock className="h-3 w-3" /> {timerText}
            </span>
          )}
          {typeof readinessPct === 'number' && (
            <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950/90 px-2 py-0.5 text-zinc-200">
              Trop {readinessPct}%
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950/90 px-2 py-0.5 text-zinc-300">Runda {round}/{maxRounds}</span>
          <span className="inline-flex items-center gap-1 rounded border border-[var(--accent)]/70 bg-zinc-950/90 px-2 py-0.5 text-[var(--accent)]">
            <Search className="h-3 w-3" /> {lupyLeft}/3
          </span>
        </div>
      </div>
      <div className="case-folio__stamp pointer-events-none absolute right-4 top-[4.25rem] z-10 hidden -rotate-[11deg] border-2 border-red-500/60 px-3 py-1 font-mono-dossier text-[10px] font-black tracking-[0.2em] text-red-400/80 sm:block">POUFNE</div>
      <div className="relative z-10 mt-4 bg-gradient-to-t from-zinc-950/95 via-zinc-950/80 to-transparent p-3.5 pt-6 sm:p-4">
        <div className="mb-1 flex items-center gap-2 font-mono-dossier text-[9px] uppercase tracking-[0.2em] text-zinc-500">
          <span>Sprawa aktywna</span><span className="h-px w-8 bg-[var(--accent)]/70" /><span>Materiał poufny</span>
        </div>
        <div className="truncate font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">
          {caseData.settingLabel}
        </div>
        <h1 className="mt-0.5 font-display text-2xl font-bold uppercase leading-tight tracking-wide text-zinc-100 sm:text-3xl">
          {caseData.title}
        </h1>
        {caseData.spark && (
          <p className="mt-1 line-clamp-2 max-w-3xl text-xs leading-snug text-zinc-300">{caseData.spark}</p>
        )}
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-zinc-800/90">
          <div className="h-full rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--glow)] transition-[width] duration-500" style={{ width: String(roundPct) + '%' }} />
        </div>
      </div>
    </motion.div>
  );
}

interface SoloActionToolbarProps {
  busy: boolean;
  twistCount: number;
  maxRounds: number;
  showHotSeat: boolean;
  hotSeatLeft: number;
  hotSeatQuestion?: string;
  onTriggerTwist: () => void;
  onTriggerHotSeat: () => void;
  onExit: () => void;
}

export function SoloActionToolbar({
  busy,
  twistCount,
  maxRounds,
  showHotSeat,
  hotSeatLeft,
  hotSeatQuestion,
  onTriggerTwist,
  onTriggerHotSeat,
  onExit,
}: SoloActionToolbarProps) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.1, ease: CHROME_EASE }}
        className="flex items-center gap-1.5 sm:gap-2"
      >
        <button
          type="button"
          disabled={busy || twistCount >= maxRounds}
          aria-label={twistCount >= maxRounds ? 'Wykorzystano limit zwrotów akcji' : 'Dodaj zwrot akcji'}
          title={twistCount >= maxRounds ? 'Wykorzystano limit rund.' : 'Dodaj zwrot akcji.'}
          onClick={onTriggerTwist}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-700/70 bg-red-950/40 px-2.5 font-mono-dossier text-[11px] font-bold uppercase text-red-300 transition hover:bg-red-950/70 disabled:opacity-50 sm:px-3"
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> Zwrot ({twistCount}/{maxRounds})
        </button>
        {showHotSeat && (
          <button
            type="button"
            onClick={onTriggerHotSeat}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 font-mono-dossier text-[11px] text-[var(--accent)] transition hover:border-[var(--accent)] sm:px-3"
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">{hotSeatLeft > 0 ? `${hotSeatLeft}s` : 'Krzesło'}</span>
            <span className="hidden sm:inline">{hotSeatLeft > 0 ? `${hotSeatLeft}s` : 'Gorące krzesło'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onExit}
          className="ml-auto min-h-[42px] shrink-0 whitespace-nowrap rounded-lg border border-zinc-800 bg-zinc-950 px-3 font-mono-dossier text-[11px] text-zinc-400 hover:border-zinc-600"
        >
          Menu
        </button>
      </motion.div>

      {hotSeatLeft > 0 && hotSeatQuestion && (
        <div className="rounded-xl border border-[var(--accent)] bg-[var(--surface)] p-3.5">
          <p className="font-mono-dossier text-[10px] uppercase text-[var(--accent)]">Reflektor · {hotSeatLeft}s</p>
          <p className="mt-1 font-display text-lg text-zinc-100">{hotSeatQuestion}</p>
        </div>
      )}
    </>
  );
}

export type SoloTabId = 'akta' | 'podejrzani' | 'notatka' | 'werdykt';

export function SoloPhaseTabs({
  tab,
  evidenceCount,
  stages,
  onSelect,
}: {
  tab: SoloTabId;
  evidenceCount: number;
  stages?: NoirStageMeta[];
  onSelect: (id: SoloTabId) => void;
}) {
  const items: NoirStageMeta[] = stages ?? [
    { id: 'akta', step: 1, label: 'Oględziny', shortGoal: 'Tropy', done: false, counter: `${evidenceCount} szt.` },
    { id: 'podejrzani', step: 2, label: 'Przesłuchanie', shortGoal: 'Świadkowie', done: false },
    { id: 'notatka', step: 3, label: 'Analiza akt', shortGoal: 'Notatki', done: false },
    { id: 'werdykt', step: 4, label: 'Werdykt', shortGoal: 'Oskarżenie', done: false },
  ];

  return (
    <div
      role="tablist"
      aria-label="Etapy śledztwa"
      className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
    >
      {items.map((stage) => {
        const active = tab === stage.id;
        return (
          <button
            key={stage.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(stage.id)}
            className={`relative flex min-h-[54px] flex-col items-start justify-center overflow-hidden rounded-lg border px-2.5 py-2 text-left transition ${
              active
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : stage.done
                  ? 'border-emerald-700/60 bg-emerald-950/20 text-zinc-100 hover:border-emerald-500/80'
                  : 'border-zinc-800 bg-zinc-950/95 text-zinc-300 hover:border-zinc-600'
            }`}
          >
            {active && (
              <motion.span
                layoutId="solo-active-tab"
                transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                className="pointer-events-none absolute inset-0 bg-[var(--accent)]"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 flex w-full items-center justify-between gap-1 text-[10px] font-semibold">
              <span className="font-mono-dossier tabular-nums opacity-80">
                {stage.step}. {stage.label}
              </span>
              {stage.done && (
                <Check
                  className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--accent-ink)]' : 'text-emerald-400'}`}
                  aria-label="Ukończone"
                />
              )}
            </span>
            <span
              className={`relative z-10 mt-0.5 truncate text-[10px] ${
                active ? 'font-medium text-[var(--accent-ink)]/85' : 'text-zinc-500'
              }`}
            >
              {stage.counter ? `${stage.counter} · ${stage.shortGoal}` : stage.shortGoal}
            </span>
          </button>
        );
      })}
    </div>
  );
}

