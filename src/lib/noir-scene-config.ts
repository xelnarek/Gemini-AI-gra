import type { ThemeSlug } from '@/src/types/game';

export type NoirCameraStage =
  | 'home'
  | 'solo_akta'
  | 'solo_podejrzani'
  | 'solo_werdykt'
  | 'pass_play'
  | 'multi'
  | 'court'
  | 'finale';

export interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface ThemeScenePalette {
  bgHex: number;
  fogHex: number;
  keyHex: number;
  fillSkyHex: number;
  fillGroundHex: number;
  rimHex: number;
  lampShadeHex: number;
  lampSpotHex: number;
  dustHex: number;
  accentHex: number;
  deskHex: number;
  blotterHex: number;
}

const DEFAULT_PALETTE: ThemeScenePalette = {
  bgHex: 0x09090b,
  fogHex: 0x0c0b0e,
  keyHex: 0xffb36b,
  fillSkyHex: 0x3b4e68,
  fillGroundHex: 0x1a130e,
  rimHex: 0xd97706,
  lampShadeHex: 0x1f5f46,
  lampSpotHex: 0xffcb80,
  dustHex: 0xffd599,
  accentHex: 0xd97706,
  deskHex: 0x231710,
  blotterHex: 0x14171a,
};

const PALETTES: Partial<Record<ThemeSlug, Partial<ThemeScenePalette>>> = {
  prl: {
    keyHex: 0xffb469,
    rimHex: 0xd97706,
    accentHex: 0xd97706,
    lampShadeHex: 0x275742,
    lampSpotHex: 0xffca7a,
    dustHex: 0xfcd39d,
    deskHex: 0x261a12,
  },
  classic: {
    keyHex: 0xffc67d,
    rimHex: 0xc89b3c,
    accentHex: 0xc89b3c,
    lampShadeHex: 0x1f4f3c,
    lampSpotHex: 0xffe0a3,
    dustHex: 0xfde68a,
    deskHex: 0x24160f,
  },
  spy: {
    bgHex: 0x060a0d,
    fogHex: 0x081016,
    keyHex: 0x99d9d9,
    fillSkyHex: 0x234c5c,
    rimHex: 0x0d9488,
    accentHex: 0x0d9488,
    lampShadeHex: 0x0f3f42,
    lampSpotHex: 0x99f6e4,
    dustHex: 0x5eead4,
    deskHex: 0x171d22,
  },
  cyber: {
    bgHex: 0x05080e,
    fogHex: 0x070d16,
    keyHex: 0x7dd3fc,
    fillSkyHex: 0x1e3a5f,
    rimHex: 0x06b6d4,
    accentHex: 0x06b6d4,
    lampShadeHex: 0x0e4456,
    lampSpotHex: 0x7dd3fc,
    dustHex: 0x38bdf8,
    deskHex: 0x121922,
  },
  horror: {
    bgHex: 0x080707,
    fogHex: 0x110a0a,
    keyHex: 0xdc7777,
    fillSkyHex: 0x2e3531,
    rimHex: 0xb91c1c,
    accentHex: 0xb91c1c,
    lampShadeHex: 0x5c1a1a,
    lampSpotHex: 0xfca5a5,
    dustHex: 0xf87171,
    deskHex: 0x1d1412,
  },
  occult: {
    bgHex: 0x080605,
    fogHex: 0x120c08,
    keyHex: 0xf59e0b,
    rimHex: 0xa16207,
    accentHex: 0xa16207,
    lampShadeHex: 0x542c0c,
    lampSpotHex: 0xfde68a,
    dustHex: 0xfbbf24,
    deskHex: 0x1f140d,
  },
  wesele: {
    bgHex: 0x09080b,
    fogHex: 0x120e12,
    keyHex: 0xffc88a,
    rimHex: 0xe11d48,
    accentHex: 0xc89b3c,
    lampShadeHex: 0x6b1d34,
    lampSpotHex: 0xfed7aa,
    dustHex: 0xfda4af,
    deskHex: 0x24161a,
  },
  hotel: {
    bgHex: 0x09080a,
    fogHex: 0x140d0e,
    keyHex: 0xffbe76,
    rimHex: 0xb8860b,
    accentHex: 0xb8860b,
    lampShadeHex: 0x5e2020,
    lampSpotHex: 0xfde68a,
    dustHex: 0xfcd34d,
    deskHex: 0x241512,
  },
  scifi: {
    bgHex: 0x06090e,
    fogHex: 0x09111c,
    keyHex: 0x93c5fd,
    fillSkyHex: 0x1d3b5c,
    rimHex: 0x0ea5e9,
    accentHex: 0x0ea5e9,
    lampShadeHex: 0x124263,
    lampSpotHex: 0xbae6fd,
    dustHex: 0x60a5fa,
    deskHex: 0x141b24,
  },
  biuro: {
    bgHex: 0x080a0c,
    fogHex: 0x0c1216,
    keyHex: 0xb8e0dc,
    rimHex: 0x14b8a6,
    accentHex: 0x0d9488,
    lampShadeHex: 0x1d4d48,
    lampSpotHex: 0xccfbf1,
    dustHex: 0x5eead4,
    deskHex: 0x1b2024,
  },
  rod: {
    bgHex: 0x090a08,
    fogHex: 0x10130d,
    keyHex: 0xfacc15,
    rimHex: 0xea580c,
    accentHex: 0xca8a04,
    lampShadeHex: 0x3b4f21,
    lampSpotHex: 0xfef08a,
    dustHex: 0xfbbf24,
    deskHex: 0x231d12,
  },
  fantasy: {
    bgHex: 0x09070c,
    fogHex: 0x130d18,
    keyHex: 0xf3c677,
    rimHex: 0xb45309,
    accentHex: 0xd97706,
    lampShadeHex: 0x452b54,
    lampSpotHex: 0xfde68a,
    dustHex: 0xf59e0b,
    deskHex: 0x21161f,
  },
  custom: {
    keyHex: 0xfdba74,
    rimHex: 0xf97316,
    accentHex: 0xf97316,
    lampShadeHex: 0x4a2511,
    lampSpotHex: 0xfed7aa,
    dustHex: 0xfb923c,
  },
};

