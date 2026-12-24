'use client';

import { useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';

interface AntiPeekEnvelopeProps {
  title: string;
  subtitle?: string;
  holdMode?: boolean; // true for multi (0.35s hold-to-peek), false for solo click toggle
  children: React.ReactNode;
}

const HOLD_MS = 350;

export function AntiPeekEnvelope({
  title,
  subtitle = 'Przytrzymaj odcisk palca (0.35 s), aby podejrzeć akta. Puszczenie natychmiast zasłania.',
  holdMode = true,
  children,
}: AntiPeekEnvelopeProps) {
  const [revealed, setRevealed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sheen, setSheen] = useState({ x: 50, y: 50 });
  const [gyroAllowed, setGyroAllowed] = useState(false);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleDown = () => {
    if (!holdMode) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(1, elapsed / HOLD_MS);
      setProgress(pct);
      if (pct >= 1) {
        setRevealed(true);
        timerRef.current = null;
        return;
      }
      timerRef.current = window.requestAnimationFrame(tick);
    };
    clearTimer();
    timerRef.current = window.requestAnimationFrame(tick);
  };

  const handleUp = () => {
    if (!holdMode) return;
    clearTimer();
    setProgress(0);
    setRevealed(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setSheen({ x, y });
  };

  const enableGyro = async () => {
    if (typeof window === 'undefined') return;
    const dev = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (dev && typeof dev.requestPermission === 'function') {
      try {
        const res = await dev.requestPermission();
        if (res === 'granted') setGyroAllowed(true);
      } catch {
        // Ignore
      }
    } else {
      setGyroAllowed(true);
    }
  };

  useEffect(() => {
    if (!gyroAllowed || typeof window === 'undefined') return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const gx = 50 + Math.max(-45, Math.min(45, (e.gamma ?? 0) * 1.4));
      const gy = 50 + Math.max(-45, Math.min(45, ((e.beta ?? 45) - 45) * 1.4));
      setSheen({ x: gx, y: gy });
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [gyroAllowed]);

  useEffect(() => () => clearTimer(), []);

  const ringCircumference = 2 * Math.PI * 30;
  const ringOffset = ringCircumference * (1 - progress);

  if (!holdMode) {
    return (
      <div className="border border-[var(--border-strong)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold tracking-wide text-[var(--ink)]">{title}</h3>
            <p className="text-xs text-[var(--ink-muted)]">Kliknij, aby otworzyć lub zamknąć tajne akta.</p>
          </div>
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            className="inline-flex min-h-[48px] items-center gap-2 bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] transition hover:bg-[var(--accent-strong)]"
          >
            {revealed ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            {revealed ? 'ZAMKNIJ AKTA' : 'OTWÓRZ AKTA'}
          </button>
        </div>
        {revealed && <div className="mt-4 border-t border-[var(--border)] pt-4">{children}</div>}
      </div>
    );
  }

  return (
    <div
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerLeave={handleUp}
      onPointerCancel={handleUp}
      onPointerMove={handlePointerMove}
      onContextMenu={(e) => e.preventDefault()}
      className="anti-peek-surface relative overflow-hidden border border-[var(--border-strong)] bg-[var(--surface)] p-5 select-none"
      style={{
        backgroundImage: revealed
          ? `radial-gradient(circle at ${sheen.x}% ${sheen.y}%, var(--glow), transparent 58%)`
          : undefined,
      }}
    >
      {revealed ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono-dossier text-xs text-[var(--accent)]">AKTA ODKRYTE</span>
            <span className="font-mono-dossier text-xs text-[var(--ink-muted)]">Puść, aby ukryć</span>
          </div>
          {children}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="36" cy="36" r="30" fill="none" stroke="var(--border-strong)" strokeWidth="4" />
              <circle
                cx="36"
                cy="36"
                r="30"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="4"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            {/* Fingerprint SVG */}
            <svg viewBox="0 0 40 40" className="h-9 w-9 text-[var(--accent)]" aria-hidden="true">
              <path d="M12 20c0-5 3.6-9 8-9s8 4 8 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M15 21c0-3.2 2.2-5.8 5-5.8s5 2.6 5 5.8c0 4-1.2 7.5-3 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M20 19v6c0 3-1 5.5-2.5 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M9.5 18c.8-6.2 5.2-11 10.5-11 5.3 0 9.7 4.8 10.5 11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.65" />
            </svg>
          </div>
          <h3 className="font-display text-xl font-semibold tracking-wide text-[var(--ink)]">{title}</h3>
          <p className="max-w-xs text-xs leading-relaxed text-[var(--ink-muted)]">{subtitle}</p>
          {!gyroAllowed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void enableGyro();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-1 min-h-[40px] border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 font-mono-dossier text-[11px] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              Włącz połysk żyroskopu (iOS)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
