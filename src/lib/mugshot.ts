import type { NpcState, NpcSuspect, ThemeSlug } from '@/src/types/game';

export type JawShape = 'square' | 'narrow' | 'broad' | 'angular';
export type HairStyle = 'slick' | 'parted' | 'bob' | 'buzz' | 'wave' | 'receding';
export type NoseStyle = 'straight' | 'hook' | 'wide';
export type MouthExpression = 'flat' | 'tense' | 'scowl' | 'grimace';

export interface MugshotProfile {
  caseNumber: string;
  jawShape: JawShape;
  hairStyle: HairStyle;
  noseStyle: NoseStyle;
  earOffset: number;
  browThickness: number;
  hasStubble: boolean;
}

export interface StressVisualConfig {
  label: string;
  stamp: string;
  ring: string;
  rimHex: string;
  browTilt: number;
  eyeAperture: number;
  pupilShiftX: number;
  mouth: MouthExpression;
  sweatDrops: number;
  halftoneOpacity: number;
  crosshatchOpacity: number;
  vignetteOpacity: number;
  aiFilter: string;
}

const JAWS: JawShape[] = ['square', 'narrow', 'broad', 'angular'];
const HAIRS: HairStyle[] = ['slick', 'parted', 'bob', 'buzz', 'wave', 'receding'];
const NOSES: NoseStyle[] = ['straight', 'hook', 'wide'];

export function hashSuspectSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function deriveMugshotProfile(suspect: Pick<NpcSuspect, 'id' | 'name' | 'avatarShape'>): MugshotProfile {
  const seed = hashSuspectSeed(`${suspect.id}:${suspect.name}`);
  const plateNum = 1000 + (seed % 9000);
  const shapeFallbackIdx =
    suspect.avatarShape === 'square'
      ? 0
      : suspect.avatarShape === 'diamond'
        ? 3
        : suspect.avatarShape === 'hex'
          ? 2
          : 1;
  return {
    caseNumber: `AKT-${plateNum}`,
    jawShape: JAWS[(seed + shapeFallbackIdx) % JAWS.length],
    hairStyle: HAIRS[(seed >>> 3) % HAIRS.length],
    noseStyle: NOSES[(seed >>> 6) % NOSES.length],
    earOffset: (seed >>> 9) % 2 === 0 ? 0 : 1,
    browThickness: 1.6 + ((seed >>> 11) % 3) * 0.35,
    hasStubble: (seed >>> 13) % 3 === 0,
  };
}

export const STRESS_VISUALS: Record<NpcState, StressVisualConfig> = {
  calm: {
    label: 'SPOKOJNY',
    stamp: '',
    ring: '#52525b',
    rimHex: '#d97706',
    browTilt: 0,
    eyeAperture: 1,
    pupilShiftX: 0,
    mouth: 'flat',
    sweatDrops: 0,
    halftoneOpacity: 0.24,
    crosshatchOpacity: 0.26,
    vignetteOpacity: 0.36,
    aiFilter: 'grayscale(0.78) sepia(0.26) contrast(1.16) brightness(0.92)',
  },
  defensive: {
    label: 'NERWOWY',
    stamp: 'WĄTPLIWE',
    ring: '#d97706',
    rimHex: '#f59e0b',
    browTilt: 2.2,
    eyeAperture: 0.88,
    pupilShiftX: 1.1,
    mouth: 'tense',
    sweatDrops: 1,
    halftoneOpacity: 0.32,
    crosshatchOpacity: 0.42,
    vignetteOpacity: 0.48,
    aiFilter: 'grayscale(0.56) sepia(0.32) contrast(1.24) brightness(0.9)',
  },
  hostile: {
    label: 'AGRESYWNY',
    stamp: 'OPÓR',
    ring: '#ea580c',
    rimHex: '#fb923c',
    browTilt: 3.8,
    eyeAperture: 0.72,
    pupilShiftX: -1.1,
    mouth: 'scowl',
    sweatDrops: 1,
    halftoneOpacity: 0.38,
    crosshatchOpacity: 0.56,
    vignetteOpacity: 0.6,
    aiFilter: 'grayscale(0.42) sepia(0.25) contrast(1.32) saturate(1.12)',
  },
  breaking: {
    label: 'PĘKA',
    stamp: 'RYSY',
    ring: '#ef4444',
    rimHex: '#f87171',
    browTilt: -2.8,
    eyeAperture: 1.08,
    pupilShiftX: 1.3,
    mouth: 'grimace',
    sweatDrops: 2,
    halftoneOpacity: 0.44,
    crosshatchOpacity: 0.68,
    vignetteOpacity: 0.7,
    aiFilter: 'grayscale(0.28) sepia(0.18) hue-rotate(-10deg) contrast(1.36) brightness(0.88)',
  },
  cornered: {
    label: 'PRZYCIŚNIĘTY',
    stamp: 'PĘKŁ!',
    ring: '#dc2626',
    rimHex: '#ef4444',
    browTilt: -4.2,
    eyeAperture: 0.78,
    pupilShiftX: -1.2,
    mouth: 'grimace',
    sweatDrops: 3,
    halftoneOpacity: 0.5,
    crosshatchOpacity: 0.78,
    vignetteOpacity: 0.8,
    aiFilter: 'grayscale(0.2) sepia(0.22) hue-rotate(-16deg) contrast(1.42) brightness(0.84)',
  },
};

