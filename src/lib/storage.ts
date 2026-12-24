import {
  FinaleResponseSchema,
  GamePhaseSchema,
  GameSettingsSchema,
  IntroResponseSchema,
  SCHEMA_VERSION,
  TwistBeatSchema,
  type PassPlayActiveState,
  type SoloActiveState,
  type SoloHistoryEntry,
  type SoloStats,
} from '@/src/types/game';

const KEYS = {
  active: 'lobo_soloActive_v1',
  passPlay: 'lobo_passPlay_v1',
  history: 'lobo_soloHistory_v1',
  stats: 'lobo_soloStats_v1',
  pastThemes: 'lobo_pastThemes_v1',
  profile: 'lobo_profile_v1',
};

export interface PlayerProfile {
  nick: string;
  trait: string;
  color: string;
  avatar: string;
}

export interface ArchiveExportBundle {
  schemaVersion: number;
  exportedAt: string;
  history: SoloHistoryEntry[];
  stats: SoloStats;
  pastThemes: string[];
  profile: PlayerProfile;
}

const DEFAULT_STATS: SoloStats = {
  schemaVersion: SCHEMA_VERSION,
  played: 0,
  won: 0,
  bestScore: 0,
  totalScore: 0,
  currentStreak: 0,
  bestStreak: 0,
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): { ok: boolean; quotaExceeded?: boolean } {
  if (typeof window === 'undefined') return { ok: false };
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
    return { ok: false, quotaExceeded: isQuota };
  }
}

function safeRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore removal errors
  }
}

export function loadSoloActive(): SoloActiveState | null {
  const data = safeRead<Partial<SoloActiveState> | null>(KEYS.active, null);
  if (
    !data ||
    data.schemaVersion !== SCHEMA_VERSION ||
    typeof data.gameId !== 'string' ||
    !data.gameId ||
    !Number.isFinite(data.startedAt)
  ) {
    return null;
  }

  const settings = GameSettingsSchema.safeParse(data.settings);
  const caseData = IntroResponseSchema.safeParse(data.caseData);
  const phase = GamePhaseSchema.safeParse(data.phase);
  if (!settings.success || !caseData.success || !phase.success) return null;

  const finale =
    data.finale === null || data.finale === undefined
      ? null
      : FinaleResponseSchema.safeParse(data.finale);
  if (finale && finale !== null && !finale.success) return null;

  const asStringArray = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 100) : [];
  const asCount = (value: unknown, fallback: number, min: number, max: number): number =>
    Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max ? Number(value) : fallback;
  const objectRecord = <T>(value: unknown): Record<string, T> =>
    value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, T>) : {};

  return {
    ...(data as SoloActiveState),
    settings: settings.data,
    caseData: caseData.data,
    phase: phase.data,
    finale: finale && finale !== null ? finale.data : null,
    round: asCount(data.round, 1, 1, 5),
    lupyLeft: asCount(data.lupyLeft, 3, 0, 3),
    revealedEvidenceIds: asStringArray(data.revealedEvidenceIds),
    revealedNpcIds: asStringArray(data.revealedNpcIds),
    interrogationChoices: Array.isArray(data.interrogationChoices)
      ? data.interrogationChoices.filter((n): n is number => Number.isSafeInteger(n) && n >= -1 && n <= 3).slice(0, 5)
      : [],
    tension: typeof data.tension === 'number' && Number.isFinite(data.tension)
      ? Math.max(0, Math.min(100, data.tension))
      : settings.data.intensity * 8,
    npcStates: objectRecord(data.npcStates),
    npcMemory: objectRecord(data.npcMemory),
    burnedEvidenceIds: asStringArray(data.burnedEvidenceIds),
    pinnedEvidenceIds: asStringArray(data.pinnedEvidenceIds),
    protectedEvidenceId: typeof data.protectedEvidenceId === 'string' ? data.protectedEvidenceId : undefined,
    abilityUsed: Boolean(data.abilityUsed),
    leaksUnlocked: asStringArray(data.leaksUnlocked),
    testedPairs: Array.isArray(data.testedPairs)
      ? data.testedPairs
          .filter(
            (item): item is { npcId: string; evidenceId: string; outcome: 'hit' | 'miss'; note: string } =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof item.npcId === 'string' &&
              typeof item.evidenceId === 'string' &&
              (item.outcome === 'hit' || item.outcome === 'miss') &&
              typeof item.note === 'string'
          )
          .slice(0, 32)
      : [],
    confrontMistakes: asCount(data.confrontMistakes, 0, 0, 20),
    confrontBonus: asCount(data.confrontBonus, 0, 0, 1000),
    customQuestionsUsed: asCount(data.customQuestionsUsed, 0, 0, 5),
    ambushFired: Boolean(data.ambushFired),
  };
}

