import type {
  GameMode,
  GameSettings,
  IntensityLevel,
  NarratorStyle,
  ThemeCategory,
  ThemeSlug,
} from '@/src/types/game';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 5;

export interface ThemeMeta {
  slug: ThemeSlug;
  label: string;
  slogan: string;
  category: Exclude<ThemeCategory, 'all'>;
  intensityBadge: string;
  intensityDefault: IntensityLevel;
  banner: string;
  canvasMode: 'dust' | 'confetti' | 'radar' | 'spotlight' | 'glitch';
  audioBank: 'crime' | 'horror' | 'scifi' | 'party';
  stampDefault: string;
  accentHex: string;
  bgHex: string;
}

export const THEMES: ThemeMeta[] = [
  {
    slug: 'prl',
    label: 'PRL & Zsyp',
    slogan: 'Zgaszona żarówka, donos, klucz od zsypu i krew na lastryko.',
    category: 'crime',
    intensityBadge: 'OSTRE 3/4',
    intensityDefault: 3,
    banner: '/themes/prl.jpg',
    canvasMode: 'dust',
    audioBank: 'crime',
    stampDefault: 'ŚCIŚLE TAJNE',
    accentHex: '#d97706',
    bgHex: '#18120c',
  },
  {
    slug: 'classic',
    label: 'Rezydencja',
    slogan: 'Testament, pęknięty puchar i ciało w oranżerii.',
    category: 'crime',
    intensityBadge: 'CHŁODNE 2/4',
    intensityDefault: 2,
    banner: '/themes/classic.jpg',
    canvasMode: 'spotlight',
    audioBank: 'crime',
    stampDefault: 'DOWÓD #01',
    accentHex: '#c89b3c',
    bgHex: '#16130e',
  },
  {
    slug: 'spy',
    label: 'Ambasada',
    slogan: 'Spalona skrzynka, szyfr i martwy kurier przed ambasadą.',
    category: 'crime',
    intensityBadge: 'BEZ LITOŚCI',
    intensityDefault: 3,
    banner: '/themes/spy.jpg',
    canvasMode: 'radar',
    audioBank: 'crime',
    stampDefault: 'POUFNE',
    accentHex: '#0d9488',
    bgHex: '#0b171b',
  },
  {
    slug: 'wesele',
    label: 'Wesele Roku',
    slogan: 'Pusta koperta, bójka pod salą i zniknięta panna młoda.',
    category: 'unhinged',
    intensityBadge: '18+ JAZDA',
    intensityDefault: 4,
    banner: '/themes/wesele.jpg',
    canvasMode: 'confetti',
    audioBank: 'party',
    stampDefault: 'ZDRADA',
    accentHex: '#e11d48',
    bgHex: '#1c0e16',
  },
  {
    slug: 'biuro',
    label: 'Biuro & Rampa',
    slogan: 'Lewa faktura, wyczyszczona kasa i wyłączone kamery rampy.',
    category: 'crime',
    intensityBadge: 'OSTRE 3/4',
    intensityDefault: 3,
    banner: '/themes/biuro.jpg',
    canvasMode: 'radar',
    audioBank: 'crime',
    stampDefault: 'SABOTAŻ',
    accentHex: '#14b8a6',
    bgHex: '#0c181d',
  },
  {
    slug: 'rod',
    label: 'Działka w Ogniu',
    slogan: 'Podpalona altana, kanister i sfałszowany akt własności.',
    category: 'unhinged',
    intensityBadge: 'OSTRE 3/4',
    intensityDefault: 3,
    banner: '/themes/rod.jpg',
    canvasMode: 'dust',
    audioBank: 'party',
    stampDefault: 'SPALONE',
    accentHex: '#ea580c',
    bgHex: '#1b110b',
  },
  {
    slug: 'hotel',
    label: 'Pokój 404',
    slogan: 'Wycięty monitoring, sejf otwarty od środka, pokój 404.',
    category: 'crime',
    intensityBadge: 'BEZ LITOŚCI',
    intensityDefault: 3,
    banner: '/themes/hotel.jpg',
    canvasMode: 'spotlight',
    audioBank: 'crime',
    stampDefault: 'TAJNE AKTA',
    accentHex: '#b8860b',
    bgHex: '#1c1213',
  },
  {
    slug: 'horror',
    label: 'Czarna Przerwa',
    slogan: 'Spalone korki, urwany alarm i obcy głos na dyktafonie.',
    category: 'horror',
    intensityBadge: 'GROZA 4/4',
    intensityDefault: 4,
    banner: '/themes/horror.jpg',
    canvasMode: 'dust',
    audioBank: 'horror',
    stampDefault: 'AMBUSH',
    accentHex: '#b91c1c',
    bgHex: '#170c0e',
  },
  {
    slug: 'occult',
    label: 'Stara Chata',
    slogan: 'Popiół na ołtarzu, dzwon i puste łóżka w starej chacie.',
    category: 'horror',
    intensityBadge: 'GROZA 4/4',
    intensityDefault: 4,
    banner: '/themes/occult.jpg',
    canvasMode: 'spotlight',
    audioBank: 'horror',
    stampDefault: 'KŁAMSTWO',
    accentHex: '#a16207',
    bgHex: '#14100d',
  },
  {
    slug: 'scifi',
    label: 'Śluza B',
    slogan: 'Ręcznie odcięty tlen, czarny log i karta martwego oficera.',
    category: 'scifi',
    intensityBadge: 'OSTRE 3/4',
    intensityDefault: 3,
    banner: '/themes/scifi.jpg',
    canvasMode: 'glitch',
    audioBank: 'scifi',
    stampDefault: 'SABOTAŻ',
    accentHex: '#0ea5e9',
    bgHex: '#0a1622',
  },
  {
    slug: 'cyber',
    label: 'Zero-Day',
    slogan: 'Wyczyszczony serwer, klucz zero-day i zdrada w darknecie.',
    category: 'scifi',
    intensityBadge: 'BEZ LITOŚCI',
    intensityDefault: 3,
    banner: '/themes/cyber.jpg',
    canvasMode: 'glitch',
    audioBank: 'scifi',
    stampDefault: 'SPALONE',
    accentHex: '#06b6d4',
    bgHex: '#08131a',
  },
  {
    slug: 'fantasy',
    label: 'Pusta Kasa Gildii',
    slogan: 'Trucizna w kuflu, cudzy sztylet i pusta kasa gildii.',
    category: 'unhinged',
    intensityBadge: 'OSTRE 3/4',
    intensityDefault: 3,
    banner: '/themes/fantasy.jpg',
    canvasMode: 'spotlight',
    audioBank: 'party',
    stampDefault: 'WERDYKT',
    accentHex: '#eab308',
    bgHex: '#161224',
  },
  {
    slug: 'custom',
    label: 'Własna Sprawa',
    slogan: 'Wpisz miejsce i dobierz nastrój — bez żadnych barier.',
    category: 'unhinged',
    intensityBadge: 'DOWOLNY',
    intensityDefault: 3,
    banner: '/themes/custom.jpg',
    canvasMode: 'spotlight',
    audioBank: 'crime',
    stampDefault: 'ZAMKNIĘTO',
    accentHex: '#f97316',
    bgHex: '#1c120d',
  },
];

