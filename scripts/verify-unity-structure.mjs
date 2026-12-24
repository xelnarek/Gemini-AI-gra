import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");
const projectVersion = read("Unity/ProjectSettings/ProjectVersion.txt").trim();
assert.equal(projectVersion, "m_EditorVersion: 6000.6.12f1", "Unity editor version must stay pinned");

const manifest = JSON.parse(read("Unity/Packages/manifest.json"));
assert.ok(manifest.dependencies && typeof manifest.dependencies === "object", "Unity package manifest must be valid JSON");
for (const name of ["audio", "jsonserialize", "particlesystem", "physics", "uielements", "unitywebrequest", "unitywebrequestaudio"]) {
  const key = `com.unity.modules.${name}`;
  assert.ok(manifest.dependencies[key], `Missing Unity player dependency: ${key}`);
}

const firebase = JSON.parse(read("Unity/Assets/Resources/LoboFirebaseConfig.json"));
assert.ok(firebase.projectId && firebase.apiKey && firebase.authDomain, "public Firebase config must include the web app fields");
const canonicalFirebase = JSON.parse(read("firebase-applet-config.json"));
assert.ok(canonicalFirebase.databaseId && canonicalFirebase.databaseId !== "(default)", "LOBO must use its dedicated Firestore database");
assert.equal(firebase.databaseId, canonicalFirebase.databaseId, "Unity online rooms must use the same named Firestore database as the web backend");
assert.equal(firebase.projectId, canonicalFirebase.projectId, "Unity and web must use the same Firebase project");

const vercel = JSON.parse(read("vercel.json"));
assert.ok(Array.isArray(vercel.headers), "Vercel must define static Unity headers");
assert.ok(vercel.headers.some((item) => item.source.includes("\\.wasm")), "WebAssembly MIME header must be configured");
assert.ok(vercel.headers.some((item) => item.source.includes("\\.js")), "Unity loader JavaScript MIME header must be configured");
assert.ok(vercel.rewrites?.some((item) => item.source === "/unity" && item.destination === "/unity/index.html"), "Unity entry route must resolve to index.html");
assert.ok(vercel.headers.some((item) => item.source === "/unity/index.html" && item.headers?.some((header) => header.key === "Cache-Control" && header.value.includes("no-store"))), "Unity entry HTML must not be cached across player updates");
assert.ok(vercel.headers.filter((item) => item.source.includes("wasm") || item.source.includes(".js") || item.source.includes(".data")).every((item) => item.headers?.some((header) => header.key === "Cache-Control" && !header.value.includes("immutable"))), "Unity assets with stable filenames must not be cached as immutable");

const shell = read("Unity/Assets/Scripts/Runtime/LoboUnityShell.cs");
const gameplayPresentation = read("Unity/Assets/Scripts/Runtime/LoboGameplayPresentation.cs");
assert.ok(gameplayPresentation.includes("_root.Insert(_root.IndexOf(_body), bar)"), "gameplay sections must stay outside scrolling case content");
assert.ok(shell.includes("DrawPrivateVoteCurtain(body)") && shell.indexOf("DrawPrivateVoteCurtain(body)") < shell.indexOf("DrawGameNavigation();"), "private ballot must suppress public case controls");
assert.ok(shell.includes("CanCommitActionScene(index") && shell.includes("_interrogationTimerFill.style.width"), "scene guards and live timer must be wired");
assert.ok(existsSync("Unity/Assets/Scripts/Runtime/LoboGameplayPresentation.cs.meta"), "new gameplay presentation Unity metadata must exist");
const desk = read("Unity/Assets/Scripts/Runtime/LoboDesk.cs");
const rules = read("Unity/Assets/Scripts/Runtime/LoboClientRules.cs");
const palettes = read("Unity/Assets/Scripts/Runtime/LoboThemePalettes.cs");
const story = read("Unity/Assets/Scripts/Runtime/LoboStoryEngine.cs");
const save = read("Unity/Assets/Scripts/Runtime/LoboSaveStore.cs");
const textures = read("Unity/Assets/Scripts/Runtime/LoboTextures.cs");
const audio = read("Unity/Assets/Scripts/Runtime/LoboAudioEngine.cs");
const themeTss = read("Unity/Assets/Resources/LoboTheme.tss");
const contracts = read("Unity/Assets/Scripts/Services/LoboContracts.cs");
const api = read("Unity/Assets/Scripts/Services/LoboApiClient.cs");
const auth = read("Unity/Assets/Scripts/Services/LoboFirebaseClient.cs");
assert.ok(auth.slice(auth.indexOf("IEnumerator CreateRemoteRoom"), auth.indexOf("IEnumerator JoinRemoteRoom")).includes('\\"updatedAt\\":{\\"integerValue\\":\\"'), "native room creation must match the published Firestore required timestamp");
assert.ok(desk.includes("_api.CreateCase(StripEmptyOptional(JsonUtility.ToJson(request))"), "remote intro must omit empty optional presetId");
assert.ok(auth.includes('":runQuery"') && !auth.includes('"/players?pageSize=20"'), "native roster must use authorized structured query rather than listDocuments");
const tts = read("Unity/Assets/Scripts/Services/LoboTtsClient.cs");
const build = read("Unity/Assets/Editor/LoboBuild.cs");
const webBridge = read("Unity/Assets/Plugins/WebGL/LoboViewport.jslib");
assert.ok(build.includes("PlayerInvite.js.txt") && webBridge.includes("LoboOpenRoomInvite") && desk.includes("LoboOpenRoomInvite(_remoteRoom.Code)"), "room invites must be bridged to the native browser controls");
assert.ok(shell.includes("DrawActiveRoomBanner(_root)") && desk.includes("KOD: " + '"'), "room code must be visible outside the scrolling lobby");
const creation = auth.slice(auth.indexOf("IEnumerator CreateRemoteRoom"), auth.indexOf("IEnumerator JoinRemoteRoom"));
assert.ok(creation.includes("onSuccess?.Invoke(created)") && !creation.includes("yield return FetchRemoteRoom"), "successful creation must show the code even if roster refresh is delayed");

