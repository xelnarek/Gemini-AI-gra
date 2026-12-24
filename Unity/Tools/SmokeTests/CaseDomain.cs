using System;
using System.Collections.Generic;

namespace Lobo.Game.Core
{
    public enum InterrogationApproach
    {
        Calm,
        Pressure,
        Bluff
    }

    public sealed class ActionFeedback
    {
        public bool Success { get; private set; }
        public string Message { get; private set; }

        public ActionFeedback(bool success, string message)
        {
            Success = success;
            Message = message ?? string.Empty;
        }
    }

    public sealed class EvidenceRecord
    {
        public string Id { get; private set; }
        public string Title { get; private set; }
        public string Category { get; private set; }
        public string Description { get; private set; }
        public bool Burned { get; set; }

        public EvidenceRecord(string id, string title, string category, string description)
        {
            Id = id;
            Title = title;
            Category = category;
            Description = description;
        }
    }

    public sealed class SuspectRecord
    {
        public string Id { get; private set; }
        public string Name { get; private set; }
        public string Role { get; private set; }
        public int Cooperation { get; set; }
        public int Stress { get; set; }
        public int Suspicion { get; set; }
        public int InterviewCount { get; set; }
        public bool Cornered { get; set; }
        public bool RedHerringCleared { get; set; }
        public string LastStatement { get; set; }

        public SuspectRecord(string id, string name, string role, int cooperation, int suspicion)
        {
            Id = id;
            Name = name;
            Role = role;
            Cooperation = cooperation;
            Suspicion = suspicion;
            Stress = 10;
            LastStatement = "Nie przesłuchano.";
        }
    }

    public sealed class CaseResult
    {
        public bool CorrectCulprit { get; private set; }
        public bool CorrectMethod { get; private set; }
        public bool CorrectMotive { get; private set; }
        public int Score { get; private set; }
        public string Grade { get; private set; }
        public string Ending { get; private set; }

        public CaseResult(bool culprit, bool method, bool motive, int score, string grade, string ending)
        {
            CorrectCulprit = culprit;
            CorrectMethod = method;
            CorrectMotive = motive;
            Score = score;
            Grade = grade;
            Ending = ending;
        }
    }

    /// <summary>
    /// Deterministic game-domain layer. It does not depend on UnityEngine,
    /// so the same rules can be regression-tested outside the Unity Editor.
    /// </summary>
    public sealed class CaseSession
    {
        public const int StartingActions = 10;

        public const string CorrectSuspectId = "adrian";
        public const string CorrectMethod = "karta serwisowa i korytarz techniczny";
        public const string CorrectMotive = "ukrycie podmienionych rozliczeń";

        private readonly HashSet<string> _searchedLocations = new HashSet<string>();
        private readonly List<EvidenceRecord> _evidence = new List<EvidenceRecord>();
        private readonly List<SuspectRecord> _suspects = new List<SuspectRecord>();
        private readonly List<string> _journal = new List<string>();

        public int ActionsRemaining { get; private set; }
        public int Heat { get; private set; }
        public int PublicTrust { get; private set; }
        public int Score { get; private set; }
        public bool TimelineRebuilt { get; private set; }
        public bool ContradictionExposed { get; private set; }
        public bool IsClosed { get { return Result != null; } }
        public CaseResult Result { get; private set; } = null!;

        public IReadOnlyList<EvidenceRecord> Evidence { get { return _evidence.AsReadOnly(); } }
        public IReadOnlyList<SuspectRecord> Suspects { get { return _suspects.AsReadOnly(); } }
        public IReadOnlyList<string> Journal { get { return _journal.AsReadOnly(); } }

        public CaseSession()
        {
            ActionsRemaining = StartingActions;
            Heat = 8;
            PublicTrust = 60;
            Score = 0;

            _suspects.Add(new SuspectRecord("adrian", "Adrian Wolski", "Kierownik serwisu", 68, 20));
            _suspects.Add(new SuspectRecord("lena", "Lena Bąk", "Księgowa", 60, 18));
            _suspects.Add(new SuspectRecord("roman", "Roman Kurek", "Ochrona nocna", 72, 12));

            _journal.Add("22:40. Dyrektor archiwum nie żyje. Zniknął protokół korekt, a monitoring miał kilkanaście minut przerwy.");
            _journal.Add("Masz 10 jednostek czasu. Każda czynność kosztuje czas; błędna konfrontacja może spalić dowód.");
        }

        public SuspectRecord GetSuspect(string id)
        {
            for (int i = 0; i < _suspects.Count; i++)
                if (_suspects[i].Id == id) return _suspects[i];
            return null!;
        }

        public EvidenceRecord GetEvidence(string id)
        {
            for (int i = 0; i < _evidence.Count; i++)
                if (_evidence[i].Id == id) return _evidence[i];
            return null;
        }