export const CUSTOM_MOOD_CHIPS = [
  'brudny thriller',
  'czarny humor',
  'paranoja',
  'bez litości',
  'nocna burza',
  '18+ biesiada',
];

export const QUICK_SCENARIOS: Array<{
  id: string;
  label: string;
  theme: ThemeSlug;
  intensity: IntensityLevel;
  mode: GameMode;
}> = [
  { id: 'qs-prl', label: 'PRL: Krew przy zsypie', theme: 'prl', intensity: 3, mode: 'solo_noir' },
  { id: 'qs-classic', label: 'Dworek: Zatrute wino', theme: 'classic', intensity: 2, mode: 'solo_noir' },
  { id: 'qs-spy', label: 'Szpieg: Martwy kurier', theme: 'spy', intensity: 3, mode: 'solo_interrogate' },
  { id: 'qs-cyber', label: 'Cyber: Zdrada zero-day', theme: 'cyber', intensity: 4, mode: 'solo_action' },
  { id: 'qs-wesele', label: 'Wesele 18+: Zniknięta młoda', theme: 'wesele', intensity: 4, mode: 'pass_play' },
  { id: 'qs-hotel', label: 'Hotel: Wycięte nagranie', theme: 'hotel', intensity: 3, mode: 'solo_noir' },
  { id: 'qs-horror', label: 'Groza: Zamknięta kotłownia', theme: 'horror', intensity: 4, mode: 'solo_action' },
  { id: 'qs-scifi', label: 'Orbita: Sabotaż chłodni', theme: 'scifi', intensity: 3, mode: 'solo_interrogate' },
];