for (const required of [
  "UnityEngine.UIElements",
  "BuildNoirEnvironment",
  "CreateCase",
  "Interrogate",
  "ConfrontSuspect",
  "ScanSuspect",
  "RequestTwist",
  "SubmitFinale",
  "DrawPassAndPlay",
  "UnsealCurrentSeat",
  "CreateNoirGrain",
  "CreateThreadLine",
  "CreateEvidencePin",
  "LoboTtsClient",
  "SpeakNarration",
  "LoboAudioEngine",
  "ApplyThemePalette",
  "BuildNewspaperEdition",
  "DrawIntroSequence",
  "ResumeSavedCase",
  "DrawArchive",
  "DrawCloudArchivePanel",
  "DrawRemoteRoomsPanel",
]) {
  assert.ok(shell.includes(required), `Unity shell is missing ${required}`);
}

for (const requiredDesk of [
  "RebuildDynamicThreads3D",
  "RunBoardAnalysis",
  "EnsureDispatchEpisode",
  "ResolvePassPlayBallot",
  "ExecuteSabotage",
  "SaveCurrentProgress",
  "ResumeSavedCase",
  "DrawIntroSequence",
  "GetSuspectPortrait",
  "DrawArchive",
  "DrawCloudArchivePanel",
  "DrawRemoteRoomsPanel",
  "ApplyGraphics",
  "UpdateThemeLighting",
  "TextureDesk",
  "CameraComposition",
]) {
  assert.ok(desk.includes(requiredDesk), `Unity desk partial is missing ${requiredDesk}`);
}

assert.ok(existsSync("app/api/gm/catalog/route.ts"), "Public GET /api/gm/catalog route must exist");
assert.ok(existsSync("src/lib/fallback-cases-unity.ts"), "Curated Unity chronicles file must exist");

for (const requiredRule of ["ResolveVotes", "ApplySabotage", "CanSabotage", "HeartbeatBpm", "VignetteAlpha", "StartingActionBudget", "CanSpendActions", "CanFinalizeSolo", "InterrogationSeconds"]) {
  assert.ok(rules.includes(requiredRule), `LoboClientRules is missing ${requiredRule}`);
}
for (const requiredPalette of ["prl", "classic", "spy", "wesele", "biuro", "rod", "hotel", "horror", "occult", "scifi", "cyber", "fantasy", "custom"]) {
  assert.ok(palettes.includes(`"${requiredPalette}"`), `LoboThemePalettes is missing theme ${requiredPalette}`);
}
assert.ok(story.includes("NormalizeKeyword"), "LoboStoryEngine must normalize Polish inflections when comparing evidence");
for (const requiredStory of ["AnalyzeBoard", "BuildDispatchEpisode", "BuildNewspaperEdition", "ApplyConfrontation", "MoodLabelPl"]) {
  assert.ok(story.includes(requiredStory), `LoboStoryEngine is missing ${requiredStory}`);
}
assert.ok(save.includes("ComputeChecksum") && save.includes("pass_play") && save.includes("actionsRemaining"), "LoboSaveStore must checksum saves, track action budget, and exclude pass_play tokens");
assert.ok(save.includes("Append(payload, state.caseJson)") && save.includes("elapsedSeconds") && save.includes("interrogationRemainingSeconds"), "LoboSaveStore must protect sealed case data and resume timers");
assert.ok(textures.includes("CreateWood") && textures.includes("CreateCork") && textures.includes("CreateRainStreaks") && textures.includes("CreatePortrait"), "LoboTextures must provide procedural materials");
assert.ok(audio.includes("AudioClip.Create") && audio.includes("PlayStamp") && audio.includes("PlayGavel"), "LoboAudioEngine must synthesize procedural WebGL-safe audio");
assert.ok(audio.includes("UnlockOnUserGesture") && shell.includes("_audio?.UnlockOnUserGesture"), "Unity WebGL audio must unlock from the first user gesture");
assert.ok(themeTss.includes(".lobo-newspaper") && themeTss.includes(".lobo-stamp") && themeTss.includes(".lobo-suspect-card"), "LoboTheme.tss must define neo-noir UI classes");

