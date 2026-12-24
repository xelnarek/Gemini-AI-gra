'use client';

import { useState } from 'react';
import { GitBranch, Trash2 } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import {
  addEvidenceLink,
  HYPOTHESIS_OPTIONS,
  removeEvidenceLink,
  type EvidenceLink,
  type HypothesisLabel,
} from '@/src/lib/solo-new-mechanics';
import type { EvidenceCard, NpcSuspect } from '@/src/types/game';

interface SoloRedThreadsPanelProps {
  evidence: EvidenceCard[];
  suspects: NpcSuspect[];
  links: EvidenceLink[];
  sfxEnabled: boolean;
  onChange: (next: EvidenceLink[]) => void;
}

export function SoloRedThreadsPanel({
  evidence,
  suspects,
  links,
  sfxEnabled,
  onChange,
}: SoloRedThreadsPanelProps) {
  const [selectedEvId, setSelectedEvId] = useState(evidence[0]?.id ?? '');
  const [selectedSuspectId, setSelectedSuspectId] = useState(suspects[0]?.id ?? '');
  const [label, setLabel] = useState<HypothesisLabel>('Kłamie o godzinie');

  const handleConnect = () => {
    if (!selectedEvId || !selectedSuspectId) return;
    audioEngine.playSfx('threadPull', sfxEnabled);
    audioEngine.vibrate(20);
    onChange(addEvidenceLink(links, selectedEvId, selectedSuspectId, label));
  };

  const evIndexMap = new Map(evidence.map((e, i) => [e.id, i]));
  const susIndexMap = new Map(suspects.map((s, i) => [s.id, i]));
  const rowCount = Math.max(evidence.length, suspects.length, 2);
  const svgHeight = Math.max(156, rowCount * 42);

  return (
    <section
      aria-label="Czerwone nici powiązań"
      className="space-y-3 rounded-xl border border-zinc-800 bg-[var(--surface)]/95 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-red-500" aria-hidden="true" />
          <h3 className="font-display text-base font-bold uppercase tracking-wider text-zinc-100">
            Czerwone nici powiązań
          </h3>
        </div>
        <span className="font-mono-dossier text-[11px] tabular-nums text-zinc-400">
          {links.length}/8 połączeń
        </span>
      </div>

      <p className="text-xs leading-relaxed text-zinc-400">
        Połącz dowód z podejrzanym i przypisz hipotezę. Celne nici dają premię punktową w finale.
      </p>

      {/* Interactive Connector Controls */}
      <div className="grid gap-2 sm:grid-cols-4">
        <select
          aria-label="Wybierz dowód"
          value={selectedEvId}
          onChange={(e) => setSelectedEvId(e.target.value)}
          className="min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none"
        >
          {evidence.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Wybierz podejrzanego"
          value={selectedSuspectId}
          onChange={(e) => setSelectedSuspectId(e.target.value)}
          className="min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none"
        >
          {suspects.map((sus) => (
            <option key={sus.id} value={sus.id}>
              {sus.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Wybierz hipotezę"
          value={label}
          onChange={(e) => setLabel(e.target.value as HypothesisLabel)}
          className="min-h-[42px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-red-500 focus:outline-none"
        >
          {HYPOTHESIS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleConnect}
          className="min-h-[42px] rounded-lg bg-red-700 px-3 font-display text-sm font-bold uppercase tracking-wider text-zinc-100 transition hover:bg-red-600"
        >
          Napnij nić
        </button>
      </div>

      {/* Live Visual Red-String Graph */}
      <div className="relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950 p-3">
        <svg
          aria-hidden="true"
          viewBox={`0 0 600 ${svgHeight}`}
          className="pointer-events-none h-[156px] w-full sm:h-[180px]"
          preserveAspectRatio="none"
        >
          {evidence.map((ev, idx) => {
            const y = 26 + idx * 38;
            return (
              <g key={ev.id}>
                <circle cx="24" cy={y} r="5" fill="#d97706" />
                <text x="38" y={y + 4} fill="#d4d4d8" fontSize="12" fontFamily="monospace">
                  {ev.title.slice(0, 22)}
                </text>
              </g>
            );
          })}

          {suspects.map((sus, idx) => {
            const y = 26 + idx * 38;
            return (
              <g key={sus.id}>
                <circle cx="576" cy={y} r="5" fill="#ef4444" />
                <text
                  x="562"
                  y={y + 4}
                  fill="#e4e4e7"
                  fontSize="12"
                  textAnchor="end"
                  fontFamily="monospace"
                >
                  {sus.name.slice(0, 20)}
                </text>
              </g>
            );
          })}

          {links.map((link) => {
            const eIdx = evIndexMap.get(link.evidenceId) ?? 0;
            const sIdx = susIndexMap.get(link.suspectId) ?? 0;
            const y1 = 26 + eIdx * 38;
            const y2 = 26 + sIdx * 38;
            const midY = (y1 + y2) * 0.5 + 14;
            return (
              <path
                key={link.id}
                d={`M 24 ${y1} Q 300 ${midY} 576 ${y2}`}
                fill="none"
                stroke="#ef4444"
                strokeWidth="2.2"
                strokeOpacity="0.88"
              />
            );
          })}
        </svg>
      </div>

      {links.length > 0 && (
        <ul className="space-y-1.5">
          {links.map((link) => {
            const evTitle = evidence.find((e) => e.id === link.evidenceId)?.title ?? link.evidenceId;
            const susName = suspects.find((s) => s.id === link.suspectId)?.name ?? link.suspectId;
            return (
              <li
                key={link.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
              >
                <span className="min-w-0 truncate text-zinc-200">
                  <span className="font-semibold text-[var(--accent)]">{evTitle}</span>
                  <span className="mx-1.5 text-red-500">→</span>
                  <span className="font-semibold text-zinc-100">{susName}</span>
                  <span className="mx-1.5 text-zinc-600">·</span>
                  <span className="text-zinc-400">{link.label}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Usuń nić ${evTitle} - ${susName}`}
                  onClick={() => onChange(removeEvidenceLink(links, link.id))}
                  className="shrink-0 p-1 text-zinc-500 transition hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
