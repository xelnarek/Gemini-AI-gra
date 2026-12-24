'use client';

import { deriveMugshotProfile, getStressVisual, type HairStyle, type JawShape } from '@/src/lib/mugshot';
import type { NpcState, NpcSuspect } from '@/src/types/game';

interface NpcPortraitProps {
  suspect: NpcSuspect;
  state?: NpcState;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  forceStamp?: string;
  hideLabel?: boolean;
}

const JAW_PATH: Record<JawShape, string> = {
  square: 'M25,29 L25,41 L30,49 L40,51 L50,49 L55,41 L55,29 Q54,17 40,17 Q26,17 25,29 Z',
  narrow: 'M27,29 L28,40 L34,49 L40,52 L46,49 L52,40 L53,29 Q52,17 40,17 Q28,17 27,29 Z',
  broad: 'M24,30 L24,42 L31,49 L40,50 L49,49 L56,42 L56,30 Q55,16 40,16 Q25,16 24,30 Z',
  angular: 'M25,28 L27,39 L33,48 L40,51 L47,48 L53,39 L55,28 Q53,16 40,16 Q27,16 25,28 Z',
};

function renderHair(style: HairStyle, inkFill: string) {
  switch (style) {
    case 'slick':
      return <path d="M25,28 Q26,13 40,13 Q54,13 55,28 Q47,20 40,21 Q33,20 25,28 Z" fill={inkFill} />;
    case 'parted':
      return <path d="M24,30 Q24,13 41,13 Q55,13 55,29 Q46,19 36,22 Q29,24 24,30 Z" fill={inkFill} />;
    case 'bob':
      return <path d="M23,41 L23,26 Q25,12 40,12 Q55,12 57,26 L57,41 L53,39 L53,25 Q40,19 27,25 L27,39 Z" fill={inkFill} />;
    case 'buzz':
      return <path d="M26,26 Q28,15 40,15 Q52,15 54,26 Q47,20 40,20 Q33,20 26,26 Z" fill={inkFill} opacity="0.88" />;
    case 'wave':
      return <path d="M24,31 Q24,12 40,12 Q56,12 56,30 Q49,21 43,19 Q36,24 24,31 Z" fill={inkFill} />;
    case 'receding':
    default:
      return (
        <path
          d="M25,31 Q25,20 31,18 Q36,15 40,16 Q44,15 49,18 Q55,20 55,31 Q52,23 48,22 Q40,23 32,22 Q28,23 25,31 Z"
          fill={inkFill}
        />
      );
  }
}

function renderMouth(expression: 'flat' | 'tense' | 'scowl' | 'grimace', stroke: string) {
  if (expression === 'flat') {
    return <line x1="35" y1="44" x2="45" y2="44" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />;
  }
  if (expression === 'tense') {
    return <path d="M34,44 Q40,42.5 46,44.5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />;
  }
  if (expression === 'scowl') {
    return <path d="M34,45.5 Q40,42 46,45.5" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />;
  }
  return (
    <g>
      <path d="M34,45 Q40,41.5 46,45" fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
      <line x1="37" y1="44.2" x2="43" y2="44.2" stroke={stroke} strokeWidth="0.9" opacity="0.65" />
    </g>
  );
}