export const INTENSITY_META: Array<{
  level: IntensityLevel;
  label: string;
  color: string;
  desc: string;
  temp: number;
}> = [
  {
    level: 1,
    label: 'CHŁODNY',
    color: '#0d9488',
    desc: 'Logika i czyste dowody bez ambushu.',
    temp: 0.55,
  },
  {
    level: 2,
    label: 'OSTRY',
    color: '#d97706',
    desc: 'Twardsze riposty i fałszywe tropy.',
    temp: 0.72,
  },
  {
    level: 3,
    label: 'BEZ LITOŚCI',
    color: '#ea580c',
    desc: 'Auto Mid-Round Ambush i palone dowody.',
    temp: 0.85,
  },
  {
    level: 4,
    label: 'TOTALNA JAZDA 18+',
    color: '#dc2626',
    desc: 'Maksymalna presja, ostre fanty 18+ i zero taryfy ulgowej.',
    temp: 0.95,
  },
];

export const NARRATORS: Array<{
  id: NarratorStyle;
  label: string;
  sharpness: string;
  tone: string;
  sample: string;
}> = [
  {
    id: 'noir',
    label: 'Noir',
    sharpness: 'ZIMNY',
    tone: 'Cięte zdania, sucha ironia i dyktafon na stole.',
    sample: 'Klamka była ciepła. Ktoś wyszedł przed chwilą i źle skłamał.',
  },
  {
    id: 'kronikarz',
    label: 'Złośliwy kronikarz',
    sharpness: 'JAD',
    tone: 'Sarkastyczne komentarze pod każdą słabą wymówkę.',
    sample: 'Cudowna bajka. Brakuje tylko smoka i alibi sprzed kwadransa.',
  },
  {
    id: 'przyrodniczy',
    label: 'Przyrodniczy',
    sharpness: 'SPOKÓJ',
    tone: 'Obserwacja jak o stadzie zaskoczonym przy wodopoju.',
    sample: 'Samiec alibi nerwowo mruga. To znak zbliżającej się wpadki.',
  },
  {
    id: 'reporter',
    label: 'Reporter TV',
    sharpness: 'FLASH',
    tone: 'Szybkie wejścia na żywo i presja zegara.',
    sample: 'Ostatnia minuta. Nowy dowód właśnie rozwalił wersję świadka.',
  },
  {
    id: 'wujek',
    label: 'Cyniczny wujek',
    sharpness: '18+ OSTRO',
    tone: 'Bezpośredni komentarz bez cenzury dla kombinatorów.',
    sample: 'Młody, nie ściemniaj. Takie bajki to opowiadaj po północy.',
  },
];

export interface ModeMeta {
  id: GameMode;
  label: string;
  shortDesc: string;
  group: 'solo' | 'pass' | 'party';
  minPlayers: number;
  maxPlayers: number;
}

