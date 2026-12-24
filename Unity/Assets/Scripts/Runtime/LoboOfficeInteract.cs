using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    public sealed class LoboDeskProp : MonoBehaviour
    {
        public string PropId = "";
        public string TooltipPl = "";
    }

    // Partial extension of LoboUnityShell adding interactive 3D office props, UV lamp mode,
    // Forensic Lab tab, Campaign/Achievements view, and Pass & Play expanded role abilities.
    public sealed partial class LoboUnityShell
    {
        private bool _uvModeEnabled;
        private bool _usedUvLampThisCase;
        private bool _resolvedRunoffThisCase;
        private int _labComparisonsDone;
        private string _labFirstEvidenceId = "";
        private string _labSecondEvidenceId = "";
        private string _labWitnessId = "";
        private LoboLabComparisonResult _labLastResult;
        private string _lastPropHint = "";
        private LoboCampaignState _campaign = LoboCampaignStore.CreateDefault();
        private Light _rimLight;

        private void BuildInteractiveDeskProps(Material wood, Material brass, Material paper, Material steel)
        {
            Transform room = _decor != null ? _decor.transform : null;
            Material darkMetal = MakeMaterial(new Color(0.08f, 0.085f, 0.095f), Color.black);

            // Pocket watch near the dossier (clickable -> Laboratorium / oś czasu)
            var watch = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            watch.name = "LOBO Prop Watch";
            if (room != null) watch.transform.SetParent(room, false);
            watch.transform.position = new Vector3(-0.78f, 0.91f, -0.45f);
            watch.transform.localScale = new Vector3(0.24f, 0.025f, 0.24f);
            watch.GetComponent<Renderer>().sharedMaterial = brass;
            TagProp(watch, "lab", "Zegarek i lupa: otwórz Laboratorium i oś czasu.");

            // Brass magnifier (clickable -> UV lamp toggle)
            var lensRing = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            lensRing.name = "LOBO Prop Magnifier";
            if (room != null) lensRing.transform.SetParent(room, false);
            lensRing.transform.position = new Vector3(0.95f, 0.915f, -0.58f);
            lensRing.transform.localScale = new Vector3(0.30f, 0.02f, 0.30f);
            lensRing.GetComponent<Renderer>().sharedMaterial = brass;
            TagProp(lensRing, "uv", "Lupa UV: przełącz światło ultrafioletowe na biurku.");

            var handle = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            handle.name = "LOBO Prop Magnifier Handle";
            if (room != null) handle.transform.SetParent(room, false);
            handle.transform.position = new Vector3(1.16f, 0.92f, -0.76f);
            handle.transform.rotation = Quaternion.Euler(90f, 42f, 0f);
            handle.transform.localScale = new Vector3(0.055f, 0.16f, 0.055f);
            handle.GetComponent<Renderer>().sharedMaterial = wood;
            Destroy(handle.GetComponent<Collider>());

            // Evidence box (clickable -> Tropy)
            var evBox = GameObject.CreatePrimitive(PrimitiveType.Cube);
            evBox.name = "LOBO Prop EvidenceBox";
            if (room != null) evBox.transform.SetParent(room, false);
            evBox.transform.position = new Vector3(-2.15f, 1.02f, 0.15f);
            evBox.transform.rotation = Quaternion.Euler(0f, 14f, 0f);
            evBox.transform.localScale = new Vector3(0.68f, 0.26f, 0.48f);
            evBox.GetComponent<Renderer>().sharedMaterial = paper;
            TagProp(evBox, "evidence", "Pudełko dowodowe: otwórz zakładkę Tropy.");

            // Rubber stamp (clickable -> Werdykt)
            var stamp = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            stamp.name = "LOBO Prop Stamp";
            if (room != null) stamp.transform.SetParent(room, false);
            stamp.transform.position = new Vector3(1.62f, 1.01f, -0.35f);
            stamp.transform.localScale = new Vector3(0.11f, 0.13f, 0.11f);
            stamp.GetComponent<Renderer>().sharedMaterial = darkMetal;
            TagProp(stamp, "verdict", "Pieczęć wydziału: przejdź do zakładki Werdykt.");

            // Invisible hit collider on corkboard to focus Notatnik / 3D threads.
            var boardHit = GameObject.CreatePrimitive(PrimitiveType.Cube);
            boardHit.name = "LOBO Prop BoardHit";
            if (room != null) boardHit.transform.SetParent(room, false);
            boardHit.transform.position = new Vector3(0f, 3.4f, 2.82f);
            boardHit.transform.localScale = new Vector3(7.4f, 3.3f, 0.08f);
            var hitRenderer = boardHit.GetComponent<Renderer>();
            if (hitRenderer != null) hitRenderer.enabled = false;
            TagProp(boardHit, "board", "Tablica dowodów: otwórz Notatnik i czerwone nici.");

            // Rim/accent light used to deepen silhouettes and tint UV inspection state.
            var rimGo = new GameObject("LOBO Rim Light");
            if (room != null) rimGo.transform.SetParent(room, false);
            rimGo.transform.position = new Vector3(-3.2f, 4.1f, -2.1f);
            _rimLight = rimGo.AddComponent<Light>();
            _rimLight.type = LightType.Point;
            _rimLight.range = 11f;
            _rimLight.intensity = 1.45f;
            _rimLight.color = new Color(0.50f, 0.68f, 0.96f);
        }

        private static void TagProp(GameObject go, string propId, string tooltip)
        {
            if (go == null) return;
            var tag = go.AddComponent<LoboDeskProp>();
            tag.PropId = propId;
            tag.TooltipPl = tooltip;
        }

        private void ResetLab()
        {
            _uvModeEnabled = _usedUvLampThisCase = _resolvedRunoffThisCase = false;
            _labComparisonsDone = 0;
            _labFirstEvidenceId = _labSecondEvidenceId = _labWitnessId = _lastPropHint = "";
            _labLastResult = null;
        }

        private void HandleSceneClick()
        {
            if (_screen != "game" || _busy || _showSecret || _introActive || _office == null || !Input.GetMouseButtonDown(0))
                return;
            Vector3 pos = Input.mousePosition;
            if (pos.x < 0f || pos.y < 0f) return;
            if (_ballotOpen || (!_tour && _framing == 0)) return;
            Vector2 ui = RuntimePanelUtils.ScreenToPanel(_root.panel, new Vector2(pos.x, Screen.height - pos.y));
            if (_mast.worldBound.Contains(ui) || (_tour ? _tourBar : _body).worldBound.Contains(ui)) return;

            Ray ray = _office.ScreenPointToRay(pos);
            if (!Physics.Raycast(ray, out RaycastHit hit, 28f)) return;
            LoboDeskProp prop = hit.collider != null ? hit.collider.GetComponent<LoboDeskProp>() : null;
            if (prop == null) return;

            _lastPropHint = prop.TooltipPl;
            switch (prop.PropId)
            {
                case "uv":
                    ToggleUvMode();
                    break;
                case "lab":
                    _fileTab = 3;
                    _audio?.PlayPin();
                    ShowGame();
                    break;
                case "evidence":
                    _fileTab = 1;
                    _audio?.PlayPaperFlip();
                    ShowGame();
                    break;
                case "board":
                    _fileTab = 4;
                    _audio?.PlayPin();
                    ShowGame();
                    break;
                case "verdict":
                    _fileTab = 5;
                    _audio?.PlayStamp();
                    ShowGame();
                    break;
                case "dispatch":
                    _fileTab = 0;
                    _audio?.PlayAlert();
                    _status = prop.TooltipPl;
                    ShowGame();
                    break;
            }
        }

        private void ToggleUvMode()
        {
            _uvModeEnabled = !_uvModeEnabled;
            if (_uvModeEnabled) _usedUvLampThisCase = true;
            _audio?.PlayPin();
            _status = _uvModeEnabled
                ? "Lampa UV włączona — sprawdź dopiski w zakładkach Tropy oraz Laboratorium."
                : "Lampa UV wyłączona.";
            ApplyThemePalette(_theme);
            SaveCurrentProgress();
            ShowGame();
        }

        private void LoadCampaignState()
        {
            string raw = PlayerPrefs.GetString(LoboCampaignStore.PrefsKey, "");
            if (!string.IsNullOrWhiteSpace(raw))
            {
                try
                {
                    var parsed = JsonUtility.FromJson<LoboCampaignState>(raw);
                    if (LoboCampaignStore.IsValid(parsed))
                    {
                        _campaign = parsed;
                        return;
                    }
                }
                catch (Exception) { }
            }
            _campaign = LoboCampaignStore.CreateDefault();
        }

        private void SaveCampaignState()
        {
            if (_campaign == null) _campaign = LoboCampaignStore.CreateDefault();
            LoboCampaignStore.PrepareForSave(_campaign);
            PlayerPrefs.SetString(LoboCampaignStore.PrefsKey, JsonUtility.ToJson(_campaign));
            PlayerPrefs.Save();
        }

        private void DrawLabPanel(VisualElement parent)
        {
            if (_caseData == null)
            {
                Text(parent, "Brak aktywnej sprawy do analizy w laboratorium.", 13, false, _muted);
                return;
            }

            var headerCard = Surface(parent, "Laboratorium kryminalistyczne");
            AddStamp(headerCard, _uvModeEnabled ? "UV AKTYWNE" : "TRYB DZIENNY", _uvModeEnabled ? "teal" : "amber");
            Text(headerCard, "Porównuj odtajnione dowody ze sobą albo z alibi świadków oraz przeglądaj oś czasu.", 13, false, _muted);
            var uvRow = new VisualElement();
            uvRow.style.flexDirection = FlexDirection.Row;
            uvRow.style.flexWrap = Wrap.Wrap;
            uvRow.style.alignItems = Align.Center;
            headerCard.Add(uvRow);
            Action(uvRow, _uvModeEnabled ? "WYŁĄCZ LAMPĘ UV" : "WŁĄCZ LAMPĘ UV", ToggleUvMode, _uvModeEnabled);
            Text(uvRow, "Wykonane analizy: " + _labComparisonsDone, 12, false, _muted);
            if (!string.IsNullOrWhiteSpace(_lastPropHint))
                Text(headerCard, "Rekwizyt 3D: " + _lastPropHint, 12, false, _amber);

            var unlockedEvidence = (_caseData.evidence ?? new LoboEvidence[0])
                .Where(e => e != null && IsUsableEvidence(e))
                .ToList();
            var suspects = (_caseData.suspects ?? new LoboSuspect[0])
                .Where(s => s != null && !string.IsNullOrEmpty(s.id))
                .ToList();

            if (unlockedEvidence.Count == 0)
            {
                Text(headerCard, "Odtajnij przynajmniej jeden dowód w zakładce Tropy, aby uruchomić analizę laboratoryjną.", 13, false, _muted);
            }
            else
            {
                if (string.IsNullOrEmpty(_labFirstEvidenceId) || !unlockedEvidence.Any(e => e.id == _labFirstEvidenceId))
                    _labFirstEvidenceId = unlockedEvidence[0].id;
                if (string.IsNullOrEmpty(_labSecondEvidenceId) || !unlockedEvidence.Any(e => e.id == _labSecondEvidenceId))
                    _labSecondEvidenceId = unlockedEvidence.Count > 1 ? unlockedEvidence[1].id : unlockedEvidence[0].id;
                if (string.IsNullOrEmpty(_labWitnessId) || !suspects.Any(s => s.id == _labWitnessId))
                    _labWitnessId = suspects.Count > 0 ? suspects[0].id : "";

                var compareCard = Surface(parent, "Zestawienie dowodów i alibi");
                var evLabels = unlockedEvidence.Select(e => e.title).ToList();

                var firstPick = new DropdownField("Dowód A", evLabels, Math.Max(0, unlockedEvidence.FindIndex(e => e.id == _labFirstEvidenceId)));
                firstPick.RegisterValueChangedCallback(evt =>
                {
                    var match = unlockedEvidence.FirstOrDefault(e => e.title == evt.newValue);
                    if (match != null) _labFirstEvidenceId = match.id;
                });
                compareCard.Add(firstPick);

                var secondPick = new DropdownField("Dowód B", evLabels, Math.Max(0, unlockedEvidence.FindIndex(e => e.id == _labSecondEvidenceId)));
                secondPick.RegisterValueChangedCallback(evt =>
                {
                    var match = unlockedEvidence.FirstOrDefault(e => e.title == evt.newValue);
                    if (match != null) _labSecondEvidenceId = match.id;
                });
                compareCard.Add(secondPick);

                if (suspects.Count > 0)
                {
                    var wLabels = suspects.Select(s => s.name).ToList();
                    var witnessPick = new DropdownField("Świadek (alibi)", wLabels, Math.Max(0, suspects.FindIndex(s => s.id == _labWitnessId)));
                    witnessPick.RegisterValueChangedCallback(evt =>
                    {
                        var match = suspects.FirstOrDefault(s => s.name == evt.newValue);
                        if (match != null) _labWitnessId = match.id;
                    });
                    compareCard.Add(witnessPick);
                }

                var btnRow = new VisualElement();
                btnRow.style.flexDirection = FlexDirection.Row;
                btnRow.style.flexWrap = Wrap.Wrap;
                btnRow.style.marginTop = 8f;
                compareCard.Add(btnRow);

                Action(btnRow, "PORÓWNAJ A ↔ B", () =>
                {
                    var a = unlockedEvidence.FirstOrDefault(e => e.id == _labFirstEvidenceId);
                    var b = unlockedEvidence.FirstOrDefault(e => e.id == _labSecondEvidenceId);
                    _labLastResult = LoboLabEngine.CompareEvidence(ToLabItem(a), ToLabItem(b));
                    if (_labLastResult.Valid) _labComparisonsDone++;
                    _audio?.PlayPin();
                    SaveCurrentProgress();
                    ShowGame();
                }, true);
                Action(btnRow, "SPRAWDŹ A ↔ ALIBI", () =>
                {
                    var a = unlockedEvidence.FirstOrDefault(e => e.id == _labFirstEvidenceId);
                    var w = suspects.FirstOrDefault(s => s.id == _labWitnessId);
                    _labLastResult = LoboLabEngine.CompareEvidenceToWitness(ToLabItem(a), ToLabItem(w));
                    if (_labLastResult.Valid) _labComparisonsDone++;
                    _audio?.PlayPin();
                    SaveCurrentProgress();
                    ShowGame();
                });

                if (_labLastResult != null)
                {
                    var resBox = new VisualElement();
                    resBox.AddToClassList("lobo-uv-panel");
                    Text(resBox, _labLastResult.VerdictLabel + " (" + _labLastResult.Confidence + "%)", 13, true, _amber);
                    Text(resBox, _labLastResult.Summary, 13, false, _paper);
                    compareCard.Add(resBox);
                }

                if (_uvModeEnabled)
                {
                    var uvCard = Surface(parent, "Odczyty lampy UV");
                    foreach (var ev in unlockedEvidence)
                    {
                        var uvBox = new VisualElement();
                        uvBox.AddToClassList("lobo-uv-panel");
                        Text(uvBox, ev.title, 13, true, _amber);
                        Text(uvBox, LoboLabEngine.BuildUvNote(ToLabItem(ev)), 12, false, _paper);
                        uvCard.Add(uvBox);
                    }
                }
            }

            // Chronological timeline combining suspect alibis and unlocked evidence timestamps.
            var timelineCard = Surface(parent, "Oś czasu zdarzeń");
            var timeline = LoboLabEngine.BuildTimeline(
                suspects.Select(s => new LoboSuspectSummary
                {
                    Id = s.id,
                    Name = s.name,
                    Role = s.role,
                    Alibi = s.alibi,
                    Testimony = s.testimony
                }),
                unlockedEvidence.Select(e => new LoboEvidenceSummary
                {
                    Id = e.id,
                    Title = e.title,
                    FoundAt = e.foundAt,
                    Description = e.description,
                    Usable = true
                }));

            if (timeline.Count == 0)
            {
                Text(timelineCard, "Brak rozpoznanych godzin (HH:MM) w dotychczas odtajnionych aktach.", 13, false, _muted);
            }
            else
            {
                foreach (var entry in timeline)
                {
                    var line = new VisualElement();
                    line.AddToClassList("lobo-timeline-row");
                    var badge = Text(line, entry.TimeLabel, 13, true, entry.HasCollision ? new Color(0.95f, 0.42f, 0.36f) : _amber);
                    badge.AddToClassList("lobo-timeline-time");

                    var col = new VisualElement();
                    col.style.flexGrow = 1f;
                    col.style.flexShrink = 1f;
                    string tag = entry.SourceKind == "evidence" ? "[DOWÓD] " : "[ALIBI] ";
                    Text(col, tag + entry.SourceLabel + (entry.HasCollision ? "  ·  ZDERZENIE CZASU" : ""), 13, true, _paper);
                    if (!string.IsNullOrWhiteSpace(entry.Excerpt))
                        Text(col, entry.Excerpt, 12, false, _muted);
                    line.Add(col);
                    timelineCard.Add(line);
                }
            }
        }

        private void DrawCampaignPanel(VisualElement parent, bool compact)
        {
            if (_campaign == null) LoadCampaignState();

            var summaryCard = Surface(parent, "Kampania i osiągnięcia");
            Text(summaryCard, "Ranga: " + LoboCampaignStore.GetRankTitle(_campaign), 18, true, _amber);
            Text(summaryCard,
                "Rozwiązane: " + _campaign.totalCasesWon + "/" + _campaign.totalCasesPlayed +
                "  ·  Seria: " + _campaign.winStreak + " (rekord " + _campaign.bestStreak + ")" +
                "  ·  Łącznie: " + _campaign.totalScore + " pkt",
                12, false, _muted);

            var arcList = new VisualElement();
            arcList.style.flexDirection = FlexDirection.Row;
            arcList.style.flexWrap = Wrap.Wrap;
            summaryCard.Add(arcList);
            foreach (var arc in LoboCampaignStore.Arcs)
            {
                bool active = arc.Id == _campaign.activeArcId;
                int progress = LoboCampaignStore.GetArcProgress(_campaign, arc);
                Action(arcList, arc.Title + " (" + progress + "/" + arc.Themes.Length + ")", () =>
                {
                    _campaign.activeArcId = arc.Id;
                    SaveCampaignState();
                    _audio?.PlayPaperFlip();
                    if (_screen == "menu") ShowMenu();
                    else ShowGame();
                }, active);
            }

            var activeArc = LoboCampaignStore.GetActiveArc(_campaign);
            Text(summaryCard, activeArc.Subtitle, 13, true, _paper);
            Text(summaryCard, activeArc.ClosingHook, 12, false, _muted);

            if (compact)
            {
                string nextTheme = LoboCampaignStore.GetNextArcTheme(_campaign);
                var pal = LoboThemePalettes.Get(nextTheme);
                Action(summaryCard, "USTAW KLIMAT NASTĘPNEGO AKTU: " + pal.Label.ToUpperInvariant(), () =>
                {
                    _theme = nextTheme;
                    _customTheme = "";
                    _presetId = "";
                    _audio?.PlayStamp();
                    ApplyThemePalette(_theme);
                    SelectMenuSection(0);
                }, true);
            }

            var achCard = Surface(parent, "Odznaki (" + (_campaign.unlockedAchievements?.Length ?? 0) + "/" + LoboCampaignStore.Achievements.Length + ")");
            var unlocked = new HashSet<string>(_campaign.unlockedAchievements ?? new string[0], StringComparer.Ordinal);
            foreach (var ach in LoboCampaignStore.Achievements)
            {
                bool has = unlocked.Contains(ach.Id);
                var item = new VisualElement();
                item.AddToClassList("lobo-achievement-card");
                if (has) item.AddToClassList("lobo-achievement-card--unlocked");
                Text(item, (has ? "✓ " : "○ ") + ach.Title + " (+" + ach.Points + " pkt)", 13, true, has ? _amber : _paper);
                Text(item, ach.Description, 12, false, _muted);
                achCard.Add(item);
            }
        }

        private void ApplyTableRoleAbility()
        {
            if (_mode != "pass_play" || _seats.Count == 0 || _currentSeatIndex < 0 || _currentSeatIndex >= _seats.Count)
                return;
            var seat = _seats[_currentSeatIndex];
            if (!LoboClientRules.CanUseRoleAbility(seat.AbilityUsed, _hardcoreFailed, true))
            {
                _status = "Zdolność roli została już wykorzystana.";
                ShowGame();
                return;
            }

            seat.AbilityUsed = true;
            var roleInfo = LoboClientRules.GetTableRole(seat.TableRole);
            switch (seat.TableRole)
            {
                case LoboTableRoleKind.Investigator:
                    _actionsRemaining = Math.Min(LoboClientRules.StartingActionBudget, _actionsRemaining + 1);
                    _heat = Math.Max(0, _heat - 8);
                    break;
                case LoboTableRoleKind.Mole:
                    _heat = Math.Min(100, _heat + 10);
                    _suspicion = Math.Min(100, _suspicion + 8);
                    break;
                case LoboTableRoleKind.Archivist:
                    var hidden = (_caseData?.evidence ?? new LoboEvidence[0])
                        .FirstOrDefault(e => e != null && LoboClientRules.CanRevealEvidence(e.id, e.burned, e.unlockRound, _round, _burnedEvidence) && !_revealedEvidence.Contains(e.id));
                    if (hidden != null) _revealedEvidence.Add(hidden.id);
                    break;
                case LoboTableRoleKind.Courier:
                    _timePenaltySeconds = Math.Max(0, _timePenaltySeconds - 15);
                    break;
                case LoboTableRoleKind.Shadow:
                    _heat = Math.Max(0, _heat - 12);
                    _suspicion = Math.Max(0, _suspicion - 6);
                    break;
            }

            _actionNotes.Add("Rola " + roleInfo.Label + " (" + seat.Name + "): " + roleInfo.AbilityTitle + ".");
            _status = seat.Name + " używa zdolności „" + roleInfo.AbilityTitle + "” (" + roleInfo.Label + ").";
            _audio?.PlayStamp();
            ApplyThemePalette(_theme);
            ShowGame();
        }

        private static LoboLabInputItem ToLabItem(LoboEvidence ev)
        {
            if (ev == null) return null;
            return new LoboLabInputItem
            {
                Id = ev.id ?? "",
                Title = ev.title ?? "",
                Category = ev.category ?? "",
                FoundAt = ev.foundAt ?? "",
                Description = ev.description ?? "",
                Kind = "evidence"
            };
        }

        private static LoboLabInputItem ToLabItem(LoboSuspect s)
        {
            if (s == null) return null;
            return new LoboLabInputItem
            {
                Id = s.id ?? "",
                Title = s.name ?? "",
                Alibi = s.alibi ?? "",
                Testimony = s.testimony ?? "",
                Kind = "suspect"
            };
        }
    }
}