export function NpcPortrait({
  suspect,
  state = 'calm',
  size = 'md',
  loading = false,
  forceStamp,
  hideLabel = false,
}: NpcPortraitProps) {
  const stress = getStressVisual(state, suspect.color);
  const profile = deriveMugshotProfile(suspect);
  const dim = size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-[88px] w-[88px]' : 'h-[72px] w-[72px]';
  const uidSafe = `${suspect.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${size}`;
  const activeStamp = forceStamp ?? stress.stamp;
  const inkTone = '#d4d4d8';
  const inkDim = '#71717a';
  const inkFill = '#121216';
  const faceFill = '#1b1b22';

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <div
        className={`relative ${dim} overflow-hidden rounded-lg border-2 bg-[#0b0b0f] transition-colors duration-200`}
        style={{ borderColor: stress.ring }}
        data-npc-state={state}
      >
        {suspect.portraitUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={suspect.portraitUrl}
            alt={`Portret akt: ${suspect.name}`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-[filter] duration-200"
            style={{ filter: stress.aiFilter }}
          />
        ) : (
          <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
            <defs>
              <pattern id={`ht-${uidSafe}`} width="4" height="4" patternUnits="userSpaceOnUse">
                <circle cx="1.2" cy="1.2" r="0.65" fill={stress.rimHex} fillOpacity={stress.halftoneOpacity} />
              </pattern>
              <pattern id={`xh-${uidSafe}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
                <line x1="0" y1="0" x2="0" y2="5" stroke="#000000" strokeWidth="1" strokeOpacity={stress.crosshatchOpacity} />
              </pattern>
              <radialGradient id={`spot-${uidSafe}`} cx="68%" cy="22%" r="72%">
                <stop offset="0%" stopColor={stress.rimHex} stopOpacity="0.42" />
                <stop offset="60%" stopColor="#141418" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#050507" stopOpacity="0.88" />
              </radialGradient>
            </defs>

            <rect width="80" height="80" fill="#0d0d12" />
            <rect width="80" height="80" fill={`url(#ht-${uidSafe})`} />

            {/* Mugshot height chart horizontal rules & left metric ticks */}
            <g stroke="#27272f" strokeWidth="0.6">
              <line x1="0" y1="16" x2="80" y2="16" />
              <line x1="0" y1="28" x2="80" y2="28" />
              <line x1="0" y1="40" x2="80" y2="40" />
              <line x1="0" y1="52" x2="80" y2="52" />
              <line x1="0" y1="64" x2="80" y2="64" />
            </g>
            <g stroke={stress.rimHex} strokeOpacity="0.35" strokeWidth="0.9">
              <line x1="2" y1="16" x2="7" y2="16" />
              <line x1="2" y1="28" x2="9" y2="28" />
              <line x1="2" y1="40" x2="7" y2="40" />
              <line x1="2" y1="52" x2="9" y2="52" />
            </g>

            {/* Shoulders & neck */}
            <path d="M13,80 L17,62 Q28,55 40,56 Q52,55 63,62 L67,80 Z" fill={inkFill} stroke={inkDim} strokeWidth="1.2" />
            <rect x="34" y="48" width="12" height="11" rx="2" fill={faceFill} />
            <path d="M13,80 L17,62 Q28,55 40,56 Q52,55 63,62 L67,80 Z" fill={`url(#xh-${uidSafe})`} />

            {/* Ears */}
            <ellipse cx="24.5" cy={33 + profile.earOffset} rx="2.4" ry="4.4" fill={faceFill} stroke={inkDim} strokeWidth="1" />
            <ellipse cx="55.5" cy={33 + profile.earOffset} rx="2.4" ry="4.4" fill={faceFill} stroke={inkDim} strokeWidth="1" />

            {/* Head & jaw with crosshatching shadow */}
            <path d={JAW_PATH[profile.jawShape]} fill={faceFill} stroke={inkTone} strokeOpacity="0.65" strokeWidth="1.2" />
            <path d={JAW_PATH[profile.jawShape]} fill={`url(#xh-${uidSafe})`} opacity="0.55" />

            {/* Stubble / cheek ink texture */}
            {profile.hasStubble && (
              <path d="M29,39 Q40,51 51,39 Q46,48 40,49 Q34,48 29,39 Z" fill={`url(#ht-${uidSafe})`} opacity="0.85" />
            )}

            {/* Hair */}
            {renderHair(profile.hairStyle, '#09090c')}

            {/* Eyebrows (reactive tilt) */}
            <line
              x1="30"
              y1={27.5 - stress.browTilt * 0.45}
              x2="37"
              y2={27 + stress.browTilt * 0.45}
              stroke={inkTone}
              strokeWidth={profile.browThickness}
              strokeLinecap="round"
            />
            <line
              x1="43"
              y2={27.5 - stress.browTilt * 0.45}
              x2="50"
              y1={27 + stress.browTilt * 0.45}
              stroke={inkTone}
              strokeWidth={profile.browThickness}
              strokeLinecap="round"
            />

            {/* Eyes & gaze */}
            <ellipse cx="33.5" cy="31.5" rx="3" ry={1.9 * stress.eyeAperture} fill="#09090b" stroke={inkTone} strokeOpacity="0.7" strokeWidth="0.9" />
            <ellipse cx="46.5" cy="31.5" rx="3" ry={1.9 * stress.eyeAperture} fill="#09090b" stroke={inkTone} strokeOpacity="0.7" strokeWidth="0.9" />
            <circle cx={33.5 + stress.pupilShiftX} cy="31.5" r="1.25" fill={inkTone} />
            <circle cx={46.5 + stress.pupilShiftX} cy="31.5" r="1.25" fill={inkTone} />

            {/* Nose */}
            {profile.noseStyle === 'hook' ? (
              <path d="M40,30 L41.5,38 L38.5,39.5" fill="none" stroke={inkDim} strokeWidth="1.2" strokeLinecap="round" />
            ) : profile.noseStyle === 'wide' ? (
              <path d="M40,30 L40,38 M37.5,39 Q40,40.5 42.5,39" fill="none" stroke={inkDim} strokeWidth="1.2" strokeLinecap="round" />
            ) : (
              <path d="M40,30 L40,38.5 L38,39" fill="none" stroke={inkDim} strokeWidth="1.15" strokeLinecap="round" />
            )}

            {/* Mouth (reactive tension) */}
            {renderMouth(stress.mouth, inkTone)}

            {/* Stress sweat ink marks */}
            {stress.sweatDrops >= 1 && (
              <path d="M51,24 Q52.5,26.5 51,28 Q49.5,26.5 51,24 Z" fill={stress.rimHex} fillOpacity="0.85" />
            )}
            {stress.sweatDrops >= 2 && (
              <path d="M27,25 Q28,27 27,28.5 Q26,27 27,25 Z" fill={stress.rimHex} fillOpacity="0.7" />
            )}
            {stress.sweatDrops >= 3 && (
              <line x1="36" y1="24" x2="44" y2="24" stroke={stress.rimHex} strokeWidth="0.8" strokeOpacity="0.65" strokeDasharray="2 1" />
            )}

            {/* Accessories */}
            {suspect.accessory === 'glasses' && (
              <g stroke="#e4e4e7" strokeWidth="1.25" fill="#09090b" fillOpacity="0.22">
                <rect x="29.5" y="28.5" width="8.5" height="6" rx="1.2" />
                <rect x="42" y="28.5" width="8.5" height="6" rx="1.2" />
                <line x1="38" y1="31.5" x2="42" y2="31.5" />
              </g>
            )}
            {suspect.accessory === 'scar' && (
              <path d="M47,26 L51,37 M46.5,31 L51.5,31.5" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round" />
            )}
            {suspect.accessory === 'hood' && (
              <path d="M20,66 Q16,12 40,10 Q64,12 60,66" fill="none" stroke={stress.rimHex} strokeWidth="2.4" strokeOpacity="0.85" />
            )}
            {suspect.accessory === 'tie' && (
              <polygon points="40,56 43.5,69 40,78 36.5,69" fill={stress.rimHex} fillOpacity="0.9" />
            )}
            {suspect.accessory === 'collar' && (
              <path d="M26,57 L40,68 L54,57" fill="none" stroke={stress.rimHex} strokeWidth="2" />
            )}

            {/* Dramatic noir rim/overhead lighting overlay */}
            <rect width="80" height="80" fill={`url(#spot-${uidSafe})`} />
          </svg>
        )}

        {/* Shared mugshot plate overlays across SVG & AI portrait modes */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 42%, transparent 45%, rgba(5,5,8,${stress.vignetteOpacity}) 100%)`,
          }}
        />
        {!loading && size !== 'sm' && !suspect.portraitUrl && (
          <span className="pointer-events-none absolute bottom-1 left-1.5 font-mono-dossier text-[8px] font-bold tracking-wider text-zinc-400/90">
            {profile.caseNumber}
          </span>
        )}
        {activeStamp && !loading && (
          <span
            className="pointer-events-none absolute right-1 top-1 -rotate-6 rounded border px-1 py-0.5 font-mono-dossier text-[7px] font-bold uppercase tracking-wider"
            style={{
              borderColor: stress.rimHex,
              color: stress.rimHex,
              backgroundColor: 'rgba(9, 9, 11, 0.86)',
            }}
          >
            {activeStamp}
          </span>
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/80 font-mono-dossier text-[9px] font-bold uppercase tracking-wider text-[var(--accent)]">
            AI…
          </div>
        )}
      </div>

      {!hideLabel && (
        <span
          className="font-mono-dossier text-[9px] font-bold uppercase tracking-[0.14em]"
          style={{ color: stress.ring === '#52525b' ? '#a1a1aa' : stress.ring }}
        >
          {stress.label}
        </span>
      )}
    </div>
  );
}
