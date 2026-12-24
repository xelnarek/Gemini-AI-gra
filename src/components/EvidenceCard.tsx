'use client';

import type { ReactNode } from 'react';
import type { EvidenceCard as EvidenceCardType, EvidenceCategory } from '@/src/types/game';

interface EvidenceCardProps {
  card: EvidenceCardType;
  burned?: boolean;
  selected?: boolean;
  pinned?: boolean;
  revealed?: boolean;
  badgeIndex?: string;
  onSelect?: () => void;
  revealLabel?: string;
  actionsSlot?: ReactNode;
  compact?: boolean;
}

function EvidenceSketch({ category, burned }: { category: EvidenceCategory; burned?: boolean }) {
  const stroke = burned ? '#71717a' : 'var(--accent)';
  const fill = burned ? '#27272a' : 'color-mix(in srgb, var(--surface-2) 85%, var(--accent) 15%)';

  return (
    <svg viewBox="0 0 64 48" className="h-10 w-14 shrink-0" aria-hidden="true">
      <rect width="64" height="48" rx="4" fill="#0e0e11" stroke={stroke} strokeOpacity="0.4" />
      {category === 'klucz' && (
        <g stroke={stroke} strokeWidth="2.5" fill="none">
          <circle cx="20" cy="24" r="8" fill={fill} />
          <line x1="28" y1="24" x2="50" y2="24" />
          <line x1="42" y1="24" x2="42" y2="32" />
          <line x1="48" y1="24" x2="48" y2="30" />
        </g>
      )}
      {category === 'koperta' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <rect x="12" y="13" width="40" height="24" rx="2" />
          <path d="M12,13 L32,27 L52,13" fill="none" />
        </g>
      )}
      {category === 'telefon' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <rect x="22" y="7" width="20" height="34" rx="3" />
          <line x1="26" y1="12" x2="38" y2="12" strokeOpacity="0.5" />
          <circle cx="32" cy="36" r="1.8" fill={stroke} />
        </g>
      )}
      {category === 'butelka' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <rect x="27" y="7" width="10" height="8" rx="1" />
          <path d="M27,15 L21,23 L21,39 L43,39 L43,23 L37,15 Z" />
          <line x1="24" y1="28" x2="40" y2="28" strokeOpacity="0.5" />
        </g>
      )}
      {category === 'paragon' && (
        <g stroke={stroke} strokeWidth="1.8" fill={fill}>
          <path d="M20,8 L44,8 L44,40 L40,37 L36,40 L32,37 L28,40 L24,37 L20,40 Z" />
          <line x1="25" y1="16" x2="39" y2="16" />
          <line x1="25" y1="23" x2="36" y2="23" />
          <line x1="25" y1="30" x2="39" y2="30" />
        </g>
      )}
      {category === 'noz' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <path d="M14,34 L34,14 Q44,10 50,14 L30,34 Z" />
          <line x1="12" y1="38" x2="20" y2="30" strokeWidth="4" />
        </g>
      )}
      {category === 'dysk' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <rect x="14" y="13" width="36" height="22" rx="3" />
          <rect x="20" y="19" width="10" height="10" fill={stroke} fillOpacity="0.35" />
          <circle cx="42" cy="24" r="3" fill={stroke} />
        </g>
      )}
      {category === 'notatka' && (
        <g stroke={stroke} strokeWidth="1.8" fill={fill}>
          <rect x="17" y="9" width="30" height="30" rx="2" />
          <line x1="22" y1="17" x2="42" y2="17" />
          <line x1="22" y1="24" x2="39" y2="24" />
          <line x1="22" y1="31" x2="35" y2="31" />
        </g>
      )}
      {category === 'zdjecie' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <rect x="14" y="9" width="36" height="30" rx="2" />
          <circle cx="25" cy="19" r="3" fill={stroke} />
          <path d="M18,34 L28,24 L36,31 L42,26 L46,34 Z" fill={stroke} fillOpacity="0.35" />
        </g>
      )}
      {category === 'badge' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <path d="M32,8 L46,14 L44,29 L32,40 L20,29 L18,14 Z" />
          <circle cx="32" cy="23" r="4" fill={stroke} fillOpacity="0.45" />
        </g>
      )}
      {category === 'ticket' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <path d="M10,16 L54,16 L54,21 A3,3 0 0 0 54,27 L54,32 L10,32 L10,27 A3,3 0 0 0 10,21 Z" />
          <line x1="24" y1="18" x2="24" y2="30" strokeDasharray="2 2" />
        </g>
      )}
      {category === 'flask' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <path d="M26,9 L38,9 L38,17 L46,36 Q46,40 42,40 L22,40 Q18,40 18,36 L26,17 Z" />
          <line x1="23" y1="30" x2="41" y2="30" stroke={stroke} strokeWidth="2.5" />
        </g>
      )}
      {(category === 'raport') && (
        <g stroke={stroke} strokeWidth="1.8" fill={fill}>
          <rect x="17" y="7" width="30" height="34" rx="2" />
          <path d="M23,15 H41 M23,22 H41 M23,29 H37" fill="none" />
          <path d="M23,35 H32" fill="none" strokeWidth="2.4" />
        </g>
      )}
      {category === 'przedmiot' && (
        <g stroke={stroke} strokeWidth="2" fill={fill}>
          <path d="M14,18 L32,9 L50,18 L32,28 Z" />
          <path d="M14,18 V34 L32,42 L50,34 V18" />
          <path d="M32,28 V42 M23,14 L41,23" fill="none" />
        </g>
      )}
    </svg>
  );
}

