# Lobo game — Tajne Akta Neo-Noir

Mroczna gra śledcza i imprezowa bez kart dla 1–12 graczy (PL). Aplikacja wykorzystuje Next.js App Router, hybrydowy silnik 3D Three.js (biurko śledczego + tablica z czerwonymi nićmi), Gemini API i OpenAI API po stronie serwera, opcjonalny endpoint Gemini TTS (`POST /api/tts`), szyfrowanie AES-256-GCM, Web Audio / Web Speech API, Firebase Firestore (pokoje sieciowe Multi) oraz PostgreSQL / Cloud SQL (`/api/archive`).

## Uruchom aplikację

[Graj w LOBO](https://lobo-gam-1506803969.netlify.app/) · [Biuro 3D w Unity](https://lobo-gam-1506803969.netlify.app/unity/)

Strona główna obsługuje wszystkie 13 trybów, w tym pokoje sieciowe. Każdy tryb ma osobną zagadkę z cyklu „02:17”. W biurze 3D są trzy tryby solo i lokalny Pass & Play. Notatnik i głosy działają w obrębie bieżącej rozgrywki.

GitHub Actions publikuje zmiany aplikacji z `main` przez workflow **LOBO Netlify**. Netlify przechowuje odrębny klucz szyfrowania i bazę PostgreSQL. Zachowaj klucz przy kolejnych wdrożeniach. Do tej bazy nie przeniesiono wcześniejszej historii z innych serwerów. Migracje są w `netlify/database/migrations`. Szczegóły konfiguracji są w [instrukcji Unity](Unity/README.md).

## Szybka diagnostyka połączeń

Po wdrożeniu lub uruchomieniu lokalnym sprawdź `GET /api/health`. Endpoint zwraca wyłącznie statusy boolean (`geminiConfigured`, `openaiConfigured`, `ttsConfigured`, `firebaseConfigured`, `sqlConfigured`) oraz nazwy brakujących zmiennych — **nigdy wartości kluczy ani haseł**. Te same statusy zobaczysz w grze w menu **Ustawienia → System**.

## Opcjonalne wdrożenie na Vercel

> **Bezpieczeństwo:** Żadne prawdziwe klucze API, tokeny Vercel ani hasła bazy SQL nie są zapisywane w kodzie ani w repozytorium Git. Dodajesz je jednorazowo w **GitHub → Settings → Secrets and variables → Actions → Repository secrets**, a workflow `.github/workflows/sync-vercel-secrets.yml` po ręcznym uruchomieniu przekazuje je do Vercel (Production i Preview) bez wypisywania ich w logach.

### Tabela sekretów repozytorium GitHub

| Grupa | Nazwa sekretu w GitHub | Wymagane? | Do czego służy |
| :--- | :--- | :---: | :--- |
| **Vercel** | `VERCEL_TOKEN` | Tak | Token konta Vercel do synchronizacji zmiennych i deployu `lobo-gam-` |
| **Gemini / AI** | `GEMINI_API_KEY` | Tak\* | Generowanie spraw i zwrotów akcji oraz serwerowy lektor AI (`/api/tts`) |
| **Gemini / AI** | `GEMINI_MODEL` | Nie | Opcjonalny model generowania spraw (domyślnie `gemini-helium`) |
| **TTS** | `GEMINI_TTS_MODEL` | Nie | Opcjonalny model syntezy mowy dla `POST /api/tts` (domyślnie `gemini-3.8-flash-tts`) |
| **AI Fallback** | `OPENAI_API_KEY` | Tak\* | Automatyczny fallback, gdy Gemini nie odpowiada |
| **AI Fallback** | `OPENAI_MODEL` | Nie | Opcjonalny model OpenAI (domyślnie `gpt-4.1-mini`) |
| **AI Config** | `AI_PROVIDER` | Nie | Preferowany dostawca: `gemini` albo `openai` |
| **AI Gateway** | `AI_GATEWAY_API_KEY` | Nie | Opcjonalny klucz Vercel AI Gateway (skrypt `index.ts`) |
| **Bezpieczeństwo** | `APP_SECRET` | Zalecane | Stały sekret AES-256-GCM (`openssl rand -base64 32`) |
| **App** | `APP_URL` | Nie | Docelowy adres URL aplikacji |
| **Cloud SQL** | `SQL_HOST` | Razem (4) | Host instancji PostgreSQL / Cloud SQL (`ai-studio-62531563`, `us-west1`) |
| **Cloud SQL** | `SQL_PORT` | Nie | Port PostgreSQL (domyślnie `5432`) |
| **Cloud SQL** | `SQL_USER` | Razem (4) | Użytkownik bazy PostgreSQL |
| **Cloud SQL** | `SQL_PASSWORD` | Razem (4) | Hasło użytkownika bazy PostgreSQL |
| **Cloud SQL** | `SQL_DB_NAME` | Razem (4) | Nazwa bazy danych PostgreSQL |
| **Cloud SQL** | `SQL_SSL` | Nie | Flaga TLS (`true` / `false`, domyślnie `false`; ustaw `true` przy połączeniach wymagających SSL) |
| **Cloud SQL** | `SQL_ADMIN_USER` | Razem (2) | Opcjonalne konto używane wyłącznie do uruchamiania migracji Drizzle w GitHub Actions |
| **Cloud SQL** | `SQL_ADMIN_PASSWORD` | Razem (2) | Hasło opcjonalnego konta migracyjnego; jeśli nie podasz tej pary, migracja użyje `SQL_USER` i `SQL_PASSWORD` |
| **Firebase Multi** | `NEXT_PUBLIC_FIREBASE_API_KEY` | Razem (5) | Konfiguracja aplikacji Web Firebase |
| **Firebase Multi** | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Razem (5) | Domena uwierzytelniania Firebase |
| **Firebase Multi** | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Razem (5) | Bucket Firebase |
| **Firebase Multi** | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Razem (5) | Sender ID Firebase |
| **Firebase Multi** | `NEXT_PUBLIC_FIREBASE_APP_ID` | Razem (5) | App ID Firebase |
| **Rate Limit** | `UPSTASH_REDIS_REST_URL` | Razem (2) | URL Upstash Redis dla współdzielonego limitu zapytań AI |
| **Rate Limit** | `UPSTASH_REDIS_REST_TOKEN` | Razem (2) | Token Upstash Redis |

\* Wymagany jest co najmniej jeden klucz AI (`GEMINI_API_KEY` lub `OPENAI_API_KEY`). Identyfikator projektu Firebase (`gen-lang-client-0740045763`) i dedykowanej bazy Firestore (`ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3`) workflow ustawia automatycznie.

### Podłączenie w 3 krokach

1. **Wygeneruj silny `APP_SECRET` lokalnie i dodaj do GitHub Secrets:**
   ```bash
   npm run secret:generate
   ```
   Skrypt tworzy losowy klucz 256-bitowy w lokalnym `.env.local` (ignorowany przez Git) i wyświetla instrukcję dodania `APP_SECRET` do **GitHub → Repository secrets** (lub przez `gh secret set APP_SECRET`).
2. **Firebase (pokoje Multi 2–12 graczy):** w projekcie `gen-lang-client-0740045763` włącz **Authentication → Anonymous**, wybierz bazę Firestore `ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3` i opublikuj plik `firestore.rules`.
3. **Cloud SQL (PostgreSQL dla `/api/archive`) i deploy:** wpisz w GitHub Repository secrets `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (opcjonalnie `SQL_PORT`, `SQL_SSL`). Po konfiguracji GitHub Actions automatycznie wykona `npm run db:migrate` przed wdrożeniem produkcyjnym. Lokalnie nowe migracje generujesz poleceniem `npm run db:generate`; skrypty korzystają z `src/db/drizzle.config.ts`. Opcjonalne konto migracyjne ustaw przez parę `SQL_ADMIN_USER` + `SQL_ADMIN_PASSWORD`. Gdy cztery wymagane sekrety SQL są puste, migracje są pomijane, a archiwum Cloud SQL pozostaje wyłączone.

## Lektor TTS

Domyślny lektor w interfejsie korzysta z bezpłatnych polskich głosów urządzenia (`SpeechSynthesis`). Serwerowy endpoint `POST /api/tts` używa `GEMINI_API_KEY` oraz opcjonalnego `GEMINI_TTS_MODEL` (domyślnie `gemini-3.8-flash-tts`) z automatycznym fallbackiem na `gemini-3.8-flash-lite-tts`.

## Lokalne uruchomienie i weryfikacja

Wymagany Node.js 22+ oraz npm (`package-lock.json`).

```bash
cp .env.example .env.local
npm ci
npm run unity:fetch
npm run dev
```

Kontrole jakości:

```bash
npm run lint
npm run typecheck
npx --yes tsx@4.20.6 scripts/verify-engine.ts
npx --yes tsx@4.20.6 --test src/lib/*.test.ts
node --test scripts/verify-unity-hosting.test.mjs
node scripts/verify-unity-structure.mjs
npm run build
```
