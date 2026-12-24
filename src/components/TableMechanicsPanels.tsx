'use client';

import { Gavel, Handshake, Scale, ShieldAlert, Sparkles, Timer, Coins } from 'lucide-react';
import {
  COURT_REACTIONS,
  STARTING_INFLUENCE,
  type CourtReactionLabel,
} from '@/src/lib/table-mechanics';
import type {
  PassPlayAlliance,
  PassPlayAuctionState,
  PassPlayLiveChallenge,
  PassPlaySideRole,
} from '@/src/types/game';

export function SideRoleCard({
  role,
  influence = STARTING_INFLUENCE,
  stolenCount = 0,
}: {
  role: PassPlaySideRole;
  influence?: number;
  stolenCount?: number;
}) {
  return (
    <div className="mt-2 border-t border-zinc-800 pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Tajna rola poboczna: {role.title}
        </span>
        <span className="font-mono text-[10px] font-semibold tabular-nums text-emerald-400">
          +{role.bonusPoints} pkt
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-zinc-300">{role.goal}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
        <span className="inline-flex items-center gap-1 text-[var(--accent)]">
          <Coins className="h-3.5 w-3.5" aria-hidden="true" />
          Żetony wpływów: <strong className="tabular-nums text-zinc-100">{influence}</strong>
        </span>
        {stolenCount > 0 && (
          <span className="text-red-300 tabular-nums">
            Podkradzione tropy: {stolenCount}
          </span>
        )}
      </div>
    </div>
  );
}

export function AllianceDossierSection({ alliance }: { alliance: PassPlayAlliance }) {
  return (
    <div
      data-testid="secret-alliance-card"
      className="mt-2 border-t border-amber-500/25 pt-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
          <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
          Tajny sojusz · {alliance.codename}
        </span>
        <span className="font-mono text-[10px] font-semibold tabular-nums text-amber-400">
          +{alliance.bonusPoints} pkt
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-zinc-200">
        Partner przy stole: <strong className="text-amber-300">{alliance.partnerNick}</strong>
      </p>
      <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{alliance.objective}</p>
    </div>
  );
}

export function EvidenceAuctionCard({
  auction,
  maxInfluence,
  bidderLabel,
  canClose = false,
  canStartNew = false,
  onBid,
  onClose,
  onStartNew,
  bidderPicker,
  extraFooter,
}: {
  auction: PassPlayAuctionState | null | undefined;
  maxInfluence: number;
  bidderLabel?: string;
  canClose?: boolean;
  canStartNew?: boolean;
  onBid?: (amount: number) => void;
  onClose?: () => void;
  onStartNew?: () => void;
  bidderPicker?: React.ReactNode;
  extraFooter?: React.ReactNode;
}) {
  if (!auction) {
    if (!canStartNew || !onStartNew) return null;
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/78 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              Licytacja dowodu
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">
              Wystaw ukrytą kopertę z akt na licytację za żetony wpływów.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="min-h-[44px] rounded-lg border border-[var(--accent)]/65 bg-[var(--accent-soft)] px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] transition hover:brightness-110"
          >
            Otwórz licytację
          </button>
        </div>
      </div>
    );
  }

  const nextBid1 = auction.currentBid + 1;
  const nextBid2 = auction.currentBid + 2;

  return (
    <section
      aria-label="Licytacja dowodu"
      className="rounded-xl border border-[var(--accent)]/55 bg-zinc-900/82 p-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
            <Coins className="h-3.5 w-3.5" aria-hidden="true" />
            {auction.closed ? 'Licytacja zamknięta' : 'Licytacja na żywo'}
          </p>
          <h3 className="mt-0.5 font-display text-base font-bold uppercase text-zinc-100">
            {auction.evidenceTitle}
          </h3>
        </div>
        <div className="text-right font-mono text-[11px] tabular-nums">
          <div className="text-[var(--accent)]">
            Stawka: <strong>{auction.currentBid}</strong> żet.
          </div>
          <div className="text-zinc-400">
            {auction.leaderNick ? `Prowadzi: ${auction.leaderNick}` : 'Brak ofert'}
          </div>
        </div>
      </div>

      {auction.closed ? (
        <div className="mt-2.5 rounded-lg border border-emerald-900/60 bg-zinc-950/85 p-3">
          <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
            {auction.leaderNick
              ? `Odtajniono dla: ${auction.leaderNick} (${auction.currentBid} żet.)`
              : 'Nikt nie przebił stawki — koperta wraca do sejfu'}
          </p>
          {auction.leaderNick && (
            <p className="mt-1 text-xs leading-relaxed text-zinc-200">
              {auction.evidenceDescription}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {bidderPicker}
          <div className="flex flex-wrap items-center gap-2">
            {onBid && (
              <>
                <button
                  type="button"
                  disabled={nextBid1 > maxInfluence}
                  onClick={() => onBid(nextBid1)}
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--accent)]/65 bg-[var(--accent-soft)] px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Podbij: {nextBid1} żet.
                </button>
                <button
                  type="button"
                  disabled={nextBid2 > maxInfluence}
                  onClick={() => onBid(nextBid2)}
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--accent)]/45 bg-zinc-950/85 px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Va banque: {nextBid2} żet.
                </button>
              </>
            )}
            {canClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-lg bg-[var(--accent)] px-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110"
              >
                Młotek · Zamknij
              </button>
            )}
          </div>
          {bidderLabel && (
            <p className="font-mono text-[10px] text-zinc-400">{bidderLabel}</p>
          )}
        </div>
      )}

      {extraFooter}
    </section>
  );
}

