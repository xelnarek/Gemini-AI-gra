import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#09090b',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Lobo game — Tajne Akta Neo-Noir',
  description:
    'Mroczna gra śledcza i imprezowa neo-noir bez kart dla 1–12 graczy (PL). Tryb Solo, Pass & Play i pokoje sieciowe Firebase.',
  manifest: './manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Lobo game',
  },
  icons: {
    icon: './icon',
    apple: './apple-icon',
  },
  openGraph: {
    title: 'Lobo game — Tajne Akta Neo-Noir',
    description: 'Gra śledcza i imprezowa bez kart dla 1–12 graczy po polsku.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Lobo game — Tajne Akta Neo-Noir',
    description: 'Gra śledcza i imprezowa bez kart dla 1–12 graczy po polsku.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" data-theme="prl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Oswald:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="min-h-dvh bg-[var(--bg)] text-[var(--ink)] antialiased">
        {children}
      </body>
    </html>
  );
}