        public ActionFeedback SearchLocation(string locationId)
        {
            if (IsClosed) return Fail("Sprawa jest już zamknięta.");
            if (_searchedLocations.Contains(locationId)) return Fail("To miejsce zostało już dokładnie sprawdzone.");

            int cost;
            if (locationId == "archive") cost = 1;
            else if (locationId == "corridor") cost = 2;
            else if (locationId == "parking") cost = 1;
            else return Fail("Nieznane miejsce oględzin.");

            if (!Spend(cost)) return Fail("Brakuje czasu na tę czynność.");
            _searchedLocations.Add(locationId);

            if (locationId == "archive")
            {
                AddEvidence("ledger", "Rejestr korekt", "Finansowy",
                    "Trzy faktury poprawiono po zamknięciu zmiany. Ostatnia korekta została zatwierdzona kontem serwisowym.");
                GetSuspect("lena").Suspicion = Clamp(GetSuspect("lena").Suspicion + 12, 0, 100);
                AddJournal("Archiwum: rejestr korekt wskazuje na manipulację rozliczeniami. Lena miała dostęp do ksiąg, ale to jeszcze nie dowód zabójstwa.");
                return Ok("Zabezpieczono rejestr korekt. Wskazuje na finansowy motyw i możliwy fałszywy trop.");
            }

            if (locationId == "corridor")
            {
                AddEvidence("access_log", "Log karty serwisowej", "Cyfrowy",
                    "Karta serwisowa otworzyła przejście techniczne o 22:17. Adrian twierdzi, że opuścił budynek przed 22:00.");
                AddJournal("Korytarz techniczny: karta serwisowa otworzyła przejście o 22:17. Zeznanie Adriana nie zgadza się z rejestrem.");
                return Ok("Zabezpieczono log wejścia. To konkretna sprzeczność, ale trzeba ją potwierdzić drugim źródłem.");
            }

            AddEvidence("camera", "Klatka z parkingu", "Wizualny",
                "Na rozmytym nagraniu widać odbicie identyfikatora serwisowego w szybie auta. Godzina: 22:19.");
            AddJournal("Parking: nagranie potwierdza obecność identyfikatora serwisowego po deklarowanym wyjściu Adriana.");
            return Ok("Zabezpieczono klatkę z parkingu. Możesz zestawić ją z logiem wejścia.");
        }

        public ActionFeedback RunForensics()
        {
            if (IsClosed) return Fail("Sprawa jest już zamknięta.");
            if (GetEvidence("access_log") == null || GetEvidence("camera") == null)
                return Fail("Laboratorium potrzebuje dwóch niezależnych źródeł: logu wejścia i nagrania z parkingu.");
            if (GetEvidence("fiber_trace") != null) return Fail("Ślad z rękawicy został już przebadany.");
            if (!Spend(2)) return Fail("Brakuje czasu na pełną analizę laboratoryjną.");

            AddEvidence("fiber_trace", "Włókna z rękawicy", "Fizyczny",
                "Mikrowłókna z futerału karty serwisowej pasują do rękawicy Adriana. Wynik jest mocny, ale nie rozstrzyga samodzielnie sprawy.");
            AddJournal("Laboratorium: włókna z futerału karty pasują do rękawicy Adriana. Dowód fizyczny potwierdza cyfrowy ślad.");
            Score += 15;
            return Ok("Laboratorium potwierdziło ślad fizyczny. Masz dwa niezależne źródła łączące Adriana z korytarzem.");
        }

        public ActionFeedback RebuildTimeline()
        {
            if (IsClosed) return Fail("Sprawa jest już zamknięta.");
            if (TimelineRebuilt) return Fail("Oś czasu została już odtworzona.");
            if (GetEvidence("access_log") == null || GetEvidence("camera") == null)
                return Fail("Odtworzenie osi wymaga logu wejścia i nagrania z parkingu.");
            if (!Spend(1)) return Fail("Brakuje czasu na rekonstrukcję osi zdarzeń.");

            TimelineRebuilt = true;
            AddEvidence("timeline_gap", "Luka w osi czasu", "Analiza",
                "22:17 — karta serwisowa otwiera przejście. 22:19 — identyfikator odbija się w szybie auta. Deklarowane wyjście przed 22:00 jest niemożliwe.");
            AddJournal("Rekonstrukcja: dwa niezależne źródła obalają deklarowaną godzinę wyjścia Adriana.");
            Score += 10;
            return Ok("Oś czasu zamyka lukę. Adrian nie mógł opuścić budynku o godzinie, którą podał.");
        }

