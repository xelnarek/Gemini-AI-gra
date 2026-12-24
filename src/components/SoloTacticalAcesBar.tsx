'use client';

import { Radar, Shield, Sparkles } from 'lucide-react';
import { TACTICAL_ACES, type TacticalAceId } from '@/src/lib/solo-new-mechanics';

interface SoloTacticalAcesBarProps {
  usedAces: TacticalAceId[];
  busy: boolean;
  feedback?: string;
  onPlayAce: (aceId: TacticalAceId) => void;
}

function AceIcon({ id }: { id: TacticalAceId }) {
  if (id === 'blef_dowod') return <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />;
  if (id === 'skan') return <Radar className="h-4 w-4 shrink-0" aria-hidden="true" />;
  return <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

export function SoloTacticalAcesBar({
  usedAces,
  busy,
  feedback,
  onPlayAce,
}: SoloTacticalAcesBarProps) {
  return (
    <section
      aria-label="Karty zdolności i blefu"
      className="space-y-2 rounded-xl border border-zinc-800 bg-[var(--surface)]/95 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
          Asy w rękawie ({TACTICAL_ACES.length - usedAces.length}/{TACTICAL_ACES.length})
        </span>
        <span className="font-mono-dossier text-[10px] text-zinc-500">
          Jednorazowe zagrywki na całą sprawę
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {TACTICAL_ACES.map((ace) => {
          const used = usedAces.includes(ace.id);
          return (
            <button
              key={ace.id}
              type="button"
              disabled={used || busy}
              onClick={() => onPlayAce(ace.id)}
              className={`flex min-h-[78px] flex-col items-start justify-between rounded-lg border p-2.5 text-left transition ${
                used
                  ? 'border-zinc-900 bg-zinc-950/60 text-zinc-500 opacity-55'
                  : 'border-zinc-700 bg-zinc-950 text-zinc-100 hover:border-[var(--accent)] hover:bg-zinc-900'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1.5">
                <span className={`inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wide ${used ? 'text-zinc-500' : 'text-[var(--accent)]'}`}>
                  <AceIcon id={ace.id} />
                  {ace.title}
                </span>
                <span className="font-mono-dossier text-[9px] uppercase text-zinc-500">
                  {used ? 'Użyto' : 'Zagraj'}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-zinc-400">{ace.effect}</p>
              <span className="mt-1 font-mono-dossier text-[10px] text-zinc-500">{ace.cost}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <p className="rounded-lg border border-amber-700/60 bg-amber-950/25 px-3 py-2 text-xs leading-relaxed text-amber-100">
          {feedback}
        </p>
      )}
    </section>
  );
}
