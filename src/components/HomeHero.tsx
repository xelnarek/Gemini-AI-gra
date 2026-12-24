'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import { ChevronRight, Play, QrCode, RotateCcw, Smartphone, Sparkles, FolderSearch, ShieldCheck } from 'lucide-react';
import heroDeskImg from '@/src/assets/images/hero_noir_desk_1798042280390.jpg';
import { GAME_MODES, getIntensityMeta, getThemeMeta, NARRATORS } from '@/src/lib/constants';
import { StampBadge, WaxSealBadge } from './DossierSvg';
import { ThemeArtwork } from './ThemeArtwork';
import type { SettingsTab } from './SettingsDrawer';
import type {
  GameSettings,
  PassPlayActiveState,
  SoloActiveState,
  ThemeSlug,
} from '@/src/types/game';

interface HomeHeroProps {
  settings: GameSettings;
  previewTheme?: ThemeSlug | null;
  mounted: boolean;
  savedSolo: SoloActiveState | null;
  savedPassPlay: PassPlayActiveState | null;
  joinCode: string;
  onJoinCodeChange: (val: string) => void;
  onStartSolo: () => void;
  onResumeSolo: () => void;
  onOpenPassPlay: () => void;
  onCreateMulti: () => void;
  onJoinMulti: () => void;
  onOpenSettingsTab: (tab: SettingsTab) => void;
}