export function saveSoloActive(state: SoloActiveState | null): { ok: boolean; quotaExceeded?: boolean } {
  if (!state) {
    safeRemove(KEYS.active);
    return { ok: true };
  }
  return safeWrite(KEYS.active, { ...state, schemaVersion: SCHEMA_VERSION });
}

export function loadPassPlay(): PassPlayActiveState | null {
  const data = safeRead<Partial<PassPlayActiveState> | null>(KEYS.passPlay, null);
  if (
    !data ||
    data.schemaVersion !== SCHEMA_VERSION ||
    typeof data.gameId !== 'string' ||
    !data.gameId ||
    !Array.isArray(data.players) ||
    data.players.length < 2 ||
    data.players.length > 8 ||
    !Array.isArray(data.twists)
  ) {
    return null;
  }

  const rawTwists = data.twists as PassPlayActiveState['twists'];
  const settings = GameSettingsSchema.safeParse(data.settings);
  if (!settings.success) return null;
  const stage = ['setup', 'deal', 'play', 'vote', 'finale'].includes(String(data.stage));
  const playersValid = data.players.every((player) => {
    if (!player || typeof player !== 'object' || Array.isArray(player)) return false;
    const p = player as unknown as Record<string, unknown>;
    return (
      typeof p.id === 'string' &&
      typeof p.nick === 'string' &&
      typeof p.roleTitle === 'string' &&
      typeof p.isCulprit === 'boolean' &&
      typeof p.secret === 'string' &&
      typeof p.objective === 'string' &&
      typeof p.item === 'string' &&
      typeof p.forbiddenWord === 'string' &&
      typeof p.voteTarget === 'string'
    );
  });
  const parsedTwists: PassPlayActiveState['twists'] = [];
  for (const twist of rawTwists) {
    const parsedTwist = TwistBeatSchema.safeParse(twist);
    if (!parsedTwist.success) return null;
    parsedTwists.push(parsedTwist.data);
  }
  const finale =
    data.finale === null || data.finale === undefined
      ? null
      : FinaleResponseSchema.safeParse(data.finale);

  if (
    !stage ||
    !playersValid ||
    !Number.isSafeInteger(data.currentIndex) ||
    Number(data.currentIndex) < 0 ||
    Number(data.currentIndex) >= data.players.length ||
    !Number.isSafeInteger(data.activeTwistIndex) ||
    Number(data.activeTwistIndex) < -1 ||
    Number(data.activeTwistIndex) >= rawTwists.length ||
    typeof data.tension !== 'number' ||
    !Number.isFinite(data.tension) ||
    data.tension < 0 ||
    data.tension > 100 ||
    (finale !== null && !finale.success)
  ) {
    return null;
  }

  return {
    ...(data as PassPlayActiveState),
    settings: settings.data,
    twists: parsedTwists,
    finale: finale && finale !== null ? finale.data : null,
  };
}

export function savePassPlay(state: PassPlayActiveState | null): { ok: boolean; quotaExceeded?: boolean } {
  if (!state) {
    safeRemove(KEYS.passPlay);
    return { ok: true };
  }
  return safeWrite(KEYS.passPlay, { ...state, schemaVersion: SCHEMA_VERSION });
}

export function loadSoloHistory(): SoloHistoryEntry[] {
  const raw = safeRead<SoloHistoryEntry[]>(KEYS.history, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isValidHistoryEntry).slice(0, 25);
}

