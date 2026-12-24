'use client';

import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileWarning,
  Flame,
  KeyRound,
  Radar,
  Shield,
  Snowflake,
  X,
} from 'lucide-react';
import {
  getDeckForMode,
  normalizeUsedAceIds,
  type AceOutcomeEntry,
  type TacticalAceId,
} from '@/src/lib/solo-new-mechanics';

interface InvestigatorCardFanProps {
  mode: 'solo_noir' | 'solo_interrogate';
  usedAces: string[];
  targetName?: string;
  busy: boolean;
  feedback?: string;
  feedbackTone?: 'hit' | 'backfire' | 'safe' | null;
  activeModifiers?: {
    timerFrozen?: boolean;
    shieldActive?: boolean;
    doubleStakesActive?: boolean;
  };
  lastOutcome?: AceOutcomeEntry | null;
  onPlayCard: (cardId: TacticalAceId) => void;
  onDismissFeedback?: () => void;
}

function getArcPose(idx: number, total: number): { rot: number; offsetY: number } {
  if (total <= 1) return { rot: 0, offsetY: 0 };
  const center = (total - 1) / 2;
  const dist = idx - center;
  const norm = dist / Math.max(1, center);
  return {
    rot: Number((norm * 5.2).toFixed(2)),
    offsetY: Math.round(norm * norm * 12),
  };
}

function CardIcon({ id, className }: { id: TacticalAceId; className?: string }) {
  if (id === 'blef_dowod') return <FileWarning className={className} aria-hidden="true" />;
  if (id === 'zdemaskuj') return <Flame className={className} aria-hidden="true" />;
  if (id === 'zimny_pot') return <Snowflake className={className} aria-hidden="true" />;
  if (id === 'skan') return <Radar className={className} aria-hidden="true" />;
  if (id === 'kontralibi') return <KeyRound className={className} aria-hidden="true" />;
  return <Shield className={className} aria-hidden="true" />;
}

