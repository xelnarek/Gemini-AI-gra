'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Copy, Download, RotateCcw, Share2 } from 'lucide-react';
import { generateFinalePosterPng } from '@/src/lib/poster';
import { summarizeAceOutcomes } from '@/src/lib/solo-new-mechanics';
import { StampBadge } from './DossierSvg';
import { NpcPortrait } from './NpcPortrait';
import { Teleprompter } from './Teleprompter';
import { audioEngine } from '@/src/lib/audio';
import type { FinaleResponse, NarratorStyle, NpcSuspect, ThemeSlug } from '@/src/types/game';

interface FinaleViewProps {
  finale: FinaleResponse;
  theme: ThemeSlug;
  subtitlesOnly: boolean;
  narrator: NarratorStyle;
  sfxEnabled: boolean;
  fallbackBadge?: boolean;
  onNewCase: () => void;
  onBackHome: () => void;
}

export function FinaleView({
  finale,
  theme,
  subtitlesOnly,
  narrator,
  sfxEnabled,
  fallbackBadge = false,
  onNewCase,
  onBackHome,
}: FinaleViewProps) {
  const [posterBlob, setPosterBlob] = useState<Blob | null>(null);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    let urlToRevoke = '';

    audioEngine.playSfx('stamp', sfxEnabled);
    generateFinalePosterPng(finale, theme)
      .then((blob) => {
        if (!active) return;
        urlToRevoke = URL.createObjectURL(blob);
        setPosterBlob(blob);
        setPosterUrl(urlToRevoke);
      })
      .catch(() => {
        if (active) setStatusMsg('Nie udało się wygenerować podglądu PNG.');
      });

    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [finale, theme, sfxEnabled]);

  const handleSharePng = async () => {
    if (!posterBlob) return;
    const file = new File([posterBlob], 'lobo-game-raport.png', { type: 'image/png' });
    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `Lobo game — ${finale.caseTitle}`,
          text: `${finale.won ? 'Sprawa rozwiązana' : 'Sprawca uciekł'} · ${finale.score} pkt`,
          files: [file],
        });
        setStatusMsg('Plakat udostępniony.');
        return;
      } catch {
        // Fallback to download
      }
    }
    const link = document.createElement('a');
    link.href = posterUrl;
    link.download = 'lobo-game-raport.png';
    link.click();
    setStatusMsg('Plakat PNG pobrany na urządzenie.');
  };

  const handleCopyChronicle = async () => {
    const text = finale.chronicleText
      ? `${finale.chronicleText}\nWynik: ${finale.won ? 'WYGRANA' : 'PORAŻKA'} · ${finale.score} pkt (${finale.rankTitle})`
      : [
          `LOBO GAME — ${finale.caseTitle}`,
          `Wynik: ${finale.won ? 'WYGRANA' : 'PORAŻKA'} · ${finale.score} pkt (${finale.rankTitle})`,
          `Winny: ${finale.culpritName}`,
          `Motyw: ${finale.motive}`,
          `Metoda: ${finale.method}`,
          finale.contradiction ? `Sprzeczność: ${finale.contradiction}` : '',
          `Finał: ${finale.truthSummary}`,
        ]
          .filter(Boolean)
          .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setStatusMsg('Kronika skopiowana do schowka.');
    } catch {
      setStatusMsg('Brak dostępu do schowka.');
    }
  };

  const scorePct = Math.min(100, Math.round((finale.score / Math.max(1, finale.maxScore)) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto max-w-5xl space-y-6 pb-16"
    >
      <div className="verdict-banner-glow relative overflow-hidden rounded-xl border border-[var(--accent)]/85 bg-[var(--surface)] p-5 sm:p-7">
        <div className="brass-hairline pointer-events-none absolute inset-x-0 top-0 h-px" aria-hidden="true" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StampBadge label={finale.won ? 'SPRAWA ZAMKNIĘTA' : 'SPRAWCA ZBIEGŁ'} tone={finale.won ? 'accent' : 'crimson'} animate />
              <StampBadge label={`POZIOM ${finale.intensity ?? 3}/4`} tone="accent" />
              {(fallbackBadge || finale.fallbackUsed) && (
                <StampBadge label="TRYB AWARYJNY" tone="muted" />
              )}
            </div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-[var(--ink)] sm:text-4xl">
              {finale.caseTitle}
            </h1>
            <p className={`font-mono-dossier text-sm font-semibold ${finale.won ? 'text-emerald-400' : 'text-red-400'}`}>
              {finale.won ? 'Sprawa rozwiązana' : 'Sprawca wymknął się'} · <span className="text-[var(--accent)]">{finale.rankTitle}</span>
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-strong)] bg-[#0c0c10] px-5 py-3 text-right shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="font-mono-dossier text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
              Wynik końcowy · {scorePct}%
            </div>
            <div className="font-display text-4xl font-bold tabular-nums text-[var(--accent)]">
              {finale.score} <span className="text-lg text-[var(--ink-muted)]">/ {finale.maxScore} pkt</span>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <Teleprompter
            headline="Epilog sprawy"
            text={finale.epilogueNarration}
            subtitlesOnly={subtitlesOnly}
            sfxEnabled={sfxEnabled}
            onReplay={() => audioEngine.speak(finale.epilogueNarration, subtitlesOnly, undefined, undefined, narrator)}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-[var(--ink)]">Rozwiązanie z akt</h2>
            {(() => {
              const culpritCard: NpcSuspect = finale.culpritSuspect ?? {
                id: finale.culpritId || finale.culpritName,
                name: finale.culpritName,
                role: 'Główny sprawca',
                alibi: finale.contradiction,
                motive: finale.motive,
                testimony: finale.truthSummary,
                trait: finale.rankTitle,
                accessory: 'collar',
                avatarShape: 'square',
                color: '#dc2626',
              };
              return (
                <div className="flex items-center gap-4 border border-[var(--border-strong)] bg-[#0c0c10] p-3">
                  <NpcPortrait
                    suspect={culpritCard}
                    state="cornered"
                    size="lg"
                    forceStamp={finale.won ? 'ZŁAPANY' : 'ZBIEGŁ'}
                    hideLabel
                  />
                  <div className="min-w-0">
                    <div className="font-mono-dossier text-xs text-[var(--ink-muted)]">Winny / sprawca</div>
                    <div className="font-display text-2xl font-bold text-[var(--accent)]">
                      {finale.culpritName}
                    </div>
                    <div className="font-mono-dossier text-[11px] text-[var(--ink-muted)]">
                      {culpritCard.role}
                    </div>
                  </div>
                </div>
              );
            })()}
            <dl className="space-y-2.5 text-sm">
              <div>
                <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Motyw</dt>
                <dd className="text-[var(--ink)]">{finale.motive}</dd>
              </div>
              <div>
                <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Metoda</dt>
                <dd className="text-[var(--ink)]">{finale.method}</dd>
              </div>
              {finale.contradiction && (
                <div>
                  <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Kluczowa sprzeczność</dt>
                  <dd className="text-[var(--ink)]">{finale.contradiction}</dd>
                </div>
              )}
              <div>
                <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Przebieg wydarzeń</dt>
                <dd className="leading-relaxed text-[var(--ink-muted)]">{finale.truthSummary}</dd>
              </div>
              {finale.falseLeadReveal && (
                <div>
                  <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Obalenie fałszywego tropu</dt>
                  <dd className="text-[var(--ink-muted)]">{finale.falseLeadReveal}</dd>
                </div>
              )}
              {finale.timelineBullets.length > 0 && (
                <div>
                  <dt className="font-mono-dossier text-xs text-[var(--ink-muted)]">Oś czasu</dt>
                  <dd className="mt-1 space-y-1">
                    {finale.timelineBullets.map((item, i) => (
                      <div key={i} className="text-xs text-[var(--ink)]">• {item}</div>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {finale.interrogationFeedback.length > 0 && (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">Wyniki przesłuchania</h2>
              <ul className="space-y-2 text-sm">
                {finale.interrogationFeedback.map((fb) => (
                  <li key={fb.round} className="border-t border-[var(--border)] pt-2 first:border-t-0 first:pt-0">
                    <span className="font-mono-dossier text-xs text-[var(--accent)]">
                      Runda {fb.round} · {fb.correct ? 'Trafione' : 'Pudło'}
                    </span>
                    <p className="text-xs text-[var(--ink-muted)]">{fb.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {finale.aceOutcomes && finale.aceOutcomes.length > 0 && (() => {
            const summary = summarizeAceOutcomes(finale.aceOutcomes);
            return (
              <div className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[var(--ink)]">Asy i blefy śledczego</h2>
                  <span className="font-mono-dossier text-xs tabular-nums text-[var(--accent)]">
                    Trafione: {summary.hits} · Spalone: {summary.backfires} · Bilans: {summary.netPoints >= 0 ? `+${summary.netPoints}` : summary.netPoints} pkt
                  </span>
                </div>
                <ul className="divide-y divide-[var(--border)]">
                  {finale.aceOutcomes.map((entry, idx) => (
                    <li key={`${entry.cardId}-${idx}`} className="flex items-start justify-between gap-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--ink)]">
                          {entry.title}{' '}
                          <span
                            className={`font-mono-dossier text-[10px] uppercase ${
                              entry.status === 'hit'
                                ? 'text-emerald-400'
                                : entry.status === 'backfire'
                                  ? 'text-red-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            · {entry.status === 'hit' ? 'Trafiony' : entry.status === 'backfire' ? 'Spalony' : 'Bezpieczny'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[var(--ink-muted)]">{entry.note}</p>
                      </div>
                      <span className="shrink-0 font-mono-dossier font-bold tabular-nums text-[var(--accent)]">
                        {entry.pointsDelta > 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pkt
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}

          <div className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5">
            <h2 className="font-display text-xl font-bold text-[var(--ink)]">Rozbicie punktów</h2>
            <ul className="divide-y divide-[var(--border)]">
              {finale.breakdown.map((row, idx) => (
                <li key={idx} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-[var(--ink-muted)]">{row.label}</span>
                  <span className="font-mono-dossier font-bold tabular-nums text-[var(--accent)]">
                    +{row.points} pkt
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {finale.awards.length > 0 && (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">Tytuły i głosy ekipy</h2>
              <ul className="divide-y divide-[var(--border)]">
                {finale.awards.map((a) => (
                  <li key={a.uid} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <div className="font-semibold text-[var(--ink)]">{a.nick}</div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {a.titleAward} · głosy: {a.votes}
                      </div>
                    </div>
                    <span className="font-mono-dossier font-bold tabular-nums text-[var(--accent)]">
                      {a.points} pkt
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {finale.penaltySuggestion && (
            <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] p-4">
              <div className="font-mono-dossier text-xs text-[var(--accent)]">Fant / kara finałowa</div>
              <p className="mt-1 text-sm text-[var(--ink)]">{finale.penaltySuggestion}</p>
            </div>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="border border-[var(--border-strong)] bg-[var(--surface)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-dossier text-xs text-[var(--accent)]">Plakat 1080×1920 PNG</span>
              {posterUrl && (
                <a
                  href={posterUrl}
                  download="lobo-game-raport.png"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Pobierz
                </a>
              )}
            </div>
            {posterUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={posterUrl}
                alt="Plakat finałowy Lobo game"
                className="mx-auto max-h-[440px] w-auto border border-[var(--border)] object-contain"
              />
            ) : (
              <div className="flex h-64 items-center justify-center border border-[var(--border)] bg-[#0c0c10] font-mono-dossier text-xs text-[var(--ink-muted)]">
                Renderowanie plakatu...
              </div>
            )}
          </div>

          <div className="grid gap-2.5">
            <button
              type="button"
              onClick={() => void handleSharePng()}
              disabled={!posterBlob}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              Udostępnij PNG
            </button>
            <button
              type="button"
              onClick={() => void handleCopyChronicle()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-sm font-semibold text-[var(--ink)] transition hover:border-[var(--accent)]/70"
            >
              <Copy className="h-4 w-4 text-[var(--accent)]" />
              Kopiuj kronikę
            </button>
            <button
              type="button"
              onClick={onNewCase}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent-soft)]"
            >
              <RotateCcw className="h-4 w-4" />
              Nowa sprawa
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[44px] rounded-lg border border-[var(--border)] bg-transparent px-4 text-xs font-semibold text-[var(--ink-muted)] transition hover:border-zinc-600 hover:text-[var(--ink)]"
            >
              Powrót do menu głównego
            </button>
          </div>
          {statusMsg && <p className="text-center font-mono-dossier text-xs text-[var(--accent)]">{statusMsg}</p>}
        </div>
      </div>
    </motion.div>
  );
}