export function pushSoloHistory(entry: SoloHistoryEntry): SoloHistoryEntry[] {
  const prev = loadSoloHistory();
  const normalized: SoloHistoryEntry = { ...entry, schemaVersion: SCHEMA_VERSION };
  const next = [normalized, ...prev.filter((e) => e.id !== entry.id)].slice(0, 25);
  safeWrite(KEYS.history, next);
  return next;
}

export function loadSoloStats(): SoloStats {
  const raw = safeRead<Partial<SoloStats> | null>(KEYS.stats, null);
  if (!raw || raw.schemaVersion !== SCHEMA_VERSION) {
    return { ...DEFAULT_STATS };
  }
  const asSafeCount = (value: unknown) =>
    Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : 0;
  const played = asSafeCount(raw.played);
  return {
    schemaVersion: SCHEMA_VERSION,
    played,
    won: Math.min(played, asSafeCount(raw.won)),
    bestScore: asSafeCount(raw.bestScore),
    totalScore: asSafeCount(raw.totalScore),
    currentStreak: Math.min(played, asSafeCount(raw.currentStreak)),
    bestStreak: Math.max(
      Math.min(played, asSafeCount(raw.currentStreak)),
      asSafeCount(raw.bestStreak)
    ),
  };
}

export function updateSoloStats(won: boolean, score: number): SoloStats {
  const prev = loadSoloStats();
  const currentStreak = won ? prev.currentStreak + 1 : 0;
  const next: SoloStats = {
    schemaVersion: SCHEMA_VERSION,
    played: prev.played + 1,
    won: prev.won + (won ? 1 : 0),
    bestScore: Math.max(prev.bestScore, score),
    totalScore: prev.totalScore + score,
    currentStreak,
    bestStreak: Math.max(prev.bestStreak, currentStreak),
  };
  safeWrite(KEYS.stats, next);
  return next;
}

export function loadPastThemes(): string[] {
  const raw = safeRead<string[]>(KEYS.pastThemes, []);
  return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
}

export function pushPastTheme(themeKey: string): string[] {
  const prev = loadPastThemes();
  const next = [themeKey, ...prev.filter((k) => k !== themeKey)].slice(0, 15);
  safeWrite(KEYS.pastThemes, next);
  return next;
}

const DEFAULT_PROFILE: PlayerProfile = {
  nick: '',
  trait: 'Trzyma pokerową twarz',
  color: '#d97706',
  avatar: '',
};

function normalizeProfile(value: unknown): PlayerProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...DEFAULT_PROFILE };
  }

  const raw = value as Record<string, unknown>;
  return {
    nick: typeof raw.nick === 'string' ? raw.nick.trim().slice(0, 40) : DEFAULT_PROFILE.nick,
    trait: typeof raw.trait === 'string' ? raw.trait.trim().slice(0, 80) : DEFAULT_PROFILE.trait,
    color:
      typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color)
        ? raw.color
        : DEFAULT_PROFILE.color,
    avatar:
      typeof raw.avatar === 'string' && raw.avatar.length <= 50_000
        ? raw.avatar
        : DEFAULT_PROFILE.avatar,
  };
}

export function loadProfile(): PlayerProfile {
  return normalizeProfile(safeRead<unknown>(KEYS.profile, DEFAULT_PROFILE));
}

export function saveProfile(profile: PlayerProfile): { ok: boolean; quotaExceeded?: boolean } {
  return safeWrite(KEYS.profile, normalizeProfile(profile));
}

export function resetArchive(): void {
  safeRemove(KEYS.active);
  safeRemove(KEYS.passPlay);
  safeRemove(KEYS.history);
  safeRemove(KEYS.stats);
  safeRemove(KEYS.pastThemes);
}

export function exportArchiveJson(): string {
  const bundle: ArchiveExportBundle = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    history: loadSoloHistory(),
    stats: loadSoloStats(),
    pastThemes: loadPastThemes(),
    profile: loadProfile(),
  };
  return JSON.stringify(bundle, null, 2);
}

