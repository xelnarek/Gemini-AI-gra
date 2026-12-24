using Lobo.Game.Core;
using Lobo.UnityRuntime;

static void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException("FAIL: " + message);
    Console.WriteLine("PASS: " + message);
}

var full = new CaseSession();
Check(full.ActionsRemaining == 10, "case starts with a finite action budget");
Check(full.SearchLocation("archive").Success, "archive search reveals financial evidence");
Check(!full.SearchLocation("archive").Success, "a searched location cannot be farmed");
Check(full.SearchLocation("corridor").Success, "service corridor reveals access log");
Check(full.SearchLocation("parking").Success, "parking footage is a separate evidence source");
Check(full.RunForensics().Success, "forensics requires and consumes two independent sources");
Check(full.RebuildTimeline().Success, "timeline reconstruction unlocks a contradiction");
Check(full.Interview("adrian", InterrogationApproach.Calm).Success, "calm interview is a valid tactical choice");
Check(full.Confront("adrian", "access_log").Success, "matching evidence exposes the lie");
var verdict = full.SubmitVerdict(CaseSession.CorrectSuspectId, CaseSession.CorrectMethod, CaseSession.CorrectMotive);
Check(verdict.Success, "verdict can be filed");
Check(full.Result is { CorrectCulprit: true, CorrectMethod: true, CorrectMotive: true }, "correct three-part deduction is recognized");
Check(full.Result!.Score >= 90, "supported correct deduction earns a high score");
Check(!full.SubmitVerdict("lena", CaseSession.CorrectMethod, CaseSession.CorrectMotive).Success, "case cannot be finalized twice");

var pressure = new CaseSession();
var adrian = pressure.GetSuspect("adrian")!;
var cooperationBefore = adrian.Cooperation;
Check(pressure.Interview("adrian", InterrogationApproach.Pressure).Success, "pressure approach executes");
Check(pressure.Heat > 8 && adrian.Cooperation < cooperationBefore, "pressure has a persistent cost");

var bluff = new CaseSession();
Check(bluff.Interview("adrian", InterrogationApproach.Bluff).Success, "unprepared bluff executes");
Check(bluff.Heat > 8 && bluff.PublicTrust < 60, "unsupported bluff damages trust and increases heat");

var falseLead = new CaseSession();
Check(falseLead.SearchLocation("archive").Success, "false-lead test finds ledger");
Check(falseLead.Confront("lena", "ledger").Success, "ledger clears the false lead when used on the right witness");
Check(falseLead.GetSuspect("lena")!.RedHerringCleared, "false lead resolution persists on the suspect");

var rushed = new CaseSession();
Check(rushed.SearchLocation("archive").Success, "rushed case collects only one clue");
Check(
    rushed.SubmitVerdict(CaseSession.CorrectSuspectId, CaseSession.CorrectMethod, CaseSession.CorrectMotive).Success,
    "a player may choose to file an early verdict"
);
Check(rushed.Result!.Score < 80, "early verdict is penalized for a thin evidence file");

var failedConfrontation = new CaseSession();
Check(failedConfrontation.SearchLocation("archive").Success, "failed-confrontation test secures a clue");
int heatBeforeFailure = failedConfrontation.Heat;
Check(failedConfrontation.Confront("roman", "ledger").Success, "wrong target can be confronted");
Check(
    failedConfrontation.GetEvidence("ledger")!.Burned &&
    failedConfrontation.Heat > heatBeforeFailure,
    "wrong confrontation burns the evidence and increases pressure"
);

