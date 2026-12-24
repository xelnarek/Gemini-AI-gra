using System;
using System.Collections.Generic;
using System.Linq;

namespace Lobo.UnityRuntime
{
    public enum LoboSabotageKind
    {
        HeatSpike = 0,
        TimeDrain = 1,
        NoiseLeak = 2
    }

    public sealed class LoboSabotageOutcome
    {
        public bool Allowed { get; set; }
        public int NextSabotageUsed { get; set; }
        public int NextHeat { get; set; }
        public int NextTimePenaltySeconds { get; set; }
        public string LogLine { get; set; } = "";
    }

    public sealed class LoboBallotResolution
    {
        public bool Complete { get; set; }
        public bool IsTie { get; set; }
        public bool NeedsRunoff { get; set; }
        public int HighestVotes { get; set; }
        public string[] Leaders { get; set; } = Array.Empty<string>();
        public string WinnerUid { get; set; } = "";
        public string Summary { get; set; } = "";
    }

    public enum LoboTableRoleKind
    {
        Investigator = 0,
        Mole = 1,
        Archivist = 2,
        Courier = 3,
        Shadow = 4
    }

    public sealed class LoboTableRoleInfo
    {
        public LoboTableRoleKind Kind { get; set; }
        public string Label { get; set; } = "";
        public string AbilityTitle { get; set; } = "";
        public string AbilitySummary { get; set; } = "";
    }

