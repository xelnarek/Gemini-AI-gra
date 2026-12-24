'use client';

import { useState } from 'react';
import { Aperture, ChevronDown } from 'lucide-react';
import { fileOptions, nightFiles } from '@/src/lib/night-files';
import type { GameMode } from '@/src/types/game';

export function NightFile({ mode, gameId }: { mode: GameMode; gameId: string }) {
  const [title, scene, question, answer, , , clue, ending] = nightFiles[mode];
  const [hint, setHint] = useState(false);
  const [choice, setChoice] = useState('');
  const [resolution, setResolution] = useState('');
  const solved = choice === answer;
  return (
    <details className="group rounded-xl border border-teal-300/25 bg-gradient-to-br from-teal-950 via-slate-950 to-zinc-950 text-stone-100">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2">
        <Aperture aria-hidden className="shrink-0 text-teal-300 transition-transform group-open:rotate-45 motion-reduce:transition-none" />
        <span className="flex-1"><span className="block font-mono text-[10px] uppercase tracking-[.2em] text-teal-200">02:17 · {resolution ? 'Akta zamknięte' : 'Wątek poboczny'}</span>
          <strong>{title}</strong></span>
        <ChevronDown aria-hidden className="group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-teal-300/15 p-4 text-sm leading-relaxed">
        <p>{scene}</p>
        <p className="font-semibold text-amber-200">{question}</p>
        {!choice && <div className="grid gap-2 sm:grid-cols-3">
          {fileOptions(mode, gameId).map(item => <button key={item} type="button" className="min-h-12 rounded-lg border border-teal-100/25 bg-white/5 px-3 py-2 hover:bg-teal-700/40" onClick={() => setChoice(item)}>{item}</button>)}
        </div>}
        {!choice && !hint && <button type="button" className="min-h-11 text-teal-200 underline" onClick={()=>setHint(true)}>Poproś o wskazówkę</button>}
        {hint && <p className="border-l-2 border-teal-300 pl-3">{clue}</p>}
        <div aria-live="polite">
          {choice && <>
            <p className="font-bold text-amber-200">{solved ? (hint ? 'Trafny trop ze wsparciem' : 'Trafny trop bez podpowiedzi') : 'Fałszywy trop'} · {choice}</p>
            <p>{solved ? ending : 'Kurier zdążył wyjechać. W aktach zostaje tylko niewyraźny odcisk.'}</p>
            {!solved && <p>Rozwiązanie: {answer}. {clue}</p>}
            {solved && !resolution && <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded-lg bg-teal-200 px-4 font-bold text-slate-950" onClick={()=>setResolution('Gazeta drukuje trop. Do redakcji zgłasza się kolejny świadek, ale fotograf znika z miasta.')}>Przekaż prasie</button>
              <button type="button" className="min-h-11 rounded-lg border border-teal-100/30 px-4" onClick={()=>setResolution('Zostawiasz teczkę w sejfie. Nad ranem pod drzwiami ktoś kładzie kolejną odbitkę. Jesteś na niej.')}>Utajnij</button>
            </div>}
            {resolution && <p className="mt-2 text-teal-200">{resolution}</p>}
          </>}
        </div>
        <p className="text-xs text-stone-400">Osobna zagadka na tym urządzeniu. Nie zmienia wyniku sprawy ani biegu zegara.</p>
      </div>
    </details>
  );
}