// --- Synced LoboClientRules checks ---
Check(LoboClientRules.CanCommitActionScene(2, 2, 4, 45, false, false), "current action scene is actionable");
Check(!LoboClientRules.CanCommitActionScene(1, 2, 4, 45, false, false), "stale action scene cannot commit twice");
Check(!LoboClientRules.CanCommitActionScene(2, 2, 4, 95, false, false), "burned cover stops action choices");
Check(!LoboClientRules.CanCommitActionScene(2, 2, 4, 40, true, false), "busy action choices cannot be replayed");
Check(LoboClientRules.ProgressPercent(3, 5) == 60 && LoboClientRules.ProgressPercent(7, 5) == 100 && LoboClientRules.ProgressPercent(0,0) == 0, "mode progress is bounded and safe with missing scenes");
Check(LoboClientRules.ActionRiskLevel(-3, -2, 0) == 0 && LoboClientRules.ActionRiskLevel(22, 0, 0) == 2, "public decision impacts produce clear risk labels without using score");
Check(LoboClientRules.OnlineMinimumPlayers("duo_coop") == 2 && LoboClientRules.OnlineMinimumPlayers("party_court") == 2 && LoboClientRules.OnlineMinimumPlayers("party_saboteur") == 2, "online minimum player count is shared with the lobby");
Check(LoboClientRules.CanCommitInterrogationRound(0,0,3,true,false) && !LoboClientRules.CanCommitInterrogationRound(0,0,3,false,false) && !LoboClientRules.CanCommitInterrogationRound(0,1,3,true,false), "unstarted rounds and stale answer callbacks cannot advance the interview");
Check(LoboClientRules.CanStartPrivateVoting(4,4) && !LoboClientRules.CanStartPrivateVoting(4,3), "private voting waits for each player's role");
Check(LoboClientRules.CanCommitPrivateVote(1,1,4,true,false) && !LoboClientRules.CanCommitPrivateVote(0,1,4,true,false) && !LoboClientRules.CanCommitPrivateVote(1,1,4,false,false), "private vote commits only once for the current voter");

