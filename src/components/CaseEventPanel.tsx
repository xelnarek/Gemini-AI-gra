'use client';

import type { CaseEventCard, CaseEventOption } from '@/src/types/game';

interface CaseEventPanelProps {
  event?: CaseEventCard | null;
  lastOutcome?: string;
  selectedChoiceId?: string;
  choiceCounts?: Record<string, number>;
  statusText?: string;
  disabled?: boolean;
  onChoose?: (choiceId: string) => void;
  onResolve?: () => void;
  onDismiss?: () => void;
  resolving?: boolean;
  mode?: 'solo' | 'multiplayer';
  hasTimer?: boolean;
}

function effectLine(option: CaseEventOption, mode: 'solo' | 'multiplayer', hasTimer: boolean): string {
  const e = option.effects;
  const parts: string[] = [];
  if (e.tensionDelta !== 0) parts.push('Napięcie ' + (e.tensionDelta > 0 ? '+' : '') + e.tensionDelta);
  if (mode === 'solo' && e.nervesDelta !== 0) parts.push('Nerwy ' + (e.nervesDelta > 0 ? '+' : '') + e.nervesDelta);
  if (mode === 'solo' && e.suspicionDelta !== 0) parts.push('Podejrzenie ' + (e.suspicionDelta > 0 ? '+' : '') + e.suspicionDelta);
  if (mode === 'solo' && e.scoreDelta !== 0) parts.push('Punkty +' + e.scoreDelta);
  if (e.revealEvidenceIds?.length) parts.push('Odtajnienie wybranego tropu');
  else if (e.revealEvidenceCount > 0) parts.push('Trop +' + e.revealEvidenceCount);
  if (hasTimer && e.timeDeltaSeconds !== 0) parts.push('Czas ' + (e.timeDeltaSeconds > 0 ? '+' : '') + e.timeDeltaSeconds + 's');
  return parts.join(' · ') || 'Bez natychmiastowych zmian';
}

export function CaseEventPanel({ event, lastOutcome, selectedChoiceId, choiceCounts, statusText, disabled = false, onChoose, onResolve, onDismiss, resolving = false, mode = 'solo', hasTimer = true }: CaseEventPanelProps) {
  if (!event) {
    return lastOutcome ? (
      <div className="border border-[var(--accent)]/50 bg-[var(--surface)] px-3 py-2.5">
        <div className="font-mono-dossier text-[9px] uppercase tracking-[0.18em] text-[var(--accent)]">Zapis zdarzenia</div>
        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">{lastOutcome}</p>
      </div>
    ) : null;
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/92 p-3 sm:p-5" role="dialog" aria-modal="true" aria-labelledby="case-event-title">
      <section className="case-event-card my-auto w-full max-w-2xl overflow-hidden border border-[var(--accent)]/70 bg-[var(--surface)] shadow-[0_24px_80px_rgba(0,0,0,.7)]">
        <div className="border-b border-[var(--border-strong)] bg-[#0a0a0d] px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-dossier text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">LOBO / Zdarzenie śledztwa · Runda {event.round}</span>
            <span className="border border-[var(--stamp)]/70 px-2 py-1 font-mono-dossier text-[9px] uppercase text-[var(--stamp)]">Decyzja wymagana</span>
          </div>
          <div className="mt-2 font-mono-dossier text-[9px] uppercase tracking-[0.16em] text-zinc-500">{event.kicker}</div>
          <h2 id="case-event-title" className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-[var(--ink)] sm:text-3xl">{event.title}</h2>
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          {(event.actLabel || event.caseTitle || event.settingLabel || event.caseAnchor) && (
            <div className="case-event-docket space-y-2 border border-[var(--border)] bg-[#0b0b0e] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {event.actLabel && <span className="font-mono-dossier text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">{event.actLabel}</span>}
                {event.caseTitle && <span className="font-display text-xs font-bold uppercase tracking-wide text-[var(--ink)]">{event.caseTitle}</span>}
              </div>
              {event.settingLabel && <p className="text-[10px] uppercase tracking-wide text-zinc-500">{event.settingLabel}</p>}
              {(event.focusSuspectName || event.focusEvidenceTitle) && (
                <div className="case-event-anchor flex flex-wrap gap-x-3 gap-y-1 bg-[var(--surface-2)] px-3 py-2 text-[10px] text-[var(--ink-muted)]">
                  {event.focusSuspectName && <span>ŚWIADEK: <strong className="text-[var(--ink)]">{event.focusSuspectName}</strong></span>}
                  {event.focusEvidenceTitle && <span>TROP: <strong className="text-[var(--ink)]">{event.focusEvidenceTitle}</strong></span>}
                </div>
              )}
              {event.caseAnchor && <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{event.caseAnchor}</p>}
            </div>
          )}
          <div className="rounded-lg border border-zinc-800 bg-[var(--surface-2)] px-3.5 py-3">
            <p className="text-sm leading-relaxed text-[var(--ink)]">{event.narration}</p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">{event.detail}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {event.options.map((option, index) => {
              const selected = selectedChoiceId === option.id;
              const count = choiceCounts?.[option.id];
              return (
                <button key={option.id} type="button" disabled={disabled || !onChoose} aria-pressed={selected} onClick={() => onChoose?.(option.id)}
                  className={selected ? 'case-event-choice flex min-h-[180px] flex-col border border-[var(--accent)] bg-[var(--accent)]/10 p-3 text-left shadow-[inset_0_0_0_1px_var(--accent)] sm:p-3.5' : 'case-event-choice flex min-h-[180px] flex-col border border-[var(--border-strong)] bg-[#0b0b0e] p-3 text-left transition hover:border-[var(--accent)] sm:p-3.5'}>
                  <span className="font-mono-dossier text-[9px] uppercase tracking-[0.15em] text-[var(--accent)]">{['A · ostrożny', 'B · bezpośredni', 'C · podstęp'][index] ?? 'Wariant'}</span>
                  <span className="mt-1.5 font-display text-lg font-bold text-[var(--ink)]">{option.label}</span>
                  <span className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">{option.description}</span>
                  <span className="mt-3 border-t border-[var(--border)] pt-2 text-xs leading-relaxed text-[var(--ink)]">{option.consequence}</span>
                  <span className="mt-auto pt-3 font-mono-dossier text-[9px] uppercase tracking-wide text-[var(--accent)]">{effectLine(option, mode, hasTimer)}</span>
                  {typeof count === 'number' && <span className="mt-1 font-mono-dossier text-[10px] text-zinc-400">Głosy: {count}</span>}
                  {selected && <span className="mt-1 font-mono-dossier text-[10px] font-bold uppercase text-[var(--accent)]">Twój wybór zapisany</span>}
                </button>
              );
            })}
          </div>
          {statusText && <p className="font-mono-dossier text-[10px] leading-relaxed text-[var(--ink-muted)]">{statusText}</p>}
          {onResolve && <button type="button" disabled={disabled || resolving} onClick={onResolve} className="min-h-[48px] w-full bg-[var(--accent)] px-4 font-mono-dossier text-xs font-bold uppercase tracking-wider text-[var(--accent-ink)] disabled:opacity-50">
            {resolving ? 'Rozstrzyganie zdarzenia…' : 'Zamknij głosowanie i rozstrzygnij'}
          </button>}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[40px] w-full rounded-lg border border-zinc-800 bg-zinc-950/90 px-4 font-mono-dossier text-[11px] text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200"
            >
              Wróć do akt i rozstrzygnij później
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
