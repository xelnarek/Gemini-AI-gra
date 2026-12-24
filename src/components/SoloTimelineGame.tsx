'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Clock } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { moveTimelineItem } from '@/src/lib/solo-new-mechanics';

interface TimelineCheckResult {
  hits: number;
  total: number;
  bonusPoints: number;
  perfect: boolean;
  verdictNote: string;
  revealedContradiction?: string;
}

interface SoloTimelineGameProps {
  gameId: string;
  solutionBlob: string;
  sfxEnabled: boolean;
  existingResult?: TimelineCheckResult | null;
  onResult: (result: TimelineCheckResult) => void;
}

export function SoloTimelineGame({
  gameId,
  solutionBlob,
  sfxEnabled,
  existingResult = null,
  onResult,
}: SoloTimelineGameProps) {
  const [events, setEvents] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (existingResult) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await fetch('/api/gm/solo-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'timeline_load', gameId, solutionBlob }),
        });
        const data = (await res.json()) as { events?: string[]; error?: string };
        if (!active) return;
        if (!res.ok || !Array.isArray(data.events)) {
          setErrorMsg(data.error || 'Nie udało się wczytać osi czasu.');
          return;
        }
        setEvents(data.events);
      } catch {
        if (active) setErrorMsg('Błąd połączenia podczas ładowania osi czasu.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [gameId, solutionBlob, existingResult]);

  const handleMove = (fromIdx: number, delta: -1 | 1) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= events.length) return;
    audioEngine.playSfx('click', sfxEnabled);
    setEvents((prev) => moveTimelineItem(prev, fromIdx, toIdx));
  };

  const handleCheck = async () => {
    if (checking || events.length < 2) return;
    setChecking(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/gm/solo-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'timeline_check',
          gameId,
          solutionBlob,
          submitted: events,
        }),
      });
      const data = (await res.json()) as TimelineCheckResult & { error?: string };
      if (!res.ok || typeof data.hits !== 'number') {
        setErrorMsg(data.error || 'Nie udało się sprawdzić chronologii.');
        return;
      }
      audioEngine.playSfx(data.perfect ? 'stampSlam' : 'threadPull', sfxEnabled);
      onResult(data);
    } catch {
      setErrorMsg('Błąd połączenia podczas weryfikacji.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <section
      aria-label="Rekonstrukcja osi czasu zbrodni"
      className="space-y-3 rounded-xl border border-zinc-800 bg-[var(--surface)]/95 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <h3 className="font-display text-base font-bold uppercase tracking-wider text-zinc-100">
            Rekonstrukcja osi czasu
          </h3>
        </div>
        <span className="font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400">
          Bonus do +85 pkt
        </span>
      </div>

      {existingResult ? (
        <div
          className={`space-y-2 rounded-lg border p-3.5 ${
            existingResult.perfect
              ? 'border-emerald-600/70 bg-emerald-950/25'
              : 'border-amber-700/70 bg-amber-950/20'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-mono-dossier text-xs font-bold">
            <span className={existingResult.perfect ? 'text-emerald-300' : 'text-amber-300'}>
              <Check className="mr-1 inline h-3.5 w-3.5" />
              Chronologia: {existingResult.hits}/{existingResult.total} trafione
            </span>
            <span className="tabular-nums text-[var(--accent)]">
              +{existingResult.bonusPoints} pkt
            </span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-200">{existingResult.verdictNote}</p>
          {existingResult.revealedContradiction && (
            <p className="border-t border-zinc-800 pt-2 text-xs text-amber-200">
              Potwierdzona sprzeczność: {existingResult.revealedContradiction}
            </p>
          )}
        </div>
      ) : loading ? (
        <p className="py-4 text-center font-mono-dossier text-xs text-zinc-400">
          Tasowanie raportów godzinowych…
        </p>
      ) : (
        <>
          <p className="text-xs leading-relaxed text-zinc-400">
            Ułóż zdarzenia od najwcześniejszego do najpóźniejszego. Serwer sprawdzi kolejność bez zdradzania rozwiązania.
          </p>

          <ol className="space-y-2">
            {events.map((evt, idx) => (
              <li
                key={evt}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5"
              >
                <span className="flex min-w-0 items-start gap-2.5 text-xs leading-snug text-zinc-200">
                  <span className="mt-0.5 shrink-0 font-mono-dossier text-[11px] font-bold tabular-nums text-[var(--accent)]">
                    {idx + 1}.
                  </span>
                  <span>{evt}</span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Przesuń w górę: ${evt}`}
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded border border-zinc-700 bg-zinc-900 text-zinc-300 transition hover:border-[var(--accent)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Przesuń w dół: ${evt}`}
                    disabled={idx === events.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded border border-zinc-700 bg-zinc-900 text-zinc-300 transition hover:border-[var(--accent)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ol>

          {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

          <button
            type="button"
            disabled={checking || events.length < 2}
            onClick={() => void handleCheck()}
            className="min-h-[44px] w-full rounded-lg bg-[var(--accent)] font-display text-sm font-bold uppercase tracking-wider text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-45"
          >
            {checking ? 'Sprawdzanie…' : 'Zatwierdź kolejność zdarzeń'}
          </button>
        </>
      )}
    </section>
  );
}
