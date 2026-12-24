'use client';

import { useState } from 'react';
import { LogIn, LogOut, Trophy, Users, X } from 'lucide-react';
import { AvatarStudio } from './AvatarStudio';
import type { SoloHistoryEntry, SoloStats } from '@/src/types/game';

export interface CloudLeaderboardItem {
  displayName: string;
  bestScore: number;
  won: number;
  played: number;
}

export interface CloudPassPlayEntry {
  id: string;
  dateIso: string;
  title: string;
  theme: string;
  playerCount: number;
  modeVariant: string;
  won: boolean;
  culpritName: string;
}

interface ProfileModalProps {
  open: boolean;
  nick: string;
  color: string;
  avatar: string;
  authUser: { uid: string; displayName: string | null; email: string | null } | null;
  authAvailable: boolean;
  authBusy?: boolean;
  authError?: string;
  onSignIn?: () => void;
  onSignOut?: () => void;
  onChange: (patch: { nick?: string; color?: string; avatar?: string }) => void;
  onClose: () => void;
}

export function ProfileModal({
  open,
  nick,
  color,
  avatar,
  authUser,
  authAvailable,
  authBusy = false,
  authError = '',
  onSignIn,
  onSignOut,
  onChange,
  onClose,
}: ProfileModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-zinc-700 bg-zinc-950 p-5">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-zinc-100">
            Twój profil śledczego
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij profil"
            className="flex h-10 w-10 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          value={nick}
          onChange={(e) => onChange({ nick: e.target.value.slice(0, 24) })}
          placeholder="Pseudonim..."
          className="min-h-[46px] w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 focus:border-[var(--accent)] focus:outline-none"
        />

        <AvatarStudio nick={nick} color={color} avatar={avatar} onChange={onChange} />

        {authAvailable && (
          <div className="rounded-lg border border-zinc-800 bg-[#0b0b0f] p-3">
            {authUser ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-zinc-100">
                    {authUser.displayName || nick || 'Konto śledczego'}
                  </div>
                  {authUser.email && (
                    <div className="truncate font-mono-dossier text-[10px] text-zinc-400">
                      {authUser.email}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignOut}
                  className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-[11px] font-semibold text-zinc-200 transition hover:border-zinc-500 disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Wyloguj
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  Zaloguj się przez Google, aby zachować archiwum spraw i wyniki między urządzeniami.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--accent)]/60 bg-zinc-900 px-3 text-xs font-semibold text-[var(--accent)] transition hover:border-[var(--accent)] disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  {authBusy ? 'Logowanie…' : 'Zaloguj przez Google'}
                </button>
              </div>
            )}
            {authError && <p className="mt-2 text-[11px] text-red-400">{authError}</p>}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[46px] w-full rounded-lg bg-[var(--accent)] font-display text-base font-bold uppercase tracking-widest text-[var(--accent-ink)]"
        >
          Zapisz i wróć
        </button>
      </div>
    </div>
  );
}

interface HistoryModalProps {
  open: boolean;
  stats: SoloStats;
  history: SoloHistoryEntry[];
  passPlayHistory?: CloudPassPlayEntry[];
  leaderboard?: CloudLeaderboardItem[];
  onOpenProfile?: () => void;
  signedIn?: boolean;
  onClose: () => void;
}