Check(LoboClientRules.RoomCodeFromInvite("https://lobo-unity.vercel.app/unity/index.html?room=abcde") == "ABCDE", "native invite pre-fills validated room code");
Check(LoboClientRules.RoomCodeFromInvite("https://lobo-unity.vercel.app/unity/index.html?room=OO111") == "", "bad invite code is rejected");
Check(LoboClientRules.RoomCodeFromInvite("https://lobo-unity.vercel.app/unity/index.html?client=web&room=ABCDE") == "", "legacy web invite is not reinterpreted");
Check(LoboClientRules.CanUseEvidence("clue", false, 1, 1, new[] { "clue" }, Array.Empty<string>()), "revealed evidence can be used");
Check(!LoboClientRules.CanUseEvidence("clue", false, 2, 1, new[] { "clue" }, Array.Empty<string>()), "locked evidence cannot be used before its round");
Check(!LoboClientRules.CanUseEvidence("clue", false, 1, 2, new[] { "clue" }, new[] { "clue" }), "burned evidence cannot be reused");
Check(!LoboClientRules.CanUseEvidence("clue", false, 1, 2, Array.Empty<string>(), Array.Empty<string>()), "unrevealed evidence cannot be confronted");
Check(!LoboClientRules.CanRevealEvidence("clue", true, 1, 2, Array.Empty<string>()), "burned card cannot be revealed");
Check(LoboClientRules.CanRequestTwist(4, 5, false) && !LoboClientRules.CanRequestTwist(5, 5, false), "twist budget has a hard end");
Check(!LoboClientRules.CanRequestTwist(0, 5, true), "failed case cannot trigger additional twists");
Check(LoboClientRules.CanScan(0, true, false) && !LoboClientRules.CanScan(1, true, false), "scan is a single-use special ability");
Check(!LoboClientRules.CanScan(0, false, false), "disabled special ability remains disabled");
Check(LoboClientRules.AdvanceRound(5) == 6 && LoboClientRules.AdvanceRound(6) == 6, "round never exceeds server bounds");
Check(LoboClientRules.MaxInterrogationQuestions == 5, "interrogation history is capped at five prior questions");
Check(!LoboClientRules.CanUseEvidence("clue", false, 1, 1, null, null), "missing reveal history cannot unlock evidence");
Check(LoboClientRules.CanRevealEvidence("clue", false, 1, 1, null), "missing burned history does not crash or block a valid clue");
Check(LoboClientRules.StartingActionBudget == 12, "investigation starts with twelve deliberate actions");
Check(LoboClientRules.CanSpendActions(1, 1) && !LoboClientRules.CanSpendActions(0, 1), "action budget blocks free repeated actions");
Check(LoboClientRules.SpendActions(12, 1) == 11 && LoboClientRules.SpendActions(0, 1) == 0, "action spending cannot become negative");
Check(!LoboClientRules.CanSpendActions(3, 0) && !LoboClientRules.CanSpendActions(3, -1), "zero or negative costs are rejected");
Check(LoboClientRules.UiScale(844, 390) >= .8f, "landscape phone retains touch-sized controls");
Check(!LoboClientRules.TwoColumns(390, LoboClientRules.UiScale(390, 844)), "portrait phone uses one column");
Check(LoboClientRules.TwoColumns(1920, LoboClientRules.UiScale(1920, 1080)), "desktop uses two columns");
Check(LoboClientRules.WrapMenuIndex(-1,13)==12 && LoboClientRules.WrapMenuIndex(13,13)==0, "world carousel wraps both directions");
Check(LoboClientRules.WrapMenuIndex(2,0)==0, "empty world gallery has a safe index");
Check(LoboClientRules.WorldGalleryColumns(320)==3 && LoboClientRules.WorldGalleryColumns(250)==2, "world gallery fits phone content");
Check(LoboClientRules.MenuNavigationColumns(260f) == 2, "narrow navigation keeps large touch targets");
Check(LoboClientRules.MenuNavigationColumns(340f) == 3, "phone navigation uses two rows");
Check(LoboClientRules.MenuNavigationColumns(700f) == 6, "desktop navigation fits one row");
Check(LoboClientRules.MenuColumns(260f) == 1, "narrow content uses one mode card per row");
Check(LoboClientRules.MenuColumns(330f) == 2, "phone content uses two touch tiles");
Check(LoboClientRules.MenuColumns(700f) == 4, "wide menu fits four mode tiles");
Check(!LoboClientRules.CanFinalizeSolo("solo_action", 1, 3, 40, 0, 0, false), "action mode cannot skip unplayed scenes");
Check(LoboClientRules.CanFinalizeSolo("solo_action", 3, 3, 90, 0, 0, false), "action mode completes without suspect selection");
Check(LoboClientRules.CanFinalizeSolo("solo_action", 1, 3, 95, 0, 0, false), "burned cover ends action mode");
Check(!LoboClientRules.CanFinalizeSolo("solo_interrogate", 0, 0, 0, 1, 3, false), "interrogation requires all rounds");
Check(LoboClientRules.CanFinalizeSolo("solo_interrogate", 0, 0, 0, 3, 3, false), "interrogation completes with all sealed answers");
Check(LoboClientRules.InterrogationSeconds(4) == 20 && LoboClientRules.InterrogationSeconds(1) == 50, "difficulty governs interrogation timer");

// --- Merged sabotage, tie-breaker runoff, vote timers & tension audio/vignette ---
Check(LoboClientRules.CanSabotage(0, true, false, true) && !LoboClientRules.CanSabotage(1, true, false, true), "sabotage is limited to one covert action");
var sab = LoboClientRules.ApplySabotage(LoboSabotageKind.TimeDrain, 0, 30, 0, true, false);
Check(sab.Allowed && sab.NextSabotageUsed == 1 && sab.NextTimePenaltySeconds == 20 && sab.NextHeat == 38, "time-drain sabotage adds penalty and heat");
var sabBlocked = LoboClientRules.ApplySabotage(LoboSabotageKind.HeatSpike, 1, 30, 0, true, false);
Check(!sabBlocked.Allowed, "repeated sabotage is blocked");