export function EvidenceCard({
  card,
  burned = false,
  selected = false,
  pinned = false,
  revealed = true,
  badgeIndex,
  onSelect,
  revealLabel = 'Użyj lupy',
  actionsSlot,
  compact = false,
}: EvidenceCardProps) {
  const isBurned = burned || Boolean(card.burned);
  const tilt = pinned
    ? 'rotate-0'
    : card.id.charCodeAt(card.id.length - 1) % 2 === 0
      ? '-rotate-[0.55deg]'
      : 'rotate-[0.55deg]';

  return (
    <article
      className={`evidence-document group relative w-full rounded-xl border p-3.5 text-left transition-[transform,border-color,box-shadow] duration-150 ${tilt} ${
        isBurned
          ? 'border-zinc-800 bg-zinc-950/90 opacity-65'
          : pinned
            ? 'border-[var(--accent)]/80 bg-zinc-900/95 shadow-[0_12px_30px_rgba(0,0,0,0.48),0_0_24px_-12px_var(--rim-glow)]'
            : selected
              ? 'border-[var(--accent)] bg-zinc-900 shadow-[0_0_26px_var(--rim-glow)]'
              : 'border-zinc-800 bg-[var(--surface)]/95 hover:-translate-y-0.5 hover:border-[var(--accent)]/70'
      }`}
    >
      {/* Masking tape or push-pin top detail */}
      {pinned ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--ink)]/50 bg-[var(--accent)] shadow-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-ink)]" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-1/2 h-3.5 w-12 -translate-x-1/2 -rotate-2 border border-white/15 bg-white/10"
        />
      )}

      {/* Burnt corner notch */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-4 w-4 rounded-bl-full bg-zinc-950/90 ring-1 ring-inset ring-red-950/70"
      />

      <div className="mb-2 flex items-center justify-between gap-2 border-b border-zinc-800/80 pb-1.5 font-mono-dossier text-[9px] uppercase tracking-[0.16em] text-zinc-500">
        <span>Materiał dowodowy / {String(card.category).replace(/_/g, ' ')}</span>
        <span className={isBurned ? 'text-red-400' : revealed ? 'text-[var(--accent)]' : 'text-zinc-500'}>
          {isBurned ? 'Zniszczony' : revealed ? 'Odtajniony' : 'Utajniony'}
        </span>
      </div>
      <div className="flex items-start gap-3">
        <EvidenceSketch category={card.category} burned={isBurned} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h4
              className={`truncate font-mono-dossier text-xs font-bold uppercase tracking-wider ${
                isBurned ? 'text-zinc-500 line-through' : 'text-[var(--accent)]'
              }`}
            >
              {badgeIndex ? `${badgeIndex}. ` : ''}
              {card.title}
            </h4>
            {!isBurned && (
              <span className="shrink-0 font-mono-dossier text-[10px] text-zinc-500">
                {revealed ? 'Jawny' : 'Tajny'}
              </span>
            )}
          </div>
          {!compact && (
            <>
              <p className="mt-1 text-xs leading-snug text-zinc-300">{card.description}</p>
              <p className="mt-1.5 font-mono-dossier text-[10px] uppercase tracking-wider text-zinc-500">
                Miejsce: {card.foundAt || 'Brak danych'}
              </p>
            </>
          )}
        </div>
      </div>

      {!revealed && !isBurned && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-12 -rotate-12 border border-[var(--accent)]/60 bg-zinc-950/92 px-2 py-1 font-mono-dossier text-[9px] font-bold tracking-[0.2em] text-[var(--accent)] shadow-lg"
        >
          UTAJNIONE
        </div>
      )}

      {!isBurned && (onSelect || actionsSlot) && (
        <div
          className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-2.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onSelect && !revealed && (
            <button
              type="button"
              onClick={onSelect}
              aria-label={`Odtajnij trop lupą: ${card.title}`}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--accent)]/65 bg-[var(--accent-soft)] px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] transition hover:border-[var(--accent)] hover:brightness-115"
            >
              {revealLabel}
            </button>
          )}
          {actionsSlot}
        </div>
      )}

      {isBurned && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-black/55">
          <span className="-rotate-12 border-2 border-red-600 px-3 py-1 font-display text-lg font-bold tracking-[0.2em] text-red-500">
            SPALONE
          </span>
        </div>
      )}
    </article>
  );
}
