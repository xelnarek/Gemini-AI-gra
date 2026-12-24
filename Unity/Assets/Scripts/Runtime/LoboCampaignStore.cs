using System;
using System.Collections.Generic;
using System.Linq;

namespace Lobo.UnityRuntime
{
    [Serializable]
    public sealed class LoboCampaignArcDef
    {
        public string Id = "";
        public string Title = "";
        public string Subtitle = "";
        public string[] Themes = Array.Empty<string>();
        public string ClosingHook = "";
    }

    [Serializable]
    public sealed class LoboAchievementDef
    {
        public string Id = "";
        public string Title = "";
        public string Description = "";
        public int Points;
    }

    [Serializable]
    public sealed class LoboCampaignState
    {
        public int schemaVersion = LoboCampaignStore.CurrentSchemaVersion;
        public string activeArcId = "nocny_szlak";
        public int totalCasesPlayed;
        public int totalCasesWon;
        public int totalScore;
        public int winStreak;
        public int bestStreak;
        public string[] unlockedAchievements = Array.Empty<string>();
        public string[] completedThemes = Array.Empty<string>();
        public string[] completedArcIds = Array.Empty<string>();
        public string[] recentCaseTitles = Array.Empty<string>();
        public int checksum;
    }

    public sealed class LoboCampaignOutcomeInput
    {
        public string CaseTitle { get; set; } = "";
        public string ThemeId { get; set; } = "prl";
        public bool Won { get; set; }
        public int Score { get; set; }
        public int ThreadsPinned { get; set; }
        public int DispatchActReached { get; set; }
        public bool UsedUvLamp { get; set; }
        public bool ResolvedRunoff { get; set; }
        public bool CrackedWitness { get; set; }
        public bool ZeroMistakes { get; set; }
    }

    // Local campaign progression, 3-act linked case arcs, detective ranks, and 8 achievements.
    // Stored cleanly in PlayerPrefs without any secrets or answer keys.
    public static class LoboCampaignStore
    {
        public const int CurrentSchemaVersion = 1;
        public const string PrefsKey = "lobo.campaign.v1";

        public static readonly LoboCampaignArcDef[] Arcs =
        {
            new LoboCampaignArcDef
            {
                Id = "nocny_szlak",
                Title = "Nocny Szlak",
                Subtitle = "3 akta: PRL → Classic Noir → Hotel",
                Themes = new[] { "prl", "classic", "hotel" },
                ClosingHook = "Trzy sprawy z różnych dzielnic łączy ta sama koperta nadana dokładnie o 02:17."
            },
            new LoboCampaignArcDef
            {
                Id = "archiwum_cienia",
                Title = "Archiwum Cienia",
                Subtitle = "3 akta: Okultyzm → Horror → Fantasy",
                Themes = new[] { "occult", "horror", "fantasy" },
                ClosingHook = "Wyrwana strona kroniki pojawia się kolejno w krypcie, opuszczonym dworze i miejskiej aptece."
            },
            new LoboCampaignArcDef
            {
                Id = "sygnal_orbitalny",
                Title = "Sygnał Orbitalny",
                Subtitle = "3 akta: Szpiegowski → Cyberpunk → Sci-Fi",
                Themes = new[] { "spy", "cyber", "scifi" },
                ClosingHook = "Każdy przeciek prowadzi wyżej: od ambasady, przez sieć miejską, po korytarz stacji na orbicie."
            }
        };