var tie = LoboClientRules.ResolveVotes(new[] { "u1", "u2", "u1", "u2" }, new[] { "u1", "u2", "u3" }, 0);
Check(tie.IsTie && tie.NeedsRunoff && !tie.Complete && tie.Leaders.Length == 2, "tie ballot triggers runoff round");
var tieFinal = LoboClientRules.ResolveVotes(new[] { "u1", "u2" }, new[] { "u1", "u2" }, LoboClientRules.MaxRunoffRounds);
Check(tieFinal.IsTie && !tieFinal.NeedsRunoff && tieFinal.Complete, "max runoff round hands tie to server resolution");
var win = LoboClientRules.ResolveVotes(new[] { "u1", "u1", "u2" }, new[] { "u1", "u2" }, 0);
Check(!win.IsTie && win.Complete && win.WinnerUid == "u1", "clear majority resolves immediately");

Check(LoboClientRules.TensionSeverity(15) == 0 && LoboClientRules.TensionSeverity(85) == 3, "tension severity scales with heat");
Check(LoboClientRules.HeartbeatBpm(20) == 0f && LoboClientRules.HeartbeatBpm(90) > 85f, "heartbeat stays silent at low heat and accelerates under tension");
Check(LoboClientRules.VignetteAlpha(10) < LoboClientRules.VignetteAlpha(95), "vignette intensifies with tension");
Check(LoboClientRules.VoteTimerPresets.Contains(30) && LoboClientRules.VoteTimerPresets.Contains(60), "vote timer presets include 30s and 60s");

// --- Theme palettes (all 13 worlds) ---
Check(LoboThemePalettes.Count == 13, "all 13 themes have dedicated palettes");
foreach (var id in LoboThemePalettes.OrderedIds)
{
    var p = LoboThemePalettes.Get(id);
    Check(!string.IsNullOrWhiteSpace(p.NewspaperName) && !string.IsNullOrWhiteSpace(p.StampCode), "theme palette has newspaper & stamp: " + id);
}

// --- Story engine (witness psychology, red-thread alibi analyzer, 2-act dispatch, newspaper finale) ---
var witness = LoboStoryEngine.CreateWitnessState("npc-1", 2);
LoboStoryEngine.ApplyApproach(witness, "pressure");
Check(witness.QuestionsAsked == 1 && witness.Stress > 20, "pressure approach increases witness stress");
LoboStoryEngine.ApplyConfrontation(witness, "hit", "cracked");
Check(witness.Mood == LoboWitnessMood.Cracked && LoboStoryEngine.MoodLabelPl(witness.Mood) == "Pęknięty", "server cracked state updates witness mood");

var threads = new[]
{
    new LoboBoardThread { Id = "t1", SuspectId = "s1", SuspectName = "Jan", EvidenceId = "e1", EvidenceTitle = "Bilet 02:17", FoundAt = "Dworzec" }
};
var suspects = new[]
{
    new LoboSuspectSummary { Id = "s1", Name = "Jan", Role = "Kasjer", Alibi = "Byłem na dworcu o 02:17.", Testimony = "Nie widziałem biletu." }
};
var evidence = new[]
{
    new LoboEvidenceSummary { Id = "e1", Title = "Bilet 02:17", FoundAt = "Dworzec", Description = "Odbity o 02:17 na peronie.", Usable = true }
};
var analysis = LoboStoryEngine.AnalyzeBoard(threads, suspects, evidence);
Check(analysis.TotalThreads == 1 && analysis.TimeMatches >= 1 && analysis.PlaceMatches >= 1 && analysis.ReadinessScore > 40, "alibi analyzer detects matching times and keywords");

var episode = LoboStoryEngine.BuildDispatchEpisode("case-0217", "prl", "Jan", "Bilet 02:17");
Check(episode.Act1.Choices.Length == 2 && episode.Act2.Choices.Length == 2, "02:17 dispatch episode has two branching acts");

