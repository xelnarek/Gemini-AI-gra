using System;

namespace Lobo.UnityRuntime
{
    [Serializable]
    public sealed class LoboMechanicsSettings
    {
        public bool evidenceAndItems = true;
        public bool specialAbility = true;
        public bool silentReport = true;
        public bool secretLeaks = true;
        public bool hotSeat = true;
        public bool forbiddenWord = true;
        public bool redHerrings = true;
        public bool silentSabotage = true;
    }

    [Serializable]
    public sealed class LoboGameSettings
    {
        public string theme = "prl";
        public string customTheme = "";
        public string[] customMoodChips = new string[0];
        public string mode = "solo_noir";
        public string narrator = "noir";
        public int intensity = 4;
        public bool ambushEnabled = true;
        public bool aiDeception = true;
        public bool hardcoreLimit = true;
        public string tempoPreset = "none";
        public int rounds = 5;
        public int roundMinutes = 0;
        public string humor = "18+";
        public string absurd = "odjazd";
        public string twistPace = "ostre";
        public string voteStyle = "tajne";
        public bool penaltiesEnabled = true;
        public string apiUsage = "dynamic";
        public bool audioEnabled = true;
        public bool sfxEnabled = true;
        public float sfxVolume = 0.8f;
        public bool ambientEnabled = true;
        public float ambientVolume = 0.45f;
        public float speechRate = 1.15f;
        public bool subtitlesOnly = false;
        public bool reducedMotion = false;
        public LoboMechanicsSettings mechanics = new LoboMechanicsSettings();
    }

    [Serializable]
    public sealed class LoboPlayerSummary
    {
        public string uid;
        public string nick;
        public string trait = "";
        public bool isSpectator;
    }

    [Serializable]
    public sealed class LoboIntroRequest
    {
        public LoboGameSettings settings;
        public string presetId = "";
        public LoboPlayerSummary[] players = new LoboPlayerSummary[0];
        public string[] pastThemes = new string[0];
        public string roomCode;
    }

    [Serializable]
    public sealed class LoboCatalogEntry
    {
        public string id;
        public string theme;
        public string title;
        public string spark;
        public string settingLabel;
    }

    [Serializable]
    public sealed class LoboCatalogResponse { public LoboCatalogEntry[] cases = new LoboCatalogEntry[0]; }

    [Serializable]
    public sealed class LoboSuspect
    {
        public string id;
        public string name;
        public string role;
        public string alibi;
        public string motive;
        public string testimony;
        public string trait;
        public string accessory;
        public string avatarShape;
        public string color;
        public string portraitUrl;
    }

    [Serializable]
    public sealed class LoboEvidence
    {
        public string id;
        public string title;
        public string category;
        public string description;
        public string foundAt;
        public bool isRevealed;
        public bool burned;
        public int unlockRound = 1;
    }

    [Serializable]
    public sealed class LoboTwistBeat
    {
        public int round;
        public string archetype;
        public string headline;
        public string narration;
        public string detail;
        public string stamp;
        public string hotSeatQuestion;
        public string leakHint;
        public int tensionDelta;
        public int timePenaltySeconds;
    }

    [Serializable]
    public sealed class LoboActionChoice
    {
        public string id;
        public string label;
        public string consequence;
        public int nervesDelta;
        public int tensionDelta;
        public int suspicionDelta;
        public int scoreDelta;
    }

    [Serializable]
    public sealed class LoboActionScene
    {
        public string id;
        public string title;
        public string narration;
        public LoboActionChoice[] choices = new LoboActionChoice[0];
    }

    [Serializable]
    public sealed class LoboInterrogationRound
    {
        public int round;
        public string evidenceHint;
        public string[] statements = new string[0];
    }

    [Serializable]
    public sealed class LoboDuelQuestion
    {
        public string id;
        public string question;
        public string[] options = new string[0];
    }

    [Serializable]
    public sealed class LoboIntroResponse
    {
        public int schemaVersion;
        public string gameId;
        public string caseId;
        public string title;
        public string themeKey;
        public string spark;
        public string narration;
        public string settingLabel;
        public LoboSuspect[] suspects = new LoboSuspect[0];
        public LoboEvidence[] evidence = new LoboEvidence[0];
        public string[] motiveOptions = new string[0];
        public string[] methodOptions = new string[0];
        public LoboTwistBeat[] twists = new LoboTwistBeat[0];
        public string[] hotSeatQuestions = new string[0];
        public LoboActionScene[] actionScenes = new LoboActionScene[0];
        public LoboInterrogationRound[] interrogationRounds = new LoboInterrogationRound[0];
        public LoboDuelQuestion[] duelQuestions = new LoboDuelQuestion[0];
        public string solutionBlob;
        public bool fallbackUsed;
        public string fallbackReason;
    }

    [Serializable]
    public sealed class LoboTwistRequest
    {
        public string type = "twist";
        public string gameId;
        public string roomCode;
        public LoboGameSettings settings;
        public string caseTitle;
        public int round = 1;
        public string solutionBlob;
        public string npcId;
        public string npcName;
        public string evidenceId;
        public string[] evidenceIds = new string[0];
        public string[] burnedEvidenceIds = new string[0];
        public float tension = 25f;
        public int mistakes;
        public string question;
        public string interrogationApproach = "calm";
        public string npcContext;
        public string[] evidenceContext = new string[0];
        public string[] previousQuestions = new string[0];
        public string[] npcMemory = new string[0];
        public string[] reports = new string[0];
        public LoboPlayerSummary[] players = new LoboPlayerSummary[0];
    }

