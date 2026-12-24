'use client';

import { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine, type SpeechPlaybackState } from '@/src/lib/audio';

interface TeleprompterProps {
  headline?: string;
  text: string;
  subtitlesOnly: boolean;
  sfxEnabled: boolean;
  allowFullscreen?: boolean;
  onReplay?: () => void;
  autoplayBlocked?: boolean;
}

export function Teleprompter({
  headline,
  text,
  subtitlesOnly,
  sfxEnabled,
  allowFullscreen = false,
  onReplay,
  autoplayBlocked = false,
}: TeleprompterProps) {
  const [state, setState] = useState({ text: '', count: 0 });
  const [tvMode, setTvMode] = useState(false);
  const [speechState, setSpeechState] = useState<SpeechPlaybackState>(() =>
    audioEngine.getSpeechState()
  );

  useEffect(() => {
    return audioEngine.subscribeSpeechState(setSpeechState);
  }, []);

  useEffect(() => {
    if (!text) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      queueMicrotask(() => setState({ text, count: text.length }));
      return;
    }
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 2;
      setState({ text, count: Math.min(text.length, idx) });
      if (idx < text.length && idx % 6 === 0 && sfxEnabled) {
        audioEngine.playSfx('typewriter', sfxEnabled);
      }
      if (idx >= text.length) {
        window.clearInterval(timer);
      }
    }, 26);
    return () => window.clearInterval(timer);
  }, [text, sfxEnabled]);

  const shownCount = state.text === text ? state.count : 0;

  const bars = [0.35, 0.72, 0.5, 0.9, 0.42, 0.68, 0.3];
  const isPlaying = speechState.status === 'playing' || speechState.status === 'loading';
  const isPaused = speechState.status === 'paused';
  const speakingNow = isPlaying || shownCount < text.length;

  const engineLabel =
    speechState.status === 'loading'
      ? 'Ładuję lektora…'
      : speechState.status === 'paused'
        ? 'Wstrzymano'
        : speechState.engine === 'gemini'
          ? 'Lektor AI'
          : speechState.engine === 'browser'
            ? 'Urządzenie'
            : subtitlesOnly
              ? 'Tylko napisy'
              : 'Gotowy';

  const handlePlayPause = () => {
    if (isPlaying) {
      audioEngine.pauseSpeech();
    } else if (isPaused) {
      audioEngine.resumeSpeech();
    } else {
      onReplay?.();
    }
  };

  const content = (
    <div
      className={`border border-[var(--border-strong)] bg-[var(--surface)] ${
        tvMode ? 'flex min-h-dvh flex-col justify-center p-8 sm:p-16' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
            {bars.map((h, i) => (
              <span
                key={i}
                className="w-1 bg-[var(--accent)] transition-all duration-150"
                style={{
                  height: speakingNow ? `${Math.round(h * 100)}%` : '22%',
                  opacity: speakingNow ? 0.95 : 0.4,
                }}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-dossier text-xs uppercase tracking-wider text-[var(--accent)]">
              {headline || 'Głos Mistrza Gry'}
            </span>
            <span className="font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-400">
              · {engineLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onReplay && !subtitlesOnly && (
            <>
              <button
                type="button"
                onClick={handlePlayPause}
                aria-label={
                  isPlaying
                    ? 'Wstrzymaj lektora'
                    : isPaused
                      ? 'Wznów lektora'
                      : 'Odtwórz lektora'
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--accent)]"
              >
                {autoplayBlocked ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#ef4444]" />
                ) : isPlaying ? (
                  <Pause className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span>
                  {autoplayBlocked
                    ? 'Odtwórz'
                    : isPlaying
                      ? 'Pauza'
                      : isPaused
                        ? 'Wznów'
                        : 'Czytaj'}
                </span>
              </button>
              <button
                type="button"
                onClick={onReplay}
                aria-label="Odtwórz od początku"
                title="Odtwórz od początku"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] text-zinc-300 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {allowFullscreen && (
            <button
              type="button"
              onClick={() => setTvMode((v) => !v)}
              aria-label={tvMode ? 'Zamknij tryb TV' : 'Tryb TV pełny ekran'}
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink)] hover:border-[var(--accent)]"
            >
              {tvMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {!subtitlesOnly && (
        <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-zinc-900" aria-hidden="true">
          <div
            className="h-full bg-[var(--accent)] transition-[width] duration-200"
            style={{
              width: `${
                speechState.status === 'loading'
                  ? 18
                  : speechState.progressPct > 0
                    ? speechState.progressPct
                    : 0
              }%`,
            }}
          />
        </div>
      )}

      <p
        className={`leading-relaxed text-[var(--ink)] ${
          tvMode ? 'font-display text-3xl sm:text-5xl' : 'text-base sm:text-lg'
        }`}
      >
        {text.slice(0, shownCount)}
        {speakingNow && <span className="ml-0.5 inline-block h-4 w-1.5 bg-[var(--accent)] align-middle" />}
      </p>

      {autoplayBlocked && !subtitlesOnly && (
        <button
          type="button"
          onClick={onReplay}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)]"
        >
          <Volume2 className="h-4 w-4" />
          Odtwórz lektora (autoplay zablokowany)
        </button>
      )}
    </div>
  );

  if (tvMode) {
    return <div className="fixed inset-0 z-50 bg-[#09090b]">{content}</div>;
  }
  return content;
}