export function LiveSabotageChallengeCard({
  challenge,
  secondsLeft,
  onDefend,
  onTrigger,
  canTrigger = false,
  statusNote,
}: {
  challenge: PassPlayLiveChallenge | null | undefined;
  secondsLeft?: number;
  onDefend?: () => void;
  onTrigger?: () => void;
  canTrigger?: boolean;
  statusNote?: string;
}) {
  if (!challenge) {
    if (!canTrigger || !onTrigger) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-900/50 bg-zinc-900/78 p-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-red-400">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Sabotaż na żywo
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">
            Odpal krótkie wyzwanie na czas (12–15 s) — kto nie zdąży, płaci napięciem.
          </p>
        </div>
        <button
          type="button"
          onClick={onTrigger}
          className="min-h-[44px] rounded-lg border border-red-700/80 bg-red-950/45 px-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-red-300 transition hover:bg-red-900/55"
        >
          Wywołaj sabotaż
        </button>
      </div>
    );
  }

  const remaining = Math.max(0, secondsLeft ?? challenge.secondsLeft);
  const total = Math.max(12, challenge.secondsLeft);
  const pct = challenge.status === 'active' ? Math.min(100, (remaining / total) * 100) : 0;

  return (
    <section
      aria-label="Sabotaż na żywo"
      className={`rounded-xl border p-3.5 transition ${
        challenge.status === 'active'
          ? 'border-red-600/80 bg-red-950/30'
          : challenge.status === 'defended'
            ? 'border-emerald-700/70 bg-emerald-950/20'
            : 'border-zinc-700 bg-zinc-900/82'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-red-300">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {challenge.status === 'active'
            ? `ALARM: ${challenge.title}`
            : challenge.status === 'defended'
              ? `ODPARTO: ${challenge.title}`
              : `PORAŻKA: ${challenge.title}`}
        </p>
        {challenge.status === 'active' && (
          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-red-300">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            {remaining}s
          </span>
        )}
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">{challenge.prompt}</p>

      {challenge.status === 'active' && (
        <>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-red-500 transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-zinc-400">
              Kara: {challenge.failPenalty}
            </span>
            {onDefend && (
              <button
                type="button"
                onClick={onDefend}
                className="min-h-[44px] rounded-lg bg-red-600 px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-50 transition hover:bg-red-500"
              >
                {challenge.defendLabel}
              </button>
            )}
          </div>
        </>
      )}

      {challenge.status !== 'active' && statusNote && (
        <p className="mt-2 font-mono text-[11px] text-zinc-300">{statusNote}</p>
      )}
    </section>
  );
}

export function CourtroomPanel({
  speakerNick,
  speakerIndex,
  totalSpeakers,
  secondsLeft,
  reactionCounts,
  recentReactions,
  canAdvanceSpeaker = false,
  canFinishCourt = false,
  onReact,
  onNextSpeaker,
  onFinishCourt,
  disabled = false,
}: {
  speakerNick: string;
  speakerIndex?: number;
  totalSpeakers?: number;
  secondsLeft?: number;
  reactionCounts: Record<string, number>;
  recentReactions?: Array<{ nick: string; label: CourtReactionLabel }>;
  canAdvanceSpeaker?: boolean;
  canFinishCourt?: boolean;
  onReact: (label: CourtReactionLabel) => void;
  onNextSpeaker?: () => void;
  onFinishCourt?: () => void;
  disabled?: boolean;
}) {
  return (
    <section
      aria-label="Faza Sądu i mowy końcowej"
      className="space-y-4 rounded-xl border border-[var(--accent)]/60 bg-zinc-900/82 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">
            <Scale className="h-4 w-4" aria-hidden="true" />
            Sala sądowa · Mowa końcowa
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
            Głos ma: <span className="text-[var(--accent)]">{speakerNick}</span>
          </h2>
          {typeof speakerIndex === 'number' && typeof totalSpeakers === 'number' && (
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400 tabular-nums">
              Mówca {speakerIndex + 1}/{totalSpeakers} · Stół słucha i ocenia każde słowo
            </p>
          )}
        </div>
        {typeof secondsLeft === 'number' && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-sm font-bold tabular-nums ${
              secondsLeft <= 7
                ? 'border-red-600/70 bg-red-950/35 text-red-300 tension-pulse'
                : 'border-[var(--accent)]/50 bg-zinc-950/90 text-[var(--accent)]'
            }`}
          >
            <Gavel className="h-4 w-4" aria-hidden="true" />
            {secondsLeft}s
          </div>
        )}
      </div>

      <p className="text-sm leading-relaxed text-zinc-300">
        Jeden dowód, jedno oskarżenie i zero litości. Przedstaw swoją wersję na głos — pozostali reagują na żywo z ławy oskarżycieli.
      </p>

      <div className="grid grid-cols-3 gap-2">
        {COURT_REACTIONS.map((label) => {
          const count = reactionCounts[label] ?? 0;
          const tone =
            label === 'Wierzę'
              ? 'border-emerald-700/70 bg-emerald-950/25 text-emerald-300 hover:bg-emerald-900/40'
              : label === 'Ściema!'
                ? 'border-red-700/70 bg-red-950/30 text-red-300 hover:bg-red-900/45'
                : 'border-[var(--accent)]/60 bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110';
          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              onClick={() => onReact(label)}
              className={`min-h-[48px] rounded-lg border px-2 py-2 font-mono text-xs font-bold uppercase tracking-wider transition disabled:opacity-45 ${tone}`}
            >
              <div>{label}</div>
              <div className="mt-0.5 text-[10px] tabular-nums opacity-85">{count}</div>
            </button>
          );
        })}
      </div>

      {recentReactions && recentReactions.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-zinc-800 pt-2.5 font-mono text-[10px] text-zinc-400">
          {recentReactions.slice(-6).map((item, idx) => (
            <span key={`${item.nick}-${item.label}-${idx}`}>
              <strong className="text-zinc-200">{item.nick}:</strong>{' '}
              <span
                className={
                  item.label === 'Wierzę'
                    ? 'text-emerald-400'
                    : item.label === 'Ściema!'
                      ? 'text-red-400'
                      : 'text-[var(--accent)]'
                }
              >
                {item.label}
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {canAdvanceSpeaker && onNextSpeaker && (
          <button
            type="button"
            disabled={disabled}
            onClick={onNextSpeaker}
            className="min-h-[48px] flex-1 rounded-lg border border-[var(--accent)]/65 bg-zinc-950/90 px-4 font-display text-sm font-bold uppercase tracking-wider text-[var(--accent)] transition hover:bg-zinc-900 disabled:opacity-45"
          >
            Następny mówca
          </button>
        )}
        {canFinishCourt && onFinishCourt && (
          <button
            type="button"
            disabled={disabled}
            onClick={onFinishCourt}
            className="min-h-[50px] flex-1 rounded-lg bg-[var(--accent)] px-4 font-display text-base font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-45"
          >
            Przejdź do głosowania
          </button>
        )}
      </div>
    </section>
  );
}