export function InvestigatorCardFan({
  mode,
  usedAces,
  targetName,
  busy,
  feedback,
  feedbackTone = null,
  activeModifiers,
  onPlayCard,
  onDismissFeedback,
}: InvestigatorCardFanProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [previewId, setPreviewId] = useState<TacticalAceId | null>(null);
  const [hoveredId, setHoveredId] = useState<TacticalAceId | null>(null);

  const normalizedUsed = normalizeUsedAceIds(usedAces);
  const deck = getDeckForMode(mode);
  const remainingCount = Math.max(0, deck.length - normalizedUsed.length);

  useEffect(() => {
    if (!mobileOpen && !previewId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setPreviewId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, previewId]);

  const activeModifierLabels: string[] = [];
  if (activeModifiers?.timerFrozen) activeModifierLabels.push('Zegar zamrożony');
  if (activeModifiers?.shieldActive) activeModifierLabels.push('Tarcza serii aktywna');
  if (activeModifiers?.doubleStakesActive) activeModifierLabels.push('Podwójna stawka 2×');

  const feedbackClass =
    feedbackTone === 'hit'
      ? 'border-emerald-600/70 bg-emerald-950/35 text-emerald-100'
      : feedbackTone === 'backfire'
        ? 'border-red-600/75 bg-red-950/40 text-red-100'
        : 'border-[var(--accent)]/70 bg-[var(--accent-soft)] text-[var(--ink)]';

  const handleCardAction = (cardId: TacticalAceId) => {
    if (busy || normalizedUsed.includes(cardId)) return;
    setMobileOpen(false);
    setPreviewId(null);
    onPlayCard(cardId);
  };

  return (
    <section
      aria-label="Wachlarz asów i kart blefu śledczego"
      className="sticky bottom-2 z-30 mt-6 w-full"
    >
      {/* Inline outcome feedback (non-blocking, crisp high contrast) */}
      {feedback && (
        <div
          role="status"
          className={`mb-2 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed shadow-[0_12px_28px_rgba(0,0,0,0.45)] ${feedbackClass}`}
        >
          <span>{feedback}</span>
          {onDismissFeedback && (
            <button
              type="button"
              onClick={onDismissFeedback}
              aria-label="Zamknij komunikat karty"
              className="shrink-0 p-0.5 opacity-75 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Active modifier readout (unboxed metadata with dot separators) */}
      {activeModifierLabels.length > 0 && (
        <div className="mb-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
          {activeModifierLabels.map((label, idx) => (
            <span key={label}>
              {idx > 0 && <span className="mr-2 text-zinc-600" aria-hidden="true">·</span>}
              {label}
            </span>
          ))}
        </div>
      )}

      {/* MOBILE (< 640px): Compact collapsed dock (<= 56px, well under 15% cap) */}
      <div className="sm:hidden">
        {mobileOpen && (
          <div className="mb-2 max-h-[60dvh] space-y-2 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-3 shadow-[0_16px_44px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="min-w-0">
                <p className="font-mono-dossier text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
                  Talia śledczego · {remainingCount}/{deck.length}
                </p>
                {targetName && (
                  <p className="truncate text-[11px] text-zinc-400">
                    Cel blefu: <span className="text-zinc-200">{targetName}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Zwiń talię kart"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-800 text-zinc-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid gap-2">
              {deck.map((card) => {
                const used = normalizedUsed.includes(card.id);
                const isRisky = card.risk === 'risky';
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={used || busy}
                    onClick={() => handleCardAction(card.id)}
                    className={`flex min-h-[64px] w-full items-start gap-3 rounded-lg border p-3 text-left transition duration-150 ${
                      used
                        ? 'border-zinc-900 bg-zinc-950/60 text-zinc-500 opacity-50'
                        : isRisky
                          ? 'border-red-700/70 bg-zinc-900 text-zinc-100 hover:border-red-500'
                          : 'border-[var(--accent)]/55 bg-zinc-900 text-zinc-100 hover:border-[var(--accent)]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border text-sm font-bold ${
                        used
                          ? 'border-zinc-800 text-zinc-600'
                          : isRisky
                            ? 'border-red-700/70 bg-red-950/40 text-red-300'
                            : 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)]'
                      }`}
                    >
                      {card.suit}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-bold uppercase tracking-wide">
                          {card.title}
                        </span>
                        <span
                          className={`shrink-0 font-mono-dossier text-[10px] font-bold uppercase ${
                            used ? 'text-zinc-500' : isRisky ? 'text-red-300' : 'text-[var(--accent)]'
                          }`}
                        >
                          {used ? 'Użyto' : 'Zagraj'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-zinc-300">
                        {card.activeEffect}
                      </p>
                      <div className="mt-1 font-mono-dossier text-[10px] text-zinc-500">
                        {card.riskLabel} · {card.cost}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="flex min-h-[52px] w-full items-center justify-between rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-left shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition hover:border-[var(--accent)]"
        >
          <span className="flex items-center gap-2 font-mono-dossier text-xs font-bold uppercase tracking-[0.12em] text-zinc-100">
            <span className="text-[var(--accent)]" aria-hidden="true">♠♦</span>
            Asy i blefy
            <span className="tabular-nums text-[var(--accent)]">
              · {remainingCount}/{deck.length}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono-dossier text-[10px] uppercase text-zinc-400">
            {mobileOpen ? 'Zwiń' : 'Rozłóż'}
            {mobileOpen ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>
      </div>

      {/* DESKTOP (sm+): Signature curved playing-card fan */}
      <div className="hidden sm:block">
        <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/96 px-4 pb-3 pt-2.5 shadow-[0_18px_46px_rgba(0,0,0,0.62)]">
          <div className="mb-2 flex items-center justify-between gap-3 px-1">
            <div className="flex min-w-0 items-center gap-2 font-mono-dossier text-[10px] uppercase tracking-[0.14em] text-zinc-400">
              <span className="font-bold text-[var(--accent)]">Wachlarz śledczego</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-zinc-200">
                Dostępne: {remainingCount}/{deck.length}
              </span>
              {targetName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    Cel: <strong className="text-zinc-200">{targetName}</strong>
                  </span>
                </>
              )}
            </div>
            <span className="shrink-0 font-mono-dossier text-[10px] text-zinc-500">
              Pewne asy (<span className="text-[var(--accent)]">kolor sprawy</span>) · Ryzykowne blefy (<span className="text-red-400">karmazyn</span>)
            </span>
          </div>

          <div
            className="mx-auto flex max-w-5xl items-end justify-center gap-1.5 pt-2 md:gap-2.5"
            role="group"
            aria-label="Karty jednorazowe"
          >
            {deck.map((card, idx) => {
              const used = normalizedUsed.includes(card.id);
              const isRisky = card.risk === 'risky';
              const isHovered = hoveredId === card.id;
              const { rot: baseRot, offsetY: baseY } = getArcPose(idx, deck.length);

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={used || busy}
                  onMouseEnter={() => setHoveredId(card.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(card.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => handleCardAction(card.id)}
                  style={{
                    transform:
                      used || !isHovered
                        ? `translateY(${baseY}px) rotate(${baseRot}deg)`
                        : 'translateY(-14px) rotate(0deg) scale(1.04)',
                    zIndex: isHovered && !used ? 25 : 10 + idx,
                  }}
                  className={`group relative flex min-h-[146px] w-full max-w-[180px] flex-1 flex-col justify-between rounded-lg border p-3 text-left transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    used
                      ? 'cursor-not-allowed border-zinc-900 bg-zinc-950/75 text-zinc-600 opacity-50'
                      : isRisky
                        ? 'border-red-700/75 bg-gradient-to-b from-zinc-900 to-zinc-950 text-zinc-100 shadow-[0_12px_24px_rgba(0,0,0,0.48)] hover:border-red-500'
                        : 'border-[var(--accent)]/60 bg-gradient-to-b from-zinc-900 to-zinc-950 text-zinc-100 shadow-[0_12px_24px_rgba(0,0,0,0.48),0_0_22px_-14px_var(--rim-glow)] hover:border-[var(--accent)]'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 font-mono-dossier text-[10px] font-bold uppercase tracking-wider ${
                        used ? 'text-zinc-600' : isRisky ? 'text-red-400' : 'text-[var(--accent)]'
                      }`}
                    >
                      <span className="text-xs leading-none" aria-hidden="true">{card.suit}</span>
                      {isRisky ? 'Blef' : 'As'}
                    </span>
                    <CardIcon
                      id={card.id}
                      className={`h-4 w-4 shrink-0 ${
                        used ? 'text-zinc-700' : isRisky ? 'text-red-400' : 'text-[var(--accent)]'
                      }`}
                    />
                  </div>

                  <div className="my-1.5 min-w-0">
                    <h3 className="font-display text-sm font-bold uppercase leading-tight tracking-wide">
                      {card.title}
                    </h3>
                    <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-zinc-300">
                      {card.activeEffect}
                    </p>
                  </div>

                  <div className="flex w-full items-center justify-between border-t border-zinc-800/80 pt-1.5 font-mono-dossier text-[9px] uppercase tracking-wider">
                    <span className="truncate text-zinc-500">{used ? 'Zagrana' : card.cost}</span>
                    {!used && (
                      <span
                        className={`shrink-0 font-bold ${
                          isRisky ? 'text-red-300' : 'text-[var(--accent)]'
                        }`}
                      >
                        Zagraj
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