export function HomeHero({
  settings,
  previewTheme,
  mounted,
  savedSolo,
  savedPassPlay,
  joinCode,
  onJoinCodeChange,
  onStartSolo,
  onResumeSolo,
  onOpenPassPlay,
  onCreateMulti,
  onJoinMulti,
  onOpenSettingsTab,
}: HomeHeroProps) {
  const effectiveTheme = previewTheme ?? settings.theme;
  const themeMeta = getThemeMeta(effectiveTheme);
  const intensityMeta = getIntensityMeta(settings.intensity);
  const narratorMeta = NARRATORS.find((n) => n.id === settings.narrator) ?? NARRATORS[0];
  const activeModeMeta = GAME_MODES.find((m) => m.id === settings.mode) ?? GAME_MODES[0];
  const activeMechanics = Object.values(settings.mechanics).filter(Boolean).length;

  return (
    <section
      id="section-start"
      data-testid="evidence-desk-hub"
      className="noir-anchor grid gap-4 lg:grid-cols-12 lg:items-stretch"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="dossier-panel relative flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-strong)] p-4 sm:p-6 lg:col-span-7"
      >
        {/* Subtle neo-noir studio desk key art layered under a calm negative-space scrim */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <Image
            src={heroDeskImg}
            alt=""
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 60vw"
            referrerPolicy="no-referrer"
            className="object-cover object-right opacity-80 saturate-90"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0e] via-[#0a0a0e]/65 to-[#0a0a0e]/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-[#09090b]/70" />
        </div>
        <div className="brass-hairline pointer-events-none relative z-10 inset-x-0 top-0 h-px" aria-hidden="true" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StampBadge label="ŚCIŚLE TAJNE" tone="crimson" />
              <WaxSealBadge label={effectiveTheme.toUpperCase().slice(0, 5)} size="sm" />
            </div>
            <button
              type="button"
              onClick={() => onOpenSettingsTab('intensity')}
              className="inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap font-mono-dossier text-[11px] font-semibold tracking-wider text-zinc-200 transition hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span className="tabular-nums" style={{ color: intensityMeta.color }}>
                Ostrość {settings.intensity}/4
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{intensityMeta.label}</span>
              <ChevronRight className="h-3 w-3 text-zinc-500" />
            </button>
          </div>

          <h1 className="mt-3.5 max-w-2xl text-balance font-display text-[clamp(1.85rem,4vw,3.15rem)] font-bold uppercase leading-[1.03] tracking-wide text-[var(--ink)]">
            Nocny dyżur
          </h1>

          <p className="mt-2.5 max-w-sm text-base leading-relaxed text-stone-100">
            O 02:17 pod drzwiami pojawia się koperta. Na zdjęciu widzisz siebie. Data na odwrocie jest jutrzejsza.
          </p>

          <dl className="mt-4 hidden grid-cols-3 gap-3 border-t border-zinc-800/90 pt-3.5 lg:grid">
            <div>
              <dt className="text-[11px] text-zinc-400">Tryb operacyjny</dt>
              <dd className="mt-0.5">
                <a
                  href="#section-modes"
                  className="inline-flex items-center gap-1 whitespace-nowrap font-mono-dossier text-xs font-bold text-zinc-100 transition hover:text-[var(--accent)]"
                >
                  <span className="truncate">{activeModeMeta.label}</span>
                  <ChevronRight className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-zinc-400">Lektor i audiodeskrypcja</dt>
              <dd className="mt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab('audio')}
                  className="inline-flex items-center gap-1 whitespace-nowrap font-mono-dossier text-xs font-bold text-[var(--accent)] transition hover:brightness-125"
                >
                  <span className="truncate">{narratorMeta.label}</span>
                  <ChevronRight className="h-3 w-3 shrink-0" />
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-zinc-400">Aktywne mechaniki</dt>
              <dd className="mt-0.5">
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab('mechanics')}
                  className="inline-flex items-center gap-1 whitespace-nowrap font-mono-dossier text-xs font-bold tabular-nums text-zinc-100 transition hover:text-[var(--accent)]"
                >
                  <span>{activeMechanics}/8 włączonych</span>
                  <ChevronRight className="h-3 w-3 shrink-0 text-[var(--accent)]" />
                </button>
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 mt-5 space-y-2.5">
          <button
            type="button"
            data-start="true"
            data-testid="hero-start-solo"
            onClick={onStartSolo}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] font-display text-lg font-bold uppercase tracking-[0.14em] text-[var(--accent-ink)] shadow-[0_12px_32px_-10px_var(--glow)] transition hover:brightness-110 active:scale-[0.99]"
          >
            <Play className="h-4 w-4 fill-current" />
            Otwórz akta · {settings.mode.startsWith('solo') ? activeModeMeta.label : 'Solo Noir'}
          </button>


          <a href="/unity/" className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-teal-300/40 bg-teal-950/90 px-4 py-2 text-teal-50 transition hover:border-teal-200 hover:bg-teal-900">
            <span className="flex items-center gap-3"><FolderSearch aria-hidden className="text-teal-300" /><span><strong className="block">Wejdź do biura 3D</strong><span className="text-xs text-teal-100">Unity 6 · Solo i Pass &amp; Play</span></span></span><ChevronRight aria-hidden />
          </a>
          {mounted && (savedSolo || (savedPassPlay && !savedPassPlay.finale)) && (
            <div className={`grid gap-2 ${savedSolo && savedPassPlay && !savedPassPlay.finale ? 'sm:grid-cols-2' : ''}`}>
              {savedSolo && (
                <button
                  type="button"
                  onClick={onResumeSolo}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-amber-500/60 bg-amber-950/35 px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-950/55"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Kontynuuj: {savedSolo.caseData.title}</span>
                </button>
              )}
              {savedPassPlay && !savedPassPlay.finale && (
                <button
                  type="button"
                  onClick={onOpenPassPlay}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-amber-500/60 bg-amber-950/35 px-3 font-mono-dossier text-[11px] font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-950/55"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Wznów Pass &amp; Play</span>
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenPassPlay}
              className="flex min-h-[54px] flex-col items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900/95 px-2 transition hover:border-[var(--accent)]"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-sm font-bold uppercase tracking-wider text-zinc-100 sm:text-base">
                <Smartphone className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                Pass &amp; Play
              </span>
              <span className="font-mono-dossier text-[10px] text-zinc-400">1 telefon · 2–8 osób</span>
            </button>
            <button
              type="button"
              onClick={onCreateMulti}
              className="flex min-h-[54px] flex-col items-center justify-center rounded-lg border border-[var(--accent)]/60 bg-zinc-900/95 px-2 transition hover:border-[var(--accent)]"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap font-display text-sm font-bold uppercase tracking-wider text-[var(--accent)] sm:text-base">
                <QrCode className="h-3.5 w-3.5 shrink-0" />
                Pokój QR
              </span>
              <span className="font-mono-dossier text-[10px] text-zinc-400">2–12 graczy</span>
            </button>
          </div>

          <div className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => onJoinCodeChange(e.target.value.toUpperCase().slice(0, 5))}
              onKeyDown={(e) => e.key === 'Enter' && onJoinMulti()}
              placeholder="Kod pokoju (np. K7M4P)"
              aria-label="Kod pokoju"
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-zinc-800 bg-[#0b0b0f] px-3 font-mono-dossier text-xs uppercase tracking-[0.18em] text-zinc-100 placeholder:text-zinc-500 focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={onJoinMulti}
              className="min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border border-zinc-700 bg-zinc-900 px-4 font-mono-dossier text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Dołącz
            </button>
          </div>
        </div>
      </motion.div>

      <motion.aside
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
        className="dossier-panel group relative hidden overflow-hidden rounded-xl border border-[var(--border-strong)] bg-zinc-950 lg:col-span-5 lg:flex lg:flex-col"
      >
        <div className="relative min-h-[320px] flex-1">
          <ThemeArtwork
            slug={effectiveTheme}
            className="h-full w-full"
            sizes="(max-width: 1024px) 100vw, 42vw"
            priority
          />
          <div className="brass-hairline pointer-events-none absolute inset-x-0 top-0 z-10 h-px" aria-hidden="true" />
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-zinc-950/80 to-transparent px-5 pb-8 pt-4">
            <span className="font-mono-dossier text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
              {previewTheme && previewTheme !== settings.theme ? 'Podgląd scenerii' : 'Wybrane akta'}
            </span>
            <span className="font-mono-dossier text-[10px] text-zinc-200">
              {themeMeta.intensityBadge}
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 z-10 space-y-2.5 bg-gradient-to-t from-zinc-950 via-zinc-950/85 to-transparent px-5 pb-5 pt-16">
            <div className="font-display text-3xl font-bold uppercase tracking-wide text-zinc-100">
              {effectiveTheme === 'custom' && settings.customTheme.trim()
                ? settings.customTheme
                : themeMeta.label}
            </div>
            <p className="text-xs leading-relaxed text-zinc-200">{themeMeta.slogan}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-zinc-800/80 pt-2.5 font-mono-dossier text-[11px] text-zinc-300">
              <button
                type="button"
                onClick={() => onOpenSettingsTab('audio')}
                className="inline-flex items-center gap-1 whitespace-nowrap text-[var(--accent)] transition hover:underline"
              >
                <Sparkles className="h-3 w-3" /> {narratorMeta.label}
              </button>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <button
                type="button"
                onClick={() => onOpenSettingsTab('mechanics')}
                className="whitespace-nowrap tabular-nums transition hover:text-[var(--accent)]"
              >
                {activeMechanics}/8 mechanik
              </button>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <button
                type="button"
                onClick={() => onOpenSettingsTab('intensity')}
                className="whitespace-nowrap tabular-nums transition hover:text-[var(--accent)]"
              >
                {settings.roundMinutes > 0 ? `${settings.roundMinutes} min/r.` : 'bez limitu'}
              </button>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <a
                href="#section-themes"
                className="whitespace-nowrap text-zinc-200 transition hover:text-[var(--accent)]"
              >
                Zmień klimat
              </a>
            </div>
          </div>
        </div>
      </motion.aside>
    </section>
  );
}
