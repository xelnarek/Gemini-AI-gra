'use client';

import { AnimatePresence, motion } from 'motion/react';
import type { StingerLabel } from '@/src/types/game';

interface StingerOverlayProps {
  label: StingerLabel | string | null;
  subtext?: string;
  onDismiss?: () => void;
}

const COLOR_MAP: Record<string, string> = {
  ZDRADA: 'border-red-500 text-red-400 shadow-[0_0_54px_rgba(239,68,68,0.45)]',
  'KŁAMSTWO!': 'border-[var(--accent)] text-[var(--accent)] shadow-[0_0_50px_var(--rim-glow)]',
  SPALONE: 'border-orange-500 text-orange-400 shadow-[0_0_50px_rgba(249,115,22,0.45)]',
  AMBUSH: 'border-red-600 text-red-500 shadow-[0_0_54px_rgba(220,38,38,0.5)]',
  EGZEKUCJA: 'border-red-500 text-red-400 shadow-[0_0_60px_rgba(220,38,38,0.55)]',
  WERDYKT: 'border-[var(--accent)] text-[var(--accent)] shadow-[0_0_54px_var(--rim-glow)]',
  'BLEF!': 'border-red-500 text-red-300 shadow-[0_0_52px_rgba(239,68,68,0.42)]',
  'RYZYKO!': 'border-red-500 text-red-400 shadow-[0_0_56px_rgba(220,38,38,0.5)]',
  'ZIMNY POT': 'border-sky-400 text-sky-300 shadow-[0_0_48px_rgba(56,189,248,0.42)]',
  PRZECIEK: 'border-[var(--accent)] text-[var(--accent)] shadow-[0_0_48px_var(--rim-glow)]',
  'PIECZĘĆ': 'border-emerald-400 text-emerald-300 shadow-[0_0_48px_rgba(16,185,129,0.4)]',
  'KARA!': 'border-red-600 text-red-400 shadow-[0_0_56px_rgba(220,38,38,0.55)]',
  'KONTRA!': 'border-emerald-400 text-emerald-300 shadow-[0_0_48px_rgba(16,185,129,0.42)]',
};

export function StingerOverlay({ label, subtext, onDismiss }: StingerOverlayProps) {
  const tone = (label && COLOR_MAP[label]) || COLOR_MAP.AMBUSH;

  return (
    <AnimatePresence>
      {label && (
        <motion.div
          key={`${label}-${subtext ?? ''}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onDismiss}
          className="stinger-overlay fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/84 p-4"
        >
          <motion.span
            aria-hidden="true"
            initial={{ scale: 0.55, opacity: 0.65 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-[var(--accent)]/60"
          />

          <motion.div
            initial={{ scale: 2.25, rotate: -14, opacity: 0 }}
            animate={{ scale: 1, rotate: -5.5, opacity: 1 }}
            exit={{ scale: 0.88, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 460, damping: 24 }}
            className={`relative max-w-sm border-4 bg-zinc-950/96 px-7 py-5 text-center ${tone}`}
          >
            <div className="pointer-events-none absolute inset-1.5 border border-current opacity-30" aria-hidden="true" />
            <div className="relative font-display text-4xl font-black uppercase tracking-[0.16em] sm:text-5xl">
              {label}
            </div>
            {subtext && (
              <p className="relative mt-2 font-mono-dossier text-xs uppercase tracking-wider text-zinc-200">
                {subtext}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
