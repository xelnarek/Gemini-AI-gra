'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Cpu,
  Download,
  Flame,
  Mic,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { audioEngine } from '@/src/lib/audio';
import { INTENSITY_META, NARRATORS } from '@/src/lib/constants';
import { exportArchiveJson, importArchiveJson, resetArchive } from '@/src/lib/storage';
import type {
  ApiUsageMode,
  GameSettings,
  IntensityLevel,
  MechanicsConfig,
  TempoPreset,
} from '@/src/types/game';

export type SettingsTab = 'intensity' | 'audio' | 'mechanics' | 'system';

interface SettingsDrawerProps {
  open: boolean;
  initialTab?: SettingsTab;
  settings: GameSettings;
  isMulti: boolean;
  playerCount?: number;
  onChange: (next: GameSettings) => void;
  onArchiveChanged?: () => void;
  onClose: () => void;
}

interface HealthSummary {
  geminiConfigured?: boolean;
  openaiConfigured?: boolean;
  ttsConfigured?: boolean;
  ttsModel?: string;
  appSecretConfigured?: boolean;
  firebaseConfigured?: boolean;
  sqlConfigured?: boolean;
  model?: string;
  aiProvider?: string;
}

const API_MODES: Array<{ id: ApiUsageMode; label: string; desc: string }> = [
  { id: 'ultra', label: 'Minimalny', desc: '1 zapytanie na grę (intro; finał lokalny)' },
  { id: 'eco', label: 'Oszczędny', desc: '2 zapytania na grę (intro + finał)' },
  { id: 'dynamic', label: 'Maksymalny', desc: 'Dodatkowe zwroty akcji i odpowiedzi świadków — generowane podczas korzystania z tych akcji' },
];

const TEMPO_OPTIONS: Array<{ id: TempoPreset; label: string; minutes: number }> = [
  { id: 'blitz60', label: 'Blitz 60 s', minutes: 1 },
  { id: 'blitz90', label: 'Blitz 90 s', minutes: 1.5 },
  { id: 'normal', label: '2–7 min', minutes: 3 },
  { id: 'none', label: 'Bez limitu', minutes: 0 },
];

const MECHANIC_ITEMS: Array<{ key: keyof MechanicsConfig; label: string; multiOnly?: boolean }> = [
  { key: 'evidenceAndItems', label: 'Dowody i przedmioty' },
  { key: 'specialAbility', label: 'Zdolność specjalna (1x)' },
  { key: 'silentReport', label: 'Cichy donos / notatka' },
  { key: 'secretLeaks', label: 'Tajne przecieki + wibracja' },
  { key: 'hotSeat', label: 'Gorące krzesło (20 s)' },
  { key: 'redHerrings', label: 'Fałszywe tropy (1 zmyłka)' },
  { key: 'forbiddenWord', label: 'Zakazane słowo', multiOnly: true },
  { key: 'silentSabotage', label: 'Cichy sabotaż', multiOnly: true },
];

function NarratorIcon({ id }: { id: string }) {
  if (id === 'kronikarz') return <BookOpen className="h-4 w-4 text-amber-400" />;
  if (id === 'reporter') return <Radio className="h-4 w-4 text-amber-400" />;
  if (id === 'wujek') return <Flame className="h-4 w-4 text-red-400" />;
  return <Mic className="h-4 w-4 text-amber-400" />;
}

