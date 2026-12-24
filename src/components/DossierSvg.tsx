'use client';

interface StampBadgeProps {
  label: string;
  tone?: 'crimson' | 'accent' | 'muted';
  animate?: boolean;
  className?: string;
}

export function StampBadge({ label, tone = 'crimson', animate = false, className = '' }: StampBadgeProps) {
  const color =
    tone === 'accent'
      ? 'var(--accent)'
      : tone === 'muted'
      ? 'var(--ink-muted)'
      : '#dc2626';

  return (
    <span
      className={`inline-flex items-center justify-center border-2 px-2.5 py-0.5 font-mono-dossier text-[11px] font-bold tracking-[0.14em] uppercase ${
        animate ? 'stamp-animate' : '-rotate-3'
      } ${className}`}
      style={{
        borderColor: color,
        color,
        backgroundColor: 'rgba(9, 9, 11, 0.72)',
      }}
    >
      {label}
    </span>
  );
}

export function WaxSealBadge({
  label = 'TAJNE',
  size = 'md',
  className = '',
}: {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dim = size === 'sm' ? 44 : size === 'lg' ? 68 : 54;
  return (
    <div
      className={`relative inline-flex items-center justify-center select-none filter drop-shadow-[0_6px_14px_rgba(185,28,28,0.6)] ${className}`}
      style={{ width: dim, height: dim }}
      aria-label={`Pieczęć lakowa: ${label}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <circle cx="50" cy="50" r="48" fill="#581010" />
        <path
          d="M 50,4 C 62,4 72,11 81,18 C 89,26 96,37 96,50 C 96,63 89,74 81,82 C 72,89 62,96 50,96 C 38,96 28,89 19,82 C 11,74 4,63 4,50 C 4,37 11,26 19,18 C 28,11 38,4 50,4 Z"
          fill="#991b1b"
        />
        <circle cx="50" cy="50" r="38" fill="#b91c1c" stroke="#f87171" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="50" cy="50" r="32" fill="#7f1d1d" stroke="#ef4444" strokeWidth="1" />
        <text
          x="50"
          y="46"
          textAnchor="middle"
          fill="#fef2f2"
          fontFamily="var(--font-oswald), Oswald, sans-serif"
          fontWeight="700"
          fontSize="13"
          letterSpacing="1.5"
        >
          LOBO
        </text>
        <text
          x="50"
          y="62"
          textAnchor="middle"
          fill="#fca5a5"
          fontFamily="var(--font-jetbrains-mono), monospace"
          fontWeight="700"
          fontSize="8"
          letterSpacing="1"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

