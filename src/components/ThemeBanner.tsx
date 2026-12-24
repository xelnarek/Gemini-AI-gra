'use client';

import { getThemeMeta } from '@/src/lib/constants';
import type { ThemeSlug } from '@/src/types/game';

interface ThemeBannerProps {
  theme: ThemeSlug;
  compact?: boolean;
  hideLabel?: boolean;
  className?: string;
}

function ThemeSceneSvg({ theme, accent }: { theme: ThemeSlug; accent: string }) {
  switch (theme) {
    case 'prl':
      return (
        <>
          <rect x="28" y="54" width="52" height="106" fill="#0d0b09" stroke={accent} strokeOpacity="0.3" />
          <rect x="88" y="34" width="68" height="126" fill="#120f0b" stroke={accent} strokeOpacity="0.35" />
          <rect x="166" y="66" width="58" height="94" fill="#0d0b09" stroke={accent} strokeOpacity="0.25" />
          <rect x="234" y="42" width="76" height="118" fill="#14100b" stroke={accent} strokeOpacity="0.3" />
          <rect x="320" y="72" width="56" height="88" fill="#0d0b09" stroke={accent} strokeOpacity="0.25" />
          {/* Lit apartment windows */}
          <rect x="102" y="50" width="8" height="10" fill={accent} fillOpacity="0.55" />
          <rect x="132" y="72" width="8" height="10" fill={accent} fillOpacity="0.35" />
          <rect x="252" y="62" width="10" height="10" fill={accent} fillOpacity="0.5" />
          <rect x="280" y="90" width="10" height="10" fill={accent} fillOpacity="0.3" />
          {/* Streetlamp cone */}
          <line x1="210" y1="160" x2="210" y2="60" stroke={accent} strokeWidth="2.5" strokeOpacity="0.7" />
          <polygon points="210,60 155,160 265,160" fill={accent} fillOpacity="0.1" />
          <circle cx="210" cy="58" r="5" fill={accent} />
        </>
      );
    case 'wesele':
      return (
        <>
          <path d="M0 40 Q100 95 200 40 T400 40" fill="none" stroke={accent} strokeWidth="1.5" strokeOpacity="0.55" />
          {[50, 100, 150, 250, 300, 350].map((cx) => (
            <circle key={cx} cx={cx} cy={cx % 100 === 0 ? 64 : 56} r="4" fill={accent} fillOpacity="0.75" />
          ))}
          <path d="M165 110 L185 82 L205 110 M185 110 V142 M173 142 H197" fill="none" stroke={accent} strokeWidth="2.2" />
          <path d="M210 112 L230 84 L250 112 M230 112 V142 M218 142 H242" fill="none" stroke="#dc2626" strokeWidth="2.2" />
        </>
      );
    case 'biuro':
      return (
        <>
          {[60, 120, 180, 240, 300, 340].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={130 - (i % 3 + 1) * 26}
              width="28"
              height={(i % 3 + 1) * 26}
              fill={accent}
              fillOpacity={0.14 + i * 0.04}
              stroke={accent}
              strokeOpacity="0.45"
            />
          ))}
          <polyline points="40,120 110,92 180,104 250,58 340,36" fill="none" stroke={accent} strokeWidth="2.5" />
          <circle cx="250" cy="58" r="5" fill="#dc2626" />
        </>
      );
    case 'scifi':
      return (
        <>
          <circle cx="280" cy="76" r="52" fill="none" stroke={accent} strokeWidth="1.5" strokeOpacity="0.45" />
          <circle cx="280" cy="76" r="32" fill="none" stroke={accent} strokeWidth="1.2" strokeDasharray="6 4" strokeOpacity="0.7" />
          <line x1="20" y1="88" x2="210" y2="88" stroke={accent} strokeWidth="1.5" strokeOpacity="0.4" />
          <circle cx="280" cy="76" r="6" fill="#dc2626" />
        </>
      );
    default:
      return (
        <>
          <path d="M-10 135 L90 78 L185 112 L290 48 L410 98 L410 160 L-10 160 Z" fill="#09090b" fillOpacity="0.55" />
          <circle cx="305" cy="52" r="24" fill="none" stroke={accent} strokeWidth="2" strokeOpacity="0.55" />
          <circle cx="305" cy="52" r="8" fill={accent} fillOpacity="0.45" />
          <line x1="32" y1="34" x2="170" y2="34" stroke={accent} strokeWidth="1.5" strokeOpacity="0.35" />
          <line x1="32" y1="48" x2="128" y2="48" stroke={accent} strokeWidth="1" strokeOpacity="0.25" />
        </>
      );
  }
}

export function ThemeBanner({ theme, compact = false, className = '' }: ThemeBannerProps) {
  const meta = getThemeMeta(theme);

  return (
    <div
      className={`relative overflow-hidden border border-[var(--border)] bg-[var(--grad-a)] ${
        compact ? 'h-20' : 'h-32 sm:h-40'
      } ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 75% 30%, ${meta.accentHex}2a 0%, transparent 55%), linear-gradient(135deg, ${meta.bgHex} 0%, #09090b 75%)`,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 160"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <pattern id={`pat-${theme}`} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke={meta.accentHex} strokeWidth="0.5" strokeOpacity="0.18" />
          </pattern>
        </defs>
        <rect width="400" height="160" fill={`url(#pat-${theme})`} />
        <ThemeSceneSvg theme={theme} accent={meta.accentHex} />
      </svg>

      <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#09090b]/90 via-[#09090b]/25 to-transparent" />

      {!compact && (
        <div className="relative z-20 flex h-full items-end justify-between p-3.5">
          <div>
            <div className="font-mono-dossier text-[10px] uppercase tracking-[0.18em] text-[var(--accent)]">
              {meta.stampDefault}
            </div>
            <div className="font-display text-xl font-bold tracking-wide text-[var(--ink)]">
              {meta.label}
            </div>
          </div>
          <span className="font-mono-dossier text-[11px] text-[var(--ink-muted)]">
            {meta.slug.toUpperCase()}
          </span>
        </div>
      )}
    </div>
  );
}