export const GAME_MODES: ModeMeta[] = [
  { id: 'solo_noir', label: 'Śledztwo Noir', shortDesc: '4 NPC, 3 lupy, Konfrontacja dowodem.', group: 'solo', minPlayers: 1, maxPlayers: 1 },
  { id: 'solo_action', label: 'Interaktywna akcja', shortDesc: 'Sceny A/B/C z paskami Nerwów i Presji.', group: 'solo', minPlayers: 1, maxPlayers: 1 },
  { id: 'solo_interrogate', label: 'Wyłap kłamstwo', shortDesc: '3 rundy zeznań — wskaż fałsz.', group: 'solo', minPlayers: 1, maxPlayers: 1 },
  { id: 'pass_play', label: 'Pass & Play (1 tel.)', shortDesc: '2–8 graczy w kółko z kurtyną i odciskiem.', group: 'pass', minPlayers: 2, maxPlayers: 8 },
  { id: 'duo_coop', label: 'Kooperacja vs AI', shortDesc: '2 telefony, osobne tajne poszlaki.', group: 'party', minPlayers: 2, maxPlayers: 2 },
  { id: 'duo_duel', label: 'Pojedynek: Kto kłamie?', shortDesc: '3 pytania A/B/C/D o fakty.', group: 'party', minPlayers: 2, maxPlayers: 2 },
  { id: 'duo_blackmail', label: 'Wojna szantażystów', shortDesc: '1v1 — rozbrój hak przeciwnika.', group: 'party', minPlayers: 2, maxPlayers: 2 },
  { id: 'party_saboteur', label: 'Sabotażysta', shortDesc: 'Zdrajca przeciw reszcie stołu.', group: 'party', minPlayers: 3, maxPlayers: 12 },
  { id: 'party_liars', label: 'Każdy kłamie', shortDesc: 'Wszyscy mają brudne sekrety.', group: 'party', minPlayers: 3, maxPlayers: 12 },
  { id: 'party_chain', label: 'Łańcuch szantażu', shortDesc: 'Każdy ma hak na kolejną osobę.', group: 'party', minPlayers: 3, maxPlayers: 12 },
  { id: 'party_coop', label: 'Kooperacja Ekipy', shortDesc: 'Stół kontra 4 podejrzanych NPC.', group: 'party', minPlayers: 3, maxPlayers: 12 },
  { id: 'party_double', label: 'Podwójna gra', shortDesc: 'Tajne pary i sprzeczne cele.', group: 'party', minPlayers: 4, maxPlayers: 12 },
  { id: 'party_court', label: 'Sąd kapturowy', shortDesc: 'Gorące krzesło i tajny wyrok.', group: 'party', minPlayers: 4, maxPlayers: 12 },
];

export const DEFAULT_SETTINGS: GameSettings = {
  theme: 'prl',
  customTheme: '',
  customMoodChips: [],
  mode: 'solo_noir',
  narrator: 'noir',
  intensity: 4,
  ambushEnabled: true,
  aiDeception: true,
  hardcoreLimit: true,
  tempoPreset: 'none',
  rounds: 5,
  roundMinutes: 0,
  humor: '18+',
  absurd: 'odjazd',
  twistPace: 'ostre',
  voteStyle: 'tajne',
  penaltiesEnabled: true,
  apiUsage: 'dynamic',
  audioEnabled: true,
  sfxEnabled: true,
  sfxVolume: 1,
  ambientEnabled: true,
  ambientVolume: 1,
  speechRate: 1.35,
  subtitlesOnly: false,
  reducedMotion: false,
  mechanics: {
    evidenceAndItems: true,
    specialAbility: true,
    silentReport: true,
    secretLeaks: true,
    hotSeat: true,
    forbiddenWord: true,
    redHerrings: true,
    silentSabotage: true,
  },
};

export const AVATAR_PALETTE = [
  '#d97706',
  '#b91c1c',
  '#0d9488',
  '#ca8a04',
  '#0ea5e9',
  '#9f1239',
  '#c2410c',
  '#eab308',
];

export function getThemeMeta(slug: ThemeSlug): ThemeMeta {
  return THEMES.find((t) => t.slug === slug) ?? THEMES[0];
}

export function getIntensityMeta(level: IntensityLevel) {
  return INTENSITY_META.find((i) => i.level === level) ?? INTENSITY_META[2];
}

