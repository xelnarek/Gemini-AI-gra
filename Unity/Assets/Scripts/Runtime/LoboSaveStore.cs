using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Lobo.UnityRuntime
{
    [Serializable]
    public sealed class LoboSaveThreadRecord
    {
        public string id = "";
        public string suspectId = "";
        public string suspectName = "";
        public string evidenceId = "";
        public string evidenceTitle = "";
        public string foundAt = "";
        public int createdRound = 1;
    }

    [Serializable]
    public sealed class LoboSaveWitnessRecord
    {
        public string suspectId = "";
        public int stress = 18;
        public int questionsAsked;
        public int hits;
        public int misses;
        public string lastServerState = "";
    }

    // Versioned offline case snapshot. Never stores Firebase ID tokens or revealed secret roles.
    [Serializable]
    public sealed class LoboSaveState
    {
        public int schemaVersion = LoboSaveStore.CurrentSchemaVersion;
        public string savedAtIso = "";
        public string caseJson = "";
        public string caseId = "";
        public string caseTitle = "";
        public string mode = "solo_noir";
        public string theme = "prl";
        public string narrator = "noir";
        public string customTheme = "";
        public int round = 1;
        public int actionsRemaining = LoboClientRules.StartingActionBudget;
        public int actionsSpent;
        public int heat = 22;
        public int nerves = 20;
        public int suspicion = 20;
        public int score;
        public int confrontBonus;
        public int confrontMistakes;
        public int twistsUsed;
        public int scansUsed;
        public int sabotageUsed;
        public int timePenaltySeconds;
        public int actionSceneIndex;
        public int interrogationRoundIndex;
        public int dispatchAct = 1;
        public string dispatchAct1Choice = "", dispatchAct2Choice = "", dispatchAct3Choice = "";
        public int labComparisonsDone;
        public bool uvModeEnabled;
        public string dispatchSummary = "";
        public string dispatchPressLine = "";
        public string selectedSuspectId = "";
        public string selectedEvidenceId = "";
        public string selectedMethod = "";
        public string selectedMotive = "";
        public string notebook = "";
        public int fileTab;
        public string[] revealedEvidence = Array.Empty<string>();
        public string[] burnedEvidence = Array.Empty<string>();
        public string[] actionNotes = Array.Empty<string>();
        public string[] previousQuestions = Array.Empty<string>();
        public string[] testedEvidencePairs = Array.Empty<string>();
        public int[] interrogationChoices = Array.Empty<int>();
        public LoboSaveThreadRecord[] threads = Array.Empty<LoboSaveThreadRecord>();
        public LoboSaveWitnessRecord[] witnesses = Array.Empty<LoboSaveWitnessRecord>();
        public string[] seatNames = Array.Empty<string>();
        public int voteTimerSeconds;
        public int elapsedSeconds;
        public int interrogationRemainingSeconds = -1;
        public bool hardcoreFailed;
        public int checksum = 0;
    }

    public static class LoboSaveStore
    {
        public const int CurrentSchemaVersion = 3;
        public const string PrefsKey = "lobo.active_save.v2";

        private static void Append(StringBuilder builder, string value)
        {
            value = value ?? "";
            builder.Append(value.Length).Append(':').Append(value).Append('|');
        }

        public static int ComputeChecksum(LoboSaveState state)
        {
            if (state == null) return 0;
            var payload = new StringBuilder(4096);
            Append(payload, state.schemaVersion.ToString());
            Append(payload, state.savedAtIso);
            Append(payload, state.caseJson);
            Append(payload, state.caseId);
            Append(payload, state.caseTitle);
            Append(payload, state.mode);
            Append(payload, state.theme);
            Append(payload, state.narrator);
            Append(payload, state.customTheme);
            Append(payload, state.round.ToString());
            Append(payload, state.actionsRemaining.ToString());
            Append(payload, state.actionsSpent.ToString());
            Append(payload, state.heat.ToString());
            Append(payload, state.nerves.ToString());
            Append(payload, state.suspicion.ToString());
            Append(payload, state.score.ToString());
            Append(payload, state.confrontBonus.ToString());
            Append(payload, state.confrontMistakes.ToString());
            Append(payload, state.twistsUsed.ToString());
            Append(payload, state.scansUsed.ToString());
            Append(payload, state.sabotageUsed.ToString());
            Append(payload, state.timePenaltySeconds.ToString());
            Append(payload, state.actionSceneIndex.ToString());
            Append(payload, state.interrogationRoundIndex.ToString());
            Append(payload, state.dispatchAct.ToString());
            if (state.schemaVersion >= 3)
            {
                Append(payload, state.dispatchAct1Choice);
                Append(payload, state.dispatchAct2Choice);
                Append(payload, state.dispatchAct3Choice);
                Append(payload, state.labComparisonsDone.ToString());
                Append(payload, state.uvModeEnabled.ToString());
            }
            Append(payload, state.dispatchSummary);
            Append(payload, state.dispatchPressLine);
            Append(payload, state.selectedSuspectId);
            Append(payload, state.selectedEvidenceId);
            Append(payload, state.selectedMethod);
            Append(payload, state.selectedMotive);
            Append(payload, state.notebook);
            Append(payload, state.fileTab.ToString());
            Append(payload, state.voteTimerSeconds.ToString());
            Append(payload, state.elapsedSeconds.ToString());
            Append(payload, state.interrogationRemainingSeconds.ToString());
            Append(payload, state.hardcoreFailed.ToString());

            foreach (string value in state.revealedEvidence ?? Array.Empty<string>()) Append(payload, value);
            foreach (string value in state.burnedEvidence ?? Array.Empty<string>()) Append(payload, value);
            foreach (string value in state.actionNotes ?? Array.Empty<string>()) Append(payload, value);
            foreach (string value in state.previousQuestions ?? Array.Empty<string>()) Append(payload, value);
            foreach (string value in state.testedEvidencePairs ?? Array.Empty<string>()) Append(payload, value);
            foreach (int value in state.interrogationChoices ?? Array.Empty<int>()) Append(payload, value.ToString());
            foreach (string value in state.seatNames ?? Array.Empty<string>()) Append(payload, value);
            foreach (var thread in state.threads ?? Array.Empty<LoboSaveThreadRecord>())
            {
                if (thread == null) { Append(payload, "null-thread"); continue; }
                Append(payload, thread.id);
                Append(payload, thread.suspectId);
                Append(payload, thread.suspectName);
                Append(payload, thread.evidenceId);
                Append(payload, thread.evidenceTitle);
                Append(payload, thread.foundAt);
                Append(payload, thread.createdRound.ToString());
            }
            foreach (var witness in state.witnesses ?? Array.Empty<LoboSaveWitnessRecord>())
            {
                if (witness == null) { Append(payload, "null-witness"); continue; }
                Append(payload, witness.suspectId);
                Append(payload, witness.stress.ToString());
                Append(payload, witness.questionsAsked.ToString());
                Append(payload, witness.hits.ToString());
                Append(payload, witness.misses.ToString());
                Append(payload, witness.lastServerState);
            }

            unchecked
            {
                int hash = unchecked((int)2166136261);
                foreach (char ch in payload.ToString())
                {
                    hash ^= ch;
                    hash *= 16777619;
                }
                return hash == int.MinValue ? int.MaxValue : Math.Abs(hash);
            }
        }

        public static void PrepareForSave(LoboSaveState state)
        {
            if (state == null) return;
            state.schemaVersion = CurrentSchemaVersion;
            state.caseTitle = (state.caseTitle ?? "").Trim();
            state.notebook = state.notebook ?? "";
            if (state.notebook.Length > 1200) state.notebook = state.notebook.Substring(0, 1200);
            state.round = Math.Max(1, Math.Min(6, state.round));
            state.actionsRemaining = Math.Max(0, Math.Min(LoboClientRules.StartingActionBudget, state.actionsRemaining));
            state.actionsSpent = Math.Max(0, Math.Min(LoboClientRules.StartingActionBudget, state.actionsSpent));
            state.heat = Math.Max(0, Math.Min(100, state.heat));
            state.nerves = Math.Max(0, Math.Min(100, state.nerves));
            state.suspicion = Math.Max(0, Math.Min(100, state.suspicion));
            state.score = Math.Max(0, Math.Min(1000, state.score));
            state.elapsedSeconds = Math.Max(0, Math.Min(7200, state.elapsedSeconds));
            state.interrogationRemainingSeconds = state.interrogationRemainingSeconds < 0
                ? -1 : Math.Min(60, state.interrogationRemainingSeconds);
            state.dispatchAct = Math.Max(1, Math.Min(4, state.dispatchAct));
            state.fileTab = Math.Max(0, Math.Min(5, state.fileTab));
            state.revealedEvidence = (state.revealedEvidence ?? Array.Empty<string>()).Where(s => !string.IsNullOrEmpty(s)).Distinct().Take(32).ToArray();
            state.burnedEvidence = (state.burnedEvidence ?? Array.Empty<string>()).Where(s => !string.IsNullOrEmpty(s)).Distinct().Take(32).ToArray();
            state.actionNotes = (state.actionNotes ?? Array.Empty<string>()).Where(s => !string.IsNullOrEmpty(s)).Take(24).ToArray();
            state.previousQuestions = (state.previousQuestions ?? Array.Empty<string>()).Where(s => !string.IsNullOrEmpty(s)).Take(8).ToArray();
            state.threads = (state.threads ?? Array.Empty<LoboSaveThreadRecord>()).Where(t => t != null && !string.IsNullOrEmpty(t.suspectId) && !string.IsNullOrEmpty(t.evidenceId)).Take(24).ToArray();
            state.witnesses = (state.witnesses ?? Array.Empty<LoboSaveWitnessRecord>()).Where(w => w != null && !string.IsNullOrEmpty(w.suspectId)).Take(16).ToArray();
            state.seatNames = (state.seatNames ?? Array.Empty<string>()).Where(n => !string.IsNullOrWhiteSpace(n)).Take(LoboClientRules.LocalSeatLimit).ToArray();
            state.checksum = ComputeChecksum(state);
        }

        public static bool CanResume(LoboSaveState state)
        {
            if (state == null) return false;
            if (state.schemaVersion != 2 && state.schemaVersion != CurrentSchemaVersion) return false;
            if (string.IsNullOrWhiteSpace(state.caseJson) || string.IsNullOrWhiteSpace(state.caseTitle)) return false;
            if (state.mode == "pass_play") return false; // Pass & Play holds per-seat Firebase identities that must not be serialized offline.
            return state.checksum == ComputeChecksum(state);
        }

        public static string BuildSummaryLabel(LoboSaveState state)
        {
            if (!CanResume(state)) return "";
            var palette = LoboThemePalettes.Get(state.theme);
            return state.caseTitle + "  ·  Runda " + state.round + "  ·  " + palette.Label + "  ·  Napięcie " + state.heat + "%";
        }
    }
}