        public static readonly LoboAchievementDef[] Achievements =
        {
            new LoboAchievementDef
            {
                Id = "first_verdict",
                Title = "Pierwszy Werdykt",
                Description = "Rozwiąż swoją pierwszą sprawę i zamknij teczkę.",
                Points = 25
            },
            new LoboAchievementDef
            {
                Id = "uv_specialist",
                Title = "Światło UV",
                Description = "Użyj lampy UV na biurku śledczego, by zbadać ukryte ślady.",
                Points = 20
            },
            new LoboAchievementDef
            {
                Id = "thread_master",
                Title = "Architekt Nici",
                Description = "Przypnij przynajmniej 3 czerwone nici na tablicy dowodów.",
                Points = 30
            },
            new LoboAchievementDef
            {
                Id = "first_crack",
                Title = "Pęknięte Alibi",
                Description = "Doprowadź świadka do stanu „Pęknięty” podczas przesłuchania.",
                Points = 30
            },
            new LoboAchievementDef
            {
                Id = "dispatch_archivist",
                Title = "Archiwista 02:17",
                Description = "Doprowadź wątek poboczny 02:17 aż do finałowego III aktu.",
                Points = 35
            },
            new LoboAchievementDef
            {
                Id = "runoff_judge",
                Title = "Sędzia Dogrywki",
                Description = "Przeprowadź i rozstrzygnij dogrywkę w trybie Pass & Play.",
                Points = 25
            },
            new LoboAchievementDef
            {
                Id = "spotless_file",
                Title = "Czyste Akta",
                Description = "Wygraj sprawę bez ani jednej błędnej konfrontacji.",
                Points = 40
            },
            new LoboAchievementDef
            {
                Id = "arc_complete",
                Title = "Mistrz Kampanii",
                Description = "Ukończ wszystkie trzy akta wybranej kampanii tematycznej.",
                Points = 60
            }
        };

        public static LoboCampaignState CreateDefault()
        {
            var state = new LoboCampaignState();
            state.checksum = ComputeChecksum(state);
            return state;
        }

        public static int ComputeChecksum(LoboCampaignState state)
        {
            if (state == null) return 0;
            unchecked
            {
                string payload = string.Join("|", new[]
                {
                    state.schemaVersion.ToString(),
                    state.activeArcId ?? "",
                    state.totalCasesPlayed.ToString(),
                    state.totalCasesWon.ToString(),
                    state.totalScore.ToString(),
                    state.bestStreak.ToString(),
                    (state.unlockedAchievements?.Length ?? 0).ToString(),
                    (state.completedThemes?.Length ?? 0).ToString(),
                    (state.completedArcIds?.Length ?? 0).ToString()
                });
                int hash = 29;
                foreach (char ch in payload) hash = hash * 31 + ch;
                return Math.Abs(hash == int.MinValue ? 37 : hash);
            }
        }

        public static void PrepareForSave(LoboCampaignState state)
        {
            if (state == null) return;
            state.schemaVersion = CurrentSchemaVersion;
            if (!Arcs.Any(a => a.Id == state.activeArcId)) state.activeArcId = Arcs[0].Id;
            state.totalCasesPlayed = Math.Max(0, state.totalCasesPlayed);
            state.totalCasesWon = Math.Max(0, Math.Min(state.totalCasesPlayed, state.totalCasesWon));
            state.totalScore = Math.Max(0, state.totalScore);
            state.winStreak = Math.Max(0, state.winStreak);
            state.bestStreak = Math.Max(state.winStreak, state.bestStreak);
            state.unlockedAchievements = (state.unlockedAchievements ?? Array.Empty<string>()).Where(x => !string.IsNullOrEmpty(x)).Distinct().ToArray();
            state.completedThemes = (state.completedThemes ?? Array.Empty<string>()).Where(x => !string.IsNullOrEmpty(x)).Distinct().ToArray();
            state.completedArcIds = (state.completedArcIds ?? Array.Empty<string>()).Where(x => !string.IsNullOrEmpty(x)).Distinct().ToArray();
            state.recentCaseTitles = (state.recentCaseTitles ?? Array.Empty<string>()).Where(x => !string.IsNullOrWhiteSpace(x)).Take(8).ToArray();
            state.checksum = ComputeChecksum(state);
        }

        public static bool IsValid(LoboCampaignState state)
        {
            if (state == null) return false;
            if (state.schemaVersion != CurrentSchemaVersion) return false;
            return state.checksum == ComputeChecksum(state);
        }

        public static LoboCampaignArcDef GetActiveArc(LoboCampaignState state)
        {
            string id = state?.activeArcId ?? "";
            return Arcs.FirstOrDefault(a => a.Id == id) ?? Arcs[0];
        }