export function HistoryModal({
  open,
  stats,
  history,
  passPlayHistory = [],
  leaderboard = [],
  onOpenProfile,
  signedIn = false,
  onClose,
}: HistoryModalProps) {
  const [tab, setTab] = useState<'solo' | 'party' | 'ranking'>('solo');
  if (!open) return null;
  const winRate = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
      <div className="flex max-h-[82dvh] w-full max-w-lg flex-col rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
            Archiwum i ranking
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij archiwum"
            className="flex h-10 w-10 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-[var(--border)] bg-[#0b0b0f] p-1.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setTab('solo')}
            className={`min-h-[38px] rounded-md transition ${
              tab === 'solo'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Solo ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('party')}
            className={`flex min-h-[38px] items-center justify-center gap-1 rounded-md transition ${
              tab === 'party'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Przy stole
          </button>
          <button
            type="button"
            onClick={() => setTab('ranking')}
            className={`flex min-h-[38px] items-center justify-center gap-1 rounded-md transition ${
              tab === 'ranking'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Ranking
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {tab === 'solo' && (
            <>
              <div className="rounded-lg border border-zinc-800 bg-[#0b0b0f] p-3">
                <div className="grid grid-cols-3 gap-2 text-center font-mono-dossier">
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">Gry</div>
                    <div className="text-lg font-bold text-zinc-100">{stats.played}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">Wygrane</div>
                    <div className="text-lg font-bold text-[var(--accent)]">{stats.won}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-zinc-500">Rekord</div>
                    <div className="text-lg font-bold text-zinc-100">{stats.bestScore}</div>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between font-mono-dossier text-[10px] text-zinc-400">
                    <span>Skuteczność</span>
                    <span className="text-[var(--accent)]">{winRate}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${winRate}%` }} />
                  </div>
                </div>
              </div>

              {!signedIn && onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 text-[11px] font-medium text-zinc-300 transition hover:border-[var(--accent)]/60 hover:text-[var(--accent)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Zaloguj się w profilu, aby synchronizować wyniki online
                </button>
              )}

              {history.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  Brak zamkniętych spraw. Rozpocznij pierwsze śledztwo solo.
                </p>
              ) : (
                history.map((h) => (
                  <div key={h.id} className="rounded-lg border border-zinc-800 bg-[#0b0b0f] p-3 text-xs">
                    <div className="flex items-start justify-between gap-2 font-semibold text-zinc-100">
                      <span>{h.title}</span>
                      <span className="shrink-0 font-mono-dossier text-[var(--accent)]">{h.score} pkt</span>
                    </div>
                    <div className="mt-1 font-mono-dossier text-[10px] text-zinc-400">
                      <span className={h.won ? 'text-emerald-400' : 'text-red-400'}>
                        {h.won ? 'ROZWIĄZANA' : 'PORAŻKA'}
                      </span>
                      {' · '}
                      {h.rankTitle} · {h.culpritName}
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'party' &&
            (passPlayHistory.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                Brak zapisanych rozgrywek Pass &amp; Play. Zagraj partię dla 2–8 osób i zaloguj się, aby zachować ją w historii.
              </p>
            ) : (
              passPlayHistory.map((item) => (
                <div key={item.id} className="rounded-lg border border-zinc-800 bg-[#0b0b0f] p-3 text-xs">
                  <div className="flex items-start justify-between gap-2 font-semibold text-zinc-100">
                    <span>{item.title}</span>
                    <span className="shrink-0 font-mono-dossier text-[10px] text-zinc-400">
                      {item.playerCount} os.
                    </span>
                  </div>
                  <div className="mt-1 font-mono-dossier text-[10px] text-zinc-400">
                    <span className={item.won ? 'text-emerald-400' : 'text-red-400'}>
                      {item.won ? 'WYGRANA' : 'PORAŻKA'}
                    </span>
                    {' · '}
                    {item.modeVariant === 'coop_npc' ? 'Wspólne śledztwo' : 'Sabotażysta'} · {item.culpritName}
                  </div>
                </div>
              ))
            ))}

          {tab === 'ranking' &&
            (leaderboard.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                Ranking czeka na pierwszych zalogowanych śledczych.
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((row, index) => (
                  <div
                    key={`${row.displayName}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#0b0b0f] px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono-dossier text-[11px] font-bold ${
                          index === 0
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'bg-zinc-900 text-zinc-400'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-zinc-100">{row.displayName}</div>
                        <div className="font-mono-dossier text-[10px] text-zinc-500">
                          {row.won}/{row.played} wygranych
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono-dossier text-xs font-bold text-[var(--accent)]">
                      {row.bestScore} pkt
                    </span>
                  </div>
                ))}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
