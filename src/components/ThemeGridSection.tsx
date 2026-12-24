'use client';

import { useState, type CSSProperties } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Dice5, Fingerprint, Play, QrCode, Search, Smartphone, Users, Zap } from 'lucide-react';
import {
  CUSTOM_MOOD_CHIPS,
  GAME_MODES,
  QUICK_SCENARIOS,
  THEMES,
} from '@/src/lib/constants';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import type { GameMode, GameSettings, ThemeCategory, ThemeSlug } from '@/src/types/game';
import { ThemeArtwork } from './ThemeArtwork';

type ModeGroupTab = 'solo' | 'pass_play' | 'multi';

const FILTER_CATS: Array<{ id: 'all' | ThemeCategory; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'crime', label: 'Kryminał' },
  { id: 'unhinged', label: 'Bez hamulców' },
  { id: 'horror', label: 'Groza' },
  { id: 'scifi', label: 'Sci-Fi' },
];

const MODE_GROUPS: Array<{ id: ModeGroupTab; label: string; meta: string }> = [
  { id: 'solo', label: 'Solo', meta: '1 gracz · 3 formy' },
  { id: 'pass_play', label: 'Pass & Play', meta: '2–8 osób · 1 telefon' },
  { id: 'multi', label: 'Pokój QR', meta: '2–12 graczy · online' },
];

function ModeIcon({ id }: { id: GameMode }) {
  if (id === 'solo_action') return <Zap className="h-4 w-4 shrink-0" />;
  if (id === 'solo_interrogate') return <Fingerprint className="h-4 w-4 shrink-0" />;
  return <Search className="h-4 w-4 shrink-0" />;
}

function cameraStageForSoloMode(mode: GameMode): NoirCameraStage {
  if (mode === 'solo_interrogate') return 'solo_podejrzani';
  if (mode === 'solo_action') return 'solo_werdykt';
  return 'solo_akta';
}

interface ThemeGridSectionProps {
  settings: GameSettings;
  categoryFilter: 'all' | ThemeCategory;
  onCategoryChange: (cat: 'all' | ThemeCategory) => void;
  onSettingsChange: (next: GameSettings) => void;
  onPreviewTheme: (slug: ThemeSlug | null) => void;
  onPreviewStage: (stage: NoirCameraStage | null) => void;
  onRollHell: () => void;
  onQuickLaunch: (next: GameSettings) => void;
  onOpenPassPlay: () => void;
  onCreateMulti: () => void;
}