        public ActionFeedback Interview(string suspectId, InterrogationApproach approach)
        {
            if (IsClosed) return Fail("Sprawa jest już zamknięta.");
            SuspectRecord suspect = GetSuspect(suspectId);
            if (suspect == null) return Fail("Nie znaleziono takiego świadka.");
            if (suspect.InterviewCount >= 2) return Fail("Wyczerpałeś już dwa podejścia do tego świadka.");
            if (!Spend(1)) return Fail("Brakuje czasu na przesłuchanie.");

            suspect.InterviewCount++;
            string message;

            if (approach == InterrogationApproach.Calm)
            {
                suspect.Cooperation = Clamp(suspect.Cooperation + 9, 0, 100);
                suspect.Stress = Clamp(suspect.Stress - 5, 0, 100);
                PublicTrust = Clamp(PublicTrust + 2, 0, 100);
                message = suspect.Id == "adrian"
                    ? "Adrian spokojnie powtarza, że wyszedł przed 22:00. Nie zauważa, że masz już punkt odniesienia do jego wersji."
                    : suspect.Id == "lena"
                        ? "Lena przyznaje, że poprawiała faktury, ale twierdzi, że robiła to na polecenie przełożonego."
                        : "Roman mówi, że podczas przerwy monitoringu usłyszał metaliczny trzask od strony korytarza.";
            }
            else if (approach == InterrogationApproach.Pressure)
            {
                Heat = Clamp(Heat + 16, 0, 100);
                PublicTrust = Clamp(PublicTrust - 4, 0, 100);
                suspect.Cooperation = Clamp(suspect.Cooperation - 15, 0, 100);
                suspect.Stress = Clamp(suspect.Stress + 20, 0, 100);
                suspect.Suspicion = Clamp(suspect.Suspicion + 8, 0, 100);
                message = suspect.Id == "adrian"
                    ? "Adrian podnosi głos i kończy rozmowę. Zyskałeś reakcję, ale wzrosła presja i spadła jego skłonność do współpracy."
                    : suspect.Name + " zamyka się w sobie. Presja dała reakcję, ale utrudni dalsze rozmowy.";
            }
            else
            {
                bool hasEvidence = HasUsableEvidence();
                if (hasEvidence)
                {
                    suspect.Stress = Clamp(suspect.Stress + 8, 0, 100);
                    suspect.Suspicion = Clamp(suspect.Suspicion + 10, 0, 100);
                    if (suspect.Id == "adrian" && GetEvidence("access_log") != null)
                    {
                        suspect.Cornered = true;
                        message = "Blef trafia w czuły punkt. Adrian pyta, skąd znasz godzinę otwarcia przejścia.";
                    }
                    else
                    {
                        suspect.Cooperation = Clamp(suspect.Cooperation - 7, 0, 100);
                        message = suspect.Name + " sprawdza, czy blefujesz. Nie zdradza niczego rozstrzygającego.";
                    }
                }
                else
                {
                    Heat = Clamp(Heat + 8, 0, 100);
                    PublicTrust = Clamp(PublicTrust - 3, 0, 100);
                    suspect.Cooperation = Clamp(suspect.Cooperation - 12, 0, 100);
                    message = "Blef bez pokrycia. Świadek zauważył, że nie masz dowodu. Presja wróciła do ciebie.";
                }
            }

            suspect.LastStatement = message;
            AddJournal("Przesłuchanie — " + suspect.Name + ": " + message);
            return Ok(message);
        }

        public ActionFeedback Confront(string suspectId, string evidenceId)
        {
            if (IsClosed) return Fail("Sprawa jest już zamknięta.");
            SuspectRecord suspect = GetSuspect(suspectId);
            EvidenceRecord evidence = GetEvidence(evidenceId);
            if (suspect == null || evidence == null) return Fail("Wybierz istniejącego świadka i zabezpieczony dowód.");
            if (evidence.Burned) return Fail("Ten dowód został już skompromitowany.");
            if (!Spend(1)) return Fail("Brakuje czasu na konfrontację.");

            if (suspect.Id == "adrian" && (evidence.Id == "access_log" || evidence.Id == "fiber_trace"))
            {
                ContradictionExposed = true;
                suspect.Cornered = true;
                suspect.Cooperation = Clamp(suspect.Cooperation + 5, 0, 100);
                Heat = Clamp(Heat - 5, 0, 100);
                Score += 25;
                AddEvidence("override_note", "Raport nadpisania logów", "Cyfrowy",
                    "Ktoś użył uprawnień serwisowych, aby zatrzeć fragment zapisu. Ślad prowadzi do konta Adriana.");
                AddJournal("Konfrontacja: Adrian nie potrafi wyjaśnić logu karty. Pojawia się raport nadpisania monitoringu.");
                return Ok("Sprzeczność potwierdzona. Adrian nie wyjaśnia logu; system ujawnia próbę nadpisania monitoringu.");
            }

            if (suspect.Id == "lena" && evidence.Id == "ledger")
            {
                suspect.RedHerringCleared = true;
                suspect.Suspicion = Clamp(suspect.Suspicion - 25, 0, 100);
                suspect.Cooperation = Clamp(suspect.Cooperation + 15, 0, 100);
                Score += 8;
                AddEvidence("lena_memo", "Notatka księgowej", "Dokument",
                    "Lena ukrywała zaległe korekty, aby osłonić pracownika przed zwolnieniem. To naganne, lecz nie łączy jej z wejściem do archiwum.");
                AddJournal("Fałszywy trop: Lena przyznaje się do korekt. Motyw był realny, ale nie pasuje do logów wejścia.");
                return Ok("Fałszywy trop oczyszczony. Lena ukrywała korekty, lecz nie pasuje do śladów z korytarza.");
            }

            evidence.Burned = true;
            Heat = Clamp(Heat + 12, 0, 100);
            PublicTrust = Clamp(PublicTrust - 8, 0, 100);
            suspect.Cooperation = Clamp(suspect.Cooperation - 18, 0, 100);
            suspect.Stress = Clamp(suspect.Stress + 18, 0, 100);
            Score = Math.Max(0, Score - 10);
            AddJournal("Nieudana konfrontacja: " + evidence.Title + " nie potwierdził wersji dotyczącej " + suspect.Name + ". Dowód został skompromitowany.");
            return Ok("Chybiona konfrontacja. Dowód został spalony, świadek się usztywnił, a presja wzrosła.");
        }