export function SettingsDrawer({
  open,
  initialTab = 'intensity',
  settings,
  isMulti,
  playerCount = 1,
  onChange,
  onArchiveChanged,
  onClose,
}: SettingsDrawerProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [sysMsg, setSysMsg] = useState('');
  const [polishVoices, setPolishVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const syncVoices = () => {
      setPolishVoices(audioEngine.getPolishVoices());
      setSelectedVoiceURI(audioEngine.getPreferredVoiceURI());
    };
    const unsubscribe = audioEngine.initVoicesListener(syncVoices);
    syncVoices();
    return unsubscribe;
  }, [open]);

  const loadHealth = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as HealthSummary | null;
      if (data && typeof data === 'object') setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    if (!open || tab !== 'system' || health !== null) return;
    let active = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((res) => res.json().catch(() => null))
      .then((data: HealthSummary | null) => {
        if (active && data && typeof data === 'object') setHealth(data);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, [open, tab, health]);

  if (!open) return null;

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    const next = { ...settings, [key]: value };
    if (key === 'sfxVolume' || key === 'ambientVolume') {
      audioEngine.setVolumes(next.sfxVolume, next.ambientVolume);
    }
    onChange(next);
  };

  const toggleMechanic = (key: keyof MechanicsConfig) => {
    onChange({
      ...settings,
      mechanics: { ...settings.mechanics, [key]: !settings.mechanics[key] },
    });
  };

  const selectedIntensity =
    INTENSITY_META.find((i) => i.level === settings.intensity) ?? INTENSITY_META[2];

  const handleExport = () => {
    try {
      const json = exportArchiveJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lobo-game-archiwum.json';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setSysMsg('Wyeksportowano plik JSON.');
    } catch {
      setSysMsg('Nie udało się przygotować eksportu. Sprawdź dostęp do pamięci przeglądarki.');
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) {
      setSysMsg('Plik archiwum przekracza limit 1 MB.');
      return;
    }
    try {
      const text = await file.text();
      const res = importArchiveJson(text);
      setSysMsg(res.message);
      if (res.ok) onArchiveChanged?.();
    } catch {
      setSysMsg('Nie udało się odczytać pliku. Sprawdź, czy to poprawny plik JSON.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/82"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Ustawienia sprawy"
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="flex h-dvh w-full max-w-md flex-col border-l border-[var(--border-strong)] bg-[var(--surface)] shadow-[-24px_0_64px_rgba(0,0,0,0.72)]"
      >
        <div className="brass-hairline h-px w-full" aria-hidden="true" />

        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
              Ustawienia sprawy
            </h2>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Zmiany zapisują się i działają od razu w podglądzie 3D
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij ustawienia"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink)] transition hover:border-[var(--accent)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Sekcje ustawień"
          className="grid grid-cols-4 border-b border-[var(--border)] bg-[#0b0b0f] text-[10px] font-bold uppercase tracking-wider"
        >
          {(
            [
              ['intensity', 'Ostrość', Flame],
              ['audio', 'Lektor', Volume2],
              ['mechanics', 'Mechaniki', ShieldAlert],
              ['system', 'System', Cpu],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 whitespace-nowrap py-2 font-mono transition-colors ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--accent)]'
                    : 'text-[var(--ink-muted)] hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {active && (
                  <motion.span
                    layoutId="settings-tab-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {tab === 'intensity' && (
                <>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between font-mono-dossier text-xs uppercase text-[var(--accent)]">
                      <span>Poziom gwałtowności</span>
                      <span className="tabular-nums">{settings.intensity}/4</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {INTENSITY_META.map((item) => (
                        <button
                          key={item.level}
                          type="button"
                          aria-pressed={settings.intensity === item.level}
                          onClick={() => update('intensity', item.level as IntensityLevel)}
                          className={`min-h-[48px] rounded-lg border px-2 py-2.5 text-center font-mono-dossier text-[11px] font-bold transition ${
                            settings.intensity === item.level
                              ? 'border-[var(--accent)] bg-[var(--surface-2)] text-zinc-100'
                              : 'border-zinc-800 bg-[#0b0b0f] text-zinc-500 hover:border-zinc-600'
                          }`}
                        >
                          <div
                            className="mx-auto mb-1.5 h-1.5 w-full rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.level}
                        </button>
                      ))}
                    </div>
                    <div
                      className="rounded-lg border p-3 text-xs"
                      style={{ borderColor: selectedIntensity.color, backgroundColor: '#101014' }}
                    >
                      <div className="font-mono-dossier font-bold" style={{ color: selectedIntensity.color }}>
                        {selectedIntensity.label}
                      </div>
                      <p className="mt-1 leading-relaxed text-zinc-300">{selectedIntensity.desc}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {(
                      [
                        ['ambushEnabled', 'Ambush w środku rundy'],
                        ['aiDeception', 'Oszustwo AI (sprytne kluczenie świadków)'],
                        ['hardcoreLimit', 'Limit błędów (Hardcore — 2 pudła = koniec)'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={settings[key]}
                        onClick={() => update(key, !settings[key])}
                        className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[#0c0c10] px-3 text-left transition hover:border-zinc-600"
                      >
                        <span className="text-xs text-[var(--ink)]">{label}</span>
                        <span className={`shrink-0 font-mono-dossier text-xs font-bold ${settings[key] ? 'text-[var(--accent)]' : 'text-zinc-500'}`}>
                          {settings[key] ? 'WŁ.' : 'WYŁ.'}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono-dossier text-xs uppercase text-[var(--accent)]">Tempo rozgrywki</span>
                    <div className="grid grid-cols-2 gap-2">
                      {TEMPO_OPTIONS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          aria-pressed={settings.tempoPreset === t.id}
                          onClick={() =>
                            onChange({ ...settings, tempoPreset: t.id, roundMinutes: t.minutes })
                          }
                          className={`min-h-[44px] rounded-lg border px-3 font-mono-dossier text-xs transition ${
                            settings.tempoPreset === t.id
                              ? 'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent)]'
                              : 'border-zinc-800 bg-[#0c0c10] text-zinc-400 hover:border-zinc-600'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {tab === 'audio' && (
                <>
                  <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#0c0c10] p-3 text-xs">
                    <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">
                      Polski lektor — Gemini TTS jako główny głos
                    </div>
                    <p className="leading-relaxed text-zinc-300">
                      Gra najpierw generuje nagranie przez Gemini TTS. Gdy API jest niedostępne lub przekroczy limit, automatycznie używa polskiego głosu urządzenia. Lista poniżej dotyczy wyłącznie zapasowego głosu lokalnego.
                    </p>
                    {polishVoices.length > 0 ? (
                      <p className="text-emerald-300">Wykryto {polishVoices.length} lokalnych głosów zapasowych.</p>
                    ) : (
                      <p className="text-amber-300">
                        Brak polskiego głosu zapasowego na urządzeniu — Gemini TTS nadal może odczytywać tekst, gdy API działa.
                      </p>
                    )}
                    <label className="mt-2 block space-y-1">
                      <span className="font-mono-dossier text-[10px] uppercase text-zinc-400">Zapasowy głos urządzenia</span>
                      <select
                        value={selectedVoiceURI}
                        onChange={(event) => {
                          audioEngine.setPreferredVoiceURI(event.target.value);
                          setSelectedVoiceURI(event.target.value);
                        }}
                        className="min-h-[42px] w-full rounded-lg border border-zinc-700 bg-[#15151a] px-2 text-xs text-zinc-100"
                      >
                        <option value="">Automatycznie — najlepszy dostępny</option>
                        {polishVoices.map((voice) => (
                          <option key={voice.voiceURI || voice.name} value={voice.voiceURI}>
                            {voice.name} · {voice.lang} · {voice.localService ? 'lokalny' : 'sieciowy'}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-mono-dossier text-xs uppercase text-[var(--accent)]">5 profili narracji</h3>
                    {NARRATORS.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-lg border p-3 transition ${
                          settings.narrator === n.id
                            ? 'border-[var(--accent)] bg-[var(--surface-2)]'
                            : 'border-[var(--border)] bg-[#0c0c10]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => update('narrator', n.id)}
                            className="flex flex-1 items-start gap-2 text-left"
                          >
                            <NarratorIcon id={n.id} />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-[var(--ink)]">
                                <span>{n.label}</span>
                                <span aria-hidden="true" className="text-zinc-600">·</span>
                                <span className="font-mono-dossier text-[10px] font-normal text-amber-400">
                                  {n.sharpness}
                                </span>
                              </div>
                              <p className="mt-1 text-xs italic text-zinc-400">„{n.sample}”</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => audioEngine.previewSample(n.sample, settings.speechRate, n.id)}
                            className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-500/50 bg-amber-950/30 px-2.5 font-mono-dossier text-[10px] font-bold text-amber-400 transition hover:border-amber-400"
                          >
                            <Play className="h-3 w-3" /> Odsłuchaj
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 rounded-lg border border-zinc-800 bg-[#0c0c10] p-3">
                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono-dossier text-[11px]">
                        <span className="text-zinc-400">Tempo mowy</span>
                        <span className="tabular-nums text-amber-400">{settings.speechRate.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.75}
                        max={1.35}
                        step={0.05}
                        value={settings.speechRate}
                        onChange={(e) => update('speechRate', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono-dossier text-[11px]">
                        <span className="text-zinc-400">Efekty SFX</span>
                        <span className="tabular-nums text-amber-400">{Math.round(settings.sfxVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.sfxVolume}
                        onChange={(e) => update('sfxVolume', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>

                    <label className="block space-y-1">
                      <div className="flex justify-between font-mono-dossier text-[11px]">
                        <span className="text-zinc-400">Ambient</span>
                        <span className="tabular-nums text-amber-400">{Math.round(settings.ambientVolume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={settings.ambientVolume}
                        onChange={(e) => update('ambientVolume', Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </label>

                    <button
                      type="button"
                      aria-pressed={settings.subtitlesOnly}
                      onClick={() => update('subtitlesOnly', !settings.subtitlesOnly)}
                      className="flex min-h-[42px] w-full items-center justify-between border-t border-zinc-800 pt-2 text-left"
                    >
                      <span className="text-xs text-zinc-200">Tylko napisy (bez TTS)</span>
                      <span className={`font-mono-dossier text-xs font-bold ${settings.subtitlesOnly ? 'text-amber-400' : 'text-zinc-500'}`}>
                        {settings.subtitlesOnly ? 'WŁ.' : 'WYŁ.'}
                      </span>
                    </button>
                  </div>
                </>
              )}

              {tab === 'mechanics' && (
                <div className="space-y-2">
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Dostosuj aktywne mechaniki śledcze i towarzyskie. Aktywne: <span className="font-mono-dossier tabular-nums text-[var(--accent)]">{Object.values(settings.mechanics).filter(Boolean).length}/8</span>.
                  </p>
                  {MECHANIC_ITEMS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      aria-pressed={settings.mechanics[m.key]}
                      onClick={() => toggleMechanic(m.key)}
                      className="flex min-h-[46px] w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[#0c0c10] px-3 text-left transition hover:border-zinc-600"
                    >
                      <span className="text-xs text-[var(--ink)]">
                        {m.label}
                        {m.multiOnly && <span className="ml-1.5 font-mono-dossier text-[10px] text-zinc-500">· multi</span>}
                      </span>
                      <span className={`font-mono-dossier text-xs font-bold ${settings.mechanics[m.key] ? 'text-[var(--accent)]' : 'text-zinc-500'}`}>
                        {settings.mechanics[m.key] ? 'WŁ.' : 'WYŁ.'}
                      </span>
                    </button>
                  ))}
                  {isMulti && (
                    <>
                      <button
                        type="button"
                        onClick={() => update('voteStyle', settings.voteStyle === 'tajne' ? 'jawne' : 'tajne')}
                        className="flex min-h-[46px] w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[#0c0c10] px-3 text-left transition hover:border-zinc-600"
                      >
                        <span className="text-xs text-[var(--ink)]">Styl głosowania</span>
                        <span className="font-mono-dossier text-xs font-bold uppercase text-[var(--accent)]">
                          {settings.voteStyle}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={settings.penaltiesEnabled}
                        onClick={() => update('penaltiesEnabled', !settings.penaltiesEnabled)}
                        className="flex min-h-[46px] w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[#0c0c10] px-3 text-left transition hover:border-zinc-600"
                      >
                        <span className="text-xs text-[var(--ink)]">Kary i fanty na finał</span>
                        <span className={`font-mono-dossier text-xs font-bold ${settings.penaltiesEnabled ? 'text-[var(--accent)]' : 'text-zinc-500'}`}>
                          {settings.penaltiesEnabled ? 'WŁ.' : 'WYŁ.'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {tab === 'system' && (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#0c0c10] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                        Połączenia serwera
                      </span>
                      <button
                        type="button"
                        disabled={healthLoading}
                        onClick={() => void loadHealth()}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 font-mono-dossier text-[10px] text-zinc-300 transition hover:border-[var(--accent)] disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 ${healthLoading ? 'animate-spin' : ''}`} />
                        Sprawdź
                      </button>
                    </div>
                    <dl className="divide-y divide-zinc-800/80 text-xs">
                      {[
                        ['APP_SECRET (AES-256-GCM)', health?.appSecretConfigured, undefined],
                        ['Gemini AI', health?.geminiConfigured, health?.model],
                        ['OpenAI fallback', health?.openaiConfigured, undefined],
                        ['Gemini TTS (/api/tts)', health?.ttsConfigured, health?.ttsModel],
                        ['Firebase Multi', health?.firebaseConfigured, undefined],
                        ['Cloud SQL (PostgreSQL)', health?.sqlConfigured, undefined],
                      ].map(([label, ok, detail]) => (
                        <div key={String(label)} className="flex items-center justify-between gap-2 py-1.5">
                          <dt className="min-w-0 truncate text-zinc-300">
                            {label}
                            {detail ? <span className="ml-1 font-mono-dossier text-[10px] text-zinc-500">· {detail}</span> : null}
                          </dt>
                          <dd className={`shrink-0 font-mono-dossier text-[10px] font-bold ${health === null ? 'text-zinc-500' : ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {health === null ? '—' : ok ? 'Aktywne' : 'Brak klucza'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="text-[11px] leading-snug text-zinc-500">
                      Klucze ustawia się bezpiecznie w GitHub Repository Secrets — repozytorium automatycznie synchronizuje je z Vercel.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-mono-dossier text-xs uppercase text-[var(--accent)]">Zużycie AI API</h3>
                    {API_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={settings.apiUsage === m.id}
                        onClick={() => update('apiUsage', m.id)}
                        className={`flex min-h-[46px] w-full flex-col items-start justify-center rounded-lg border px-3 py-2 text-left transition ${
                          settings.apiUsage === m.id
                            ? 'border-[var(--accent)] bg-[var(--surface-2)]'
                            : 'border-[var(--border)] bg-[#0c0c10] hover:border-zinc-600'
                        }`}
                      >
                        <span className="font-mono-dossier text-xs font-bold text-[var(--accent)]">{m.label}</span>
                        <span className="text-[11px] text-zinc-400">{m.desc}</span>
                      </button>
                    ))}
                    {playerCount >= 7 && settings.apiUsage === 'ultra' && (
                      <p className="rounded-lg border border-amber-500/60 bg-amber-950/30 p-2 text-xs text-amber-200">
                        Przy 7+ graczach automatycznie podnosimy tryb do Oszczędny (2 zapytania).
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-pressed={settings.reducedMotion}
                    onClick={() => update('reducedMotion', !settings.reducedMotion)}
                    className="flex min-h-[46px] w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[#0c0c10] px-3 text-left transition hover:border-zinc-600"
                  >
                    <span className="text-xs text-[var(--ink)]">Ogranicz animacje (Reduced Motion)</span>
                    <span className={`font-mono-dossier text-xs font-bold ${settings.reducedMotion ? 'text-[var(--accent)]' : 'text-zinc-500'}`}>
                      {settings.reducedMotion ? 'WŁ.' : 'WYŁ.'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleExport}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#0c0c10] font-mono-dossier text-xs text-zinc-200 transition hover:border-zinc-500"
                    >
                      <Download className="h-3.5 w-3.5 text-amber-400" /> Eksport JSON
                    </button>
                    <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-[#0c0c10] font-mono-dossier text-xs text-zinc-200 transition hover:border-zinc-500">
                      <Upload className="h-3.5 w-3.5 text-amber-400" /> Import JSON
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          e.currentTarget.value = '';
                          void handleImport(file);
                        }}
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      resetArchive();
                      onArchiveChanged?.();
                      setSysMsg('Archiwum lokalne zostało wyczyszczone.');
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-red-900/70 bg-red-950/30 font-mono-dossier text-xs text-red-300 transition hover:border-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Resetuj archiwum lokalne
                  </button>

                  {sysMsg && <p className="font-mono-dossier text-[11px] text-amber-400">{sysMsg}</p>}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div
          className="border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3"
          style={{ paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] w-full rounded-lg bg-[var(--accent)] font-display text-base font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110"
          >
            Zastosuj ustawienia
          </button>
        </div>
      </motion.div>
    </div>
  );
}
