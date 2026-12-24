'use client';

import { useEffect, useState } from 'react';
import { Download, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function PwaControls() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(new URL('./sw.js', window.location.href).toString()).catch(() => undefined);
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    queueMicrotask(() => {
      setIsInstalled(standalone);
      setIsIOS(ios);
    });

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferredPrompt.prompt();
          const res = await deferredPrompt.userChoice;
          if (res.outcome === 'accepted') {
            setIsInstalled(true);
            setDeferredPrompt(null);
          }
        }}
        className="inline-flex min-h-[44px] items-center gap-2 border border-[var(--accent)] bg-[var(--surface-2)] px-3.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        Zainstaluj PWA
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--ink)] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-[var(--accent)]" />
          Instaluj (iOS)
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm border border-[var(--border-strong)] bg-[var(--surface)] p-5">
              <h3 className="font-display text-xl font-semibold text-[var(--ink)]">Dodaj do ekranu głównego</h3>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                1. Stuknij przycisk Udostępnij w Safari.
                <br />
                2. Wybierz „Do ekranu początkowego”.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[48px] w-full bg-[var(--accent)] text-sm font-bold text-[var(--accent-ink)]"
              >
                Rozumiem
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
