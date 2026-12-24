'use client';

interface TensionMeterProps {
  value: number;
  label?: string;
}

export function TensionMeter({ value, label = 'NAPIĘCIE' }: TensionMeterProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const isCritical = clamped >= 70;
  const isBreaking = clamped >= 90;
  const isElevated = clamped >= 35 && !isCritical;
  const level = isBreaking ? 'PUNKT KRYTYCZNY' : isCritical ? 'ALARM' : isElevated ? 'PODWYŻSZONE' : 'STABILNIE';
  const toneClass = isCritical
    ? 'text-red-400'
    : isElevated
      ? 'text-[var(--accent)]'
      : 'text-zinc-400';

  const barStyle = isCritical
    ? {
        width: `${clamped}%`,
        background: 'linear-gradient(90deg, var(--accent-strong), #dc2626 55%, #ef4444)',
      }
    : isElevated
      ? {
          width: `${clamped}%`,
          background:
            'linear-gradient(90deg, var(--accent-strong), var(--accent) 65%, color-mix(in srgb, var(--accent) 60%, #ef4444))',
        }
      : {
          width: `${clamped}%`,
          background: 'linear-gradient(90deg, #3f3f46, var(--accent-strong) 70%, var(--accent))',
        };

  return (
    <div
      className={`tension-console rounded-lg border border-zinc-800 bg-zinc-950/95 px-3.5 py-3 transition-colors duration-200 ${
        isBreaking ? 'tension-console--critical' : ''
      }`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-valuetext={`${clamped} procent, ${level.toLowerCase()}`}
    >
      <div className="mb-2 flex items-center justify-between gap-3 font-mono-dossier text-[10px] font-bold uppercase tracking-[0.16em]">
        <span className={toneClass}>
          {label} <span className="text-zinc-600">/</span> {level}
        </span>
        <span className={`tabular-nums ${toneClass}`}>{clamped}%</span>
      </div>
      <div className="relative h-3 w-full overflow-hidden rounded-sm bg-zinc-900 ring-1 ring-inset ring-zinc-700/80">
        <div
          className={`h-full rounded-sm transition-[width] duration-500 ${isCritical ? 'tension-pulse' : ''}`}
          style={barStyle}
        />
        <span className="pointer-events-none absolute inset-0 grid grid-cols-4">
          {[25, 50, 75].map((tick) => (
            <span key={tick} className="relative border-r border-zinc-950/90" />
          ))}
          <span />
        </span>
      </div>
      <div className="mt-1.5 flex justify-between font-mono-dossier text-[8px] uppercase tracking-[0.12em] text-zinc-600">
        <span>Opanowanie</span>
        <span>Presja</span>
        <span>Załamanie</span>
      </div>
    </div>
  );
}
