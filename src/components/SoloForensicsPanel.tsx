'use client';

import { useState } from 'react';
import { Microscope, CheckCircle2, XCircle, Sparkles, Award } from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { evaluateForensicChoice, generateForensicSamples } from '@/src/lib/forensics';
import type { ForensicSample, SoloActiveState } from '@/src/types/game';

interface SoloForensicsPanelProps {
  active: SoloActiveState;
  sfxEnabled: boolean;
  onUpdate: (next: SoloActiveState) => void;
}

export function SoloForensicsPanel({ active, sfxEnabled, onUpdate }: SoloForensicsPanelProps) {
  const [selectedSampleId, setSelectedSampleId] = useState<string>('');
  const [feedback, setFeedback] = useState<{ sampleId: string; text: string; isCorrect: boolean } | null>(null);

  // Initialize samples if not present
  const samples =
    active.forensicsSamples && active.forensicsSamples.length > 0
      ? active.forensicsSamples
      : generateForensicSamples(active.caseData.evidence);

  const activeSample = samples.find((s) => s.id === selectedSampleId) ?? samples[0];

  const handleChooseOption = (sample: ForensicSample, optionId: string) => {
    if (sample.resolved) return;
    audioEngine.playSfx('click', sfxEnabled);
    const result = evaluateForensicChoice(sample, optionId);

    const updatedSamples = samples.map((s) => (s.id === sample.id ? result.sample : s));
    const bonus = result.isCorrect ? result.bonusPoints : 0;

    setFeedback({
      sampleId: sample.id,
      text: result.message,
      isCorrect: result.isCorrect,
    });

    onUpdate({
      ...active,
      forensicsSamples: updatedSamples,
      confrontBonus: (active.confrontBonus ?? 0) + bonus,
      actionLog: [
        `Laboratorium: ${sample.title} — ${result.isCorrect ? 'trafiona analiza (+25 pkt)' : 'błędny wniosek'}`,
        ...active.actionLog,
      ].slice(0, 12),
    });
  };

  const resolvedCount = samples.filter((s) => s.resolved).length;
  const correctCount = samples.filter((s) => s.resolved && s.isCorrect).length;

  return (
    <section
      data-testid="solo-forensics-panel"
      className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[#111116] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <Microscope className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-zinc-100">
            Laboratorium Kryminalistyczne
          </h2>
        </div>
        <div className="flex items-center gap-3 font-mono-dossier text-xs">
          <span className="text-zinc-400">
            Zbadano: <strong className="text-zinc-200">{resolvedCount}/{samples.length}</strong>
          </span>
          <span className="flex items-center gap-1 text-[var(--accent)]">
            <Award className="h-3.5 w-3.5" />
            Trafienia: {correctCount} (+{correctCount * 25} pkt)
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {samples.map((sample) => {
          const isSelected = activeSample?.id === sample.id;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setSelectedSampleId(sample.id);
                setFeedback(null);
              }}
              className={`flex flex-col rounded-lg border p-2.5 text-left transition ${
                isSelected
                  ? 'border-[var(--accent)] bg-zinc-900/95 shadow-[0_4px_16px_-4px_rgba(217,119,6,0.25)]'
                  : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono-dossier uppercase text-zinc-400">
                <span>{sample.category}</span>
                {sample.resolved && (
                  sample.isCorrect ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <XCircle className="h-3 w-3 text-red-400" />
                  )
                )}
              </div>
              <div className="mt-1 line-clamp-1 text-xs font-semibold text-zinc-200">
                {sample.title}
              </div>
              <div className="mt-0.5 line-clamp-1 font-mono-dossier text-[10px] text-zinc-400">
                {sample.evidenceTitle}
              </div>
            </button>
          );
        })}
      </div>

      {activeSample && (
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/80 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Próbka: {activeSample.title}
              </div>
              <p className="mt-1 text-xs text-zinc-300">{activeSample.prompt}</p>
            </div>
          </div>

          <div className="mt-3 rounded border border-amber-900/40 bg-amber-950/20 px-3 py-2 text-xs font-mono-dossier text-amber-200/90">
            <span className="font-bold text-amber-300">Ślad optyczny:</span> {activeSample.visualClue}
          </div>

          <div className="mt-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Wskaż poprawny wniosek ekspertyzy:
            </div>
            {activeSample.options.map((opt) => {
              const isChosen = activeSample.chosenOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={activeSample.resolved}
                  onClick={() => handleChooseOption(activeSample, opt.id)}
                  className={`w-full rounded-lg border p-2.5 text-left text-xs transition ${
                    activeSample.resolved
                      ? opt.isMatch
                        ? 'border-emerald-700 bg-emerald-950/30 text-emerald-200'
                        : isChosen
                        ? 'border-red-700 bg-red-950/30 text-red-300'
                        : 'border-zinc-800/50 bg-zinc-900/30 text-zinc-400'
                      : 'border-zinc-800 bg-zinc-900/80 text-zinc-200 hover:border-[var(--accent)]'
                  }`}
                >
                  <div className="font-medium">{opt.label}</div>
                  {activeSample.resolved && (
                    <div className="mt-1 text-[11px] opacity-80">{opt.explanation}</div>
                  )}
                </button>
              );
            })}
          </div>

          {feedback && feedback.sampleId === activeSample.id && (
            <div
              role="alert"
              className={`mt-3 rounded-lg border px-3 py-2 text-xs font-mono-dossier ${
                feedback.isCorrect
                  ? 'border-emerald-700 bg-emerald-950/40 text-emerald-200'
                  : 'border-red-700 bg-red-950/40 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
