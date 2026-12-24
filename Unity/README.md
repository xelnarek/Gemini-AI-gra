# LOBO Unity client

Unity-native game client for LOBO. Unity WebGL is the game client entry point; the existing Next.js application remains the API/backend for case generation, sealed solutions, scoring, Firebase and narration. The legacy web client remains available for functions not yet ported to Unity.

## Target

- Editor: **6000.6.12f1**.
- First player target: WebGL 2, served on Netlify from `public/unity`.
- Later targets: Android and Windows.
- Existing Next.js endpoints continue to own Gemini/OpenAI generation, sealed solutions, confrontation checks, final scoring, Firebase token verification, TTS and archives.

## Unity client currently implemented

- `Assets/Scripts/Runtime/LoboUnityShell.cs`: runtime UI Toolkit shell, responsive menu, case view, suspect/evidence panels, interrogations, scans, confrontations, action-scene choices, interrogation-round choices and server-scored verdict.
- Investigation pacing: each case starts with **12 actions**. Revealing a new item of evidence, interrogating, scanning, confronting, requesting a twist, choosing an action-scene branch or using the desk dispatch spends one action. Already revealed evidence can be selected without a cost. Witness questions are capped at five per case and the current question is no longer duplicated in its own history.
- `02:17 / Wątek poboczny`: Unity includes the mode-specific Night Shift riddle for noir, action, interrogation and local Pass & Play. It has a one-shot answer, optional hint and (for a correct answer) a press/seal ending. This side file does not alter the main case score or timer.
- A generated 3D noir room: evidence desk, pinned board, red threads, paper files, amber point light, light flicker and floating dust.
- `Assets/Scripts/Services/LoboContracts.cs`: typed C# payloads for existing intro/twist/finale/unseal endpoints.
- `Assets/Scripts/Services/LoboApiClient.cs`: same-origin HTTP bridge to the existing Next.js API. No Gemini/OpenAI key or solution key is placed in the Unity player.
- `Assets/Scripts/Services/LoboFirebaseClient.cs`: anonymous Firebase Identity Toolkit sessions for local Pass & Play seats. The existing `/api/gm/unseal` endpoint verifies each seat's own ID token before returning that seat's secret.
- `Assets/Scripts/Services/LoboTtsClient.cs`: server-generated Polish Gemini TTS playback for case introductions, witness responses, twists and the finale. Voice/rate/subtitles controls are in the Unity menu.
- Local Pass & Play supports separate identities, private role reveal and per-player votes. Remote Firestore rooms and online party modes still use the existing web client; their room/session transport has not yet been ported.
- Sample deterministic rule fixtures live only under `Tools/SmokeTests`; they are not in the Unity player and do not contain runtime answer keys.

## Build in Unity

1. Install Unity Hub.
2. Install Editor `6000.6.12f1` and **Web Build Support**.
3. In Unity Hub choose **Add > Add project from disk** and select this `Unity` directory.
4. Open `Assets/Scenes/LOBO.unity`.
5. Press Play to run the runtime shell.
6. Use **LOBO > Build > WebGL** to output a build to `../public/unity`.