    [Serializable]
    public sealed class LoboTwistResponse
    {
        public string archetype;
        public string headline;
        public string narration;
        public string detail;
        public string stamp;
        public string hotSeatQuestion;
        public string leakHint;
        public LoboEvidence newEvidence;
        public string npcAnswer;
        public string confrontOutcome;
        public string npcNewState;
        public string npcMemoryNote;
        public string burnedEvidenceId;
        public int timePenaltySeconds;
        public int tensionDelta;
        public int bonusPoints;
        public bool hardcoreFail;
        public int suspicionShift;
        public string scanSecret;
        public bool fallbackUsed;
    }

    [Serializable]
    public sealed class LoboVerdict
    {
        public string culpritId;
        public string motive;
        public string method;
        public int cluesUsed;
        public int elapsedSeconds;
        public int nerves;
        public int suspicion;
        public int actionScore;
        public int confrontBonus;
        public bool hardcoreFailed;
        public int[] interrogationChoices = new int[0];
        public int interrogationHits;
        public int maxStreak;
    }

    [Serializable]
    public sealed class LoboFinaleRequest
    {
        public string gameId;
        public string roomCode;
        public LoboGameSettings settings;
        public string caseTitle;
        public string solutionBlob;
        public LoboVerdict verdict;
        public string[] reports = new string[0];
        public LoboPlayerSummary[] players = new LoboPlayerSummary[0];
        public string votes = "{}";
        public string[] suspectIds = new string[0];
        public string[] actionNotes = new string[0];
    }

    [Serializable]
    public sealed class LoboScoreLine
    {
        public string label;
        public int points;
    }

    [Serializable]
    public sealed class LoboInterrogationFeedback { public int round; public bool correct; public string reason; }

    [Serializable]
    public sealed class LoboFinaleResponse
    {
        public string gameId;
        public string caseTitle;
        public bool won;
        public int score;
        public int maxScore;
        public string rankTitle;
        public string culpritId;
        public string culpritName;
        public string motive;
        public string method;
        public string contradiction;
        public string falseLeadReveal;
        public string[] timelineBullets = new string[0];
        public string truthSummary;
        public string epilogueNarration;
        public string penaltySuggestion;
        public string chronicleText;
        public LoboScoreLine[] breakdown = new LoboScoreLine[0];
        public LoboInterrogationFeedback[] interrogationFeedback = new LoboInterrogationFeedback[0];
        public bool fallbackUsed;
    }

    [Serializable]
    public sealed class LoboUnsealRequest
    {
        public string kind = "secret";
        public string @sealed;
        public string roomCode = "solo";
        public string gameId;
        public string uid;
    }

    [Serializable]
    public sealed class LoboPlayerSecret
    {
        public string gameId;
        public string uid;
        public string nick;
        public string roleTitle;
        public bool isCulprit;
        public string objective;
        public string secret;
        public string item;
        public string ability;
        public string forbiddenWord;
        public string targetNick;
        public string partnerNick;
        public string courtRole;
        public string clue;
    }

    [Serializable]
    public sealed class LoboUnsealResponse
    {
        public string kind;
        public LoboPlayerSecret secret;
    }

    [Serializable]
    public sealed class LoboArchiveStats
    {
        public int played;
        public int won;
        public int bestScore;
        public int totalScore;
        public int currentStreak;
        public int bestStreak;
    }

    [Serializable]
    public sealed class LoboArchiveSoloEntry
    {
        public int schemaVersion;
        public string id;
        public string dateIso;
        public string title;
        public string theme;
        public string mode;
        public bool won;
        public int score;
        public string rankTitle;
        public string culpritName;
    }

    [Serializable]
    public sealed class LoboArchivePassPlayEntry
    {
        public string id;
        public string dateIso;
        public string title;
        public string theme;
        public int playerCount;
        public string modeVariant;
        public bool won;
        public string culpritName;
    }

    [Serializable]
    public sealed class LoboLeaderboardEntry
    {
        public string displayName;
        public int bestScore;
        public int won;
        public int played;
    }

    [Serializable]
    public sealed class LoboArchiveResponse
    {
        public LoboArchiveStats stats = new LoboArchiveStats();
        public LoboArchiveSoloEntry[] soloHistory = new LoboArchiveSoloEntry[0];
        public LoboArchivePassPlayEntry[] passPlayHistory = new LoboArchivePassPlayEntry[0];
        public LoboLeaderboardEntry[] leaderboard = new LoboLeaderboardEntry[0];
    }

    [Serializable]
    public sealed class LoboSaveSoloArchiveRequest
    {
        public string kind = "solo";
        public string gameId;
        public string title;
        public string theme;
        public string mode;
        public bool won;
        public int score;
        public int maxScore = 300;
        public string rankTitle;
        public string culpritName = "";
        public string motive = "";
        public string method = "";
    }

    [Serializable]
    public sealed class LoboSavePassPlayArchiveRequest
    {
        public string kind = "pass_play";
        public string gameId;
        public string title;
        public string theme;
        public int playerCount = 2;
        public string modeVariant = "coop_npc";
        public bool won;
        public string culpritName = "";
    }
}