export function getStressVisual(state: NpcState = 'calm', accentColor?: string): StressVisualConfig {
  const base = STRESS_VISUALS[state] ?? STRESS_VISUALS.calm;
  if (state === 'calm' && accentColor) {
    return { ...base, rimHex: accentColor };
  }
  return base;
}

const ACCESSORY_PROMPT: Record<NpcSuspect['accessory'], string> = {
  glasses: 'wearing retro wire-rimmed spectacles reflecting harsh interrogation lamp light',
  scar: 'with a subtle weathered facial scar across one cheek',
  hood: 'wearing a dark raised coat collar or hood casting deep noir shadows',
  tie: 'wearing a loosened period necktie and unbuttoned top collar button',
  collar: 'wearing a high-collared work jacket or coat',
};

const THEME_ERA: Record<ThemeSlug, string> = {
  prl: '1980s Eastern European gritty concrete block police precinct aesthetic',
  classic: '1970s manor country-house murder dossier aesthetic',
  spy: 'Cold War diplomatic embassy microfilm archive aesthetic',
  wesele: 'late-night backroom Polish wedding banquet dossier aesthetic',
  biuro: 'late-night corporate warehouse security desk aesthetic',
  rod: 'smoke-stained allotment garden shed arson investigation aesthetic',
  hotel: 'rain-slicked midnight hotel lobby CCTV archive aesthetic',
  horror: 'pitch-black storm blackout tape archive aesthetic',
  occult: 'candlelit woodland cabin occult casebook aesthetic',
  scifi: 'orbital station fluorescent airlock mugshot archive aesthetic',
  cyber: 'server-vault underground neo-noir security still aesthetic',
  fantasy: 'inked guild-hall wanted parchment-noir engraving aesthetic',
  custom: 'timeless neo-noir detective archive aesthetic',
};

export function buildMugshotPrompt(params: {
  suspect: NpcSuspect;
  theme: ThemeSlug;
  caseTitle: string;
  state?: NpcState;
}): string {
  const { suspect, theme, caseTitle, state = 'calm' } = params;
  const moodCue =
    state === 'cornered' || state === 'breaking'
      ? 'tense cornered expression, beads of sweat, harsh chiaroscuro side spotlight'
      : state === 'hostile' || state === 'defensive'
        ? 'Guarded squinting gaze, clenched jaw, stark interrogation overhead light'
        : 'Guarded poker-faced mugshot expression under cold single overhead lamp';

  return [
    'Vintage ink-and-halftone police dossier mugshot portrait illustration, head and shoulders facing forward.',
    `Subject persona: ${suspect.role}${suspect.trait ? `, demeanor: ${suspect.trait}` : ''}, ${ACCESSORY_PROMPT[suspect.accessory]}.`,
    `Atmosphere: ${THEME_ERA[theme]} inspired by case "${caseTitle.slice(0, 60)}".`,
    `Expression & lighting: ${moodCue}, dramatic heavy black ink crosshatching, subtle aged halftone dot grain, warm amber rim highlight on deep charcoal background (#0b0b0f).`,
    'Strict color rule: dark charcoal background ONLY (no bright white paper, no white borders, no text labels, no watermarks, no modern neon).',
  ].join(' ');
}