The WebGL player is built without debugging and served at `/unity/`; the Next.js API remains authoritative for case generation, sealed answers, confrontation checks and final scoring. The legacy web client is retained for online rooms and modes not yet ported to Unity (open it with `?client=web`). Netlify serves uncompressed WebAssembly as `application/wasm`. Compressed builds require matching `Content-Encoding` headers. See the [Unity Web deployment guide](https://docs.unity.com/en-us/engine/6000.6/manual/platform-specific/webgl/building-distribution/deploying).

## Test the domain fixtures

From the repository root:

```bash
dotnet run --configuration Release --project Unity/Tools/SmokeTests/Lobo.SmokeTests.csproj
```

These .NET tests exercise only the deterministic sample rules. They do not replace opening the project in Unity Editor or building and testing a real WebGL player.

## Merged modules & recent expansions

- `LoboThemePalettes.cs` (13 worlds), `LoboTextures.cs` (wood, cork, paper, concrete, rain streaks, procedural portraits), `LoboAudioEngine.cs` (WebGL-safe rain ambience, tension heartbeat, typewriter/stamp/paper/pin/gavel/alert SFX).
- `LoboStoryEngine.cs` (witness mood/stress gauges consuming `npcNewState`, dynamic 3D red-thread alibi analyzer, 2-act branching `02:17` dispatch episode, newspaper front-page finale edition).
- `LoboSaveStore.cs` (versioned checksummed offline saves including the 12-action budget, strictly excluding `pass_play` tokens/secrets).
- Pass & Play vote timer presets (`0/30/60/90 s`), automatic tie-breaker runoff (`Dogrywka`), and single-use covert sabotage (`Sabotaż`).
- In-client Cloud SQL archive/profile/leaderboard panel (`/api/archive`) and Firestore REST remote-room lobby (create/join/roster, host phase updates and secret vote submission governed by `firestore.rules`). Full remote investigation-state synchronization, remote ballot tally/runoff and the nine specialized party modes are not yet ported to Unity; keep the legacy web client for those modes.
- Public `GET /api/gm/catalog` endpoint + 6 curated Polish chronicles in `src/lib/fallback-cases-unity.ts` (`case-prl-03`, `case-hotel-03`, `case-spy-03`, `case-cyber-03`, `case-scifi-03`, `case-classic-03`).

## Remaining parity items

- Legacy web client (`?client=web`) continues to host the 9 specialized party/court/auction modes until full parity tests pass in Unity WebGL.
- Real Unity Editor compilation, WebGL device QA, and CI `dotnet` execution run in GitHub Actions workflows.

Root route `/` redirects to `/unity/` by default while keeping the Next.js API and legacy `?client=web` entry point available. Existing `?room=CODE` invites open the web lobby with the room code intact; new QR invites include both `client=web` and `room=CODE`.


## Wdrożenie Netlify

Workflow `.github/workflows/unity-webgl-preview.yml` kompiluje Unity WebGL, sprawdza strukturę wyjścia i zapisuje niezmienny artefakt przypisany do konkretnego commita. Pull requesty do `main` tylko budują i walidują klienta. Push na `main` kompiluje i publikuje artefakt WebGL na GitHub bez wdrażania na Netlify. Produkcyjne wdrożenie wymaga ręcznego `workflow_dispatch` z `publish_production=true` po sprawdzeniu dostępnego limitu.

W Settings → Secrets and variables → Actions → Repository secrets ustaw `NETLIFY_AUTH_TOKEN`, `UNITY_EMAIL`, `UNITY_PASSWORD` i jedno z `UNITY_LICENSE` lub `UNITY_SERIAL`. Przy pierwszej konfiguracji Netlify otrzymuje własny losowy klucz `APP_SECRET`. Kolejne wdrożenia zachowują go. Sprawy zaszyfrowane innym kluczem wymagają oryginalnego serwera. Skrypt `scripts/netlify-env.mjs` używa zmiennych aplikacji z GitHub Secrets i publicznej konfiguracji Firebase z repozytorium. Do pełnej funkcjonalności skonfiguruj Gemini, OpenAI, Firebase, SQL i Upstash zgodnie z .env.example. Nie dodawaj kluczy prywatnych do publicznych plików ani do zmiennych NEXT_PUBLIC_*.

Po kompilacji pobierz LOBO-Unity-WebGL z sekcji Artifacts danego uruchomienia. Paczka jest dostępna przez 14 dni. Po publikacji sprawdź /api/health, utworzenie sprawy, finał, lektora, dołączenie drugiego urządzenia do pokoju oraz zapis i odczyt archiwum. Sam status konfiguracji nie sprawdza poprawności danych logowania.

### Walidacja klienta

`LoboClientRules.cs` współdzieli reguły dostępności dowodów, limitów zwrotów, prześwietlenia alibi oraz skalowania dotykowego z zestawem .NET SmokeTests. Testy nie zastępują kompilacji Unity i testu użytkownika. Przy zmianie połączenia Netlify nie należy nadpisywać starej produkcji wersją Next.js bez sprawdzonego artefaktu WebGL; do tego czasu zachowujemy oba wejścia.

Bezpośredni build Netlify sprawdza `public/unity/unity-build.json` (commit i skróty SHA-256). Jeżeli katalog nie istnieje, pobiera publiczną paczkę z wydania `unity-webgl-<commit>` utworzonego przez GitHub Actions. Publikacja nie może użyć samego Next.js ani WebGL z innego commita. Przy braku paczki build kończy się błędem bez nadpisywania produkcji.

Push na `main` oraz pull requesty nie zużywają kredytów wdrożeniowych Netlify. Produkcję przełącza jedynie ręczny `workflow_dispatch` z `publish_production=true`, po weryfikacji artefaktu i dostępnego limitu. Podgląd draft nie przełącza wersji live.

### Expanded Unity investigation

The in-client scenario archive loads the server's public catalog, with pagination and a world filter. Selecting a curated case skips AI intro generation; solutions and interrogation keys remain sealed on the server. Six new chronicles cover PRL, hotel, spy, cyberpunk, science fiction and classic crime. The mandatory Solo Action scenes and timed Solo Interrogate rounds advance independently of the twelve optional investigation actions, so using up evidence/interview actions never prevents a finale. Time limits depend on difficulty (50/40/30/20 seconds). The finale shows server-scored interrogation feedback.

The runtime room uses baked procedural concrete, walnut, cork, aged paper, skyline and portrait textures, mixed lighting for all thirteen themes, contextual camera framing and tension meters. Automatic, performance and cinematic profiles adjust shadows, antialiasing and particles; reduced-motion mode disables flicker/drift. Profiles persist on the device. Actual frame rates depend on hardware.

### Online lobby compatibility (2026-12-24)

Unity uses the dedicated `ai-studio-lobogame-62531563-a326-4b04-b2c9-73a20b56b9e3` named Firestore database, not `(default)`. Both public Firebase config files must agree. Room creation includes the required `updatedAt` field. Roster synchronization uses a bounded `runQuery` against the `players` collection; the equivalent REST `listDocuments` call was denied by the deployed database. A disposable two-client test confirmed anonymous sign-in, room creation/join, both rosters, host-only phase modification and guest receipt of the phase. Test documents and identities were deleted. No security rules were relaxed and no new cloud service was purchased.

Unity invite links target `/unity/index.html?room=CODE` and prefill the code in Online; legacy links still target `/?client=web&room=CODE`. These are distinct client flows. The native lobby is an initial online port, not full parity: the deployed rules currently validate canonical web room fields and reject Unity-only case fields, and native finale/tally and specialized modes still need implementation and end-to-end testing. Keep the existing web client available. Do not overwrite deployed Firestore security rules with the less restrictive repository version; preserve the published validation and owner-scoped archive protections when extending it. A full live narrative test may incur service charges; require authorization before doing one.

### Gameplay presentation and pacing

Case screens use the active world palette, theme artwork, status-coded evidence cards, and fixed responsive section navigation. Mode-specific progress and next actions are visible throughout the investigation. Solo Action choices show qualitative risk from the public pressure deltas (not score or hidden solution) and a stale choice cannot advance a scene twice. Timed Solo Interrogate rounds now wait for a deliberate start, keep counting after a tab change, expose a live progress bar, and do not auto-start the next round on UI reconstruction. Pass & Play requires every player to open their own role, advances to the next seat after closing the envelope, isolates the active ballot in a private screen, and shows the live vote timer plus explicit abstention; stale actions cannot commit multiple votes. The local solo save is updated after evidence reveal and verdict selections. The native online lobby displays the player-count requirement for each selected mode; this does not add full network-mode parity. No scoring weights, sealed answer keys, production backend configuration or audio assets were changed.