export function ThemeGridSection({
  settings,
  categoryFilter,
  onCategoryChange,
  onSettingsChange,
  onPreviewTheme,
  onPreviewStage,
  onRollHell,
  onQuickLaunch,
  onOpenPassPlay,
  onCreateMulti,
}: ThemeGridSectionProps) {
  const [modeTab, setModeTab] = useState<ModeGroupTab>('solo');
  const soloModes = GAME_MODES.filter((m) => m.group === 'solo');
  const filteredThemes =
    categoryFilter === 'all'
      ? THEMES
      : THEMES.filter((t) => t.category === categoryFilter || t.slug === 'custom');

  const countForCategory = (id: 'all' | ThemeCategory) =>
    id === 'all'
      ? THEMES.length
      : THEMES.filter((t) => t.category === id || t.slug === 'custom').length;

  const handleModeTab = (next: ModeGroupTab) => {
    setModeTab(next);
    if (next === 'pass_play') onPreviewStage('pass_play');
    else if (next === 'multi') onPreviewStage('multi');
    else onPreviewStage(cameraStageForSoloMode(settings.mode));
  };

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'user'}>
      <div className="space-y-8">
        <section id="section-scenarios" className="noir-anchor space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
                Gotowe scenariusze
              </h2>
              <p className="text-xs text-zinc-400">
                Jedno kliknięcie ustawia klimat, ostrość i startuje śledztwo
              </p>
            </div>
            <button
              type="button"
              onClick={onRollHell}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-red-800/80 bg-red-950/35 px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-red-200 transition hover:border-red-500 hover:bg-red-950/60"
            >
              <Dice5 className="h-3.5 w-3.5" />
              Losuj piekło
            </button>
          </div>

          <div className="grid grid-flow-col auto-cols-[minmax(205px,1fr)] gap-2.5 overflow-x-auto pb-1 sm:grid-flow-row sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
            {QUICK_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onMouseEnter={() => onPreviewTheme(sc.theme)}
                onMouseLeave={() => onPreviewTheme(null)}
                onFocus={() => onPreviewTheme(sc.theme)}
                onBlur={() => onPreviewTheme(null)}
                onClick={() =>
                  onQuickLaunch({
                    ...settings,
                    theme: sc.theme,
                    mode: sc.mode,
                    intensity: sc.intensity,
                    ambushEnabled: sc.intensity >= 3,
                  })
                }
                className="dossier-panel group flex min-h-[74px] flex-col items-start justify-between rounded-xl border border-zinc-800 px-3.5 py-3 text-left transition hover:border-[var(--accent)]"
              >
                <span className="font-display text-sm font-bold uppercase tracking-wide text-zinc-100 group-hover:text-[var(--accent)]">
                  {sc.label}
                </span>
                <span className="mt-1 font-mono-dossier text-[11px] tabular-nums text-zinc-400">
                  Poziom {sc.intensity}/4 · szybki start
                </span>
              </button>
            ))}
          </div>
        </section>

        <section id="section-modes" className="noir-anchor space-y-3.5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
                Tryby i etapy gry
              </h2>
              <p className="text-xs text-zinc-400">
                Przełączaj zakładki, aby zobaczyć mechaniki i ustawić kamerę stołu 3D
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Grupy trybów gry"
              className="flex gap-1 overflow-x-auto rounded-lg border border-zinc-800 bg-[#0b0b0f] p-1"
            >
              {MODE_GROUPS.map((grp) => {
                const active = modeTab === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleModeTab(grp.id)}
                    className={`relative min-h-[40px] shrink-0 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-[var(--accent-ink)]' : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mode-group-tab"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-md bg-[var(--accent)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{grp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={modeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {modeTab === 'solo' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {soloModes.map((m) => {
                    const active = settings.mode === m.id;
                    const meta =
                      m.id === 'solo_action'
                        ? {
                            stages: '3–4 sceny · 6–8 min',
                            loop: 'Decyzje ryzyko/zysk z asami w rękawie, konsekwencjami dla nerwów i szybkim finałem.',
                            summary: 'Wybory · Blefy · Konsekwencje',
                          }
                        : m.id === 'solo_interrogate'
                          ? {
                              stages: '3–4 serie · 4–6 min',
                              loop: 'Wykryj fałszywe zdanie pod presją czasu. Zagrywaj wachlarz 5 kart asów i blefów śledczego.',
                              summary: 'Czas · Seria · Wachlarz kart',
                            }
                          : {
                              stages: '4 etapy · 10–15 min',
                              loop: 'Polaroidy podejrzanych, interaktywna macierz sprzeczności, czerwone nici i przesłuchanie przed werdyktem.',
                              summary: 'Polaroidy · Macierz · Nici',
                            };
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={active}
                        onMouseEnter={() => onPreviewStage(cameraStageForSoloMode(m.id))}
                        onMouseLeave={() => onPreviewStage(null)}
                        onClick={() => {
                          onSettingsChange({ ...settings, mode: m.id });
                          onPreviewStage(cameraStageForSoloMode(m.id));
                        }}
                        className={`dossier-panel flex min-h-[132px] flex-col items-start justify-between rounded-xl border p-4 text-left transition ${
                          active
                            ? 'border-[var(--accent)] text-zinc-100 shadow-[0_14px_30px_-16px_var(--glow)]'
                            : 'border-zinc-800 text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <div className="w-full space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className={active ? 'text-[var(--accent)]' : 'text-zinc-400'}>
                              <ModeIcon id={m.id} />
                            </span>
                            <span className="font-mono-dossier text-[11px] tabular-nums text-zinc-400">
                              {meta.stages}
                            </span>
                          </div>
                          <div className="font-display text-base font-bold uppercase leading-tight tracking-wide text-zinc-100">
                            {m.label}
                          </div>
                          <p className="text-xs leading-relaxed text-zinc-300">{meta.loop}</p>
                        </div>
                        <span
                          className={`mt-3 font-mono-dossier text-[11px] font-semibold ${
                            active ? 'text-[var(--accent)]' : 'text-zinc-500'
                          }`}
                        >
                          {active ? 'Aktywny tryb · ' : ''}
                          {meta.summary}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {modeTab === 'pass_play' && (
                <div className="dossier-panel grid gap-4 rounded-xl border border-[var(--border-strong)] p-5 md:grid-cols-12 md:items-center">
                  <div className="space-y-2 md:col-span-8">
                    <div className="flex items-center gap-2 font-mono-dossier text-xs text-[var(--accent)]">
                      <Smartphone className="h-4 w-4" />
                      <span>1 telefon · 2–8 osób · 5 etapów przy stole</span>
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-zinc-100">
                      Rozdanie · Śledztwo · Sąd · Głosowanie · Werdykt
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                      Kurtyna biometryczna „Przytrzymaj, aby odkryć”, tajne sojusze między graczami, licytacja poszlak, wyzwania sabotażu i finałowa mowa końcowa.
                    </p>
                  </div>
                  <div className="flex md:col-span-4 md:justify-end">
                    <button
                      type="button"
                      onClick={onOpenPassPlay}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent)] px-5 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110 md:w-auto"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Otwórz Pass &amp; Play
                    </button>
                  </div>
                </div>
              )}

              {modeTab === 'multi' && (
                <div className="dossier-panel grid gap-4 rounded-xl border border-[var(--border-strong)] p-5 md:grid-cols-12 md:items-center">
                  <div className="space-y-2 md:col-span-8">
                    <div className="flex items-center gap-2 font-mono-dossier text-xs text-[var(--accent)]">
                      <Users className="h-4 w-4" />
                      <span>Synchronizacja na żywo · 2–12 graczy · kod i QR</span>
                    </div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-zinc-100">
                      Pokój sieciowy z licytacją, obroną i sądem
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-300 sm:text-sm">
                      Każdy gracz gra na własnym telefonie bez zakładania konta (anonimowe logowanie Firebase). Licytacje dowodów, szybkie wyzwania i faza sądu synchronizują się automatycznie u gospodarza.
                    </p>
                  </div>
                  <div className="flex md:col-span-4 md:justify-end">
                    <button
                      type="button"
                      onClick={onCreateMulti}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--accent)] px-5 font-display text-sm font-bold uppercase tracking-widest text-[var(--accent-ink)] transition hover:brightness-110 md:w-auto"
                    >
                      <QrCode className="h-4 w-4" />
                      Utwórz pokój QR
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        <section id="section-themes" className="noir-anchor space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-zinc-100">
                Klimat akt <span className="font-mono-dossier text-sm font-normal tabular-nums text-zinc-400">({filteredThemes.length}/{THEMES.length})</span>
              </h2>
              <p className="text-xs text-zinc-400">
                Najedź, aby podejrzeć na karcie głównej — kliknij, aby przestroić oświetlenie 3D
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filtry klimatów"
              className="flex gap-1 overflow-x-auto rounded-lg border border-zinc-800 bg-[#0b0b0f] p-1"
            >
              {FILTER_CATS.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onCategoryChange(cat.id)}
                    className={`relative min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-2.5 font-mono-dossier text-[11px] font-semibold transition-colors ${
                      active ? 'text-[var(--accent)]' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="theme-cat-tab"
                        transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                        className="absolute inset-0 rounded-md bg-[var(--accent)]/16 ring-1 ring-[var(--accent)]/50"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 tabular-nums">
                      {cat.label} ({countForCategory(cat.id)})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {filteredThemes.map((t) => {
              const active = settings.theme === t.slug;
              const cardStyle = {
                '--card-glow': `${t.accentHex}59`,
                borderColor: active ? t.accentHex : undefined,
              } as CSSProperties;

              return (
                <motion.button
                  key={t.slug}
                  type="button"
                  layout="position"
                  data-testid={`theme-card-${t.slug}`}
                  data-reduced={settings.reducedMotion ? 'true' : 'false'}
                  aria-pressed={active}
                  onMouseEnter={() => onPreviewTheme(t.slug)}
                  onMouseLeave={() => onPreviewTheme(null)}
                  onFocus={() => onPreviewTheme(t.slug)}
                  onBlur={() => onPreviewTheme(null)}
                  onClick={() =>
                    onSettingsChange({ ...settings, theme: t.slug, intensity: t.intensityDefault })
                  }
                  whileHover={{ scale: 1.022, y: -2 }}
                  whileTap={{ scale: 0.985, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  style={cardStyle}
                  className={`group relative aspect-[4/3] overflow-hidden rounded-xl border text-left transition-[border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    active
                      ? 'shadow-[0_16px_34px_-12px_var(--card-glow)] ring-1 ring-[var(--accent)]/60'
                      : 'border-zinc-800/90 hover:border-zinc-500/80 hover:shadow-[0_16px_36px_-10px_var(--card-glow)] focus-visible:shadow-[0_16px_36px_-10px_var(--card-glow)]'
                  }`}
                >
                  <ThemeArtwork slug={t.slug} className="h-full w-full" />

                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle at 76% 18%, ${t.accentHex}38, transparent 62%)`,
                      boxShadow: `inset 0 0 0 1px ${t.accentHex}70, inset 0 0 26px ${t.accentHex}24`,
                    }}
                    className={`pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200 ease-out ${
                      active
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                    }`}
                  />

                  <div className="absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-wider text-zinc-100">
                        {active ? 'Wybrano' : ''}
                      </span>
                      <span
                        style={{ color: t.accentHex }}
                        className="font-mono-dossier text-[10px] font-bold uppercase tracking-wider transition-transform duration-200 group-hover:translate-x-0.5"
                      >
                        {t.intensityBadge}
                      </span>
                    </div>

                    <div>
                      <div className="font-display text-lg font-bold uppercase leading-tight tracking-wide text-zinc-100 transition-colors duration-200 group-hover:text-white">
                        {t.label}
                      </div>
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: t.accentHex }}
                        className={`mt-1 block h-[2px] w-10 origin-left transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          active
                            ? 'scale-x-100'
                            : 'scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100'
                        }`}
                      />
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-zinc-200/95">
                        {t.slogan}
                      </p>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {settings.theme === 'custom' && (
            <div className="dossier-panel space-y-2.5 rounded-xl border border-[var(--accent)]/60 p-4">
              <input
                value={settings.customTheme}
                onChange={(e) =>
                  onSettingsChange({ ...settings, customTheme: e.target.value.slice(0, 80) })
                }
                placeholder="Wpisz własne miejsce akcji (np. Nocny pociąg do Zakopanego)..."
                className="min-h-[46px] w-full rounded-lg border border-zinc-700 bg-[#0b0b0f] px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {CUSTOM_MOOD_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onSettingsChange({ ...settings, customTheme: chip })}
                    className="min-h-[34px] rounded-md border border-zinc-700 bg-zinc-950 px-2.5 font-mono-dossier text-[11px] text-[var(--accent)] transition hover:border-[var(--accent)]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </MotionConfig>
  );
}