export function getThemeScenePalette(theme: ThemeSlug): ThemeScenePalette {
  return { ...DEFAULT_PALETTE, ...(PALETTES[theme] ?? {}) };
}

export const CAMERA_PRESETS: Record<NoirCameraStage, CameraPreset> = {
  home: { pos: [0.35, 3.3, 6.2], target: [0.0, 0.75, -0.35], fov: 44 },
  solo_akta: { pos: [-0.95, 4.15, 4.9], target: [0.15, 0.35, 0.15], fov: 42 },
  solo_podejrzani: { pos: [1.55, 2.55, 5.1], target: [-0.15, 0.85, -0.45], fov: 40 },
  solo_werdykt: { pos: [0.0, 2.1, 4.3], target: [0.0, 0.9, -0.8], fov: 38 },
  pass_play: { pos: [0.0, 4.35, 5.2], target: [0.0, 0.45, -0.1], fov: 44 },
  multi: { pos: [-1.45, 3.45, 5.6], target: [0.0, 0.7, -0.3], fov: 43 },
  court: { pos: [2.25, 2.05, 4.1], target: [-0.35, 0.72, -0.65], fov: 38 },
  finale: { pos: [0.0, 2.35, 3.9], target: [0.0, 0.55, 0.0], fov: 36 },
};

export function getCameraPreset(stage: NoirCameraStage): CameraPreset {
  return CAMERA_PRESETS[stage] ?? CAMERA_PRESETS.home;
}

export function computeTensionLighting(tension: number): {
  flickerStrength: number;
  threadEmissiveIntensity: number;
  dustSpeedScale: number;
  rimIntensityBoost: number;
} {
  const norm = Math.max(0, Math.min(1, tension / 100));
  return {
    flickerStrength: norm >= 0.62 ? (norm - 0.55) * 0.45 : 0.02,
    threadEmissiveIntensity: 0.35 + norm * 1.15,
    dustSpeedScale: 0.7 + norm * 1.6,
    rimIntensityBoost: 1 + norm * 0.85,
  };
}
