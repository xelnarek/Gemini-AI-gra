using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Lobo.UnityRuntime
{
    public sealed class LoboLabInputItem
    {
        public string Id { get; set; } = "";
        public string Title { get; set; } = "";
        public string Category { get; set; } = "";
        public string FoundAt { get; set; } = "";
        public string Description { get; set; } = "";
        public string Kind { get; set; } = "evidence"; // "evidence" | "suspect"
        public string Alibi { get; set; } = "";
        public string Testimony { get; set; } = "";
    }

    public sealed class LoboLabComparisonResult
    {
        public bool Valid { get; set; }
        public bool HasStrongLink { get; set; }
        public int Confidence { get; set; }
        public string VerdictLabel { get; set; } = "";
        public string Summary { get; set; } = "";
        public string[] SharedTimes { get; set; } = Array.Empty<string>();
        public string[] SharedKeywords { get; set; } = Array.Empty<string>();
        public string[] Signals { get; set; } = Array.Empty<string>();
    }

    public sealed class LoboTimelineEntry
    {
        public int Minutes { get; set; }
        public string TimeLabel { get; set; } = "";
        public string SourceKind { get; set; } = "evidence"; // "evidence" | "suspect"
        public string SourceId { get; set; } = "";
        public string SourceLabel { get; set; } = "";
        public string Excerpt { get; set; } = "";
        public bool HasCollision { get; set; }
    }

    // Pure C# forensic laboratory, UV inspection notes, and chronological timeline analyzer.
    // Contains zero answer keys and never inspects hidden server solutions.
    public static class LoboLabEngine
    {
        private static readonly Regex TimePattern = new Regex(@"\b([01]?\d|2[0-3]):([0-5]\d)\b", RegexOptions.Compiled);
        private static readonly HashSet<string> StopWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "oraz", "przez", "przed", "gdzie", "kiedy", "tylko", "który", "która", "które",
            "podczas", "między", "obok", "jako", "jego", "jej", "sobie", "tego", "tamtej",
            "wszyscy", "nikt", "nie", "była", "było", "był", "jest", "są", "tutaj", "przy",
            "tego", "bardzo", "wtedy", "jeszcze", "został", "została", "zostały", "może", "albo"
        };

        public static string NormalizeCategory(string raw)
        {
            string cat = (raw ?? "").Trim().ToLowerInvariant();
            switch (cat)
            {
                case "klucz":
                case "koperta":
                case "telefon":
                case "butelka":
                case "paragon":
                case "noz":
                case "dysk":
                case "notatka":
                case "zdjecie":
                case "badge":
                case "ticket":
                case "flask":
                    return cat;
                case "raport":
                case "dokument":
                    return "notatka";
                case "przedmiot":
                    return "koperta";
                default:
                    return "notatka";
            }
        }

        public static string CategoryLabelPl(string raw)
        {
            switch (NormalizeCategory(raw))
            {
                case "klucz": return "Klucz";
                case "koperta": return "Koperta";
                case "telefon": return "Telefon";
                case "butelka": return "Butelka";
                case "paragon": return "Paragon";
                case "noz": return "Ostrze";
                case "dysk": return "Nośnik danych";
                case "notatka": return "Notatka";
                case "zdjecie": return "Fotografia";
                case "badge": return "Przepustka";
                case "ticket": return "Bilet";
                case "flask": return "Fiolka";
                default: return "Dowód";
            }
        }

        public static string BuildUvNote(LoboLabInputItem item)
        {
            if (item == null) return "Brak aktywnego dowodu do prześwietlenia UV.";
            string cat = NormalizeCategory(item.Category);
            string where = string.IsNullOrWhiteSpace(item.FoundAt) ? "miejsce zabezpieczenia" : item.FoundAt.Trim();
            string desc = (item.Title + " " + item.Description).Trim();
            var times = ExtractTimes(desc);
            string timeHint = times.Count > 0 ? " Wyraźna adnotacja godzinowa: " + times[0] + "." : "";

            switch (cat)
            {
                case "klucz":
                    return "UV: Mikrorysy na ząbkach i ślad ciemnego smaru z okolic „" + where + "”." + timeHint;
                case "koperta":
                    return "UV: Rozmyta poświata kleju pod klapką — koperta była otwierana wtórnie (" + where + ")." + timeHint;
                case "telefon":
                    return "UV: Odciski skupione przy przycisku blokady i krawędzi głośnika (" + where + ")." + timeHint;
                case "butelka":
                case "flask":
                    return "UV: Fluorescencyjny osad przy szyjce wskazuje na niedawne przelanie substancji (" + where + ")." + timeHint;
                case "paragon":
                case "ticket":
                    return "UV: Wytarte cyfry na marginesie odzyskują kontrast — sprawdź zgodność godziny na osi czasu." + timeHint;
                case "noz":
                    return "UV: Włókna materiału i mikrokropelki przy nasadzie rękojeści (" + where + ")." + timeHint;
                case "dysk":
                    return "UV: Widoczny ślad zarysowania przy złączu oraz naklejka oderwana przed zabezpieczeniem." + timeHint;
                case "zdjecie":
                    return "UV: Na rewersie wyłania się ślad po ołówkowym podpisie — dokładnie sprawdź nazwiska." + timeHint;
                case "badge":
                    return "UV: Krawędź paska magnetycznego nosi ślad wielokrotnego użycia przy czytniku (" + where + ")." + timeHint;
                default:
                    return "UV: Przebarwienie tuszu zdradza dopisek wykonany później innym piórem (" + where + ")." + timeHint;
            }
        }

        public static LoboLabComparisonResult CompareEvidence(LoboLabInputItem first, LoboLabInputItem second)
        {
            if (first == null || second == null || string.IsNullOrEmpty(first.Id) || first.Id == second.Id)
            {
                return new LoboLabComparisonResult
                {
                    Valid = false,
                    VerdictLabel = "BRAK PARY",
                    Summary = "Wybierz dwa różne odtajnione dowody do porównania laboratoryjnego."
                };
            }

            string textA = (first.Title + " " + first.FoundAt + " " + first.Description).Trim();
            string textB = (second.Title + " " + second.FoundAt + " " + second.Description).Trim();
            var sharedTimes = ExtractTimes(textA).Intersect(ExtractTimes(textB)).ToArray();
            var timesA = ExtractTimes(textA);
            var timesB = ExtractTimes(textB);
            var sharedKeywords = ExtractKeywords(textA).Intersect(ExtractKeywords(textB)).Take(4).ToArray();
            bool samePlace = !string.IsNullOrWhiteSpace(first.FoundAt)
                && string.Equals(first.FoundAt.Trim(), second.FoundAt.Trim(), StringComparison.OrdinalIgnoreCase);
            bool sameCategory = NormalizeCategory(first.Category) == NormalizeCategory(second.Category);

            var signals = new List<string>();
            int confidence = 12;
            if (sharedTimes.Length > 0)
            {
                confidence += 38;
                signals.Add("Wspólna godzina: " + string.Join(", ", sharedTimes));
            }
            else if (timesA.Count > 0 && timesB.Count > 0)
            {
                confidence += 22;
                signals.Add("Sekwencja czasowa: " + timesA[0] + " → " + timesB[0]);
            }

            if (samePlace)
            {
                confidence += 28;
                signals.Add("To samo miejsce zabezpieczenia: " + first.FoundAt.Trim());
            }
            if (sharedKeywords.Length > 0)
            {
                confidence += Math.Min(28, sharedKeywords.Length * 11);
                signals.Add("Wspólne słowa kluczowe: " + string.Join(", ", sharedKeywords));
            }
            if (sameCategory)
            {
                confidence += 10;
                signals.Add("Ta sama kategoria dowodów: " + CategoryLabelPl(first.Category));
            }

            confidence = Math.Max(0, Math.Min(100, confidence));
            bool strong = confidence >= 50 || sharedTimes.Length > 0 || samePlace;
            string verdict = strong ? "SILNA ZBIEŻNOŚĆ" : (confidence >= 30 ? "SŁABY ŚLAD" : "BRAK POWIĄZANIA");
            string summary = signals.Count > 0
                ? string.Join(" · ", signals)
                : "Nie wykryto wspólnych godzin ani haseł między „" + first.Title + "” i „" + second.Title + "”.";

            return new LoboLabComparisonResult
            {
                Valid = true,
                HasStrongLink = strong,
                Confidence = confidence,
                VerdictLabel = verdict,
                Summary = summary,
                SharedTimes = sharedTimes,
                SharedKeywords = sharedKeywords,
                Signals = signals.ToArray()
            };
        }

        public static LoboLabComparisonResult CompareEvidenceToWitness(LoboLabInputItem evidence, LoboLabInputItem witness)
        {
            if (evidence == null || witness == null || string.IsNullOrEmpty(evidence.Id) || string.IsNullOrEmpty(witness.Id))
            {
                return new LoboLabComparisonResult
                {
                    Valid = false,
                    VerdictLabel = "BRAK DANYCH",
                    Summary = "Wybierz odtajniony dowód oraz świadka do zestawienia z alibi."
                };
            }

            string evText = (evidence.Title + " " + evidence.FoundAt + " " + evidence.Description).Trim();
            string wText = (witness.Alibi + " " + witness.Testimony).Trim();
            var evTimes = ExtractTimes(evText);
            var wTimes = ExtractTimes(wText);
            var sharedTimes = evTimes.Intersect(wTimes).ToArray();
            var sharedKeywords = ExtractKeywords(evText).Intersect(ExtractKeywords(wText)).Take(4).ToArray();

            var signals = new List<string>();
            int confidence = 15;
            if (sharedTimes.Length > 0)
            {
                confidence += 40;
                signals.Add("Świadek wspomina dokładną godzinę dowodu: " + string.Join(", ", sharedTimes));
            }
            else if (evTimes.Count > 0 && wTimes.Count > 0)
            {
                confidence += 28;
                signals.Add("Potencjalna sprzeczność godzin: alibi " + wTimes[0] + " vs dowód " + evTimes[0]);
            }

            if (sharedKeywords.Length > 0)
            {
                confidence += Math.Min(35, sharedKeywords.Length * 13);
                signals.Add("Zbieżne motywy w zeznaniu: " + string.Join(", ", sharedKeywords));
            }

            confidence = Math.Max(0, Math.Min(100, confidence));
            bool strong = confidence >= 48 || sharedTimes.Length > 0 || (evTimes.Count > 0 && wTimes.Count > 0);
            string verdict = strong ? "WYMAGANA KONFRONTACJA" : (confidence >= 30 ? "NIEPEWNY TROP" : "BRAK SPRZECZNOŚCI");
            string summary = signals.Count > 0
                ? string.Join(" · ", signals)
                : "Alibi „" + witness.Title + "” nie pokrywa się słownie z opisem dowodu „" + evidence.Title + "”.";

            return new LoboLabComparisonResult
            {
                Valid = true,
                HasStrongLink = strong,
                Confidence = confidence,
                VerdictLabel = verdict,
                Summary = summary,
                SharedTimes = sharedTimes,
                SharedKeywords = sharedKeywords,
                Signals = signals.ToArray()
            };
        }

        public static List<LoboTimelineEntry> BuildTimeline(
            IEnumerable<LoboSuspectSummary> suspects,
            IEnumerable<LoboEvidenceSummary> evidence)
        {
            var entries = new List<LoboTimelineEntry>();

            foreach (var s in suspects ?? Array.Empty<LoboSuspectSummary>())
            {
                if (s == null) continue;
                string full = (s.Alibi + " " + s.Testimony).Trim();
                foreach (var t in ExtractTimes(full))
                {
                    entries.Add(new LoboTimelineEntry
                    {
                        Minutes = ParseMinutes(t),
                        TimeLabel = t,
                        SourceKind = "suspect",
                        SourceId = s.Id ?? "",
                        SourceLabel = string.IsNullOrWhiteSpace(s.Name) ? "Świadek" : s.Name,
                        Excerpt = BuildExcerpt(full, t)
                    });
                }
            }

            foreach (var e in evidence ?? Array.Empty<LoboEvidenceSummary>())
            {
                if (e == null) continue;
                string full = (e.FoundAt + ": " + e.Description).Trim();
                foreach (var t in ExtractTimes(e.Title + " " + full))
                {
                    entries.Add(new LoboTimelineEntry
                    {
                        Minutes = ParseMinutes(t),
                        TimeLabel = t,
                        SourceKind = "evidence",
                        SourceId = e.Id ?? "",
                        SourceLabel = string.IsNullOrWhiteSpace(e.Title) ? "Dowód" : e.Title,
                        Excerpt = BuildExcerpt(full, t)
                    });
                }
            }

            var groupedByTime = entries.GroupBy(x => x.Minutes).ToDictionary(g => g.Key, g => g.ToList());
            foreach (var kv in groupedByTime)
            {
                bool hasSuspect = kv.Value.Any(x => x.SourceKind == "suspect");
                bool hasEvidence = kv.Value.Any(x => x.SourceKind == "evidence");
                if (hasSuspect && hasEvidence)
                {
                    foreach (var item in kv.Value) item.HasCollision = true;
                }
            }

            return entries
                .OrderBy(x => x.Minutes)
                .ThenBy(x => x.SourceKind, StringComparer.Ordinal)
                .ThenBy(x => x.SourceLabel, StringComparer.Ordinal)
                .ToList();
        }

        private static List<string> ExtractTimes(string input)
        {
            var list = new List<string>();
            if (string.IsNullOrWhiteSpace(input)) return list;
            foreach (Match m in TimePattern.Matches(input))
            {
                if (!list.Contains(m.Value)) list.Add(m.Value);
            }
            return list;
        }

        private static int ParseMinutes(string hhmm)
        {
            var parts = (hhmm ?? "").Split(':');
            if (parts.Length != 2) return 0;
            int h = 0, m = 0;
            int.TryParse(parts[0], out h);
            int.TryParse(parts[1], out m);
            return h * 60 + m;
        }

        private static string BuildExcerpt(string full, string time)
        {
            if (string.IsNullOrWhiteSpace(full)) return "";
            int idx = full.IndexOf(time, StringComparison.Ordinal);
            if (idx < 0 || full.Length <= 84) return full.Length <= 84 ? full : full.Substring(0, 81) + "...";
            int start = Math.Max(0, idx - 24);
            int len = Math.Min(84, full.Length - start);
            string slice = full.Substring(start, len).Trim();
            if (start > 0) slice = "..." + slice;
            if (start + len < full.Length) slice += "...";
            return slice;
        }

        private static HashSet<string> ExtractKeywords(string input)
        {
            var words = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrWhiteSpace(input)) return words;
            foreach (Match m in Regex.Matches(input.ToLowerInvariant(), @"[\p{L}]{5,}"))
            {
                if (!StopWords.Contains(m.Value)) words.Add(m.Value);
            }
            return words;
        }
    }
}