    // Shared by the real Unity player and the .NET regression suite.
    public static class LoboClientRules
    {
        public static string RoomCodeFromInvite(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)) return "";
            if (uri.Scheme != "https" && uri.Scheme != "http") return "";
            string code = "";
            foreach (var item in uri.Query.TrimStart('?').Split('&'))
            {
                var pair = item.Split(new[] {'='}, 2);
                if (pair.Length != 2) continue;
                string key = Uri.UnescapeDataString(pair[0]);
                string value = Uri.UnescapeDataString(pair[1]);
                if (key == "client" && value == "web") return "";
                if (key == "room") code = value.Trim().ToUpperInvariant();
            }
            const string alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
            return code.Length == 5 && code.All(c => alphabet.IndexOf(c) >= 0) ? code : "";
        }

        public const int LocalSeatLimit = 8;
        public const int ScanLimit = 1; // matches the existing web special ability
        public const int SabotageLimit = 1; // single covert sabotage per local Pass & Play case
        public const int MaxRunoffRounds = 2;
        public const int MaxConfrontMistakes = 20;
        public const int MaxInterrogationQuestions = 5;
        public const int StartingActionBudget = 12;

        public static readonly int[] VoteTimerPresets = { 0, 30, 60, 90 };

        public static bool CanUseEvidence(string id, bool burned, int unlockRound, int currentRound,
            IEnumerable<string> revealed, IEnumerable<string> burnedIds)
        {
            return !string.IsNullOrEmpty(id) && !burned && currentRound >= Math.Max(1, unlockRound)
                && revealed != null && revealed.Contains(id)
                && (burnedIds == null || !burnedIds.Contains(id));
        }

        public static bool CanRevealEvidence(string id, bool burned, int unlockRound, int currentRound,
            IEnumerable<string> burnedIds)
        {
            return !string.IsNullOrEmpty(id) && !burned && currentRound >= Math.Max(1, unlockRound)
                && (burnedIds == null || !burnedIds.Contains(id));
        }

        public static bool CanSpendActions(int remaining, int cost)
            => cost > 0 && remaining >= cost;

        public static int SpendActions(int remaining, int cost)
            => CanSpendActions(remaining, cost) ? remaining - cost : remaining;

        public static bool CanRequestTwist(int used, int configuredRounds, bool failed)
            => !failed && used < Math.Max(2, Math.Min(5, configuredRounds));

        public static bool CanScan(int used, bool enabled, bool failed)
            => enabled && !failed && used < ScanLimit;

        public static bool CanSabotage(int used, bool enabled, bool failed, bool hasActiveSeat)
            => enabled && !failed && hasActiveSeat && used < SabotageLimit;

        public static bool CanFinalizeSolo(string mode, int actionIndex, int actionTotal, int suspicion, int answers, int questionTotal, bool failed)
        {
            if (failed) return true;
            if (mode == "solo_action") return suspicion >= 95 || actionTotal > 0 && actionIndex >= actionTotal;
            if (mode == "solo_interrogate") return questionTotal > 0 && answers >= questionTotal;
            return true;
        }

        public static int ProgressPercent(int completed, int total)
            => total <= 0 ? 0 : (int)Math.Round(100.0 * Math.Max(0, Math.Min(completed, total)) / total);

        public static bool CanCommitActionScene(int expected, int current, int total, int suspicion, bool busy, bool failed)
            => !busy && !failed && expected == current && current >= 0 && current < total && suspicion < 95;

        public static int ActionRiskLevel(int nervesDelta, int tensionDelta, int suspicionDelta)
        {
            int pressure = Math.Max(0, Math.Min(100, nervesDelta)) + Math.Max(0, Math.Min(100, tensionDelta))
                + Math.Max(0, Math.Min(100, suspicionDelta));
            return pressure >= 20 ? 2 : pressure >= 8 ? 1 : 0;
        }

        public static bool CanCommitInterrogationRound(int expected, int current, int total, bool started, bool busy)
            => started && !busy && expected == current && current >= 0 && current < total;

        public static int OnlineMinimumPlayers(string mode)
            => 2;

        public static bool CanStartPrivateVoting(int total, int rolesRead) => total > 0 && rolesRead >= total;

        public static bool CanCommitPrivateVote(int expected, int current, int total, bool ballotOpen, bool busy)
            => ballotOpen && !busy && expected == current && current >= 0 && current < total;

        public static int InterrogationSeconds(int intensity) => 50 - (Math.Max(1, Math.Min(4, intensity)) - 1) * 10;

        public static int AdvanceRound(int currentRound) => Math.Max(1, Math.Min(6, currentRound + 1));

        public static int TensionSeverity(int heat)
        {
            int clamped = Math.Max(0, Math.Min(100, heat));
            if (clamped >= 80) return 3;
            if (clamped >= 60) return 2;
            if (clamped >= 38) return 1;
            return 0;
        }

        public static float HeartbeatBpm(int heat)
        {
            int clamped = Math.Max(0, Math.Min(100, heat));
            if (clamped < 45) return 0f;
            float t = (clamped - 45f) / 55f;
            return 56f + t * 56f;
        }

        public static float VignetteAlpha(int heat)
        {
            int clamped = Math.Max(0, Math.Min(100, heat));
            if (clamped < 35) return 0.08f;
            return Math.Min(0.62f, 0.08f + ((clamped - 35f) / 65f) * 0.54f);
        }

        public static LoboSabotageOutcome ApplySabotage(
            LoboSabotageKind kind,
            int used,
            int currentHeat,
            int currentTimePenaltySeconds,
            bool enabled,
            bool failed)
        {
            if (!CanSabotage(used, enabled, failed, true))
            {
                return new LoboSabotageOutcome
                {
                    Allowed = false,
                    NextSabotageUsed = used,
                    NextHeat = Math.Max(0, Math.Min(100, currentHeat)),
                    NextTimePenaltySeconds = Math.Max(0, currentTimePenaltySeconds),
                    LogLine = "Sabotaż niedostępny w tej rundzie."
                };
            }

            int nextHeat = currentHeat;
            int nextPenalty = currentTimePenaltySeconds;
            string line;
            switch (kind)
            {
                case LoboSabotageKind.TimeDrain:
                    nextPenalty += 20;
                    nextHeat += 8;
                    line = "Cichy sabotaż: zgaszono światło nad urną (+20 s kary, +8% napięcia).";
                    break;
                case LoboSabotageKind.NoiseLeak:
                    nextHeat += 12;
                    line = "Cichy sabotaż: anonimowa plotka rozproszyła świadków (+12% napięcia).";
                    break;
                default:
                    nextHeat += 16;
                    line = "Cichy sabotaż: podmieniono etykietę teczki (+16% napięcia).";
                    break;
            }

            return new LoboSabotageOutcome
            {
                Allowed = true,
                NextSabotageUsed = used + 1,
                NextHeat = Math.Max(0, Math.Min(100, nextHeat)),
                NextTimePenaltySeconds = Math.Max(0, nextPenalty),
                LogLine = line
            };
        }

        public static LoboBallotResolution ResolveVotes(
            IEnumerable<string> voteTargets,
            IEnumerable<string> allowedCandidates,
            int runoffRound)
        {
            var allowed = (allowedCandidates ?? Array.Empty<string>())
                .Where(c => !string.IsNullOrWhiteSpace(c))
                .Distinct()
                .ToList();

            var counts = new Dictionary<string, int>(StringComparer.Ordinal);
            foreach (string target in voteTargets ?? Array.Empty<string>())
            {
                if (string.IsNullOrWhiteSpace(target)) continue;
                if (allowed.Count > 0 && !allowed.Contains(target)) continue;
                counts[target] = counts.TryGetValue(target, out int existing) ? existing + 1 : 1;
            }

            if (counts.Count == 0)
            {
                return new LoboBallotResolution
                {
                    Complete = false,
                    Summary = "Brak ważnych głosów w urnie."
                };
            }

            int max = counts.Values.Max();
            var leaders = counts.Where(kv => kv.Value == max).Select(kv => kv.Key).OrderBy(x => x, StringComparer.Ordinal).ToArray();
            bool isTie = leaders.Length > 1;
            bool needsRunoff = isTie && runoffRound < MaxRunoffRounds;

            return new LoboBallotResolution
            {
                Complete = !needsRunoff,
                IsTie = isTie,
                NeedsRunoff = needsRunoff,
                HighestVotes = max,
                Leaders = leaders,
                WinnerUid = leaders[0],
                Summary = needsRunoff
                    ? "Remis! Potrzebna dogrywka między " + leaders.Length + " kandydatami (" + max + " głosy)."
                    : isTie
                        ? "Kolejny remis — sprawa przechodzi do ostatecznego przeliczenia na serwerze."
                        : "Większość głosów wskazuje jednego podejrzanego (" + max + " głosy)."
            };
        }

        public static readonly LoboTableRoleInfo[] TableRoles =
        {
            new LoboTableRoleInfo
            {
                Kind = LoboTableRoleKind.Investigator,
                Label = "Śledczy",
                AbilityTitle = "Szybkie Śledztwo",
                AbilitySummary = "Jednorazowo odzyskuje +1 akcję i obniża napięcie o 8%."
            },
            new LoboTableRoleInfo
            {
                Kind = LoboTableRoleKind.Mole,
                Label = "Kret",
                AbilityTitle = "Cicha Infiltracja",
                AbilitySummary = "Podnosi napięcie o 10% i może namieszać w podejrzeniach."
            },
            new LoboTableRoleInfo
            {
                Kind = LoboTableRoleKind.Archivist,
                Label = "Archiwista",
                AbilityTitle = "Wgląd w Akta",
                AbilitySummary = "Natychmiast odtajnia kolejny ukryty dowód bez kosztu akcji."
            },
            new LoboTableRoleInfo
            {
                Kind = LoboTableRoleKind.Courier,
                Label = "Kurier",
                AbilityTitle = "Wiadomość 02:17",
                AbilitySummary = "Obniża karę czasową o 15 s i porządkuje tempo rundy."
            },
            new LoboTableRoleInfo
            {
                Kind = LoboTableRoleKind.Shadow,
                Label = "Cień",
                AbilityTitle = "Zasłona Dymna",
                AbilitySummary = "Redukuje napięcie przy stole o 12% i tonuje podejrzenia."
            }
        };

        public static LoboTableRoleInfo GetTableRole(LoboTableRoleKind kind)
        {
            foreach (var role in TableRoles)
                if (role.Kind == kind) return role;
            return TableRoles[0];
        }

        public static LoboTableRoleKind[] AssignTableRoles(int seatCount, int seed)
        {
            int count = Math.Max(0, Math.Min(LocalSeatLimit, seatCount));
            var result = new LoboTableRoleKind[count];
            if (count == 0) return result;

            var pool = new List<LoboTableRoleKind>
            {
                LoboTableRoleKind.Investigator,
                LoboTableRoleKind.Mole,
                LoboTableRoleKind.Archivist,
                LoboTableRoleKind.Courier,
                LoboTableRoleKind.Shadow
            };

            // Deterministic Fisher-Yates shuffle without System.Random bias across seats.
            int s = Math.Abs(seed == int.MinValue ? 41 : seed);
            for (int i = 0; i < count; i++)
            {
                if (i == 0)
                {
                    result[i] = LoboTableRoleKind.Investigator;
                    continue;
                }
                if (i == 1)
                {
                    result[i] = LoboTableRoleKind.Mole;
                    continue;
                }
                int pick = (s + i * 7 + i * i) % (pool.Count - 2);
                result[i] = pool[2 + pick];
            }

            // Rotate slightly based on seed so seat 0 isn't always Investigator.
            int shift = s % count;
            if (shift == 0) return result;
            var rotated = new LoboTableRoleKind[count];
            for (int i = 0; i < count; i++)
                rotated[(i + shift) % count] = result[i];
            return rotated;
        }

        public static bool CanUseRoleAbility(bool alreadyUsed, bool failed, bool hasActiveSeat)
            => hasActiveSeat && !failed && !alreadyUsed;

        public static float UiScale(int width, int height)
        {
            // Landscape phones must not turn into a tiny desktop UI. Pixel scale
            // is bounded for touch, with logical layout reacting independently.
            float w = Math.Max(1, width), h = Math.Max(1, height);
            float desired = h < w ? Math.Min(w / 860f, h / 420f) : Math.Min(w / 390f, h / 700f);
            return Math.Max(.8f, Math.Min(1.65f, desired));
        }

        public static bool TwoColumns(int width, float scale) => width / Math.Max(.1f, scale) >= 800f;

        // A compact fixed navigation stays reachable while the active page scrolls.
        public static int WrapMenuIndex(int index,int count)
        {
            if(count<=0)return 0;
            int wrapped=index%count;
            return wrapped<0?wrapped+count:wrapped;
        }

        public static int WorldGalleryColumns(float width)
        {
            if(width>=300)return 3;
            if(width>=205)return 2;
            return 1;
        }

        public static float NavigationCellWidth(float width, int columns, float gap)
            => Math.Max(0f, (float)Math.Floor((width - Math.Max(0, columns - 1) * gap - 1f) / Math.Max(1, columns)));

        public static string ApiFailureMessage(long status)
        {
            if (status == 429) return "Osiągnięto limit zapytań. Odczekaj chwilę i spróbuj ponownie.";
            if (status == 0 || status >= 500) return "Centrala jest chwilowo niedostępna. Postęp gry pozostaje zapisany.";
            if (status == 401 || status == 403) return "Brak ważnego dostępu. Połącz się ponownie z centralą.";
            if (status == 409) return "Te akta nie odpowiadają dostępnej wersji. Zapis pozostaje bez zmian.";
            if (status == 404) return "Wybrana funkcja nie jest teraz dostępna.";
            return "Nie udało się przetworzyć czynności. Sprawdź dane i spróbuj ponownie.";
        }

        public static int MenuNavigationColumns(float contentWidth)
        {
            if (contentWidth >= 650f) return 6;
            if (contentWidth >= 300f) return 3;
            return 2;
        }

        public static int MenuColumns(float contentWidth)
        {
            if (contentWidth >= 688f) return 4;
            if (contentWidth >= 296f) return 2;
            return 1;
        }
    }
}