        public static string GetNextArcTheme(LoboCampaignState state)
        {
            var arc = GetActiveArc(state);
            var done = new HashSet<string>(state?.completedThemes ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
            foreach (var theme in arc.Themes)
            {
                if (!done.Contains(theme)) return theme;
            }
            return arc.Themes[0];
        }

        public static int GetArcProgress(LoboCampaignState state, LoboCampaignArcDef arc)
        {
            if (arc == null || arc.Themes == null) return 0;
            var done = new HashSet<string>(state?.completedThemes ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
            return arc.Themes.Count(t => done.Contains(t));
        }

        public static string GetRankTitle(LoboCampaignState state)
        {
            int wins = state?.totalCasesWon ?? 0;
            int score = state?.totalScore ?? 0;
            if (wins >= 10 || score >= 1400) return "Legenda Wydziału";
            if (wins >= 6 || score >= 850) return "Główny Inspektor";
            if (wins >= 3 || score >= 420) return "Starszy Śledczy";
            if (wins >= 1 || score >= 140) return "Detektyw";
            return "Praktykant Nocny";
        }

        public static List<string> UnlockAchievement(LoboCampaignState state, string id)
        {
            var added = new List<string>();
            if (state == null || string.IsNullOrWhiteSpace(id)) return added;
            if (!Achievements.Any(a => a.Id == id)) return added;
            var set = new HashSet<string>(state.unlockedAchievements ?? Array.Empty<string>(), StringComparer.Ordinal);
            if (set.Add(id))
            {
                state.unlockedAchievements = set.ToArray();
                PrepareForSave(state);
                added.Add(id);
            }
            return added;
        }

        public static List<string> RecordCaseOutcome(LoboCampaignState state, LoboCampaignOutcomeInput input)
        {
            var newlyUnlocked = new List<string>();
            if (state == null || input == null) return newlyUnlocked;

            state.totalCasesPlayed++;
            state.totalScore += Math.Max(0, input.Score);

            if (!string.IsNullOrWhiteSpace(input.CaseTitle))
            {
                var recent = new List<string> { input.CaseTitle.Trim() };
                recent.AddRange((state.recentCaseTitles ?? Array.Empty<string>()).Where(t => t != input.CaseTitle.Trim()));
                state.recentCaseTitles = recent.Take(8).ToArray();
            }

            if (input.Won)
            {
                state.totalCasesWon++;
                state.winStreak++;
                if (state.winStreak > state.bestStreak) state.bestStreak = state.winStreak;
                newlyUnlocked.AddRange(UnlockAchievement(state, "first_verdict"));

                if (!string.IsNullOrWhiteSpace(input.ThemeId))
                {
                    var themes = new HashSet<string>(state.completedThemes ?? Array.Empty<string>(), StringComparer.OrdinalIgnoreCase);
                    themes.Add(input.ThemeId.Trim().ToLowerInvariant());
                    state.completedThemes = themes.ToArray();
                }

                if (input.ZeroMistakes)
                    newlyUnlocked.AddRange(UnlockAchievement(state, "spotless_file"));
            }
            else
            {
                state.winStreak = 0;
            }

            if (input.UsedUvLamp) newlyUnlocked.AddRange(UnlockAchievement(state, "uv_specialist"));
            if (input.ThreadsPinned >= 3) newlyUnlocked.AddRange(UnlockAchievement(state, "thread_master"));
            if (input.CrackedWitness) newlyUnlocked.AddRange(UnlockAchievement(state, "first_crack"));
            if (input.DispatchActReached >= 3) newlyUnlocked.AddRange(UnlockAchievement(state, "dispatch_archivist"));
            if (input.ResolvedRunoff) newlyUnlocked.AddRange(UnlockAchievement(state, "runoff_judge"));

            var completedArcs = new HashSet<string>(state.completedArcIds ?? Array.Empty<string>(), StringComparer.Ordinal);
            foreach (var arc in Arcs)
            {
                if (GetArcProgress(state, arc) >= arc.Themes.Length)
                {
                    completedArcs.Add(arc.Id);
                    newlyUnlocked.AddRange(UnlockAchievement(state, "arc_complete"));
                }
            }
            state.completedArcIds = completedArcs.ToArray();

            PrepareForSave(state);
            return newlyUnlocked.Distinct().ToList();
        }
    }
}
