'use client';

import Image, { type StaticImageData } from 'next/image';
import type { ThemeSlug } from '@/src/types/game';
import { getThemeMeta } from '@/src/lib/constants';
import themePrlImg from '@/src/assets/images/theme_prl_1798042280458.jpg';
import themeClassicImg from '@/src/assets/images/theme_classic_1798042281163.jpg';
import themeSpyImg from '@/src/assets/images/theme_spy_1798042281024.jpg';
import themeWeseleImg from '@/src/assets/images/theme_wesele_1798042284832.jpg';
import themeCyberImg from '@/src/assets/images/theme_cyber_1798042281500.jpg';
import { BiuroScene, ClassicScene, PrlScene, RodScene, SpyScene, WeseleScene } from './ThemeScenesA';
import {
  CustomScene,
  CyberScene,
  FantasyScene,
  HorrorScene,
  HotelScene,
  OccultScene,
  ScifiScene,
} from './ThemeScenesB';

const GENERATED_THEME_ART: Partial<Record<ThemeSlug, StaticImageData>> = {
  prl: themePrlImg,
  classic: themeClassicImg,
  spy: themeSpyImg,
  wesele: themeWeseleImg,
  cyber: themeCyberImg,
};

interface ThemeArtworkProps {
  slug: ThemeSlug;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

function renderScene(slug: ThemeSlug, accent: string) {
  switch (slug) {
    case 'prl':
      return <PrlScene accent={accent} />;
    case 'classic':
      return <ClassicScene accent={accent} />;
    case 'spy':
      return <SpyScene accent={accent} />;
    case 'wesele':
      return <WeseleScene accent={accent} />;
    case 'biuro':
      return <BiuroScene accent={accent} />;
    case 'rod':
      return <RodScene accent={accent} />;
    case 'hotel':
      return <HotelScene accent={accent} />;
    case 'horror':
      return <HorrorScene accent={accent} />;
    case 'occult':
      return <OccultScene accent={accent} />;
    case 'scifi':
      return <ScifiScene accent={accent} />;
    case 'cyber':
      return <CyberScene accent={accent} />;
    case 'fantasy':
      return <FantasyScene accent={accent} />;
    case 'custom':
    default:
      return <CustomScene accent={accent} />;
  }
}

export function ThemeArtwork({
  slug,
  className = '',
  sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw',
  priority = false,
}: ThemeArtworkProps) {
  const meta = getThemeMeta(slug);
  const generatedArt = GENERATED_THEME_ART[slug];
  const gradId = `lobo-sky-${slug}`;
  const beamId = `lobo-beam-${slug}`;

  return (
    <div
      className={`relative overflow-hidden bg-zinc-950 ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 75% 22%, ${meta.accentHex}26, transparent 58%), linear-gradient(180deg, ${meta.bgHex}, #050507)`,
      }}
    >
      {generatedArt ? (
        <>
          <Image
            src={generatedArt}
            alt={meta.label}
            fill
            priority={priority}
            sizes={sizes}
            referrerPolicy="no-referrer"
            className="object-cover object-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045] group-focus-visible:scale-[1.045] group-data-[reduced=true]:scale-100 motion-reduce:scale-100"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 78% 18%, ${meta.accentHex}24, transparent 54%)`,
            }}
          />
        </>
      ) : (
        <svg
          viewBox="0 16 240 240"
          className="h-full w-full transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05] group-focus-visible:scale-[1.05] group-data-[reduced=true]:scale-100 group-data-[reduced=true]:transform-none motion-reduce:scale-100 motion-reduce:transform-none"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={meta.label}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={meta.bgHex} />
              <stop offset="56%" stopColor="#09090e" />
              <stop offset="100%" stopColor="#040406" />
            </linearGradient>
            <linearGradient id={beamId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={meta.accentHex} stopOpacity="0.34" />
              <stop offset="55%" stopColor={meta.accentHex} stopOpacity="0.09" />
              <stop offset="100%" stopColor={meta.accentHex} stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="240" height="300" fill={`url(#${gradId})`} />
          <g className="opacity-80 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            <circle cx="178" cy="64" r="50" fill={meta.accentHex} fillOpacity="0.13" />
            <circle cx="178" cy="64" r="22" fill={meta.accentHex} fillOpacity="0.2" />
          </g>

          {renderScene(slug, meta.accentHex)}

          {/* Diagonal volumetric light shaft */}
          <polygon
            points="10,0 120,0 240,264 132,300"
            fill={`url(#${beamId})`}
            className="opacity-75 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
          />

          {/* Deep noir bottom silhouette */}
          <path d="M0,300 L0,248 Q68,236 126,252 Q186,266 240,242 L240,300 Z" fill="#050507" fillOpacity="0.88" />
        </svg>
      )}

      {/* Measured noir readability scrim */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950/95 via-zinc-950/42 to-zinc-950/15" />
    </div>
  );
}
