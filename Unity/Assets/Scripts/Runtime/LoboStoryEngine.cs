using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Lobo.UnityRuntime
{
    public enum LoboWitnessMood
    {
        Calm = 0,
        Alert = 1,
        Stressed = 2,
        Defensive = 3,
        Cracked = 4
    }

    public sealed class LoboWitnessState
    {
        public string SuspectId { get; set; } = "";
        public int Stress { get; set; } = 18;
        public LoboWitnessMood Mood { get; set; } = LoboWitnessMood.Calm;
        public int QuestionsAsked { get; set; }
        public int Hits { get; set; }
        public int Misses { get; set; }
        public string LastServerState { get; set; } = "";
    }

    public sealed class LoboBoardThread
    {
        public string Id { get; set; } = "";
        public string SuspectId { get; set; } = "";
        public string SuspectName { get; set; } = "";
        public string EvidenceId { get; set; } = "";
        public string EvidenceTitle { get; set; } = "";
        public string FoundAt { get; set; } = "";
        public int CreatedRound { get; set; } = 1;
        public bool Highlighted { get; set; }
    }

    public sealed class LoboSuspectSummary
    {
        public string Id { get; set; } = "";
        public string Name { get; set; } = "";
        public string Role { get; set; } = "";
        public string Alibi { get; set; } = "";
        public string Testimony { get; set; } = "";
    }

    public sealed class LoboEvidenceSummary
    {
        public string Id { get; set; } = "";
        public string Title { get; set; } = "";
        public string FoundAt { get; set; } = "";
        public string Description { get; set; } = "";
        public bool Usable { get; set; }
    }

    public sealed class LoboBoardAnalysisReport
    {
        public int TotalThreads { get; set; }
        public int CoveredSuspects { get; set; }
        public int CoveredEvidence { get; set; }
        public int TimeMatches { get; set; }
        public int PlaceMatches { get; set; }
        public int ReadinessScore { get; set; }
        public List<string> Findings { get; set; } = new List<string>();
        public string Recommendation { get; set; } = "";
    }

    public sealed class LoboDispatchChoice
    {
        public string Id { get; set; } = "";
        public string Label { get; set; } = "";
        public string Hint { get; set; } = "";
        public int HeatDelta { get; set; }
        public int NervesDelta { get; set; }
        public int SuspicionDelta { get; set; }
        public int ScoreDelta { get; set; }
        public bool RevealNextEvidence { get; set; }
        public string Stamp { get; set; } = "AKTA";
        public string Outcome { get; set; } = "";
        public string PressLine { get; set; } = "";
    }

    public sealed class LoboDispatchAct
    {
        public int ActNumber { get; set; } = 1;
        public string Title { get; set; } = "";
        public string Scene { get; set; } = "";
        public LoboDispatchChoice[] Choices { get; set; } = Array.Empty<LoboDispatchChoice>();
    }

    public sealed class LoboDispatchEpisode
    {
        public string CaseKey { get; set; } = "";
        public string ThemeId { get; set; } = "prl";
        public string StampCode { get; set; } = "02:17";
        public string LeadWitnessName { get; set; } = "";
        public string AnchorEvidenceTitle { get; set; } = "";
        public LoboDispatchAct Act1 { get; set; } = new LoboDispatchAct();
        public LoboDispatchAct Act2 { get; set; } = new LoboDispatchAct();
        public LoboDispatchAct Act3 { get; set; } = new LoboDispatchAct();
    }

    public sealed class LoboNewspaperEdition
    {
        public string Masthead { get; set; } = "";
        public string IssueLine { get; set; } = "";
        public string Headline { get; set; } = "";
        public string Deck { get; set; } = "";
        public string StampLabel { get; set; } = "";
        public string PullQuote { get; set; } = "";
        public string SideColumnTitle { get; set; } = "";
        public string SideColumnBody { get; set; } = "";
        public string StatusBadge { get; set; } = "";
    }

    // Pure C# narrative, witness-psychology, board-analysis and finale-press engine.
    // Contains zero answer keys and never reads server solutions.
    public static class LoboStoryEngine
    {
        private static readonly Regex TimePattern = new Regex(@"\b([01]?\d|2[0-3]):[0-5]\d\b", RegexOptions.Compiled);
        private static readonly HashSet<string> StopWords = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "oraz", "przez", "przed", "gdzie", "kiedy", "tylko", "który", "która", "które",
            "podczas", "między", "obok", "jako", "jego", "jej", "sobie", "tego", "tamtej",
            "wszyscy", "nikt", "nie ma", "była", "było", "był", "jest", "są", "tutaj"
        };

        public static LoboWitnessState CreateWitnessState(string suspectId, int seedOffset = 0)
        {
            int baseStress = 14 + Math.Abs(seedOffset % 16);
            return new LoboWitnessState
            {
                SuspectId = suspectId ?? "",
                Stress = baseStress,
                Mood = ComputeMood(baseStress, 0, 0, "")
            };
        }

        public static LoboWitnessMood ComputeMood(int stress, int hits, int misses, string serverState)
        {
            string s = (serverState ?? "").ToLowerInvariant();
            if (s.Contains("crack") || s.Contains("broken") || s.Contains("pęk") || hits >= 2 || stress >= 86)
                return LoboWitnessMood.Cracked;
            if (s.Contains("defens") || s.Contains("hostil") || s.Contains("wrog") || (misses >= 1 && stress >= 55))
                return LoboWitnessMood.Defensive;
            if (s.Contains("nerv") || s.Contains("stress") || s.Contains("zest") || stress >= 60)
                return LoboWitnessMood.Stressed;
            if (s.Contains("guard") || s.Contains("alert") || s.Contains("czuj") || stress >= 38)
                return LoboWitnessMood.Alert;
            return LoboWitnessMood.Calm;
        }

        public static void ApplyApproach(LoboWitnessState state, string approach)
        {
            if (state == null) return;
            state.QuestionsAsked++;
            string mode = (approach ?? "calm").ToLowerInvariant();
            if (mode == "pressure") state.Stress += 19;
            else if (mode == "bluff") state.Stress += 13;
            else state.Stress += 4;
            state.Stress = Math.Max(0, Math.Min(100, state.Stress));
            state.Mood = ComputeMood(state.Stress, state.Hits, state.Misses, state.LastServerState);
        }

        public static void ApplyConfrontation(LoboWitnessState state, string outcome, string serverState)
        {
            if (state == null) return;
            if (!string.IsNullOrWhiteSpace(serverState)) state.LastServerState = serverState.Trim();
            if (string.Equals(outcome, "hit", StringComparison.OrdinalIgnoreCase))
            {
                state.Hits++;
                state.Stress += 28;
            }
            else if (string.Equals(outcome, "miss", StringComparison.OrdinalIgnoreCase))
            {
                state.Misses++;
                state.Stress = Math.Max(0, state.Stress - 6);
            }
            else
            {
                state.Stress += 8;
            }
            state.Stress = Math.Max(0, Math.Min(100, state.Stress));
            state.Mood = ComputeMood(state.Stress, state.Hits, state.Misses, state.LastServerState);
        }

        public static string MoodLabelPl(LoboWitnessMood mood)
        {
            switch (mood)
            {
                case LoboWitnessMood.Alert: return "Czujny";
                case LoboWitnessMood.Stressed: return "Zestresowany";
                case LoboWitnessMood.Defensive: return "W defensywie";
                case LoboWitnessMood.Cracked: return "Pęknięty";
                default: return "Opanowany";
            }
        }

        public static string MoodHintPl(LoboWitnessMood mood)
        {
            switch (mood)
            {
                case LoboWitnessMood.Alert: return "Dobiera słowa ostrożnie — sprawdź szczegóły czasu.";
                case LoboWitnessMood.Stressed: return "Traci pewność siebie — dobry moment na mocny dowód.";
                case LoboWitnessMood.Defensive: return "Zamyka się po błędzie — spokojne pytanie obniży opór.";
                case LoboWitnessMood.Cracked: return "Zeznanie się sypie — zweryfikuj motyw i metodę.";
                default: return "Spokojny ton. Warto użyć blefu albo porównać z dowodem.";
            }
        }

        public static LoboBoardAnalysisReport AnalyzeBoard(
            IEnumerable<LoboBoardThread> threads,
            IEnumerable<LoboSuspectSummary> suspects,
            IEnumerable<LoboEvidenceSummary> evidence)
        {
            var report = new LoboBoardAnalysisReport();
            var threadList = (threads ?? Array.Empty<LoboBoardThread>()).Where(t => t != null).ToList();
            var suspectMap = (suspects ?? Array.Empty<LoboSuspectSummary>())
                .Where(s => s != null && !string.IsNullOrEmpty(s.Id))
                .GroupBy(s => s.Id)
                .ToDictionary(g => g.Key, g => g.First());
            var evidenceMap = (evidence ?? Array.Empty<LoboEvidenceSummary>())
                .Where(e => e != null && !string.IsNullOrEmpty(e.Id))
                .GroupBy(e => e.Id)
                .ToDictionary(g => g.Key, g => g.First());

            report.TotalThreads = threadList.Count;
            report.CoveredSuspects = threadList.Select(t => t.SuspectId).Where(id => !string.IsNullOrEmpty(id)).Distinct().Count();
            report.CoveredEvidence = threadList.Select(t => t.EvidenceId).Where(id => !string.IsNullOrEmpty(id)).Distinct().Count();

            foreach (var thread in threadList)
            {
                thread.Highlighted = false;
                if (!suspectMap.TryGetValue(thread.SuspectId, out var suspect)) continue;
                if (!evidenceMap.TryGetValue(thread.EvidenceId, out var clue)) continue;

                string suspectText = (suspect.Alibi + " " + suspect.Testimony).Trim();
                string clueText = (clue.Title + " " + clue.FoundAt + " " + clue.Description).Trim();

                var sTimes = ExtractTimes(suspectText);
                var cTimes = ExtractTimes(clueText);
                var sharedTimes = sTimes.Intersect(cTimes).ToList();
                if (sharedTimes.Count > 0)
                {
                    report.TimeMatches++;
                    thread.Highlighted = true;
                    report.Findings.Add(
                        "Zbieżność czasu (" + string.Join(", ", sharedTimes) + "): " +
                        suspect.Name + " ↔ " + clue.Title + ".");
                }
                else if (sTimes.Count > 0 && cTimes.Count > 0)
                {
                    report.TimeMatches++;
                    thread.Highlighted = true;
                    report.Findings.Add(
                        "Różnica godzin (" + sTimes[0] + " vs " + cTimes[0] + "): warto skonfrontować " +
                        suspect.Name + " z dowodem „" + clue.Title + "”.");
                }

                var sharedWords = ExtractKeywords(suspectText).Intersect(ExtractKeywords(clueText)).Take(2).ToList();
                if (sharedWords.Count > 0)
                {
                    report.PlaceMatches++;
                    thread.Highlighted = true;
                    report.Findings.Add(
                        "Wspólne hasło („" + string.Join("”, „", sharedWords) + "”): " +
                        suspect.Name + " ↔ " + clue.Title + ".");
                }
            }

            int usableEvidence = evidenceMap.Values.Count(e => e.Usable);
            int score = Math.Min(35, report.TotalThreads * 12)
                + Math.Min(25, report.CoveredSuspects * 9)
                + Math.Min(25, (report.TimeMatches + report.PlaceMatches) * 10)
                + Math.Min(15, usableEvidence * 4);
            report.ReadinessScore = Math.Max(0, Math.Min(100, score));

            if (report.TotalThreads == 0)
                report.Recommendation = "Przypnij pierwszą czerwoną nić między podejrzanym a odtajnionym dowodem.";
            else if (report.Findings.Count == 0)
                report.Recommendation = "Masz już nici na tablicy, ale brak twardych zbieżności czasu lub miejsca. Odtajnij kolejne dowody.";
            else if (report.ReadinessScore >= 70)
                report.Recommendation = "Tablica spójna — możesz bezpiecznie przejść do konfrontacji lub werdyktu.";
            else
                report.Recommendation = "Dobry kierunek! Połącz jeszcze jednego świadka z nowym tropem, aby domknąć oś czasu.";

            return report;
        }

        public static LoboDispatchEpisode BuildDispatchEpisode(
            string caseKey,
            string themeId,
            string leadWitnessName,
            string anchorEvidenceTitle)
        {
            var palette = LoboThemePalettes.Get(themeId);
            string key = string.IsNullOrWhiteSpace(caseKey) ? "LOBO-0217" : caseKey.Trim();
            string witness = string.IsNullOrWhiteSpace(leadWitnessName) ? "nieznajomy świadek" : leadWitnessName.Trim();
            string clue = string.IsNullOrWhiteSpace(anchorEvidenceTitle) ? "koperta bez stempla" : anchorEvidenceTitle.Trim();
            int seed = StableHash(key + "|" + palette.Id);

            string[] openers =
            {
                "Pod drzwiami leży mokra odbitka z godziny 02:17. Widać na niej " + witness + " i przedmiot: " + clue + ".",
                "Ktoś zostawił kasetę micro z krótkim nagraniem ze strefy „" + palette.District + "”. Słychać nazwisko: " + witness + ".",
                "Do dziennika nocnej zmiany wpięto telegram z jutrzejszą datą. W dopisku figuruje " + clue + "."
            };
            string[] followUps =
            {
                "Po pierwszej decyzji na biurku dzwoni wewnętrzny telefon — trzy krótkie sygnały i cisza.",
                "Na szybie okna ktoś nakleił wycinek z gazety „" + palette.NewspaperName + "”.",
                "Pod lampą pojawia się drugi ślad — odwrotna strona zdjęcia zaczyna się rozmywać."
            };

            var episode = new LoboDispatchEpisode
            {
                CaseKey = key,
                ThemeId = palette.Id,
                StampCode = palette.StampCode,
                LeadWitnessName = witness,
                AnchorEvidenceTitle = clue,
                Act1 = new LoboDispatchAct
                {
                    ActNumber = 1,
                    Title = "02:17 · Akt I — Przesyłka z jutra",
                    Scene = openers[seed % openers.Length],
                    Choices = new[]
                    {
                        new LoboDispatchChoice
                        {
                            Id = "lamp",
                            Label = "PRZEŚWIETL POD LAMPĄ",
                            Hint = "Odkrywa trop · +12% napięcia",
                            HeatDelta = 12,
                            NervesDelta = 6,
                            ScoreDelta = 15,
                            RevealNextEvidence = true,
                            Stamp = "ODTAJNIONE",
                            Outcome = "W świetle lampy wypływa dopisek łączący " + witness + " z dowodem „" + clue + "”.",
                            PressLine = "Redakcja odnotowała nagłe ujawnienie dodatkowej odbitki."
                        },
                        new LoboDispatchChoice
                        {
                            Id = "seal",
                            Label = "SCHOWAJ DO KOPERTY",
                            Hint = "−10% napięcia · chłodna analiza",
                            HeatDelta = -10,
                            NervesDelta = -5,
                            SuspicionDelta = -4,
                            ScoreDelta = 8,
                            Stamp = "UTAJNIONE",
                            Outcome = "Zachowujesz spokój i chowasz ślad przed przeciekiem. W pokoju robi się ciszej.",
                            PressLine = "Śledczy zataił nocną przesyłkę, unikając paniki."
                        }
                    }
                },
                Act2 = new LoboDispatchAct
                {
                    ActNumber = 2,
                    Title = "02:34 · Akt II — Drugi głos",
                    Scene = followUps[(seed / 3) % followUps.Length],
                    Choices = new[]
                    {
                        new LoboDispatchChoice
                        {
                            Id = "press",
                            Label = "PRZEKAŻ INFORMACJĘ PRASIE",
                            Hint = "+25 pkt · +10% podejrzeń",
                            HeatDelta = 8,
                            SuspicionDelta = 10,
                            ScoreDelta = 25,
                            Stamp = "PRZECIEK",
                            Outcome = "Wydanie poranne „" + palette.NewspaperName + "” rusza do druku — świadek traci grunt pod nogami.",
                            PressLine = "Redakcja opublikowała nocny trop — świadkowie zaczęli zeznawać."
                        },
                        new LoboDispatchChoice
                        {
                            Id = "lock",
                            Label = "ZAMKNIJ W SEJFIE WYDZIAŁU",
                            Hint = "−8% podejrzeń · bezpieczny finał",
                            HeatDelta = -6,
                            SuspicionDelta = -8,
                            ScoreDelta = 12,
                            Stamp = "ARCHIWUM",
                            Outcome = "Kładziesz teczkę w stalowej szafie. Nikt przy stole nie dowie się, co zniknęło o 02:34.",
                            PressLine = "Kluczowy załącznik z 02:34 trafił do tajnego archiwum."
                        }
                    }
                }
            };
            episode.Act3 = GetBranchingDispatchAct(episode, 3, "", "");
            return episode;
        }

        public static LoboDispatchAct GetBranchingDispatchAct(
            LoboDispatchEpisode episode,
            int actNumber,
            string act1ChoiceId,
            string act2ChoiceId)
        {
            if (episode == null) return new LoboDispatchAct();
            if (actNumber <= 1) return episode.Act1;

            var palette = LoboThemePalettes.Get(episode.ThemeId);
            string witness = string.IsNullOrWhiteSpace(episode.LeadWitnessName) ? "nieznajomy świadek" : episode.LeadWitnessName;
            string clue = string.IsNullOrWhiteSpace(episode.AnchorEvidenceTitle) ? "koperta bez stempla" : episode.AnchorEvidenceTitle;

            if (actNumber == 2)
            {
                if (act1ChoiceId == "lamp")
                {
                    return new LoboDispatchAct
                    {
                        ActNumber = 2,
                        Title = "02:34 · Akt II — Odbicie w świetle",
                        Scene = "Prześwietlenie odbitki poruszyło całą dzielnicę „" + palette.District + "”. Na biurku czeka drugi list z ostrzeżeniem dla " + witness + ".",
                        Choices = new[]
                        {
                            new LoboDispatchChoice
                            {
                                Id = "press",
                                Label = "OPUBLIKUJ W PORANNYM WYDANIU",
                                Hint = "+28 pkt · +10% podejrzeń",
                                HeatDelta = 9,
                                SuspicionDelta = 10,
                                ScoreDelta = 28,
                                Stamp = "PRZECIEK",
                                Outcome = "Redakcja „" + palette.NewspaperName + "” drukuje wzmiankę o „" + clue + "”. Ktoś po drugiej stronie miasta zaczyna biec.",
                                PressLine = "Ujawniona odbitka z 02:17 trafiła na czołówkę porannego wydania."
                            },
                            new LoboDispatchChoice
                            {
                                Id = "trace",
                                Label = "ZAPISZ ŚLAD DO AKTA III",
                                Hint = "+15 pkt · −6% napięcia",
                                HeatDelta = -6,
                                SuspicionDelta = -4,
                                ScoreDelta = 15,
                                Stamp = "REJESTR",
                                Outcome = "Porządkujesz kolejność podpisów i przygotowujesz zasadzkę na ostatni sygnał o 02:51.",
                                PressLine = "Śledczy połączył nocne odbitki w spójną sekwencję dowodową."
                            }
                        }
                    };
                }

                if (act1ChoiceId == "seal")
                {
                    return new LoboDispatchAct
                    {
                        ActNumber = 2,
                        Title = "02:34 · Akt II — Cisza w korytarzu",
                        Scene = "Ukryta koperta nie wzbudziła alarmu. Pod drzwiami pojawia się jednak wizytówka związana z „" + clue + "”.",
                        Choices = new[]
                        {
                            new LoboDispatchChoice
                            {
                                Id = "lock",
                                Label = "ZABEZPIECZ W SEJFIE WYDZIAŁU",
                                Hint = "−10% napięcia · −8% podejrzeń",
                                HeatDelta = -10,
                                SuspicionDelta = -8,
                                ScoreDelta = 16,
                                Stamp = "ARCHIWUM",
                                Outcome = "Kładziesz wizytówkę obok oryginału — wróg wciąż nie wie, ile już widzisz.",
                                PressLine = "Teczka z godziny 02:34 pozostała niejawna aż do finału."
                            },
                            new LoboDispatchChoice
                            {
                                Id = "call",
                                Label = "ODDZWON NA NUMER Z KOPERTY",
                                Hint = "Odkrywa trop · +11% napięcia",
                                HeatDelta = 11,
                                NervesDelta = 5,
                                ScoreDelta = 22,
                                RevealNextEvidence = true,
                                Stamp = "NAMIAR",
                                Outcome = "W słuchawce słyszysz szept: „Szukaj między " + witness + " a rejestrem wejść”. Linia urywa się.",
                                PressLine = "Nocne połączenie zwrotne odsłoniło dodatkowy załącznik."
                            }
                        }
                    };
                }

                return episode.Act2;
            }

            // Act 3 — branches dynamically based on Act 1 + Act 2 choices.
            string branchScene;
            if (act1ChoiceId == "lamp" && act2ChoiceId == "press")
                branchScene = "02:51 · Miasto nie śpi. Po przecieku w „" + palette.NewspaperName + "” na portiernię trafia ostatni telegram podpisany pseudonimem związanym z " + witness + ".";
            else if (act1ChoiceId == "seal" && act2ChoiceId == "lock")
                branchScene = "02:51 · W archiwum panuje absolutna cisza. Dopiero teraz zauważasz znak wodny łączący „" + clue + "” ze sprawą sprzed roku.";
            else if (act2ChoiceId == "call")
                branchScene = "02:51 · Namierzone połączenie kończy się dwie przecznice od „" + palette.District + "”. Trzymasz w ręku ostatnią kartę przed świtem.";
            else
                branchScene = "02:51 · Nocna zmiana dobiega końca. Nad biurkiem zostaje wybór: domknąć sprawę twardym dowodem czy zachować ostatni trop w tajemnicy.";

            return new LoboDispatchAct
            {
                ActNumber = 3,
                Title = "02:51 · Akt III — Ostatni podpis",
                Scene = branchScene,
                Choices = new[]
                {
                    new LoboDispatchChoice
                    {
                        Id = "protocol",
                        Label = "DOŁĄCZ DO PROTOKOŁU SĄDOWEGO",
                        Hint = "+35 pkt · oficjalny epilog",
                        HeatDelta = 4,
                        SuspicionDelta = -4,
                        ScoreDelta = 35,
                        Stamp = "PROTOKÓŁ",
                        Outcome = "Pieczętujesz trzeci załącznik numerem sprawy. Ten trop nie zniknie przed rozprawą.",
                        PressLine = "Pełny łańcuch 02:17–02:51 został włączony do oficjalnego protokołu śledztwa."
                    },
                    new LoboDispatchChoice
                    {
                        Id = "whisper",
                        Label = "PRZEKAŻ ODTWORZENIE PROKURATOROWI",
                        Hint = "+24 pkt · −12% napięcia · trop",
                        HeatDelta = -12,
                        NervesDelta = -8,
                        ScoreDelta = 24,
                        RevealNextEvidence = true,
                        Stamp = "POUFNE",
                        Outcome = "W pokoju zapada ulga. Prokuratura potwierdza autentyczność dowodu „" + clue + "” o świcie.",
                        PressLine = "Poufny załącznik z 02:51 przesądził o wiarygodności materiału przed świtem."
                    }
                }
            };
        }

        public static LoboNewspaperEdition BuildNewspaperEdition(
            string themeId,
            string caseTitle,
            bool won,
            bool hardcoreFailed,
            string culpritName,
            string rankTitle,
            string epilogueNarration,
            string dispatchPressLine,
            int score,
            int maxScore)
        {
            var palette = LoboThemePalettes.Get(themeId);
            string safeTitle = string.IsNullOrWhiteSpace(caseTitle) ? "Nocny dyżur" : caseTitle.Trim();
            string safeCulprit = string.IsNullOrWhiteSpace(culpritName) ? "Nieznany sprawca" : culpritName.Trim();
            string safeRank = string.IsNullOrWhiteSpace(rankTitle) ? "Inspektor" : rankTitle.Trim();

            string headline;
            string deck;
            string stamp;
            string badge;
            if (hardcoreFailed)
            {
                headline = "WYDZIAŁ PRZEGRYWA WYŚCIG Z CZASEM: " + safeTitle.ToUpperInvariant();
                deck = "Zbyt wiele błędnych konfrontacji spaliło materiał dowodowy. " + safeCulprit + " pozostaje na wolności.";
                stamp = "SPALONA SPRAWA";
                badge = "WYDANIE NADZWYCZAJNE";
            }
            else if (won)
            {
                headline = "SPRAWA ZAMKNIĘTA: " + safeCulprit.ToUpperInvariant() + " W RĘKACH SĄDU!";
                deck = "Śledztwo „" + safeTitle + "” zakończone pełnym sukcesem. Ranga: " + safeRank + " (" + score + "/" + maxScore + " pkt).";
                stamp = "ZAMKNIĘTE";
                badge = "WYDANIE SPECJALNE";
            }
            else
            {
                headline = "CIEŃ NAD MIASTEM: SPRAWCA „" + safeTitle.ToUpperInvariant() + "” UCIEKŁ";
                deck = "Trop prowadził do: " + safeCulprit + ". Zabrakło spójnego dowodu lub motywu (" + score + "/" + maxScore + " pkt).";
                stamp = "OTWARTE AKTA";
                badge = "DODATEK NOCNY";
            }

            string quote = string.IsNullOrWhiteSpace(epilogueNarration)
                ? "„O świcie lampa w pokoju 4 nadal paliła się nad pustą teczką.”"
                : "„" + epilogueNarration.Trim().Trim('"', '„', '”') + "”";

            string sideBody = string.IsNullOrWhiteSpace(dispatchPressLine)
                ? "W aktach nocnej zmiany o 02:17 nie odnotowano żadnego dodatkowego przecieku."
                : dispatchPressLine.Trim();

            return new LoboNewspaperEdition
            {
                Masthead = palette.NewspaperName,
                IssueLine = palette.District + "  ·  " + palette.StampCode + "  ·  06:00",
                Headline = headline,
                Deck = deck,
                StampLabel = stamp,
                PullQuote = quote,
                SideColumnTitle = "Wątek poboczny 02:17",
                SideColumnBody = sideBody,
                StatusBadge = badge
            };
        }

        private static List<string> ExtractTimes(string input)
        {
            var list = new List<string>();
            if (string.IsNullOrWhiteSpace(input)) return list;
            foreach (Match m in TimePattern.Matches(input))
                if (!list.Contains(m.Value)) list.Add(m.Value);
            return list;
        }

        private static string NormalizeKeyword(string word)
        {
            string value = (word ?? "").Trim().ToLowerInvariant();
            if (value.Length == 0) return value;

            // Common Polish declensions used in alibis and evidence descriptions.
            switch (value)
            {
                case "dworcu":
                case "dworca":
                case "dworcem":
                    return "dworzec";
                case "biletu":
                case "biletem":
                case "bilecie":
                case "bilety":
                    return "bilet";
                case "peronie":
                case "peronu":
                case "peronem":
                case "peronów":
                    return "peron";
            }

            string[] endings = { "owie", "ami", "ach", "iego", "emu", "iem", "om", "ów", "em", "ie", "u", "a", "y", "e", "ą", "ę" };
            foreach (string ending in endings)
            {
                // Keep at least four stem characters to avoid collapsing short words.
                if (value.Length >= ending.Length + 4 && value.EndsWith(ending, StringComparison.Ordinal))
                {
                    value = value.Substring(0, value.Length - ending.Length);
                    break;
                }
            }
            return value;
        }

        private static HashSet<string> ExtractKeywords(string input)
        {
            var words = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrWhiteSpace(input)) return words;
            foreach (Match match in Regex.Matches(input.ToLowerInvariant(), @"[\p{L}]{5,}"))
            {
                string normalized = NormalizeKeyword(match.Value);
                if (normalized.Length >= 4 && !StopWords.Contains(match.Value) && !StopWords.Contains(normalized))
                    words.Add(normalized);
            }
            return words;
        }

        private static int StableHash(string text)
        {
            unchecked
            {
                int hash = 23;
                foreach (char ch in text ?? "")
                    hash = hash * 31 + ch;
                return Math.Abs(hash == int.MinValue ? 17 : hash);
            }
        }
    }
}
