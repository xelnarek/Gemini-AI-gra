'use client';

import { Flame, KeyRound, X } from 'lucide-react';

interface FirebaseSetupModalProps {
  open: boolean;
  onClose: () => void;
  onPlaySolo: () => void;
}

export function FirebaseSetupModal({ open, onClose, onPlaySolo }: FirebaseSetupModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-lg border border-[var(--accent)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Flame className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-2xl font-bold tracking-wide text-[var(--ink)]">
              Pokoje online nie są skonfigurowane
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
          Aplikacja działa online, ale pokoje dla 2–12 graczy potrzebują konfiguracji Firebase. Używamy już
          istniejącego projektu Google AI Studio — nie twórz drugiego projektu ani nowej bazy.
        </p>

        <ol className="mt-4 space-y-2 border border-[var(--border)] bg-[#0b0b0f] p-4 font-mono-dossier text-xs text-[var(--ink)]">
          <li>1. Otwórz istniejący projekt Google AI Studio w Firebase Console.</li>
          <li>2. W Authentication → Sign-in method włącz Anonymous.</li>
          <li>3. W Firestore wybierz bazę AI Studio i opublikuj reguły z pliku firestore.rules.</li>
          <li>4. W Project settings → General → Your apps skopiuj konfigurację aplikacji Web.</li>
          <li>5. Dodaj poniższe wartości jako GitHub Repository secrets.</li>
        </ol>

        <div className="mt-3 rounded border border-[var(--border)] bg-[#0b0b0f] p-3 font-mono-dossier text-[10px] leading-relaxed text-zinc-300">
          NEXT_PUBLIC_FIREBASE_API_KEY<br />
          NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN<br />
          NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET<br />
          NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID<br />
          NEXT_PUBLIC_FIREBASE_APP_ID
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-[var(--ink-muted)]">
          Identyfikator projektu i bazy AI Studio jest już wpisany w konfigurację wdrożenia. Nie musisz go
          szukać ani dodawać jako sekretu.
        </p>

        <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          Dodaj też VERCEL_TOKEN. Następnie GitHub → Actions → „Sync app configuration to Vercel & deploy” →
          Run workflow. Konfiguracja zostanie przekazana do Vercel i wdrożona bez wpisywania jej do kodu.
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              onClose();
              onPlaySolo();
            }}
            className="min-h-[48px] flex-1 bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-strong)]"
          >
            Zagraj teraz Solo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-sm font-semibold text-[var(--ink)]"
          >
            Wróć do menu
          </button>
        </div>
      </div>
    </div>
  );
}