function writeArchiveAtomically(entries: Array<[string, unknown]>): { ok: boolean; quotaExceeded?: boolean } {
  if (typeof window === 'undefined') return { ok: false };

  const previous = new Map<string, string | null>();
  try {
    for (const [key] of entries) previous.set(key, window.localStorage.getItem(key));

    for (const [key, value] of entries) {
      const result = safeWrite(key, value);
      if (!result.ok) {
        for (const [restoreKey, oldValue] of previous) {
          try {
            if (oldValue === null) window.localStorage.removeItem(restoreKey);
            else window.localStorage.setItem(restoreKey, oldValue);
          } catch {
            // Best-effort rollback; report the original storage failure below.
          }
        }
        return result;
      }
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

function isValidStats(value: unknown): value is SoloStats {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const stats = value as Record<string, unknown>;
  const numericKeys = ['played', 'won', 'bestScore', 'totalScore', 'currentStreak', 'bestStreak'];
  return (
    stats.schemaVersion === SCHEMA_VERSION &&
    numericKeys.every((key) => Number.isSafeInteger(stats[key]) && Number(stats[key]) >= 0) &&
    Number(stats.won) <= Number(stats.played) &&
    Number(stats.bestStreak) >= Number(stats.currentStreak)
  );
}

function isValidHistoryEntry(value: unknown): value is SoloHistoryEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  return (
    entry.schemaVersion === SCHEMA_VERSION &&
    typeof entry.id === 'string' &&
    entry.id.length > 0 &&
    typeof entry.dateIso === 'string' &&
    Number.isFinite(Date.parse(entry.dateIso)) &&
    typeof entry.title === 'string' &&
    typeof entry.theme === 'string' &&
    typeof entry.mode === 'string' &&
    typeof entry.won === 'boolean' &&
    Number.isSafeInteger(entry.score) &&
    Number(entry.score) >= 0 &&
    typeof entry.rankTitle === 'string' &&
    typeof entry.culpritName === 'string'
  );
}

export function importArchiveJson(rawJson: string): { ok: boolean; message: string } {
  if (rawJson.length > 1_000_000) {
    return { ok: false, message: 'Plik archiwum przekracza limit 1 MB.' };
  }

  try {
    const parsed = JSON.parse(rawJson) as Partial<ArchiveExportBundle>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) {
      return { ok: false, message: 'Nieobsługiwana wersja pliku archiwum.' };
    }

    const entries: Array<[string, unknown]> = [];
    if (Array.isArray(parsed.history)) {
      const valid = parsed.history.filter(isValidHistoryEntry).slice(0, 25);
      if (valid.length !== parsed.history.length) {
        return { ok: false, message: 'Archiwum zawiera nieprawidłowe wpisy historii.' };
      }
      entries.push([KEYS.history, valid]);
    }
    if (parsed.stats !== undefined) {
      if (!isValidStats(parsed.stats)) {
        return { ok: false, message: 'Archiwum zawiera nieprawidłowe statystyki.' };
      }
      entries.push([KEYS.stats, parsed.stats]);
    }
    if (parsed.pastThemes !== undefined) {
      if (!Array.isArray(parsed.pastThemes) || parsed.pastThemes.some((x) => typeof x !== 'string')) {
        return { ok: false, message: 'Archiwum zawiera nieprawidłową listę motywów.' };
      }
      entries.push([KEYS.pastThemes, parsed.pastThemes.slice(0, 15)]);
    }
    if (parsed.profile !== undefined) {
      if (
        !parsed.profile ||
        typeof parsed.profile !== 'object' ||
        Array.isArray(parsed.profile) ||
        typeof (parsed.profile as unknown as Record<string, unknown>).nick !== 'string'
      ) {
        return { ok: false, message: 'Archiwum zawiera nieprawidłowy profil.' };
      }
      entries.push([KEYS.profile, normalizeProfile(parsed.profile)]);
    }

    if (entries.length === 0) {
      return { ok: false, message: 'Plik nie zawiera danych archiwum do importu.' };
    }

    const write = writeArchiveAtomically(entries);
    if (!write.ok) {
      return {
        ok: false,
        message: write.quotaExceeded
          ? 'Brak miejsca w pamięci przeglądarki. Niczego nie zaimportowano.'
          : 'Przeglądarka zablokowała zapis. Niczego nie zaimportowano.',
      };
    }

    return { ok: true, message: 'Archiwum wczytane poprawnie.' };
  } catch {
    return { ok: false, message: 'Uszkodzony plik JSON.' };
  }
}
