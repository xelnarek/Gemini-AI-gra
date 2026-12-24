'use client';

import type { EvidenceCard, EvidenceCategory } from '@/src/types/game';
import { StampBadge } from './DossierSvg';

function CategorySketch({ category }: { category: EvidenceCategory }) {
  const stroke = 'var(--accent)';
  switch (category) {
    case 'klucz':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <circle cx="24" cy="30" r="11" fill="none" stroke={stroke} strokeWidth="2.5" />
          <line x1="35" y1="30" x2="66" y2="30" stroke={stroke} strokeWidth="2.5" />
          <line x1="54" y1="30" x2="54" y2="40" stroke={stroke} strokeWidth="2.5" />
          <line x1="63" y1="30" x2="63" y2="38" stroke={stroke} strokeWidth="2.5" />
        </svg>
      );
    case 'koperta':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <rect x="12" y="14" width="56" height="34" fill="none" stroke={stroke} strokeWidth="2.2" />
          <path d="M12 14 L40 34 L68 14" fill="none" stroke={stroke} strokeWidth="2.2" />
          <circle cx="40" cy="33" r="4" fill="#dc2626" />
        </svg>
      );
    case 'telefon':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <rect x="27" y="8" width="26" height="44" rx="3" fill="none" stroke={stroke} strokeWidth="2.2" />
          <line x1="33" y1="15" x2="47" y2="15" stroke={stroke} strokeWidth="1.5" />
          <circle cx="40" cy="46" r="2" fill={stroke} />
          <path d="M32 24 L46 24 M32 30 L42 30 M32 36 L44 36" stroke="var(--ink-muted)" strokeWidth="1.4" />
        </svg>
      );
    case 'butelka':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <path d="M35 10 H45 V20 L52 30 V50 H28 V30 L35 20 Z" fill="none" stroke={stroke} strokeWidth="2.2" />
          <line x1="29" y1="36" x2="51" y2="36" stroke="#dc2626" strokeWidth="1.8" />
        </svg>
      );
    case 'paragon':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <path d="M24 8 H56 V50 L50 45 L45 50 L40 45 L35 50 L30 45 L24 50 Z" fill="none" stroke={stroke} strokeWidth="2.2" />
          <path d="M30 18 H50 M30 25 H46 M30 32 H48 M30 39 H42" stroke="var(--ink-muted)" strokeWidth="1.5" />
        </svg>
      );
    case 'noz':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <path d="M16 42 L34 26 L64 16 L46 34 L38 30 L22 48 Z" fill="none" stroke={stroke} strokeWidth="2.2" />
        </svg>
      );
    case 'dysk':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <rect x="20" y="18" width="40" height="24" rx="2" fill="none" stroke={stroke} strokeWidth="2.2" />
          <rect x="13" y="23" width="7" height="14" fill="none" stroke={stroke} strokeWidth="2" />
          <circle cx="52" cy="30" r="2.5" fill="#dc2626" />
        </svg>
      );
    case 'zdjecie':
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <rect x="18" y="10" width="44" height="40" fill="none" stroke={stroke} strokeWidth="2.2" />
          <circle cx="32" cy="24" r="4" fill={stroke} />
          <path d="M22 39 L34 28 L44 37 L51 31 L58 39" fill="none" stroke="var(--ink-muted)" strokeWidth="1.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 60" className="h-14 w-20" aria-hidden="true">
          <rect x="20" y="10" width="40" height="40" fill="none" stroke={stroke} strokeWidth="2.2" />
          <path d="M27 21 H53 M27 29 H50 M27 37 H45" stroke="var(--ink-muted)" strokeWidth="1.6" />
        </svg>
      );
  }
}

interface PolaroidCardProps {
  card: EvidenceCard;
  index: number;
  revealed: boolean;
  onReveal?: () => void;
  canReveal?: boolean;
}

export function PolaroidCard({
  card,
  index,
  revealed,
  onReveal,
  canReveal = true,
}: PolaroidCardProps) {
  return (
    <div className="relative border border-[var(--border-strong)] bg-[var(--surface-paper)] p-3.5 shadow-lg">
      {/* SVG tape strip */}
      <svg
        aria-hidden="true"
        viewBox="0 0 64 18"
        className="pointer-events-none absolute -top-2.5 left-1/2 h-4 w-16 -translate-x-1/2 -rotate-2 opacity-75"
      >
        <rect x="0" y="0" width="64" height="18" fill="var(--accent)" fillOpacity="0.28" stroke="var(--accent)" strokeOpacity="0.4" strokeWidth="1" />
      </svg>

      {/* Paperclip */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 36"
        className="pointer-events-none absolute -top-2 right-3 h-7 w-4 text-[var(--ink-muted)] opacity-70"
      >
        <path
          d="M8 28 V10 a5 5 0 0 1 10 0 V26 a7 7 0 0 1 -14 0 V13"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>

      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="font-mono-dossier text-xs text-[var(--ink-muted)]">
          DOWÓD #{String(index + 1).padStart(2, '0')} · {card.category}
        </span>
        {revealed && card.burned && (
          <StampBadge label="SPALONE" tone="crimson" className="scale-90" />
        )}
      </div>

      <div className="flex h-24 items-center justify-center border border-[var(--border)] bg-[#0c0c10]">
        {revealed ? (
          <CategorySketch category={card.category} />
        ) : (
          <span className="font-mono-dossier text-xs tracking-wider text-[var(--ink-muted)]">
            [ZAPECZĘTOWANE]
          </span>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <h4 className="font-display text-lg font-semibold tracking-wide text-[var(--ink)]">
          {revealed ? card.title : `Teczka dowodowa #${index + 1}`}
        </h4>
        {revealed ? (
          <>
            <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{card.description}</p>
            {card.foundAt && (
              <p className="font-mono-dossier text-xs text-[var(--accent)]">
                Miejsce: {card.foundAt}
              </p>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={!canReveal}
            onClick={onReveal}
            className="mt-2 flex min-h-[48px] w-full items-center justify-center border border-[var(--accent)] bg-[var(--surface-2)] px-4 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Użyj lupy — ujawnij dowód
          </button>
        )}
      </div>
    </div>
  );
}