var edition = LoboStoryEngine.BuildNewspaperEdition("cyber", "Pętla w kamerze", true, false, "Kai", "Inspektor", "Sprawa zamknięta o świcie.", "Przeciek poranny.", 240, 300);
Check(edition.Masthead == "NET-FLASH 2089" && edition.StampLabel == "ZAMKNIĘTE" && edition.SideColumnBody.Contains("Przeciek"), "newspaper edition uses theme masthead and dispatch line");

// --- Offline save store (checksum, 12-action budget & Pass & Play exclusion) ---
var soloSave = new LoboSaveState
{
    caseJson = "{\"gameId\":\"g1\"}",
    caseId = "case-1",
    caseTitle = "Czarna wołga",
    mode = "solo_noir",
    theme = "prl",
    round = 3,
    actionsRemaining = 8,
    actionsSpent = 4,
    heat = 52
};
soloSave.elapsedSeconds = 925;
soloSave.interrogationRemainingSeconds = 17;
LoboSaveStore.PrepareForSave(soloSave);
Check(LoboSaveStore.CanResume(soloSave), "valid solo save can be resumed");
Check(LoboSaveStore.BuildSummaryLabel(soloSave).Contains("Czarna wołga"), "save summary displays case title");

string sealedCaseBeforeTamper = soloSave.caseJson;
soloSave.caseJson = "tampered";
Check(!LoboSaveStore.CanResume(soloSave), "tampering with the sealed case payload invalidates the save");
soloSave.caseJson = sealedCaseBeforeTamper;
LoboSaveStore.PrepareForSave(soloSave);
soloSave.elapsedSeconds++;
Check(!LoboSaveStore.CanResume(soloSave), "elapsed investigation time is protected by the save checksum");
LoboSaveStore.PrepareForSave(soloSave);
soloSave.interrogationRemainingSeconds++;
Check(!LoboSaveStore.CanResume(soloSave), "interrogation deadline is protected by the save checksum");
LoboSaveStore.PrepareForSave(soloSave);
soloSave.actionsRemaining = 99;
Check(!LoboSaveStore.CanResume(soloSave), "tampered action budget fails checksum");

var ppSave = new LoboSaveState
{
    caseJson = "{\"gameId\":\"g2\"}",
    caseTitle = "Kret",
    mode = "pass_play",
    theme = "spy"
};
LoboSaveStore.PrepareForSave(ppSave);
Check(!LoboSaveStore.CanResume(ppSave), "pass_play saves are never resumed offline");

Console.WriteLine("LOBO Unity core smoke checks: OK");

var labSave = new LoboSaveState { caseTitle = "Laboratorium", caseJson = "{}", dispatchAct = 4,
    dispatchAct3Choice = "archive", fileTab = 5, uvModeEnabled = true, labComparisonsDone = 2 };
LoboSaveStore.PrepareForSave(labSave);
Check(LoboSaveStore.CanResume(labSave) && labSave.dispatchAct == 4 && labSave.fileTab == 5, "final dispatch and verdict survive save");
labSave.uvModeEnabled = false;
Check(!LoboSaveStore.CanResume(labSave), "UV state is covered by the save checksum");
var oldSave = new LoboSaveState { schemaVersion = 2, caseTitle = "Archiwum", caseJson = "{}", fileTab = 4 };
oldSave.checksum = LoboSaveStore.ComputeChecksum(oldSave);
Check(LoboSaveStore.CanResume(oldSave), "existing schema 2 cases remain readable");

Check(LoboClientRules.ApiFailureMessage(503).Contains("niedostępna") && !LoboClientRules.ApiFailureMessage(503).Contains("503"), "service quota error is presented as a readable game message");
Check(LoboClientRules.ApiFailureMessage(429).Contains("limit"), "request limit has an actionable message");
Check(LoboClientRules.NavigationCellWidth(330,3,4)*3+8<=330, "three mobile navigation cells plus spacing fit exactly");
Check(LoboClientRules.NavigationCellWidth(330,3,4)>100, "mobile cells use the available width");