        public ActionFeedback SubmitVerdict(string suspectId, string method, string motive)
        {
            if (IsClosed) return Fail("Werdykt został już złożony.");
            bool correctCulprit = suspectId == CorrectSuspectId;
            bool correctMethod = method == CorrectMethod;
            bool correctMotive = motive == CorrectMotive;

            int usableEvidence = 0;
            for (int i = 0; i < _evidence.Count; i++)
                if (!_evidence[i].Burned) usableEvidence++;

            int finalScore;
            if (correctCulprit)
            {
                finalScore = 45;
                if (correctMethod) finalScore += 15;
                if (correctMotive) finalScore += 15;
                finalScore += Math.Min(15, usableEvidence * 3);
                if (TimelineRebuilt) finalScore += 5;
                if (ContradictionExposed) finalScore += 5;
            }
            else
            {
                finalScore = Math.Min(25, usableEvidence * 4);
                if (GetSuspect(suspectId) != null) GetSuspect(suspectId).Suspicion = Clamp(GetSuspect(suspectId).Suspicion + 25, 0, 100);
            }

            if (Heat >= 65) finalScore -= 8;
            if (PublicTrust < 35) finalScore -= 5;
            finalScore = Clamp(finalScore, 0, 100);
            Score += finalScore;

            bool fullCase = correctCulprit && correctMethod && correctMotive && usableEvidence >= 3;
            string grade = fullCase ? "RAPORT WZOROWY" :
                correctCulprit ? "SPRAWCA WSKAZANY — DOWODY NIEPEŁNE" : "BŁĘDNY WERDYKT";

            string ending;
            if (fullCase && Heat < 65)
                ending = "Adrian zostaje zatrzymany. Log, ślad fizyczny i oś czasu tworzą spójny łańcuch dowodowy. Sprawa trafia do prokuratury bez luk.";
            else if (correctCulprit)
                ending = "Wskazałeś właściwego sprawcę, ale raport ma słabe punkty. Obrona może podważyć część ustaleń.";
            else
                ending = "Oskarżenie nie wytrzymuje konfrontacji z faktami. Prawdziwy sprawca pozostaje poza zasięgiem, a reputacja zespołu spada.";

            Result = new CaseResult(correctCulprit, correctMethod, correctMotive, finalScore, grade, ending);
            AddJournal("WERDYKT: " + grade + ". Wynik: " + finalScore + "/100.");
            return Ok(grade + " · " + finalScore + "/100");
        }

        private bool Spend(int amount)
        {
            if (amount < 1 || ActionsRemaining < amount) return false;
            ActionsRemaining -= amount;
            return true;
        }

        private bool HasUsableEvidence()
        {
            for (int i = 0; i < _evidence.Count; i++)
                if (!_evidence[i].Burned) return true;
            return false;
        }

        private void AddEvidence(string id, string title, string category, string description)
        {
            if (GetEvidence(id) != null) return;
            _evidence.Add(new EvidenceRecord(id, title, category, description));
        }

        private void AddJournal(string line)
        {
            _journal.Add(line);
        }

        private ActionFeedback Ok(string message) { return new ActionFeedback(true, message); }
        private ActionFeedback Fail(string message) { return new ActionFeedback(false, message); }

        private int Clamp(int value, int min, int max)
        {
            return Math.Max(min, Math.Min(max, value));
        }
    }
}