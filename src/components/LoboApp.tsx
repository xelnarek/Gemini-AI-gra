'use client';

import { useEffect, useState } from 'react';
import { Crosshair, History, Settings, Volume2, VolumeX } from 'lucide-react';
import { AtmosphereCanvas } from './AtmosphereCanvas';
import { StampBadge } from './DossierSvg';
import { FinaleView } from './FinaleView';
import { FirebaseSetupModal } from './FirebaseSetupModal';
import { HomeHero } from './HomeHero';
import { MultiRoomView } from './MultiRoomView';
import { PassPlayView } from './PassPlayView';
import { HistoryModal, ProfileModal } from './ProfileHistoryModals';
import { MotionConfig, motion } from 'motion/react';
import { SettingsDrawer, type SettingsTab } from './SettingsDrawer';
import { SoloGameView } from './SoloGameView';
import { ThemeGridSection } from './ThemeGridSection';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import { audioEngine } from '@/src/lib/audio';
import { fetchJsonWithRetry } from '@/src/lib/solo-api';
import { createSvgAvatarDataUrl } from '@/src/lib/avatar';
import { DEFAULT_SETTINGS, THEMES } from '@/src/lib/constants';
import { generateCaseEvent } from '@/src/lib/case-events';
import {
  authFetch,
  createRoomInFirestore,
  ensureAnonymousUid,
  isAuthConfigured,
  isFirebaseConfigured,
  joinRoomInFirestore,
  signInWithGoogle,
  signOutAccount,
  subscribeAuthState,
} from '@/src/lib/firebase';
import type { CloudLeaderboardItem, CloudPassPlayEntry } from './ProfileHistoryModals';
import { isValidRoomCode } from '@/src/lib/rules';
import {
  loadPassPlay,
  loadPastThemes,
  loadProfile,
  loadSoloActive,
  loadSoloHistory,
  loadSoloStats,
  pushPastTheme,
  pushSoloHistory,
  saveProfile,
  saveSoloActive,
  updateSoloStats,
} from '@/src/lib/storage';
import {
  SCHEMA_VERSION,
  type FinaleResponse,
  type GameSettings,
  type IntroResponse,
  type PassPlayActiveState,
  type SoloActiveState,
  type SoloHistoryEntry,
  type SoloStats,
  type ThemeCategory,
  type ThemeSlug,
} from '@/src/types/game';