// Guard .meta files exist for every new Unity runtime script.
for (const script of [
  "Unity/Assets/Scripts/Runtime/LoboThemePalettes.cs.meta",
  "Unity/Assets/Scripts/Runtime/LoboStoryEngine.cs.meta",
  "Unity/Assets/Scripts/Runtime/LoboSaveStore.cs.meta",
  "Unity/Assets/Scripts/Runtime/LoboTextures.cs.meta",
  "Unity/Assets/Scripts/Runtime/LoboAudioEngine.cs.meta",
]) {
  assert.ok(existsSync(script), `Missing Unity .meta file: ${script}`);
}

for (const endpoint of ["api/gm/intro", "api/gm/twist", "api/gm/finale", "api/gm/catalog", "api/archive"]) {
  assert.ok(api.includes(endpoint), `Unity API bridge is missing ${endpoint}`);
}
assert.ok(shell.includes("api/gm/unseal"), "private role reveal must use the server unseal endpoint");
assert.ok(auth.includes("accounts:signUp"), "Pass & Play needs Firebase anonymous identities");
assert.ok(auth.includes("idToken"), "Firebase ID tokens must be retained for seat verification");
assert.ok(auth.includes("CreateRemoteRoom") && auth.includes("JoinRemoteRoom") && auth.includes("SubmitRemoteVote"), "LoboFirebaseClient must provide Firestore REST room operations");
assert.ok(tts.includes("api/tts") && tts.includes("AudioType.WAV"), "Unity must use the existing server-side TTS endpoint");
assert.ok(shell.includes("_settings.subtitlesOnly") && shell.includes("_settings.speechRate"), "Unity narrator must respect audio settings");
assert.ok(contracts.includes("solutionBlob") && contracts.includes("votes") && contracts.includes("LoboArchiveResponse"), "C# contracts must include sealed solution, votes, and archive DTOs");
assert.ok(build.includes('"public", "unity"') && build.includes("BuildTarget.WebGL"), "editor build must target the Vercel Unity static directory");

const forbiddenPlayerFiles = [
  "Unity/Assets/Scripts/Core/CaseDomain.cs",
  "Unity/Assets/Scripts/Runtime/LoboUnityEntry.cs",
];
for (const path of forbiddenPlayerFiles) {
  assert.equal(existsSync(path), false, `development sample must not ship in Unity Assets: ${path}`);
}
for (const [path, source] of [
  ["Unity/Assets/Scripts/Runtime/LoboUnityShell.cs", shell],
  ["Unity/Assets/Scripts/Runtime/LoboDesk.cs", desk],
  ["Unity/Assets/Scripts/Runtime/LoboClientRules.cs", rules],
  ["Unity/Assets/Scripts/Runtime/LoboThemePalettes.cs", palettes],
  ["Unity/Assets/Scripts/Runtime/LoboStoryEngine.cs", story],
  ["Unity/Assets/Scripts/Runtime/LoboSaveStore.cs", save],
  ["Unity/Assets/Scripts/Runtime/LoboTextures.cs", textures],
  ["Unity/Assets/Scripts/Runtime/LoboAudioEngine.cs", audio],
  ["Unity/Assets/Scripts/Services/LoboContracts.cs", contracts],
  ["Unity/Assets/Scripts/Services/LoboApiClient.cs", api],
  ["Unity/Assets/Scripts/Services/LoboFirebaseClient.cs", auth],
]) {
  assert.ok(!source.includes("CorrectSuspectId"), `hardcoded answer key leaked into player source: ${path}`);
  assert.ok(!source.includes("CorrectMethod"), `hardcoded method answer leaked into player source: ${path}`);
  assert.ok(!source.includes("CorrectMotive"), `hardcoded motive answer leaked into player source: ${path}`);
}

console.log("verify-unity-structure: OK");