export function LoboApp() {
  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [nick, setNick] = useState('');
  const [trait, setTrait] = useState('Trzyma pokerową twarz');
  const [color, setColor] = useState('#d97706');
  const [avatar, setAvatar] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ThemeCategory>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('intensity');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [firebaseModalOpen, setFirebaseModalOpen] = useState(false);
  const [passPlayOpen, setPassPlayOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<'start' | 'scenarios' | 'modes' | 'themes'>('start');
  const [previewTheme, setPreviewTheme] = useState<ThemeSlug | null>(null);
  const [previewStage, setPreviewStage] = useState<NoirCameraStage | null>(null);
  const [savedSolo, setSavedSolo] = useState<SoloActiveState | null>(null);
  const [savedPassPlay, setSavedPassPlay] = useState<PassPlayActiveState | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [storageWarning, setStorageWarning] = useState('');

  const [soloActive, setSoloActive] = useState<SoloActiveState | null>(null);
  const [soloHistory, setSoloHistory] = useState<SoloHistoryEntry[]>([]);
  const [soloStats, setSoloStats] = useState<SoloStats>({
    schemaVersion: SCHEMA_VERSION,
    played: 0,
    won: 0,
    bestScore: 0,
    totalScore: 0,
    currentStreak: 0,
    bestStreak: 0,
  });
  const [multiSession, setMultiSession] = useState<{ roomCode: string; uid: string } | null>(null);
  const [authUser, setAuthUser] = useState<{ uid: string; displayName: string | null; email: string | null } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [cloudLeaderboard, setCloudLeaderboard] = useState<CloudLeaderboardItem[]>([]);
  const [cloudPassPlayHistory, setCloudPassPlayHistory] = useState<CloudPassPlayEntry[]>([]);
  const [sceneStage, setSceneStage] = useState<NoirCameraStage | null>(null);

  const fetchCloudArchive = async (signedIn: boolean) => {
    try {
      const url = signedIn ? '/api/archive' : '/api/archive?scope=leaderboard';
      const res = signedIn ? await authFetch(url) : await fetch(url);
      if (!res.ok) return;
      const data = (await res.json()) as {
        stats?: Partial<SoloStats>;
        soloHistory?: SoloHistoryEntry[];
        passPlayHistory?: CloudPassPlayEntry[];
        leaderboard?: CloudLeaderboardItem[];
      };
      if (Array.isArray(data.leaderboard)) setCloudLeaderboard(data.leaderboard);
      if (signedIn) {
        if (Array.isArray(data.passPlayHistory)) setCloudPassPlayHistory(data.passPlayHistory);
        if (Array.isArray(data.soloHistory) && data.soloHistory.length > 0) {
          setSoloHistory((local) => {
            const seen = new Set(local.map((entry) => entry.id));
            const merged = [...local];
            for (const row of data.soloHistory ?? []) {
              if (!seen.has(row.id)) merged.push(row);
            }
            merged.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
            return merged.slice(0, 50);
          });
        }
        if (data.stats && typeof data.stats.played === 'number') {
          const remoteStats = data.stats;
          setSoloStats((local) => ({
            schemaVersion: SCHEMA_VERSION,
            played: Math.max(local.played, remoteStats.played ?? 0),
            won: Math.max(local.won, remoteStats.won ?? 0),
            bestScore: Math.max(local.bestScore, remoteStats.bestScore ?? 0),
            totalScore: Math.max(local.totalScore, remoteStats.totalScore ?? 0),
            currentStreak: Math.max(local.currentStreak, remoteStats.currentStreak ?? 0),
            bestStreak: Math.max(local.bestStreak, remoteStats.bestStreak ?? 0),
          }));
        }
      }
    } catch {
      // Cloud sync stays silent so offline play is never interrupted.
    }
  };

  const syncArchive = () => {
    setSoloHistory(loadSoloHistory());
    setSoloStats(loadSoloStats());
    setSavedSolo(loadSoloActive());
    setSavedPassPlay(loadPassPlay());
  };

  const startSoloCase = async (overrideSettings?: GameSettings) => {
    if (loading) return;
    const cfg = overrideSettings ?? settings;
    setLoading(true);
    setErrorMsg('');
    try {
      const payload = await fetchJsonWithRetry<IntroResponse>(
        '/api/gm/intro',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settings: cfg, players: [], pastThemes: loadPastThemes() }),
        },
        { timeoutMs: 28000, retries: 1 }
      );
      if (!payload || typeof payload !== 'object' || !('gameId' in payload)) {
        throw new Error('Serwer zwrócił niekompletne dane sprawy. Spróbuj ponownie.');
      }
      const intro = payload;
      pushPastTheme(intro.themeKey);
      if (intro.caseId && intro.caseId !== intro.themeKey) {
        pushPastTheme(intro.caseId);
      }
      const nextState: SoloActiveState = {
        schemaVersion: SCHEMA_VERSION,
        gameId: intro.gameId,
        caseData: intro,
        settings: cfg,
        phase: 'round',
        startedAt: Date.now(),
        round: 1,
        lupyLeft: 3,
        revealedEvidenceIds: [],
        revealedNpcIds: [],
        notes: '',
        dossierOpened: false,
        dynamicAnswers: [],
        twistHistory: [],
        activeEvent: generateCaseEvent(intro.gameId, 1, 'solo', {
          caseTitle: intro.title,
          theme: cfg.theme,
          settingLabel: intro.settingLabel,
          suspects: intro.suspects,
          evidence: intro.evidence,
        }),
        caseEventIndex: 1,
        caseEventLog: [],
        sceneIndex: 0,
        nerves: 20,
        suspicion: 15,
        actionScore: 0,
        actionLog: [],
        interrogationIndex: 0,
        interrogationChoices: [],
        interrogationHits: 0,
        interrogationStreak: 0,
        maxStreak: 0,
        interrogationFeedback: '',
        tension: cfg.intensity * 8,
        npcStates: {},
        npcMemory: {},
        burnedEvidenceIds: [],
        pinnedEvidenceIds: [],
        protectedEvidenceId: undefined,
        abilityUsed: false,
        testedPairs: [],
        leaksUnlocked: [],
        confrontMistakes: 0,
        confrontBonus: 0,
        customQuestionsUsed: 0,
        ambushFired: false,
        finale: null,
      };
      setSoloActive(nextState);
      setSavedSolo(nextState);
      const saved = saveSoloActive(nextState);
      setStorageWarning(
        saved.ok
          ? ''
          : saved.quotaExceeded
            ? 'Pamięć przeglądarki jest pełna — bieżąca sprawa nie została zapisana. Zwolnij miejsce lub eksportuj archiwum.'
            : 'Przeglądarka zablokowała zapis bieżącej sprawy. Nie zamykaj karty, jeśli chcesz kontynuować.'
      );
      void audioEngine.requestWakeLock();
      audioEngine.playSfx('stampSlam', cfg.sfxEnabled);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Błąd ładowania akt.';
      setErrorMsg(
        e instanceof TypeError
          ? 'Nie można połączyć się z serwerem. Sprawdź internet i konfigurację wdrożenia aplikacji.'
          : message
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const savedProfile = loadProfile();
    const persistedSolo = loadSoloActive();
    const persistedPp = loadPassPlay();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const shouldAutoStart = params.get('autostart') === '1' && !persistedSolo;

    queueMicrotask(() => {
      setMounted(true);
      setNick(savedProfile.nick);
      setTrait(savedProfile.trait);
      setColor(savedProfile.color);
      setAvatar(savedProfile.avatar);
      if (persistedSolo) {
        const restoredSolo = persistedSolo.activeEvent === undefined
          ? {
              ...persistedSolo,
              activeEvent: generateCaseEvent(
                persistedSolo.gameId,
                persistedSolo.caseEventIndex ?? 1,
                'solo',
                {
                  caseTitle: persistedSolo.caseData.title,
                  theme: persistedSolo.settings.theme,
                  settingLabel: persistedSolo.caseData.settingLabel,
                  suspects: persistedSolo.caseData.suspects,
                  evidence: persistedSolo.caseData.evidence.map((item) => ({
                    ...item,
                    isRevealed: item.isRevealed || persistedSolo.revealedEvidenceIds.includes(item.id),
                    burned: Boolean(item.burned) || persistedSolo.burnedEvidenceIds.includes(item.id),
                  })),
                  revealedEvidenceIds: persistedSolo.revealedEvidenceIds,
                  burnedEvidenceIds: persistedSolo.burnedEvidenceIds,
                }
              ),
              caseEventIndex: persistedSolo.caseEventIndex ?? 1,
            }
          : persistedSolo;
        setSavedSolo(restoredSolo);
      }
      if (persistedPp) setSavedPassPlay(persistedPp);
      setSoloHistory(loadSoloHistory());
      setSoloStats(loadSoloStats());
      if (roomParam) setJoinCode(roomParam.toUpperCase().slice(0, 5));
    });

    const unbindVoices = audioEngine.initVoicesListener();
    const unbindWake = audioEngine.bindWakeLockResume();
    const unbindAuth = subscribeAuthState((user) => {
      if (user && !user.isAnonymous) {
        setAuthUser({ uid: user.uid, displayName: user.displayName, email: user.email });
        void fetchCloudArchive(true);
      } else {
        setAuthUser(null);
        setCloudPassPlayHistory([]);
        void fetchCloudArchive(false);
      }
    });
    if (shouldAutoStart) queueMicrotask(() => void startSoloCase(DEFAULT_SETTINGS));
    return () => {
      unbindVoices();
      unbindWake();
      unbindAuth();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', previewTheme ?? settings.theme);
    }
  }, [settings.theme, previewTheme]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (loading) document.body.dataset.state = 'loading';
      else if (soloActive?.finale) document.body.dataset.state = 'gameover';
      else if (soloActive || multiSession || passPlayOpen) document.body.dataset.state = 'playing';
      else document.body.dataset.state = 'title';
    }
  }, [loading, soloActive, multiSession, passPlayOpen]);

  const persistProfile = (next: { nick?: string; trait?: string; color?: string; avatar?: string }) => {
    const merged = {
      nick: next.nick ?? nick,
      trait: next.trait ?? trait,
      color: next.color ?? color,
      avatar: next.avatar ?? avatar,
    };
    setNick(merged.nick);
    setTrait(merged.trait);
    setColor(merged.color);
    setAvatar(merged.avatar);
    saveProfile(merged);
  };

  const handleSoloFinished = (finale: FinaleResponse) => {
    if (!soloActive) return;
    setSoloActive({ ...soloActive, phase: 'finale', finale });
    setSavedSolo(null);
    saveSoloActive(null);
    setStorageWarning('');
    setSoloHistory(
      pushSoloHistory({
        schemaVersion: SCHEMA_VERSION,
        id: soloActive.gameId,
        dateIso: new Date().toISOString(),
        title: finale.caseTitle,
        theme: soloActive.settings.theme,
        mode: soloActive.settings.mode,
        won: finale.won,
        score: finale.score,
        rankTitle: finale.rankTitle,
        culpritName: finale.culpritName,
      })
    );
    setSoloStats(updateSoloStats(finale.won, finale.score));
    if (authUser) {
      void authFetch('/api/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'solo',
          gameId: soloActive.gameId,
          title: finale.caseTitle,
          theme: soloActive.settings.theme,
          mode: soloActive.settings.mode,
          won: finale.won,
          score: finale.score,
          maxScore: finale.maxScore,
          rankTitle: finale.rankTitle,
          culpritName: finale.culpritName,
          motive: finale.motive,
          method: finale.method,
        }),
      })
        .then(() => fetchCloudArchive(true))
        .catch(() => {});
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const user = await signInWithGoogle();
      setAuthUser({ uid: user.uid, displayName: user.displayName, email: user.email });
      if (!nick.trim() && user.displayName) {
        persistProfile({ nick: user.displayName.slice(0, 24) });
      }
      await fetchCloudArchive(true);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Nie udało się zalogować.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOutAccount();
      setAuthUser(null);
      setCloudPassPlayHistory([]);
    } catch {
      setAuthError('Nie udało się wylogować.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateMulti = async () => {
    if (!isFirebaseConfigured()) {
      setFirebaseModalOpen(true);
      return;
    }
    const cleanNick = nick.trim() || 'Śledczy';
    setLoading(true);
    setErrorMsg('');
    try {
      const uid = await ensureAnonymousUid();
      const chosenAvatar = avatar || createSvgAvatarDataUrl(cleanNick, color);
      const code = await createRoomInFirestore(uid, settings, {
        nick: cleanNick, trait, color, avatar: chosenAvatar, isSpectator: false,
        score: 0, itemUsed: false, abilityUsed: false,
      });
      setMultiSession({ roomCode: code, uid });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Błąd tworzenia pokoju.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinMulti = async () => {
    if (!isFirebaseConfigured()) {
      setFirebaseModalOpen(true);
      return;
    }
    const code = joinCode.trim().toUpperCase();
    if (!isValidRoomCode(code)) {
      setErrorMsg('Kod pokoju: 5 znaków bez 0/O/1/I/L.');
      return;
    }
    const cleanNick = nick.trim() || 'Gracz';
    setLoading(true);
    setErrorMsg('');
    try {
      const uid = await ensureAnonymousUid();
      const chosenAvatar = avatar || createSvgAvatarDataUrl(cleanNick, color);
      await joinRoomInFirestore(code, uid, {
        nick: cleanNick, trait, color, avatar: chosenAvatar,
        score: 0, itemUsed: false, abilityUsed: false,
      });
      setMultiSession({ roomCode: code, uid });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Błąd dołączania do pokoju.');
    } finally {
      setLoading(false);
    }
  };

  const rollHell = () => {
    const pool = THEMES.filter((t) => t.slug !== 'custom');
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const nextSettings: GameSettings = {
      ...settings,
      theme: chosen.slug,
      intensity: Math.random() > 0.45 ? 4 : 3,
      ambushEnabled: true,
      mode: settings.mode.startsWith('solo') ? settings.mode : 'solo_noir',
    };
    setSettings(nextSettings);
    void startSoloCase(nextSettings);
  };

  const openSettingsTab = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const displayAvatar = avatar || createSvgAvatarDataUrl(nick || 'Lobo', color);
  const effectiveTheme = previewTheme ?? settings.theme;
  const currentTension = soloActive?.tension ?? settings.intensity * 8;
  const activeStage: NoirCameraStage =
    sceneStage ??
    (multiSession
      ? 'multi'
      : soloActive?.finale
        ? 'finale'
        : soloActive
          ? soloActive.settings.mode === 'solo_interrogate'
            ? 'solo_podejrzani'
            : 'solo_akta'
          : previewStage ?? 'home');

  if (passPlayOpen) {
    return (
      <div className="relative min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
        <AtmosphereCanvas
          theme={settings.theme}
          tension={savedPassPlay?.tension ?? 24}
          stage={sceneStage ?? 'pass_play'}
          reducedMotion={settings.reducedMotion}
        />
        <div className="relative z-10">
          <PassPlayView
            settings={settings}
            initialSession={savedPassPlay}
            onSceneStageChange={setSceneStage}
            onExit={() => {
              setSceneStage(null);
              setPassPlayOpen(false);
              setSavedPassPlay(loadPassPlay());
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
    <div className="relative min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      <AtmosphereCanvas
        theme={effectiveTheme}
        tension={currentTension}
        stage={activeStage}
        reducedMotion={settings.reducedMotion}
      />

      <main className="relative z-10 mx-auto w-full max-w-[1480px] px-3.5 pb-14 pt-2.5 sm:px-6 sm:pt-5 2xl:px-8 2xl:pt-8">
        {storageWarning && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-3 rounded-lg border border-amber-700/70 bg-amber-950/60 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
          >
            {storageWarning}
          </div>
        )}
        {loading && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#09090b] p-6 text-center">
            <StampBadge label="ŚCIŚLE TAJNE" tone="crimson" animate />
            <h2 className="font-display text-3xl font-bold uppercase tracking-widest text-[var(--ink)]">
              Drukowanie akt…
            </h2>
            <p className="max-w-xs text-balance font-mono-dossier text-xs text-[var(--accent)]">
              Szyfrowanie AES-256-GCM · przygotowanie poszlak
            </p>
          </div>
        )}

        {multiSession ? (
          <MultiRoomView
            roomCode={multiSession.roomCode}
            myUid={multiSession.uid}
            onSceneStageChange={setSceneStage}
            onLeave={() => {
              setSceneStage(null);
              setMultiSession(null);
            }}
          />
        ) : soloActive?.finale ? (
          <FinaleView
            finale={soloActive.finale}
            theme={soloActive.settings.theme}
            subtitlesOnly={soloActive.settings.subtitlesOnly}
            narrator={soloActive.settings.narrator}
            sfxEnabled={soloActive.settings.sfxEnabled}
            fallbackBadge={soloActive.caseData.fallbackUsed}
            onNewCase={() => {
              setSceneStage(null);
              void startSoloCase(soloActive.settings);
            }}
            onBackHome={() => {
              setSceneStage(null);
              setSoloActive(null);
            }}
          />
        ) : soloActive ? (
          <SoloGameView
            active={soloActive}
            onSceneStageChange={setSceneStage}
            onUpdate={(next) => {
              setSoloActive(next);
              setSavedSolo(next);
              const saved = saveSoloActive(next);
              setStorageWarning(
                saved.ok
                  ? ''
                  : saved.quotaExceeded
                    ? 'Pamięć przeglądarki jest pełna — postęp tej sprawy nie został zapisany. Zwolnij miejsce lub eksportuj archiwum.'
                    : 'Przeglądarka zablokowała zapis postępu tej sprawy.'
              );
            }}
            onFinished={handleSoloFinished}
            onExit={() => {
              setSceneStage(null);
              setSavedSolo(soloActive);
              const saved = saveSoloActive(soloActive);
              setStorageWarning(
                saved.ok
                  ? ''
                  : saved.quotaExceeded
                    ? 'Pamięć przeglądarki jest pełna — postęp tej sprawy nie został zapisany.'
                    : 'Przeglądarka zablokowała zapis postępu tej sprawy.'
              );
              setSoloActive(null);
            }}
          />
        ) : (
          <div className="space-y-6">
            <header className="sticky top-2 z-30 flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[#0b0b0f]/94 px-3 py-2 shadow-[0_14px_32px_-20px_rgba(0,0,0,0.9)] sm:gap-8 sm:px-4">
              <button
                type="button"
                onClick={() => {
                  setActiveNav('start');
                  setPreviewTheme(null);
                  setPreviewStage(null);
                  document.getElementById('section-start')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Crosshair className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                <span className="font-display text-base font-bold uppercase tracking-[0.1em] text-[var(--ink)] sm:text-xl">
                  LOBO GAME
                </span>
              </button>

              <nav aria-label="Nawigacja główna" className="hidden items-center gap-5 md:flex">
                {(
                  [
                    ['start', 'Start', '#section-start'],
                    ['scenarios', 'Scenariusze', '#section-scenarios'],
                    ['modes', 'Tryby gry', '#section-modes'],
                    ['themes', 'Klimaty', '#section-themes'],
                  ] as const
                ).map(([id, label, href]) => {
                  const active = activeNav === id;
                  return (
                    <a
                      key={id}
                      href={href}
                      onClick={() => setActiveNav(id)}
                      className={`noir-nav-link shrink-0 whitespace-nowrap py-1.5 text-sm font-medium ${
                        active ? 'text-[var(--ink)]' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {label}
                      {active && (
                        <motion.span
                          layoutId="top-nav-underline"
                          transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                          className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                        />
                      )}
                    </a>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="noir-nav-link shrink-0 whitespace-nowrap py-1.5 text-sm font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Archiwum{soloStats.played > 0 ? <span className="ml-1 font-mono-dossier text-xs tabular-nums text-[var(--accent)]">{soloStats.played}</span> : null}
                </button>
              </nav>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  aria-label="Profil gracza"
                  className="flex h-10 items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 p-1 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 sm:pl-1 sm:pr-2.5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={displayAvatar} alt="Profil" className="h-7 w-7 rounded-full object-cover" />
                  <span className="hidden max-w-[78px] truncate sm:inline">{nick || 'Gracz'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !settings.subtitlesOnly;
                    setSettings((p) => ({ ...p, subtitlesOnly: nextMuted }));
                    if (nextMuted) audioEngine.stopSpeech();
                    else audioEngine.unlockAndTest(settings.ambientEnabled, false, 'crime', settings.narrator, settings.speechRate);
                  }}
                  aria-label="Przełącz audio"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 transition hover:border-zinc-600"
                >
                  {settings.subtitlesOnly ? <VolumeX className="h-4 w-4 text-zinc-500" /> : <Volume2 className="h-4 w-4 text-[var(--accent)]" />}
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  aria-label="Archiwum spraw"
                  className="flex h-10 shrink-0 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 font-mono-dossier text-xs tabular-nums text-zinc-200 transition hover:border-zinc-600 md:hidden"
                >
                  <History className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {soloStats.played}
                </button>
                <button
                  type="button"
                  onClick={() => openSettingsTab('intensity')}
                  aria-label="Ustawienia"
                  className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent)]/60 bg-zinc-900 px-2.5 text-xs font-semibold text-[var(--accent)] transition hover:border-[var(--accent)] sm:px-3"
                >
                  <Settings className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Ustawienia</span>
                </button>
              </div>
            </header>

            <nav
              aria-label="Skróty do sekcji"
              className="flex gap-1.5 overflow-x-auto pb-0.5 md:hidden"
            >
              {(
                [
                  ['start', 'Start', '#section-start'],
                  ['scenarios', 'Scenariusze', '#section-scenarios'],
                  ['modes', 'Tryby', '#section-modes'],
                  ['themes', 'Klimaty', '#section-themes'],
                ] as const
              ).map(([id, label, href]) => (
                <a
                  key={id}
                  href={href}
                  onClick={() => setActiveNav(id)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-md border px-3 py-2 text-xs font-medium transition ${
                    activeNav === id
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                      : 'border-zinc-800 bg-zinc-950/90 text-zinc-300'
                  }`}
                >
                  {label}
                </a>
              ))}
            </nav>

            {errorMsg && (
              <div className="rounded-lg border border-red-700 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <HomeHero
              settings={settings}
              previewTheme={previewTheme}
              mounted={mounted}
              savedSolo={savedSolo}
              savedPassPlay={savedPassPlay}
              joinCode={joinCode}
              onJoinCodeChange={setJoinCode}
              onStartSolo={() =>
                void startSoloCase({
                  ...settings,
                  mode: settings.mode.startsWith('solo') ? settings.mode : 'solo_noir',
                })
              }
              onResumeSolo={() => {
                if (savedSolo) setSoloActive(savedSolo);
              }}
              onOpenPassPlay={() => setPassPlayOpen(true)}
              onCreateMulti={() => void handleCreateMulti()}
              onJoinMulti={() => void handleJoinMulti()}
              onOpenSettingsTab={openSettingsTab}
            />

            <ThemeGridSection
              settings={settings}
              categoryFilter={categoryFilter}
              onCategoryChange={setCategoryFilter}
              onSettingsChange={setSettings}
              onPreviewTheme={setPreviewTheme}
              onPreviewStage={setPreviewStage}
              onRollHell={rollHell}
              onQuickLaunch={(next) => {
                setSettings(next);
                if (next.mode === 'pass_play') setPassPlayOpen(true);
                else void startSoloCase(next);
              }}
              onOpenPassPlay={() => setPassPlayOpen(true)}
              onCreateMulti={() => void handleCreateMulti()}
            />
          </div>
        )}
      </main>

      <SettingsDrawer
        key={settingsOpen ? `open-${settingsTab}` : 'closed'}
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        isMulti={!settings.mode.startsWith('solo')}
        onChange={setSettings}
        onArchiveChanged={syncArchive}
        onClose={() => setSettingsOpen(false)}
      />

      <FirebaseSetupModal
        open={firebaseModalOpen}
        onClose={() => setFirebaseModalOpen(false)}
        onPlaySolo={() => void startSoloCase({ ...settings, mode: 'solo_noir' })}
      />

      <ProfileModal
        open={profileOpen}
        nick={nick}
        color={color}
        avatar={avatar}
        authUser={authUser}
        authAvailable={isAuthConfigured()}
        authBusy={authBusy}
        authError={authError}
        onSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleGoogleSignOut()}
        onChange={(patch) => persistProfile(patch)}
        onClose={() => setProfileOpen(false)}
      />

      <HistoryModal
        open={historyOpen}
        stats={soloStats}
        history={soloHistory}
        passPlayHistory={cloudPassPlayHistory}
        leaderboard={cloudLeaderboard}
        signedIn={Boolean(authUser)}
        onOpenProfile={() => {
          setHistoryOpen(false);
          setProfileOpen(true);
        }}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
    </MotionConfig>
  );
}
