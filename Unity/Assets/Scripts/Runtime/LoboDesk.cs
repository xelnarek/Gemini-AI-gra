using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    public sealed partial class LoboUnityShell
    {
        private Camera _office;
        private ParticleSystem _dust;
        private GameObject _decor;
        private GameObject _threadRoot;
        private Renderer _rainGlass;
        private Material _rainMaterial;
        private Material _windowGlowMat;
        private Material _threadMat;
        private Material _brassPinMat;
        private Vector2 _rainOffset;

        private int _width, _height, _fileTab, _nerves;
        private int _qualityProfile;
        private int _catalogPage;
        private int _introStep;
        private int _voteTimerPresetSeconds;
        private int _runoffRound;
        private int _sabotageUsed;
        private int _dispatchAct = 1;
        private float _voteDeadline = -1f;
        private float _remotePollAt;

        private bool _ballotOpen, _nightFileHintUsed;
        private bool _introActive;
        private bool _catalogLoaded, _catalogLoading;
        private bool _sfxEnabled = true, _ambientEnabled = true;
        private bool _cloudArchiveOpen, _cloudArchiveLoading;
        private bool _remotePanelOpen, _remoteBusy;

        private string _notebook = "", _dispatch = "", _nightFileChoice = "", _nightFileResolution = "";
        private string _presetId = "", _catalogError = "";
        private string _dispatchAct1Choice = "", _dispatchAct2Choice = "", _dispatchAct3Choice = "", _dispatchPressLine = "", _dispatchSummary = "";
        private string _sabotageHint = "";
        private string _savedSummary = "";
        private string _cloudArchiveError = "";
        private string _remoteRoomCodeInput = "", _remoteNickInput = "Śledczy", _remoteStatus = "", _remoteVoteTarget = "";

        private LoboThemePalette _activePalette;
        private LoboAudioEngine _audio;
        private LoboSaveState _savedStateCache;
        private LoboDispatchEpisode _dispatchEpisode;
        private LoboBoardAnalysisReport _boardAnalysis = new LoboBoardAnalysisReport();
        private LoboArchiveResponse _cloudArchiveData;
        private LoboFirebaseIdentity _cloudIdentity;
        private LoboFirebaseIdentity _remoteIdentity;
        private LoboRemoteRoomSnapshot _remoteRoom;

        private VisualElement _vignette;
        private Label _themeTagLabel;

        private readonly List<string> _links = new List<string>();
        private readonly List<string> _runoffCandidates = new List<string>();
        private readonly List<LoboCatalogEntry> _catalogEntries = new List<LoboCatalogEntry>();
        private readonly List<LoboBoardThread> _boardThreads = new List<LoboBoardThread>();
        private readonly Dictionary<string, LoboWitnessState> _witnessStates = new Dictionary<string, LoboWitnessState>();
        private readonly Dictionary<string, Texture2D> _portraitCache = new Dictionary<string, Texture2D>();

        #if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")]
        private static extern float LoboWebRenderScale();
        [DllImport("__Internal")] private static extern int LoboWebResolutionMode();
        [DllImport("__Internal")] private static extern int LoboSaveWebResolutionMode(int mode);
        [DllImport("__Internal")] private static extern void LoboRestartWebPlayer();
        [DllImport("__Internal")] private static extern int LoboOpenRoomInvite(string code);
        #endif

        private void ScalePanel()
        {
            _width = Screen.width;
            _height = Screen.height;
            float resolutionScale = 1f;
            #if UNITY_WEBGL && !UNITY_EDITOR
            resolutionScale = Mathf.Max(.1f, LoboWebRenderScale());
            #endif
            _panelSettings.scale = resolutionScale * LoboClientRules.UiScale(
                Mathf.RoundToInt(_width / resolutionScale), Mathf.RoundToInt(_height / resolutionScale));
        }

        private void UpdateRoom()
        {
            if (_width != Screen.width || _height != Screen.height)
            {
                ScalePanel();
                FrameOffice();
                ApplyGraphics();
            }

            UpdateAudioConfig();
            UpdateVoteClock();
            UpdateRemoteRoomPoll();
            HandleSceneClick();

            if (_vignette != null)
            {
                float targetAlpha = LoboClientRules.VignetteAlpha(_heat);
                if (!_motionReduced && _heat >= 60)
                    targetAlpha += Mathf.Sin(Time.unscaledTime * (2.4f + _heat * 0.03f)) * 0.04f;
                _vignette.style.borderTopColor =
                _vignette.style.borderBottomColor =
                _vignette.style.borderLeftColor =
                _vignette.style.borderRightColor = new Color(0.55f, 0.08f, 0.07f, Mathf.Clamp01(targetAlpha * (IsCompactDevice ? .35f : .65f)));
            }

            if (_rainMaterial != null && !_motionReduced)
            {
                float speed = _activePalette != null ? (0.32f + _activePalette.RainIntensity * 0.72f) : 0.6f;
                _rainOffset.y = Mathf.Repeat(_rainOffset.y + Time.unscaledDeltaTime * speed, 1f);
                _rainOffset.x = Mathf.Repeat(_rainOffset.x + Time.unscaledDeltaTime * 0.035f, 1f);
                _rainMaterial.mainTextureOffset = _rainOffset;
            }

            if (_office == null) return;
            float t = _motionReduced ? 0f : Time.unscaledTime;
            OfficeLens();
            CameraComposition(out Vector3 eye, out Vector3 focus);
            eye.x += Mathf.Sin(t * .22f) * .17f;
            eye.y += Mathf.Sin(t * .34f) * .04f;
            float blend = _motionReduced ? 1f : 1f - Mathf.Exp(-Time.unscaledDeltaTime * 4f);
            _office.transform.position = Vector3.Lerp(_office.transform.position, eye, blend);
            _office.transform.rotation = Quaternion.Slerp(_office.transform.rotation,
                Quaternion.LookRotation(focus - _office.transform.position), blend);
        }

        private void CameraComposition(out Vector3 eye, out Vector3 focus)
        {
            if (_tour) { TourCamera(out eye, out focus); return; }
            if (_screen == "menu")
            {
                eye = new Vector3(-2.1f, 3.55f, -5.05f);
                focus = new Vector3(0f, 1.97f, .74f);
            }
            else if (_screen == "game" && _fileTab == 3)
            {
                // Close framing over the desk magnifier & dossiers for the forensic lab.
                eye = new Vector3(0.4f, 2.35f, -5.6f);
                focus = new Vector3(0.05f, 1.05f, 0.2f);
            }
            else if (_screen == "game" && _fileTab == 4)
            {
                // Pull closer to the cork evidence board when reviewing red threads.
                eye = new Vector3(0f, 3.45f, -4.4f);
                focus = new Vector3(0f, 3.35f, 2.8f);
            }
            else if (_screen == "game" && _fileTab == 2)
            {
                // Interrogation framing leans slightly toward the desk lamp.
                eye = new Vector3(1.4f, 2.65f, -6.2f);
                focus = new Vector3(0.35f, 2.15f, 1.2f);
            }
            else if (_screen == "finale")
            {
                eye = new Vector3(0f, 4.1f, -9.2f);
                focus = new Vector3(0f, 2.3f, 1.4f);
            }
            else
            {
                eye = new Vector3(-.72f, 3.47f, -5.45f);
                focus = new Vector3(0f, 2.1f, 0.9f);
            }
        }

        private void ApplyGraphics()
        {
            bool low = _qualityProfile == 1 || (_qualityProfile == 0 && IsCompactDevice);
            bool cinematic = _qualityProfile == 2 && !IsCompactDevice;
            Application.targetFrameRate = low ? 30 : 60;
            QualitySettings.antiAliasing = low ? 0 : (cinematic ? 4 : 2);
            QualitySettings.shadows = low ? ShadowQuality.Disable : (cinematic ? ShadowQuality.All : ShadowQuality.HardOnly);
            if (_keyLight != null)
                _keyLight.shadows = low ? LightShadows.None : (cinematic ? LightShadows.Soft : LightShadows.Hard);
            if (_dust != null)
            {
                var main = _dust.main;
                var emission = _dust.emission;
                main.maxParticles = low ? 24 : (cinematic ? 130 : 72);
                emission.rateOverTime = low ? 2f : (cinematic ? 9f : 5f);
                if (_motionReduced) _dust.Pause();
                else if (!_dust.isPlaying) _dust.Play();
            }
        }

        private void DrawGraphicsSettings(VisualElement parent)
        {
            var labels = new List<string> { "Automatyczny", "Wydajność (mobilny)", "Kinowy (deszcz i cienie)" };
            var dropdown = new DropdownField("Profil grafiki", labels, Mathf.Clamp(_qualityProfile, 0, 2));
            dropdown.RegisterValueChangedCallback(evt =>
            {
                int idx = labels.IndexOf(evt.newValue);
                if (idx >= 0)
                {
                    _qualityProfile = idx;
                    PlayerPrefs.SetInt("lobo.graphics", _qualityProfile);
                    PlayerPrefs.Save();
                    ApplyGraphics();
                }
            });
            parent.Add(dropdown);
            DrawResolutionSettings(parent);
        }

        private void DrawResolutionSettings(VisualElement parent)
        {
            Text(parent,"Aktualny obraz: "+Screen.width+" × "+Screen.height+" px",14,true,_paper);
            #if UNITY_WEBGL && !UNITY_EDITOR
            int current=Mathf.Clamp(LoboWebResolutionMode(),0,2);
            var resolutions=new List<string>{"Auto HD","Wydajność","Ostrość HD+"};
            var quality=new DropdownField("Rozdzielczość WebGL",resolutions,current);
            parent.Add(quality);
            var note=Text(parent,"HD+ zwiększa liczbę renderowanych pikseli; wydajność ogranicza obciążenie GPU.",13,false,_muted);
            var apply=Action(parent,"ZASTOSUJ I PRZEŁADUJ GRĘ",()=>{
                if(quality.index<0||quality.index==current)return;
                if(LoboSaveWebResolutionMode(quality.index)==1)LoboRestartWebPlayer();
                else note.text="Przeglądarka zablokowała zapis ustawień rozdzielczości.";
            },true);
            apply.SetEnabled(false);
            quality.RegisterValueChangedCallback(_=>apply.SetEnabled(quality.index>=0&&quality.index!=current));
            #endif
        }

        private void TextureDesk(Material floor, Material wood, Material board, Material paper)
        {
            try
            {
                floor.mainTexture = LoboTextures.CreateConcrete(128);
                floor.mainTextureScale = new Vector2(4f, 4f);
                wood.mainTexture = Resources.Load<Texture2D>("Art/polyhaven_wood_planks") ?? LoboTextures.CreateWood(128);
                board.mainTexture = LoboTextures.CreateCork(128);
                board.mainTextureScale = new Vector2(2f, 1.5f);
                paper.mainTexture = LoboTextures.CreatePaper(128);
            }
            catch (Exception error)
            {
                Debug.LogWarning("Procedural desk texture fallback: " + error.Message);
            }
        }

        private Material CityMaterial()
        {
            LoboThemePalette p = _activePalette ?? LoboThemePalettes.Get(_theme);
            _windowGlowMat = MakeMaterial(
                new Color(p.WindowGlow.R, p.WindowGlow.G, p.WindowGlow.B),
                new Color(p.WindowGlow.R * 1.4f, p.WindowGlow.G * 1.4f, p.WindowGlow.B * 1.4f));
            return _windowGlowMat;
        }

        private Material ContactPrint(int index)
        {
            LoboThemePalette p = _activePalette ?? LoboThemePalettes.Get(_theme);
            Color accent = new Color(p.Accent.R, p.Accent.G, p.Accent.B);
            Material mat = MakeMaterial(Color.white, Color.black);
            mat.mainTexture = LoboTextures.CreatePortrait("board-" + p.Id + "-" + index, accent, 64);
            return mat;
        }

        private void ApplyThemePalette(string themeId)
        {
            _activePalette = LoboThemePalettes.Get(themeId);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = _activePalette.FogDensity;
            RenderSettings.fogColor = new Color(_activePalette.Fog.R, _activePalette.Fog.G, _activePalette.Fog.B);

            if (_office != null)
                _office.backgroundColor = new Color(_activePalette.Background.R, _activePalette.Background.G, _activePalette.Background.B);
            if (_windowGlowMat != null)
            {
                Color wg = new Color(_activePalette.WindowGlow.R, _activePalette.WindowGlow.G, _activePalette.WindowGlow.B);
                _windowGlowMat.color = wg;
                _windowGlowMat.SetColor("_EmissionColor", wg * 1.45f);
            }
            if (_threadMat != null)
            {
                Color th = new Color(_activePalette.Thread.R, _activePalette.Thread.G, _activePalette.Thread.B);
                _threadMat.color = th;
                _threadMat.SetColor("_EmissionColor", th * 0.45f);
            }
            if (_dust != null)
            {
                var main = _dust.main;
                main.startColor = new Color(_activePalette.Dust.R, _activePalette.Dust.G, _activePalette.Dust.B, 0.48f);
            }
            if (_themeTagLabel != null)
                _themeTagLabel.text = _activePalette.District.ToUpperInvariant() + "  /  " + _activePalette.StampCode;

            UpdateThemeLighting();
            UpdateAudioConfig();
        }

        private void UpdateThemeLighting()
        {
            if (_activePalette == null) _activePalette = LoboThemePalettes.Get(_theme);
            if (_keyLight != null)
            {
                Color keyCol = new Color(_activePalette.KeyLight.R, _activePalette.KeyLight.G, _activePalette.KeyLight.B);
                _keyLight.color = _uvModeEnabled ? Color.Lerp(keyCol, new Color(0.42f, 0.30f, 0.96f), 0.72f) : keyCol;
            }
            if (_rimLight != null)
            {
                _rimLight.color = _uvModeEnabled ? new Color(0.58f, 0.36f, 1f) : new Color(0.50f, 0.68f, 0.96f);
                _rimLight.intensity = _uvModeEnabled ? 2.6f : 1.45f;
            }
            if (_lampLight != null)
            {
                Color lampCol = new Color(_activePalette.LampLight.R, _activePalette.LampLight.G, _activePalette.LampLight.B);
                _lampLight.color = _uvModeEnabled ? Color.Lerp(lampCol, new Color(0.62f, 0.44f, 1f), 0.55f) : lampCol;
                float baseIntensity = 2.3f + (_heat / 100f) * 0.35f;
                if (_motionReduced)
                {
                    _lampLight.intensity = baseIntensity;
                }
                else
                {
                    float pulse = Mathf.Sin(Time.unscaledTime * (2.6f + _flickerSeed * 2f)) * 0.08f;
                    float jitter = _heat >= 70 ? Mathf.Sin(Time.unscaledTime * 17f) * 0.06f : 0f;
                    _lampLight.intensity = baseIntensity + pulse + jitter;
                }
            }
        }

        private void UpdateAudioConfig()
        {
            if (_audio == null) return;
            float rain = _activePalette != null ? _activePalette.RainIntensity : 0.7f;
            _audio.Configure(_sfxEnabled, _ambientEnabled, _settings.sfxVolume, _ambientVolume, rain, _heat);
        }

        private void DressRoom(Camera camera, Material brass, Material paper, Material wood)
        {
            _office = camera;
            _brassPinMat = brass;
            _threadMat = MakeMaterial(new Color(0.74f, 0.11f, 0.09f), new Color(0.32f, 0.02f, 0.02f));
            camera.backgroundColor = new Color(.014f, .039f, .069f);
            if (!camera.GetComponent<AudioListener>()) camera.gameObject.AddComponent<AudioListener>();
            Material steel = MakeMaterial(new Color(.035f, .055f, .066f), Color.black);
            Material glass = CityMaterial();
            Material light = MakeMaterial(new Color(1f, .75f, .39f), new Color(1f, .52f, .16f));
            CreateBlock("Back wall", new Vector3(0, 3, 3.8f), new Vector3(22, 9, .2f), steel);
            CreateBlock("Night window", new Vector3(5.5f, 3.25f, 3.55f), new Vector3(3.2f, 4.7f, .1f), glass);

            // Transparent rain streak layer intentionally excluded from static batching.
            var rainPane = GameObject.CreatePrimitive(PrimitiveType.Quad);
            rainPane.name = "Rain window overlay";
            rainPane.transform.position = new Vector3(5.5f, 3.25f, 3.47f);
            rainPane.transform.localScale = new Vector3(3.22f, 4.72f, 1f);
            _rainMaterial = new Material(Shader.Find("Standard"));
            _rainMaterial.SetFloat("_Mode", 2f);
            _rainMaterial.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
            _rainMaterial.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
            _rainMaterial.SetInt("_ZWrite", 0);
            _rainMaterial.DisableKeyword("_ALPHATEST_ON");
            _rainMaterial.EnableKeyword("_ALPHABLEND_ON");
            _rainMaterial.DisableKeyword("_ALPHAPREMULTIPLY_ON");
            _rainMaterial.renderQueue = 3000;
            _rainMaterial.mainTexture = LoboTextures.CreateRainStreaks(128, 256);
            _rainMaterial.color = new Color(0.82f, 0.92f, 1f, 0.42f);
            _rainGlass = rainPane.GetComponent<Renderer>();
            _rainGlass.sharedMaterial = _rainMaterial;
            Destroy(rainPane.GetComponent<Collider>());

            for (int i = 0; i < 15; i++)
                CreateBlock("Venetian blind", new Vector3(5.5f, 1.15f + i * .29f, 3.4f), new Vector3(3.26f, .125f, .14f), steel)
                    .transform.localRotation = Quaternion.Euler(16, 0, 0);
            for (int i = 0; i < 2; i++)
            {
                CreateBlock("Frame", new Vector3(0, 1.69f + 3.42f * i, 2.77f), new Vector3(7.7f, .09f, .15f), brass);
                CreateBlock("Frame", new Vector3(-3.8f + i * 7.6f, 3.4f, 2.77f), new Vector3(.1f, 3.5f, .15f), wood);
                CreateBlock("Leg", new Vector3(-3.8f + i * 7.6f, .37f, -1.15f), new Vector3(.19f, .74f, .19f), wood);
            }
            for (int i = 0; i < 3; i++)
            {
                float x = -5.25f - i * .52f;
                CreateBlock("Archive cabinet", new Vector3(x, 1.18f, 2.7f), new Vector3(.46f, 2.3f, .62f), steel);
                for (int drawer = 0; drawer < 4; drawer++)
                {
                    float y = .36f + drawer * .55f;
                    CreateBlock("Archive drawer", new Vector3(x, y, 2.36f), new Vector3(.43f, .48f, .045f), wood);
                    CreateBlock("Drawer label", new Vector3(x, y + .09f, 2.325f), new Vector3(.18f, .06f, .012f), paper);
                    CreateBlock("Drawer handle", new Vector3(x, y - .07f, 2.29f), new Vector3(.17f, .035f, .055f), brass);
                }
            }
            CreateBlock("Lamp base", new Vector3(3.6f, .98f, -.4f), new Vector3(.55f, .13f, .52f), brass);
            CreateBlock("Lamp stem", new Vector3(3.6f, 1.91f, -.4f), new Vector3(.048f, 1.84f, .048f), brass);
            CreateBlock("Hinge", new Vector3(3.4f, 2.9f, -.4f), new Vector3(.46f, .074f, .075f), brass);
            CreateBlock("Light", new Vector3(3.2f, 2.77f, -.4f), new Vector3(.48f, .05f, .48f), light);
            for (int i = 0; i < 8; i++)
                CreateBlock("Case stack", new Vector3(2.35f, .94f + i * .064f, -.64f), new Vector3(.89f, .059f, .62f), i % 2 == 0 ? wood : paper)
                    .transform.rotation = Quaternion.Euler(0, i * 3 - 8, 0);
        }

        private void DrawMeter(VisualElement parent, string label, int value, Color color)
        {
            Meter(parent, label, value, color);
        }

        private void AddStamp(VisualElement parent, string label, string variant = "red")
        {
            var stamp = new Label((label ?? "AKTA").ToUpperInvariant());
            stamp.AddToClassList("lobo-stamp");
            if (variant == "amber") stamp.AddToClassList("lobo-stamp--amber");
            else if (variant == "teal") stamp.AddToClassList("lobo-stamp--teal");
            parent.Add(stamp);
        }

        private Texture2D GetSuspectPortrait(string id, Color accent)
        {
            string key = (id ?? "x") + "_" + ColorUtility.ToHtmlStringRGB(accent);
            if (_portraitCache.TryGetValue(key, out Texture2D cached) && cached != null)
                return cached;
            Texture2D created = LoboTextures.CreatePortrait(id, accent, 72);
            _portraitCache[key] = created;
            return created;
        }

        private void SyncWitnessStatesFromCase()
        {
            _witnessStates.Clear();
            if (_caseData?.suspects == null) return;
            for (int i = 0; i < _caseData.suspects.Length; i++)
            {
                var s = _caseData.suspects[i];
                if (s == null || string.IsNullOrEmpty(s.id)) continue;
                _witnessStates[s.id] = LoboStoryEngine.CreateWitnessState(s.id, i * 5);
            }
        }

        private LoboWitnessState GetWitnessState(string suspectId, int seedOffset = 0)
        {
            if (string.IsNullOrEmpty(suspectId)) return LoboStoryEngine.CreateWitnessState("", seedOffset);
            if (!_witnessStates.TryGetValue(suspectId, out LoboWitnessState state))
            {
                state = LoboStoryEngine.CreateWitnessState(suspectId, seedOffset);
                _witnessStates[suspectId] = state;
            }
            return state;
        }

        private string Briefing()
        {
            switch (_mode)
            {
                case "solo_action": return "Pościg  /  Każdy ruch zamyka inne drogi. Obserwuj nerwy i podejrzenia, zanim wybierzesz dalszą trasę.";
                case "solo_interrogate": return "Pokój 4  /  Porównaj cztery relacje z dowodem. W każdej rundzie wskaż jedno kłamstwo.";
                case "pass_play": return "Kret  /  Podawajcie urządzenie po kolei. Odczytajcie role osobno, użyjcie zegara i dogrywki przy remisie.";
                default: return "Czerwone nici  /  Zbadaj przedmioty, powiąż je ze świadkami i podważ alibi. Do werdyktu potrzebujesz metody i motywu.";
            }
        }

        private string[] Reports(int limit)
        {
            return _actionNotes.Skip(Math.Max(0, _actionNotes.Count - limit)).Select(n => n.SubstringSafe(200)).ToArray();
        }

        private void PinLink()
        {
            var witness = FindSuspect(_selectedSuspectId);
            var clue = _caseData?.evidence?.FirstOrDefault(e => e != null && e.id == _selectedEvidenceId);
            if (witness == null || !IsUsableEvidence(clue)) return;
            string line = witness.name + "   /   " + clue.title + "   /   " + clue.foundAt;
            if (!_links.Contains(line)) _links.Add(line);

            string threadId = witness.id + "|" + clue.id;
            if (!_boardThreads.Any(t => t.Id == threadId))
            {
                _boardThreads.Add(new LoboBoardThread
                {
                    Id = threadId,
                    SuspectId = witness.id,
                    SuspectName = witness.name,
                    EvidenceId = clue.id,
                    EvidenceTitle = clue.title,
                    FoundAt = clue.foundAt,
                    CreatedRound = _round
                });
            }

            _audio?.PlayPin();
            RunBoardAnalysis();
            RebuildDynamicThreads3D();
            if (_boardThreads.Count >= 3 && _campaign != null)
            {
                LoboCampaignStore.UnlockAchievement(_campaign, "thread_master");
                SaveCampaignState();
            }
            SaveCurrentProgress();
            _fileTab = 4;
            ShowGame();
        }

        private void RebuildDynamicThreads3D()
        {
            if (_threadRoot != null) Destroy(_threadRoot);
            if (_boardThreads.Count == 0 && _links.Count == 0) return;

            _threadRoot = new GameObject("LOBO Dynamic 3D Threads");
            Material threadMat = _threadMat ?? MakeMaterial(new Color(0.82f, 0.14f, 0.12f), new Color(0.32f, 0.03f, 0.03f));
            Material highlightMat = MakeMaterial(new Color(1f, 0.65f, 0.18f), new Color(0.6f, 0.25f, 0.04f));
            Material pinMat = _brassPinMat ?? MakeMaterial(new Color(0.65f, 0.45f, 0.18f), Color.black);

            for (int i = 0; i < _boardThreads.Count; i++)
            {
                var thread = _boardThreads[i];
                int sIdx = 0;
                if (_caseData?.suspects != null)
                {
                    for (int s = 0; s < _caseData.suspects.Length; s++)
                        if (_caseData.suspects[s] != null && _caseData.suspects[s].id == thread.SuspectId) { sIdx = s; break; }
                }
                int eIdx = i % 6;
                if (_caseData?.evidence != null)
                {
                    for (int e = 0; e < _caseData.evidence.Length; e++)
                        if (_caseData.evidence[e] != null && _caseData.evidence[e].id == thread.EvidenceId) { eIdx = e; break; }
                }

                Vector3 start = new Vector3(-2.55f + (sIdx % 6) * 1.02f, 3.30f + (sIdx % 2) * 0.18f, 2.66f);
                Vector3 end = new Vector3(-2.45f + (eIdx % 6) * 0.96f, 2.25f + (eIdx % 2) * 0.26f, 2.66f);

                var obj = new GameObject("Dynamic thread " + i);
                obj.transform.SetParent(_threadRoot.transform, true);
                var lr = obj.AddComponent<LineRenderer>();
                lr.useWorldSpace = true;
                lr.positionCount = 2;
                lr.SetPosition(0, start);
                lr.SetPosition(1, end);
                lr.startWidth = thread.Highlighted ? 0.028f : 0.018f;
                lr.endWidth = thread.Highlighted ? 0.022f : 0.014f;
                lr.numCapVertices = 4;
                lr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                lr.receiveShadows = false;
                lr.sharedMaterial = thread.Highlighted ? highlightMat : threadMat;

                for (int p = 0; p < 2; p++)
                {
                    var pin = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    pin.name = "Dynamic pin " + i + "_" + p;
                    pin.transform.SetParent(_threadRoot.transform, true);
                    pin.transform.position = p == 0 ? start : end;
                    pin.transform.localScale = new Vector3(0.085f, 0.085f, 0.06f);
                    pin.GetComponent<Renderer>().sharedMaterial = pinMat;
                    Destroy(pin.GetComponent<Collider>());
                }
            }
        }

        private void RunBoardAnalysis()
        {
            var suspects = (_caseData?.suspects ?? new LoboSuspect[0])
                .Where(s => s != null)
                .Select(s => new LoboSuspectSummary { Id = s.id, Name = s.name, Role = s.role, Alibi = s.alibi, Testimony = s.testimony });
            var evidence = (_caseData?.evidence ?? new LoboEvidence[0])
                .Where(e => e != null)
                .Select(e => new LoboEvidenceSummary { Id = e.id, Title = e.title, FoundAt = e.foundAt, Description = e.description, Usable = IsUsableEvidence(e) });
            _boardAnalysis = LoboStoryEngine.AnalyzeBoard(_boardThreads, suspects, evidence);
        }

        private void DrawNotebook(VisualElement parent)
        {
            RunBoardAnalysis();
            var board = Surface(parent, "Czerwone nici 3D   /   " + _boardThreads.Count);
            AddStamp(board, _boardAnalysis.ReadinessScore >= 70 ? "SPÓJNA TABLICA" : "ANALIZA W TOKU",
                _boardAnalysis.ReadinessScore >= 70 ? "teal" : "amber");
            Meter(board, "SPÓJNOŚĆ DOWODÓW", _boardAnalysis.ReadinessScore, new Color(0.24f, 0.78f, 0.72f));
            Text(board, _boardAnalysis.Recommendation, 13, false, _muted);

            if (_boardAnalysis.Findings != null && _boardAnalysis.Findings.Count > 0)
            {
                var findingsBox = Surface(board, "Wykryte zbieżności i sprzeczności");
                foreach (string finding in _boardAnalysis.Findings)
                    Text(findingsBox, "• " + finding, 13, true, _amber);
            }

            if (_boardThreads.Count == 0 && _links.Count == 0)
            {
                Text(board, "Wybierz przedmiot i świadka w zakładce Tropy. Połącz ich w zakładce Świadkowie.");
            }
            foreach (var thread in _boardThreads.ToArray())
            {
                var linkCard = Surface(board);
                string label = thread.SuspectName + "   /   " + thread.EvidenceTitle + "   /   " + thread.FoundAt;
                Text(linkCard, (thread.Highlighted ? "★ " : "") + label, 15, true, thread.Highlighted ? _amber : _paper);
                Action(linkCard, "ODEPNIJ POWIĄZANIE", () =>
                {
                    _boardThreads.Remove(thread);
                    _links.RemoveAll(l => l.Contains(thread.SuspectName) && l.Contains(thread.EvidenceTitle));
                    _audio?.PlayPaperFlip();
                    RunBoardAnalysis();
                    RebuildDynamicThreads3D();
                    SaveCurrentProgress();
                    ShowGame();
                });
            }

            var note = new TextField("Własna hipoteza") { multiline = true, maxLength = 600, value = _notebook };
            note.style.minHeight = 94;
            note.RegisterValueChangedCallback(evt => { _notebook = evt.newValue; SaveCurrentProgress(); });
            board.Add(note);
            Text(board, "Notatka i nici zapisują się lokalnie na tym urządzeniu.", 12, false, _muted);

            var log = Surface(parent, "Dziennik czynności");
            if (_actionNotes.Count == 0) Text(log, "Nie zarejestrowano jeszcze czynności.", 14, false, _muted);
            if (_actionNotes.Count > 40) Text(log, "Ostatnie 40 z " + _actionNotes.Count + " czynności", 13, false, _muted);
            foreach (string entry in _actionNotes.AsEnumerable().Reverse().Take(40)) Text(log, entry);
        }

        private void EnsureDispatchEpisode()
        {
            if (_dispatchEpisode != null && _dispatchEpisode.CaseKey == (_caseData?.gameId ?? "LOBO-0217"))
                return;
            string witnessName = _caseData?.suspects?.FirstOrDefault(s => s != null)?.name ?? "";
            string clueTitle = _caseData?.evidence?.FirstOrDefault(e => e != null)?.title ?? "";
            _dispatchEpisode = LoboStoryEngine.BuildDispatchEpisode(_caseData?.gameId ?? "LOBO-0217", _theme, witnessName, clueTitle);
        }

        private void DrawDispatch(VisualElement parent)
        {
            EnsureDispatchEpisode();
            var card = Surface(parent, _dispatchEpisode.StampCode + "   /   Wątek 02:17");
            if (_hardcoreFailed)
            {
                Text(card, "Sprawa zakończona. Otwórz werdykt.");
                return;
            }

            if (_dispatchAct >= 4)
            {
                AddStamp(card, "ARCHIWUM 02:17–02:51", "amber");
                Text(card, string.IsNullOrEmpty(_dispatchSummary) ? _dispatch : _dispatchSummary, 14, false, _paper);
                if (!string.IsNullOrEmpty(_dispatchPressLine))
                    Text(card, "DOPISEK DO PRASY: " + _dispatchPressLine, 12, true, _amber);
                return;
            }

            LoboDispatchAct act = LoboStoryEngine.GetBranchingDispatchAct(_dispatchEpisode, _dispatchAct, _dispatchAct1Choice, _dispatchAct2Choice);
            AddStamp(card, "AKT " + act.ActNumber + " / 3", _dispatchAct == 1 ? "amber" : (_dispatchAct == 2 ? "teal" : "red"));
            Text(card, act.Title, 16, true, _amber);
            Text(card, act.Scene, 14, false, _paper);

            foreach (var choice in act.Choices)
            {
                var current = choice;
                var btn = Action(card, current.Label + "   /   " + current.Hint + (_dispatchAct == 1 ? " (1 akcja)" : " (bezpłatnie)"), () =>
                {
                    if (_dispatchAct == 1 && !SpendInvestigationAction("02:17 Akt I — " + current.Label))
                    {
                        ShowGame();
                        return;
                    }
                    if (current.RevealNextEvidence)
                    {
                        var clue = _caseData.evidence?.FirstOrDefault(e => e != null && !_revealedEvidence.Contains(e.id)
                            && LoboClientRules.CanRevealEvidence(e.id, e.burned, e.unlockRound, _round, _burnedEvidence));
                        if (clue != null)
                        {
                            _selectedEvidenceId = clue.id;
                            _revealedEvidence.Add(clue.id);
                        }
                    }
                    _heat = Mathf.Clamp(_heat + current.HeatDelta, 0, 100);
                    _nerves = Mathf.Clamp(_nerves + current.NervesDelta, 0, 100);
                    _suspicion = Mathf.Clamp(_suspicion + current.SuspicionDelta, 0, 100);
                    _score = Mathf.Clamp(_score + current.ScoreDelta, 0, 1000);
                    _dispatchPressLine = current.PressLine;
                    _dispatchSummary = string.IsNullOrEmpty(_dispatchSummary)
                        ? current.Outcome
                        : _dispatchSummary + " " + current.Outcome;
                    _dispatch = _dispatchSummary;
                    if (_dispatchAct == 1) _dispatchAct1Choice = current.Id;
                    else if (_dispatchAct == 2) _dispatchAct2Choice = current.Id;
                    else
                    {
                        _dispatchAct3Choice = current.Id;
                        if (_campaign != null)
                        {
                            LoboCampaignStore.UnlockAchievement(_campaign, "dispatch_archivist");
                            SaveCampaignState();
                        }
                    }
                    _dispatchAct++;
                    _actionNotes.Add("02:17 — " + current.Stamp + ": " + current.Outcome);
                    _audio?.PlayStamp();
                    SaveCurrentProgress();
                    ShowGame();
                }, _dispatchAct >= 2);
                if (_dispatchAct == 1) btn.SetEnabled(_actionsRemaining > 0);
            }
        }

        private void DrawNightFile(VisualElement parent)
        {
            string title, scene, question, answer, firstDecoy, secondDecoy, clue, ending;
            switch (_mode)
            {
                case "solo_action":
                    title = "Ostatni kurs";
                    scene = "O 02:17 kurier wsiada do windy. Za cztery minuty zamknie bramę. Schody zajmą pięć minut. Tunel to dwie minuty biegu i minuta na kratę. Na windę czekasz cztery minuty.";
                    question = "Którędy zdążysz przed zamknięciem?";
                    answer = "Tunelem"; firstDecoy = "Schodami"; secondDecoy = "Windą";
                    clue = "Musisz dotrzeć przed 02:21.";
                    ending = "Za kratą leży otwarta torba. Kurier zabrał tylko jedną klatkę filmu.";
                    break;
                case "solo_interrogate":
                    title = "Głuchy telefon";
                    scene = "Recepcjonista rozmawiał z portierem od 02:14 do 02:19. Jedyna linia w hotelu była wtedy zajęta. Dzwonienie z zewnątrz nie było możliwe.";
                    question = "Które zeznanie przeczy zapisowi centrali?";
                    answer = "„Dodzwoniłem się z dworca o 02:17”.";
                    firstDecoy = "„O 02:15 słyszałam rozmowę”."; secondDecoy = "„O 02:20 nikt nie odebrał”.";
                    clue = "Zwróć uwagę na kierunek i czas połączenia.";
                    ending = "Rozmówca przyznaje, że znał numer z gazety. Ktoś opłacił mu fałszywe alibi.";
                    break;
                case "pass_play":
                    title = "Ręka w rękawiczce";
                    scene = "Przekażcie telefon po przeczytaniu jednego zdania na osobę. Koperta była u Izy przed Olkiem. Nina dostała ją po Olku. Tylko druga osoba dotykała jej bez rękawiczek.";
                    question = "Czyich odcisków szukacie?";
                    answer = "Olka"; firstDecoy = "Izy"; secondDecoy = "Niny";
                    clue = "Zrekonstruujcie kolejność przekazania.";
                    ending = "Drugi komplet odcisków należy do osoby, której dziś nie ma przy stole.";
                    break;
                default:
                    title = "Drugi negatyw";
                    scene = "Na zdjęciu peronu zegar wskazuje 02:17. W szybie kiosku widać tarczę tego samego zegara. Technik twierdzi, że fotografia jest montażem.";
                    question = "Co powinna pokazać lustrzana tarcza na prawdziwym zdjęciu?";
                    answer = "09:43"; firstDecoy = "10:17"; secondDecoy = "02:43";
                    clue = "Odbij wskazówki względem osi od dwunastki do szóstej.";
                    ending = "Odbicie się zgadza. W powiększeniu dostrzegasz za szybą zaginionego fotografa.";
                    break;
            }
            var card = Surface(parent, "02:17   /   Wątek poboczny");
            Text(card, title, 17, true, _paper);
            Text(card, scene, 13, false, _muted);
            Text(card, question, 14, true, _amber);
            if (string.IsNullOrEmpty(_nightFileChoice))
            {
                if (_nightFileHintUsed) Text(card, clue, 12, false, _muted);
                var options = new[] { answer, firstDecoy, secondDecoy };
                int offset = 0;
                foreach (char ch in (_caseData.gameId ?? "")) offset = (offset * 31 + ch) % 3;
                for (int i = 0; i < options.Length; i++)
                {
                    string option = options[(i + offset) % options.Length];
                    Action(card, option, () =>
                    {
                        _nightFileChoice = option;
                        _actionNotes.Add("Wątek poboczny — " + title + ": " + (option == answer ? "trafny trop" : "fałszywy trop") + " (" + option + ").");
                        _audio?.PlayStamp();
                        ShowGame();
                    });
                }
                if (!_nightFileHintUsed)
                    Action(card, "POPROŚ O WSKAZÓWKĘ", () => { _nightFileHintUsed = true; ShowGame(); });
            }
            else
            {
                bool solved = _nightFileChoice == answer;
                Text(card, solved ? "TRAFNY TROP  /  " + _nightFileChoice : "FAŁSZYWY TROP  /  " + _nightFileChoice, 14, true, solved ? _amber : new Color(.92f, .42f, .34f));
                Text(card, solved ? ending : "Kurier zdążył wyjechać. W aktach zostaje tylko niewyraźny odcisk. Rozwiązanie: " + answer + ". " + clue, 13, false, _paper);
                if (solved && string.IsNullOrEmpty(_nightFileResolution))
                {
                    Action(card, "PRZEKAŻ PRASIE", () => { _nightFileResolution = "Gazeta drukuje trop. Do redakcji zgłasza się kolejny świadek, ale fotograf znika z miasta."; _actionNotes.Add("Wątek poboczny: trop przekazano prasie."); ShowGame(); }, true);
                    Action(card, "UTAJNIJ", () => { _nightFileResolution = "Zostawiasz teczkę w sejfie. Nad ranem pod drzwiami ktoś kładzie kolejną odbitkę. Jesteś na niej."; _actionNotes.Add("Wątek poboczny: trop utajniono."); ShowGame(); });
                }
                if (!string.IsNullOrEmpty(_nightFileResolution)) Text(card, _nightFileResolution, 13, true, _amber);
            }
            Text(card, "Osobna zagadka na tym urządzeniu. Nie zmienia wyniku sprawy ani biegu zegara.", 10, false, _muted);
        }

        private void DrawIntroSequence(VisualElement body)
        {
            var card = Surface(body);
            card.AddToClassList("lobo-intro-card");
            LoboThemePalette p = _activePalette ?? LoboThemePalettes.Get(_theme);
            AddStamp(card, "AKT " + (_introStep + 1) + " / 3  ·  " + p.StampCode, "amber");

            if (_introStep == 0)
            {
                Text(card, p.District.ToUpperInvariant(), 12, true, _muted);
                Text(card, _caseData.title, 30, true, _paper);
                Text(card, p.Tagline, 15, false, _muted);
            }
            else if (_introStep == 1)
            {
                Text(card, "ZAPIS POCZĄTKOWY", 12, true, _amber);
                Text(card, _caseData.spark, 20, true, _paper);
                Text(card, _caseData.narration, 15, false, _muted);
            }
            else
            {
                Text(card, "MATERIAŁ WSTĘPNY", 12, true, _amber);
                Text(card, "Budżet śledztwa: " + LoboClientRules.StartingActionBudget + " czynności  ·  Podejrzani: " + (_caseData.suspects?.Length ?? 0) + "  ·  Dowody: " + (_caseData.evidence?.Length ?? 0), 18, true, _paper);
                Text(card, Briefing(), 15, false, _muted);
            }

            var row = new VisualElement();
            row.style.flexDirection = FlexDirection.Row;
            row.style.flexWrap = Wrap.Wrap;
            row.style.marginTop = 12f;
            card.Add(row);

            Action(row, _introStep < 2 ? "DALEJ  →" : "OTWÓRZ AKTA SPRAWY", () =>
            {
                _audio?.PlayPaperFlip();
                if (_introStep < 2) _introStep++;
                else _introActive = false;
                ShowGame();
            }, true);
            Action(row, "POMIŃ WSTĘP", () =>
            {
                _introActive = false;
                ShowGame();
            });
        }

        private void ExecuteSabotage(LoboSabotageKind kind)
        {
            var outcome = LoboClientRules.ApplySabotage(kind, _sabotageUsed, _heat, _timePenaltySeconds, _settings.mechanics.silentSabotage, _hardcoreFailed);
            _sabotageHint = outcome.LogLine;
            if (outcome.Allowed)
            {
                _sabotageUsed = outcome.NextSabotageUsed;
                _heat = outcome.NextHeat;
                _timePenaltySeconds = outcome.NextTimePenaltySeconds;
                _actionNotes.Add(outcome.LogLine);
                _audio?.PlayAlert();
            }
            ShowGame();
        }

        private void UpdateVoteClock()
        {
            if (_screen != "game" || _mode != "pass_play" || !_ballotOpen || _voteDeadline < 0f) return;
            int remaining = Mathf.Max(0, Mathf.CeilToInt(_voteDeadline - Time.realtimeSinceStartup));
            if (Time.realtimeSinceStartup >= _voteDeadline)
            {
                CommitPrivateVote(_currentVoterIndex, "", true);
                return;
            }
            if (_privateVoteTimerLabel != null) {
                _privateVoteTimerLabel.text = "ZEGAR GŁOSU: " + remaining + " s";
                _privateVoteTimerLabel.style.color = remaining <= 5 ? new Color(.98f,.35f,.2f) : _amber;
            }
            if (_privateVoteTimerFill != null)
                _privateVoteTimerFill.style.width = Length.Percent(LoboClientRules.ProgressPercent(remaining,_voteTimerPresetSeconds));
        }

        private void CommitPrivateVote(int expectedIndex, string targetUid, bool timedOut = false)
        {
            if (_screen != "game" || _mode != "pass_play" || !LoboClientRules.CanCommitPrivateVote(expectedIndex,_currentVoterIndex,_seats.Count,_ballotOpen,_busy)) return;
            if (_voteDeadline >= 0f && Time.realtimeSinceStartup >= _voteDeadline) { targetUid = ""; timedOut = true; }
            if (!string.IsNullOrEmpty(targetUid) && (!_seats.Any(s=>s.Identity!=null && s.Identity.Uid==targetUid) || (_runoffCandidates.Count>0 && !_runoffCandidates.Contains(targetUid)))) return;
            _seats[_currentVoterIndex].VoteTarget = targetUid ?? "";
            _currentVoterIndex++;
            _ballotOpen = false;
            _voteDeadline = -1f;
            _showSecret = false;
            _status = timedOut ? "Czas na głos minął. Pusta karta została zapieczętowana." : "Głos zapieczętowany. Przekaż urządzenie następnej osobie.";
            if (timedOut) _audio?.PlayAlert(); else _audio?.PlayStamp();
            ShowGame();
        }

        private void ResolvePassPlayBallot()
        {
            if (_busy || _ballotOpen || _currentVoterIndex < _seats.Count || !LoboClientRules.CanStartPrivateVoting(_seats.Count,_seats.Count(s=>s.IsRevealed))) return;
            var allowed = _runoffCandidates.Count > 0
                ? _runoffCandidates
                : _seats.Where(s => s.Identity != null).Select(s => s.Identity.Uid).ToList();
            var votes = _seats.Select(s => s.VoteTarget ?? "").ToList();
            var res = LoboClientRules.ResolveVotes(votes, allowed, _runoffRound);
            _status = res.Summary;
            if (res.NeedsRunoff)
            {
                _runoffRound++;
                _resolvedRunoffThisCase = true;
                if (_campaign != null)
                {
                    LoboCampaignStore.UnlockAchievement(_campaign, "runoff_judge");
                    SaveCampaignState();
                }
                _runoffCandidates.Clear();
                _runoffCandidates.AddRange(res.Leaders);
                _currentVoterIndex = 0;
                _ballotOpen = false;
                _voteDeadline = -1f;
                foreach (var seat in _seats) seat.VoteTarget = "";
                _audio?.PlayGavel();
                ShowGame();
                return;
            }
            SubmitFinale();
        }

        private void DrawBallot(VisualElement card)
        {
            if (_runoffRound > 0)
                AddStamp(card, "DOGRYWKA " + _runoffRound + " / " + LoboClientRules.MaxRunoffRounds, "amber");
            int rolesRead = _seats.Count(s=>s.IsRevealed);
            if (!LoboClientRules.CanStartPrivateVoting(_seats.Count,rolesRead)) {
                AddProgress(card,"Przeczytane koperty: " + rolesRead + " / " + _seats.Count,rolesRead,_seats.Count,new Color(.61f,.9f,.73f));
                Text(card,"Najpierw wszyscy gracze otwierają swoje role. Dopiero wtedy urna będzie dostępna.",14,false,_paper);
                return;
            }
            AddProgress(card,"Zapieczętowane głosy: " + _currentVoterIndex + " / " + _seats.Count,_currentVoterIndex,_seats.Count,new Color(.61f,.9f,.73f));

            if (!_ballotOpen && !string.IsNullOrEmpty(_sabotageHint))
                Text(card, _sabotageHint, 12, true, new Color(0.95f, 0.48f, 0.36f));

            if (!_ballotOpen && LoboClientRules.CanSabotage(_sabotageUsed, _settings.mechanics.silentSabotage, _hardcoreFailed, _seats.Count > 0))
            {
                var sabRow = new VisualElement();
                sabRow.style.flexDirection = FlexDirection.Row;
                sabRow.style.flexWrap = Wrap.Wrap;
                card.Add(sabRow);
                Action(sabRow, "SABOTAŻ: NAPIĘCIE +16%", () => ExecuteSabotage(LoboSabotageKind.HeatSpike));
                Action(sabRow, "SABOTAŻ: CZAS +20 S", () => ExecuteSabotage(LoboSabotageKind.TimeDrain));
            }

            if (_currentVoterIndex >= _seats.Count)
            {
                Text(card, "Głosowanie zamknięte. Otwórz urnę, aby sprawdzić remis lub policzyć wynik.");
                Action(card, "SPRAWDŹ URNĘ", ResolvePassPlayBallot, true);
                return;
            }

            int voterIndex = _currentVoterIndex;
            Seat voter = _seats[voterIndex];
            if (!_ballotOpen)
            {
                Action(card, "GŁOSUJE: " + voter.Name + "   /   OTWÓRZ KARTĘ", () =>
                {
                    if (_busy || _ballotOpen || voterIndex != _currentVoterIndex) return;
                    _ballotOpen = true;
                    _currentSeatIndex = _currentVoterIndex;
                    _voteDeadline = _voteTimerPresetSeconds > 0 ? Time.realtimeSinceStartup + _voteTimerPresetSeconds : -1f;
                    _audio?.PlayPaperFlip();
                    ShowGame();
                });
                return;
            }

            if (_voteTimerPresetSeconds > 0 && _voteDeadline > 0f) {
                int remaining = Mathf.Max(0, Mathf.CeilToInt(_voteDeadline - Time.realtimeSinceStartup));
                _privateVoteTimerLabel = Text(card, "ZEGAR GŁOSU: " + remaining + " s", 16, true, _amber);
                _privateVoteTimerFill = AddProgress(card,"POZOSTAŁY CZAS",remaining,_voteTimerPresetSeconds,new Color(.61f,.9f,.73f));
            }

            var eligible = _runoffCandidates.Count > 0
                ? _seats.Where(s => s.Identity != null && _runoffCandidates.Contains(s.Identity.Uid)).ToList()
                : _seats.ToList();
            var names = eligible.Select((seat, i) => (i + 1) + ". " + seat.Name).ToList();
            names.Insert(0, "Wybierz osobę przy stole");
            var vote = new DropdownField(voter.Name, names, 0);
            card.Add(vote);
            var commit = Action(card, "ZAPIECZĘTUJ I PRZEKAŻ", () =>
            {
                if (vote.index <= 0 || vote.index > eligible.Count) return;
                CommitPrivateVote(voterIndex, eligible[vote.index - 1].Identity?.Uid);
            }, true);
            commit.SetEnabled(false);
            vote.RegisterValueChangedCallback(evt => commit.SetEnabled(vote.index > 0));
            Action(card,"ODDAJ PUSTĄ KARTĘ",()=>CommitPrivateVote(voterIndex,""));
        }

        private void DrawArchive(VisualElement parent)
        {
            var card = Surface(parent, "Archiwum scenariuszy");
            if (!_catalogLoaded && !_catalogLoading)
            {
                _catalogLoading = true;
                StartCoroutine(_api.GetCatalog(
                    json =>
                    {
                        _catalogLoading = false;
                        _catalogLoaded = true;
                        _catalogError = "";
                        try
                        {
                            var resp = JsonUtility.FromJson<LoboCatalogResponse>(json);
                            _catalogEntries.Clear();
                            if (resp?.cases != null) _catalogEntries.AddRange(resp.cases.Where(c => c != null));
                        }
                        catch (Exception) { _catalogError = "Nie udało się odczytać katalogu."; }
                        if (_screen == "menu") ShowMenu();
                    },
                    err =>
                    {
                        _catalogLoading = false;
                        _catalogLoaded = true;
                        _catalogError = err ?? "Katalog chwilowo niedostępny.";
                        if (_screen == "menu") ShowMenu();
                    }));
            }

            if (_catalogLoading) { Text(card, "Pobieranie katalogu z centrali…", 13, false, _muted); return; }
            if (!string.IsNullOrEmpty(_catalogError)) { Text(card, _catalogError, 12, false, _muted); Action(card, "SPRÓBUJ PONOWNIE", () => { _catalogLoaded = false; ShowMenu(); }); return; }

            var filtered = _catalogEntries.Where(c => string.IsNullOrEmpty(_theme) || c.theme == _theme).ToList();
            if (filtered.Count == 0)
            {
                Text(card, "Brak gotowych akt dla świata „" + _theme + "”. Wylosuj sprawę z katalogu lub wybierz inny świat.", 12, false, _muted);
                return;
            }

            const int pageSize = 3;
            int totalPages = Math.Max(1, (filtered.Count + pageSize - 1) / pageSize);
            _catalogPage = Mathf.Clamp(_catalogPage, 0, totalPages - 1);
            Text(card, "Świat: " + LoboThemePalettes.Get(_theme).Label + "  ·  Scenariusze: " + filtered.Count + "  ·  Strona " + (_catalogPage + 1) + "/" + totalPages, 12, false, _muted);

            foreach (var entry in filtered.Skip(_catalogPage * pageSize).Take(pageSize))
            {
                bool active = _presetId == entry.id;
                var row = Surface(card);
                Text(row, entry.title, 15, true, active ? _amber : _paper);
                Text(row, entry.settingLabel, 11, false, _muted);
                Text(row, entry.spark, 12, false, _paper);
                Action(row, active ? "✓ WYBRANY SCENARIUSZ" : "WYBIERZ Z ARCHIWUM", () =>
                {
                    _presetId = active ? "" : entry.id;
                    _audio?.PlayPaperFlip();
                    ShowMenu();
                }, active);
            }

            if (totalPages > 1)
            {
                var nav = new VisualElement();
                nav.style.flexDirection = FlexDirection.Row;
                card.Add(nav);
                Action(nav, "← POPRZEDNIA", () => { _catalogPage = Math.Max(0, _catalogPage - 1); ShowMenu(); }).SetEnabled(_catalogPage > 0);
                Action(nav, "NASTĘPNA →", () => { _catalogPage = Math.Min(totalPages - 1, _catalogPage + 1); ShowMenu(); }).SetEnabled(_catalogPage < totalPages - 1);
            }
        }

        private void DrawCloudArchivePanel(VisualElement parent)
        {
            var local = Surface(parent, "Prywatny profil na tym urządzeniu");
            Text(local, "ZAMKNIĘTE AKTA: " + PlayerPrefs.GetInt("lobo.cases",0) + "  ·  REKORD: " + PlayerPrefs.GetInt("lobo.best",0) + " pkt", 15, true, _amber);
            if (_campaign != null) {
                Text(local, "Zwycięstwa: " + _campaign.totalCasesWon + "  ·  Najlepsza seria: " + _campaign.bestStreak, 13, false, _paper);
                foreach(var title in (_campaign.recentCaseTitles ?? Array.Empty<string>()).Take(4)) Text(local,title,13,false,_muted);
            }
            Text(local,"Nowe sprawy z archiwum Vercel zapisują wynik i kampanię lokalnie; nie są wpisywane do rankingu starej centrali.",13,false,_muted);
            var card = Surface(parent, "Ranking i historia starej centrali");
            if (_cloudArchiveLoading)
            {
                Text(card, "Pobieranie danych z Cloud SQL…", 13, false, _muted);
                return;
            }
            if (!string.IsNullOrEmpty(_cloudArchiveError))
                Text(card, _cloudArchiveError, 12, false, new Color(0.95f, 0.48f, 0.36f));

            var btnRow = new VisualElement();
            btnRow.style.flexDirection = FlexDirection.Row;
            btnRow.style.flexWrap = Wrap.Wrap;
            card.Add(btnRow);
            Action(btnRow, "ODŚWIEŻ RANKING", RefreshCloudArchive);
            if (_cloudIdentity == null)
                Action(btnRow, "ZALOGUJ SESJĘ CHMUROWĄ", SignInCloudArchive, true);
            else
                Action(btnRow, "WYCZYŚĆ MOJĄ HISTORIĘ", ()=>{
                    _screen="confirm";
                    var warning=Surface(NewRoot(),"Usunąć historię w chmurze?");
                    Text(warning,"Ta operacja usuwa zapisane dane historii konta.");
                    Action(warning,"ANULUJ",ShowMenu,true);
                    Action(warning,"USUŃ HISTORIĘ",()=>{_screen="menu";ClearCloudArchive();});
                });

            if (_cloudArchiveData == null) return;
            if (_cloudIdentity != null && _cloudArchiveData.stats != null)
            {
                var st = _cloudArchiveData.stats;
                Text(card, "ROZEGRANE: " + st.played + "  ·  WYGRANE: " + st.won + "  ·  REKORD: " + st.bestScore + "  ·  SERIA: " + st.currentStreak, 13, true, _amber);
            }
            if (_cloudArchiveData.soloHistory != null && _cloudArchiveData.soloHistory.Length > 0)
            {
                Text(card, "OSTATNIE SPRAWY SOLO", 12, true, _muted);
                foreach (var h in _cloudArchiveData.soloHistory.Take(5))
                    Text(card, (h.won ? "✓ " : "× ") + h.title + " · " + h.score + " pkt · " + h.rankTitle, 12, false, _paper);
            }
            if (_cloudArchiveData.leaderboard != null && _cloudArchiveData.leaderboard.Length > 0)
            {
                Text(card, "RANKING ŚLEDCZYCH", 12, true, _amber);
                int pos = 1;
                foreach (var entry in _cloudArchiveData.leaderboard.Take(8))
                {
                    Text(card, (pos++) + ". " + entry.displayName + " — " + entry.bestScore + " pkt (" + entry.won + "/" + entry.played + ")", 12, false, _paper);
                }
            }
            else
            {
                Text(card, "Ranking jest pusty lub baza Cloud SQL nie jest podłączona w tym środowisku.", 12, false, _muted);
            }
        }

        private void SignInCloudArchive()
        {
            if (_cloudArchiveLoading) return;
            _cloudArchiveLoading = true;
            _cloudArchiveError = "";
            if (_screen == "menu" && _menuSection == 4) ShowMenu();
            StartCoroutine(_firebase.SignInAnonymously(
                id => { _cloudIdentity = id; _cloudArchiveLoading = false; RefreshCloudArchive(); },
                err => { _cloudArchiveLoading = false; _cloudArchiveError = err; if (_screen == "menu" && _menuSection == 4) ShowMenu(); }));
        }

        private void RefreshCloudArchive()
        {
            _cloudArchiveLoading = true;
            _cloudArchiveError = "";
            if (_screen == "menu" && _menuSection == 4) ShowMenu();
            StartCoroutine(_api.GetArchive(
                json =>
                {
                    _cloudArchiveLoading = false;
                    try { _cloudArchiveData = JsonUtility.FromJson<LoboArchiveResponse>(json); }
                    catch (Exception) { _cloudArchiveError = "Nieprawidłowa odpowiedź archiwum."; }
                    if (_screen == "menu" && _menuSection == 4) ShowMenu();
                },
                err =>
                {
                    _cloudArchiveLoading = false;
                    _cloudArchiveError = err;
                    if (_screen == "menu" && _menuSection == 4) ShowMenu();
                },
                _cloudIdentity?.IdToken));
        }

        private void ClearCloudArchive()
        {
            if (_cloudIdentity == null) return;
            _cloudArchiveLoading = true;
            if (_screen == "menu" && _menuSection == 4) ShowMenu();
            StartCoroutine(_api.ClearArchive(
                _ => { _cloudArchiveLoading = false; _cloudArchiveData = null; RefreshCloudArchive(); },
                err => { _cloudArchiveLoading = false; _cloudArchiveError = err; if (_screen == "menu" && _menuSection == 4) ShowMenu(); },
                _cloudIdentity.IdToken));
        }

        private void SaveFinaleToCloudArchive()
        {
            if (_cloudIdentity == null || _finale == null || _caseData == null || IsVercelArchiveCase()) return;
            string payload;
            if (_mode == "pass_play")
            {
                payload = JsonUtility.ToJson(new LoboSavePassPlayArchiveRequest
                {
                    gameId = _caseData.gameId ?? Guid.NewGuid().ToString("N"),
                    title = _caseData.title ?? "Sprawa Pass & Play",
                    theme = _theme,
                    playerCount = Math.Max(2, _seats.Count),
                    modeVariant = _settings.mechanics.silentSabotage ? "saboteur" : "coop_npc",
                    won = _finale.won,
                    culpritName = _finale.culpritName ?? ""
                });
            }
            else
            {
                payload = JsonUtility.ToJson(new LoboSaveSoloArchiveRequest
                {
                    gameId = _caseData.gameId ?? Guid.NewGuid().ToString("N"),
                    title = _caseData.title ?? "Sprawa Solo",
                    theme = _theme,
                    mode = _mode,
                    won = _finale.won,
                    score = _finale.score,
                    maxScore = Math.Max(1, _finale.maxScore),
                    rankTitle = _finale.rankTitle ?? "Śledczy",
                    culpritName = _finale.culpritName ?? "",
                    motive = _finale.motive ?? "",
                    method = _finale.method ?? ""
                });
            }
            StartCoroutine(_api.SaveArchive(payload, _ => { _cloudArchiveData = null; }, _ => { }, _cloudIdentity.IdToken));
        }

        private readonly string[] _onlineModes = {
            "duo_coop", "duo_duel", "duo_blackmail", "party_saboteur", "party_liars",
            "party_chain", "party_coop", "party_double", "party_court"
        };
        private readonly List<string> _onlineModeLabels = new List<string> {
            "Kooperacja we dwoje", "Pojedynek", "Wojna szantażystów", "Sabotażysta",
            "Każdy kłamie", "Łańcuch szantażu", "Kooperacja ekipy", "Podwójna gra", "Sąd kapturowy"
        };
        private int _onlineModeIndex = 3;
        private LoboPlayerSecret _onlineRole;

        private string OnlineModeLabel(string id)
        {
            int index = Array.IndexOf(_onlineModes, id);
            return index < 0 ? "Pokój online" : _onlineModeLabels[index];
        }

        private string OnlinePlayerRequirement(string mode)
        {
            int minimum = LoboClientRules.OnlineMinimumPlayers(mode);
            return mode != null && mode.StartsWith("duo_",StringComparison.Ordinal) ? "Dokładnie 2 graczy aktywnych" : "Od " + minimum + " do 12 graczy aktywnych";
        }

        private void DrawRemoteRoomsPanel(VisualElement parent)
        {
            var card = Surface(parent, "Pokoje online");
            Text(card, "Poczekalnia Unity · zaproś znajomych kodem lub linkiem. Pełne tryby i finały online są dostępne w kliencie web.", 13, false, _muted);
            AddStamp(card, _firebase.HasProjectId && _firebase.IsConfigured ? "FIREBASE · GOTOWY DO POŁĄCZENIA" : "FIREBASE · BRAK KONFIGURACJI", "teal");
            if (!string.IsNullOrEmpty(_remoteStatus)) Text(card, _remoteStatus, 14, true, _amber);
            var nickField = new TextField("Twój pseudonim") { maxLength = 40, value = _remoteNickInput };
            nickField.RegisterValueChangedCallback(evt => _remoteNickInput = evt.newValue);
            card.Add(nickField);

            if (_remoteRoom == null)
            {
                var modeField = new DropdownField("Tryb pokoju", _onlineModeLabels, _onlineModeIndex);
                modeField.SetEnabled(!_remoteBusy);
                card.Add(modeField);
                var requirement = Text(card, OnlinePlayerRequirement(_onlineModes[_onlineModeIndex]), 14, true, _amber);
                modeField.RegisterValueChangedCallback(_ => { _onlineModeIndex = Mathf.Clamp(modeField.index,0,_onlineModes.Length-1); requirement.text = OnlinePlayerRequirement(_onlineModes[_onlineModeIndex]); });
                var codeField = new TextField("Kod pokoju (5 znaków)") { maxLength = 5, value = _remoteRoomCodeInput };
                codeField.RegisterValueChangedCallback(evt => _remoteRoomCodeInput = (evt.newValue ?? "").ToUpperInvariant());
                card.Add(codeField);

                var row = new VisualElement();
                row.style.flexDirection = FlexDirection.Row;
                row.style.flexWrap = Wrap.Wrap;
                card.Add(row);
                Action(row, "UTWÓRZ POKÓJ", CreateRemoteRoomFlow, true).SetEnabled(!_remoteBusy);
                Action(row, "DOŁĄCZ DO POKOJU", JoinRemoteRoomFlow).SetEnabled(!_remoteBusy);
            }
            else
            {
                bool isHost = _remoteIdentity != null && _remoteRoom.HostUid == _remoteIdentity.Uid;
                Text(card, "KOD TWOJEGO POKOJU", 14, true, _paper);
                var codeLabel = Text(card, _remoteRoom.Code, 38, true, new Color(.73f, 1f, .9f));
                codeLabel.style.unityTextAlign = TextAnchor.MiddleCenter;
                codeLabel.style.flexShrink = 0;
                codeLabel.style.backgroundColor = new Color(.025f,.14f,.15f);
                codeLabel.style.paddingTop = 8; codeLabel.style.paddingBottom = 8;
                string invite = RemoteInviteUrl(_remoteRoom.Code);
                var inviteField = new TextField("Link zaproszenia Unity") { value = invite, isReadOnly = true };
                card.Add(inviteField);
                Action(card, "KOPIUJ / UDOSTĘPNIJ ZAPROSZENIE", OpenRemoteInvite, true);
                Text(card, OnlineModeLabel(_remoteRoom.Mode) + "  ·  Runda " + _remoteRoom.Round + "  ·  Gracze " + _remoteRoom.Players.Count, 15, true, _amber);
                Text(card, OnlinePlayerRequirement(_remoteRoom.Mode), 13, false, _muted);
                foreach (var pl in _remoteRoom.Players)
                    Text(card, (pl.IsHost ? "★ " : "• ") + pl.Nick + (pl.IsSpectator ? " (obserwator)" : ""), 12, false, _paper);

                var actionRow = new VisualElement();
                actionRow.style.flexDirection = FlexDirection.Row;
                actionRow.style.flexWrap = Wrap.Wrap;
                card.Add(actionRow);
                Action(actionRow, "ODŚWIEŻ STAN", () => PollRemoteRoomNow());
                if (isHost && _remoteRoom.Phase == "lobby")
                    Action(actionRow, "OTWÓRZ WSPÓLNE AKTA", StartRemoteInvestigation, true).SetEnabled(!_remoteBusy && !string.IsNullOrEmpty(_remoteRoom.UpdateTime));
                if (_remoteRoom.CaseFile != null)
                {
                    var dossier = _remoteRoom.CaseFile;
                    Text(card, dossier.title, 24, true, _paper);
                    Text(card, dossier.spark, 16, true, _amber);
                    Text(card, dossier.narration, 15, false, _paper);
                    if (_remoteRoom.LatestTwist != null)
                    {
                        Text(card, _remoteRoom.LatestTwist.headline, 17, true, _amber);
                        Text(card, _remoteRoom.LatestTwist.narration, 14, false, _paper);
                    }
                    if (isHost && _remoteRoom.Phase == "round" && _remoteRoom.Round < 5)
                        Action(card, "OTWÓRZ KOLEJNĄ RUNDĘ", AdvanceRemoteInvestigation).SetEnabled(!_remoteBusy);
                    foreach (var witness in dossier.suspects ?? Array.Empty<LoboSuspect>())
                        if (witness != null) Text(card, witness.name + " — " + witness.alibi, 14, false, _paper);
                    var evidenceBoard = Surface(card, "Wspólne dowody");
                    foreach (var clue in dossier.evidence ?? Array.Empty<LoboEvidence>())
                    {
                        if (clue == null) continue;
                        if (clue.burned)
                            Text(evidenceBoard, clue.title + " · utracony", 13, false, _muted);
                        else if (_remoteRoom.Round < clue.unlockRound)
                            Text(evidenceBoard, "Dowód dostępny od rundy " + clue.unlockRound, 13, false, _muted);
                        else if (clue.isRevealed)
                            Text(evidenceBoard, clue.title + " — " + clue.description, 14, false, _paper);
                        else if (isHost && _remoteRoom.Phase == "round")
                            Action(evidenceBoard, "UJAWNIJ · " + clue.title, () => RevealRemoteEvidence(clue.id)).SetEnabled(!_remoteBusy);
                        else
                            Text(evidenceBoard, "Dowód oczekuje na ujawnienie przez gospodarza.", 13, false, _muted);
                    }
                    if (_remoteIdentity != null && _remoteRoom.Players.Any(p => p.Uid == _remoteIdentity.Uid && !p.IsSpectator))
                    {
                        if (_onlineRole == null)
                            Action(card, "OTWÓRZ SWOJĄ KOPERTĘ", OpenOnlineRole).SetEnabled(!_remoteBusy);
                        else
                        {
                            Text(card, _onlineRole.roleTitle, 18, true, _amber);
                            Text(card, _onlineRole.objective, 14, false, _paper);
                            Text(card, _onlineRole.secret, 14, false, _paper);
                            Text(card, _onlineRole.clue, 14, false, _paper);
                            Action(card, "ZAMKNIJ KOPERTĘ", () => { _onlineRole = null; ShowMenu(); });
                        }
                    }
                }
                if (_remoteRoom.Phase == "runoff")
                    Text(card, "Dogrywka zdalna wymaga jeszcze synchronizacji kandydatów i wyników głosowania. W tej wersji głosowanie zdalne nie rozstrzyga remisów.", 12, false, _muted);
                if (_remoteRoom.Phase == "voting" || _remoteRoom.Phase == "runoff")
                {
                    var activeTargets = _remoteRoom.Players.Where(p => !p.IsSpectator).ToList();
                    var targetLabels = activeTargets.Select(p => p.Nick).ToList();
                    if (targetLabels.Count > 0)
                    {
                        var voteField = new DropdownField("Twój głos zdalny", targetLabels, 0);
                        card.Add(voteField);
                        Action(card, "WYŚLIJ TAJNY GŁOS", () =>
                        {
                            int idx = targetLabels.IndexOf(voteField.value);
                            if (idx >= 0) SubmitRemoteVoteFlow(activeTargets[idx].Uid);
                        }, true);
                    }
                }
                Action(actionRow, "OPUŚĆ POKÓJ", () => { _remoteRoom = null; _onlineRole = null; _remoteStatus = ""; ShowMenu(); }).SetEnabled(!_remoteBusy);
            }

            Action(card, "OTWÓRZ PEŁNY KLIENT WEB (9 TRYBÓW)", () => Application.OpenURL(_api.ApiBaseUrl + "?client=web"));
        }

        private string RemoteInviteUrl(string code)
        {
            return _api.ApiBaseUrl.TrimEnd('/') + "/unity/index.html?room=" + code;
        }

        private void OpenRemoteInvite()
        {
            if (_remoteRoom == null || !LoboFirebaseClient.IsValidRoomCode(_remoteRoom.Code)) return;
#if UNITY_WEBGL && !UNITY_EDITOR
            if (LoboOpenRoomInvite(_remoteRoom.Code) == 1) return;
            _remoteStatus = "Otwórz pole linku i skopiuj ręcznie lub udostępnij kod " + _remoteRoom.Code + ".";
#else
            try { GUIUtility.systemCopyBuffer = RemoteInviteUrl(_remoteRoom.Code); _remoteStatus = "Link zaproszenia skopiowany."; }
            catch (Exception) { _remoteStatus = "Skopiuj link ręcznie lub podaj kod " + _remoteRoom.Code + "."; }
#endif
            ShowMenu();
        }

        private void DrawActiveRoomBanner(VisualElement parent)
        {
            if (_screen != "menu" || _menuSection != 3 || _remoteRoom == null) return;
            var bar = new VisualElement();
            bar.style.flexDirection = FlexDirection.Row; bar.style.flexWrap = Wrap.Wrap;
            bar.style.justifyContent = Justify.SpaceBetween; bar.style.alignItems = Align.Center;
            bar.style.flexShrink = 0; bar.style.backgroundColor = new Color(.035f,.15f,.16f);
            bar.style.paddingLeft = 12; bar.style.paddingRight = 5; bar.style.paddingTop = 4;
            bar.style.marginBottom = 6;
            var label = Text(bar, "KOD: " + _remoteRoom.Code, 23, true, new Color(.73f,1f,.9f));
            label.style.flexShrink = 0;
            Action(bar, "ZAPROŚ", OpenRemoteInvite, true);
            parent.Add(bar);
        }

        private void EnsureRemoteIdentity(Action<LoboFirebaseIdentity> onReady)
        {
            if (_remoteIdentity != null) { onReady(_remoteIdentity); return; }
            _remoteBusy = true;
            _remoteStatus = "Łączenie z Firebase Auth…";
            ShowMenu();
            StartCoroutine(_firebase.SignInAnonymously(
                id => { _remoteIdentity = id; _remoteBusy = false; onReady(id); },
                err => { _remoteBusy = false; _remoteStatus = err; ShowMenu(); }));
        }

        private void CreateRemoteRoomFlow()
        {
            EnsureRemoteIdentity(id =>
            {
                _remoteBusy = true;
                _remoteStatus = "Tworzenie pokoju w Firestore…";
                ShowMenu();
                StartCoroutine(_firebase.CreateRemoteRoom(id, _remoteNickInput, _theme, _onlineModes[_onlineModeIndex],
                    snap => { _remoteBusy = false; _remoteRoom = snap; _remotePollAt = Time.realtimeSinceStartup + 1f; _remoteStatus = "Pokój utworzony. Udostępnij kod: " + snap.Code; _menuSection = 3; _remotePanelOpen = true; ShowMenu(); OpenRemoteInvite(); },
                    err => { _remoteBusy = false; _remoteStatus = err; ShowMenu(); }));
            });
        }

        private void JoinRemoteRoomFlow()
        {
            EnsureRemoteIdentity(id =>
            {
                _remoteBusy = true;
                _remoteStatus = "Dołączanie do pokoju…";
                ShowMenu();
                StartCoroutine(_firebase.JoinRemoteRoom(_remoteRoomCodeInput, id, _remoteNickInput,
                    snap => { _remoteBusy = false; _remoteRoom = snap; _remotePollAt = Time.realtimeSinceStartup + 4f; _remoteStatus = "Połączono z pokojem " + snap.Code; ShowMenu(); },
                    err => { _remoteBusy = false; _remoteStatus = err; ShowMenu(); }));
            });
        }

        private void PollRemoteRoomNow()
        {
            if (_remoteRoom == null || _remoteIdentity == null || _remoteBusy) return;
            _remoteBusy = true;
            StartCoroutine(_firebase.FetchRemoteRoom(_remoteRoom.Code, _remoteIdentity,
                snap =>
                {
                    var previous = _remoteRoom;
                    bool recovered = _remoteStatus.StartsWith("Synchronizacja:", StringComparison.Ordinal);
                    if (recovered) _remoteStatus = "Ponownie połączono z pokojem.";
                    _remoteBusy = false;
                    _remoteRoom = snap;
                    _remotePollAt = Time.realtimeSinceStartup + 4f;
                    if (previous.GameId != snap.GameId) _onlineRole = null;
                    bool changed = previous.UpdateTime != snap.UpdateTime
                        || !previous.Players.Select(p => (p.Uid, p.Nick, p.IsSpectator))
                            .SequenceEqual(snap.Players.Select(p => (p.Uid, p.Nick, p.IsSpectator)));
                    if ((changed || recovered) && _screen == "menu" && _remotePanelOpen) ShowMenu();
                },
                err => { _remoteBusy = false; _remoteStatus = "Synchronizacja: " + err; _remotePollAt = Time.realtimeSinceStartup + 10f; if (_screen == "menu" && _remotePanelOpen) ShowMenu(); }));
        }

        private void UpdateRemoteRoomPoll()
        {
            if (_screen != "menu" || !_remotePanelOpen || _remoteRoom == null || _remoteBusy) return;
            if (Time.realtimeSinceStartup >= _remotePollAt)
            {
                _remotePollAt = Time.realtimeSinceStartup + 5f;
                PollRemoteRoomNow();
            }
        }

        private void StartRemoteInvestigation()
        {
            var room = _remoteRoom;
            var host = _remoteIdentity;
            if (_remoteBusy || room == null || host == null || room.HostUid != host.Uid || room.Phase != "lobby") return;
            if (Array.IndexOf(_onlineModes, room.Mode) < 0)
            {
                RemoteInvestigationFailed("Ten pokój używa starszego ustawienia. Utwórz pokój z wybranym trybem.");
                return;
            }
            var players = room.Players.Where(p => !p.IsSpectator).Select(p => new LoboPlayerSummary { uid = p.Uid, nick = p.Nick }).ToArray();
            bool duo = room.Mode.StartsWith("duo_", StringComparison.Ordinal);
            int minimum = LoboClientRules.OnlineMinimumPlayers(room.Mode);
            if (players.Length < minimum || players.Length > (duo ? 2 : 12))
            {
                RemoteInvestigationFailed(duo ? "W tym trybie grają dokładnie dwie osoby." : "Ten tryb wymaga od " + minimum + " do 12 osób.");
                return;
            }
            var request = new LoboIntroRequest
            {
                roomCode = room.Code,
                players = players,
                settings = new LoboGameSettings { mode = room.Mode, theme = room.Theme, voteStyle = "tajne" }
            };
            _remoteBusy = true;
            _remoteStatus = "Przygotowywanie wspólnych akt…";
            ShowMenu();
            StartCoroutine(_api.CreateCase(StripEmptyOptional(JsonUtility.ToJson(request)), json =>
            {
                var dossier = JsonUtility.FromJson<LoboIntroResponse>(json);
                if (dossier == null || string.IsNullOrEmpty(dossier.gameId) || string.IsNullOrEmpty(dossier.solutionBlob))
                {
                    RemoteInvestigationFailed("Serwer nie zwrócił kompletnych akt.");
                    return;
                }
                var roles = ExtractStringMap(json, "sealedSecrets");
                var playerIds = new HashSet<string>(players.Select(p => p.uid), StringComparer.Ordinal);
                if (roles.Keys.Any(uid => !playerIds.Contains(uid)))
                {
                    RemoteInvestigationFailed("Role nie pasują do listy graczy.");
                    return;
                }
                StartCoroutine(_firebase.PublishRemoteCase(room, host, dossier, roles, () =>
                {
                    _remoteBusy = false;
                    _remoteStatus = "Wspólne akta są gotowe.";
                    PollRemoteRoomNow();
                }, RemoteInvestigationFailed));
            }, RemoteInvestigationFailed, host.IdToken));
        }

        private void RemoteInvestigationFailed(string message)
        {
            _remoteBusy = false;
            _remoteStatus = message;
            ShowMenu();
        }

        private void OpenOnlineRole()
        {
            if (_remoteBusy || _remoteRoom?.CaseFile == null || _remoteIdentity == null) return;
            var room = _remoteRoom;
            var identity = _remoteIdentity;
            _remoteBusy = true;
            StartCoroutine(_firebase.FetchOwnRemoteRole(room.Code, identity, room.GameId, sealedRole =>
            {
                var request = new LoboUnsealRequest
                {
                    kind = "secret", @sealed = sealedRole, roomCode = room.Code,
                    gameId = room.GameId, uid = identity.Uid
                };
                StartCoroutine(_api.PostJson("api/gm/unseal", JsonUtility.ToJson(request), json =>
                {
                    _onlineRole = JsonUtility.FromJson<LoboUnsealResponse>(json)?.secret;
                    if (_onlineRole == null) RemoteInvestigationFailed("Nie udało się otworzyć koperty.");
                    else
                    {
                        _remoteBusy = false;
                        _remoteStatus = "";
                        ShowMenu();
                    }
                }, RemoteInvestigationFailed, identity.IdToken));
            }, RemoteInvestigationFailed));
        }

        private void AdvanceRemoteInvestigation()
        {
            var room = _remoteRoom;
            var host = _remoteIdentity;
            if (_remoteBusy || room?.CaseFile == null || host == null || room.HostUid != host.Uid
                || room.Phase != "round" || room.Round >= 5) return;

            var request = new LoboTwistRequest
            {
                type = "twist", settings = new LoboGameSettings { mode = room.Mode, theme = room.Theme },
                roomCode = room.Code, gameId = room.GameId, caseTitle = room.CaseFile.title,
                solutionBlob = room.CaseFile.solutionBlob, round = room.Round + 1,
                players = room.Players.Where(p => !p.IsSpectator)
                    .Select(p => new LoboPlayerSummary { uid = p.Uid, nick = p.Nick }).ToArray()
            };
            _remoteBusy = true;
            _remoteStatus = "Przygotowywanie kolejnej rundy…";
            ShowMenu();
            StartCoroutine(_api.RequestTwist(JsonUtility.ToJson(request), json =>
            {
                var twist = JsonUtility.FromJson<LoboTwistResponse>(json);
                if (twist == null || string.IsNullOrEmpty(twist.headline))
                {
                    RemoteInvestigationFailed("Serwer nie zwrócił komunikatu rundy.");
                    return;
                }
                var dossier = JsonUtility.FromJson<LoboIntroResponse>(JsonUtility.ToJson(room.CaseFile));
                var evidence = (dossier.evidence ?? Array.Empty<LoboEvidence>()).Where(e => e != null).ToList();
                if (twist.newEvidence != null && !evidence.Any(e => e.id == twist.newEvidence.id))
                    evidence.Add(twist.newEvidence);
                foreach (var clue in evidence)
                    if (!string.IsNullOrEmpty(twist.burnedEvidenceId) && clue.id == twist.burnedEvidenceId) clue.burned = true;
                dossier.evidence = evidence.ToArray();
                StartCoroutine(_firebase.PublishRemoteRound(room, host, dossier, twist, () =>
                {
                    _remoteBusy = false;
                    _remoteStatus = "Nowa runda jest gotowa.";
                    PollRemoteRoomNow();
                }, RemoteInvestigationFailed));
            }, RemoteInvestigationFailed, host.IdToken));
        }

        private void RevealRemoteEvidence(string clueId)
        {
            var room = _remoteRoom;
            var host = _remoteIdentity;
            if (_remoteBusy || room?.CaseFile == null || host == null || room.HostUid != host.Uid || room.Phase != "round") return;
            var dossier = JsonUtility.FromJson<LoboIntroResponse>(JsonUtility.ToJson(room.CaseFile));
            var clue = dossier.evidence?.FirstOrDefault(candidate => candidate != null && candidate.id == clueId);
            if (clue == null || clue.burned || clue.isRevealed || clue.unlockRound > room.Round) return;

            clue.isRevealed = true;
            _remoteBusy = true;
            _remoteStatus = "Ujawnianie dowodu…";
            ShowMenu();
            StartCoroutine(_firebase.PublishRemoteEvidence(room, host, dossier, () =>
            {
                _remoteBusy = false;
                _remoteStatus = "Dowód dostępny dla całego pokoju.";
                PollRemoteRoomNow();
            }, RemoteInvestigationFailed));
        }

        private void SubmitRemoteVoteFlow(string targetUid)
        {
            if (_remoteRoom == null || _remoteIdentity == null) return;
            StartCoroutine(_firebase.SubmitRemoteVote(_remoteRoom.Code, _remoteIdentity, targetUid,
                () => { _remoteVoteTarget = targetUid; _remoteStatus = "Głos wysłany bezpiecznie do Firestore."; _audio?.PlayStamp(); ShowMenu(); },
                err => { _remoteStatus = err; ShowMenu(); }));
        }

        private void SaveCurrentProgress()
        {
            if (_caseData == null || _mode == "pass_play") return;
            try
            {
                var state = new LoboSaveState
                {
                    savedAtIso = DateTime.UtcNow.ToString("o"),
                    caseJson = JsonUtility.ToJson(_caseData),
                    caseId = _caseData.caseId ?? "",
                    caseTitle = _caseData.title ?? "",
                    mode = _mode,
                    theme = _theme,
                    narrator = _narrator,
                    customTheme = _customTheme,
                    round = _round,
                    actionsRemaining = _actionsRemaining,
                    actionsSpent = _actionsSpent,
                    heat = _heat,
                    nerves = _nerves,
                    suspicion = _suspicion,
                    score = _score,
                    confrontBonus = _confrontBonus,
                    confrontMistakes = _confrontMistakes,
                    twistsUsed = _twistsUsed,
                    scansUsed = _scansUsed,
                    sabotageUsed = _sabotageUsed,
                    timePenaltySeconds = _timePenaltySeconds,
                    actionSceneIndex = _actionSceneIndex,
                    interrogationRoundIndex = _interrogationRoundIndex,
                    dispatchAct = _dispatchAct,
                    dispatchAct1Choice = _dispatchAct1Choice,
                    dispatchAct2Choice = _dispatchAct2Choice,
                    dispatchAct3Choice = _dispatchAct3Choice,
                    labComparisonsDone = _labComparisonsDone,
                    uvModeEnabled = _uvModeEnabled,
                    dispatchSummary = _dispatchSummary,
                    dispatchPressLine = _dispatchPressLine,
                    selectedSuspectId = _selectedSuspectId,
                    selectedEvidenceId = _selectedEvidenceId,
                    selectedMethod = _selectedMethod,
                    selectedMotive = _selectedMotive,
                    notebook = _notebook,
                    fileTab = _fileTab,
                    revealedEvidence = _revealedEvidence.ToArray(),
                    burnedEvidence = _burnedEvidence.ToArray(),
                    actionNotes = _actionNotes.ToArray(),
                    previousQuestions = _previousQuestions.ToArray(),
                    testedEvidencePairs = _testedEvidencePairs.ToArray(),
                    interrogationChoices = _interrogationChoices.ToArray(),
                    threads = _boardThreads.Select(t => new LoboSaveThreadRecord
                    {
                        id = t.Id,
                        suspectId = t.SuspectId,
                        suspectName = t.SuspectName,
                        evidenceId = t.EvidenceId,
                        evidenceTitle = t.EvidenceTitle,
                        foundAt = t.FoundAt,
                        createdRound = t.CreatedRound
                    }).ToArray(),
                    witnesses = _witnessStates.Values.Select(w => new LoboSaveWitnessRecord
                    {
                        suspectId = w.SuspectId,
                        stress = w.Stress,
                        questionsAsked = w.QuestionsAsked,
                        hits = w.Hits,
                        misses = w.Misses,
                        lastServerState = w.LastServerState
                    }).ToArray(),
                    voteTimerSeconds = _voteTimerPresetSeconds,
                    elapsedSeconds = Mathf.Clamp(Mathf.RoundToInt(Time.realtimeSinceStartup - _startedAt), 0, 7200),
                    interrogationRemainingSeconds = _interrogationDeadline >= 0f
                        ? Mathf.Clamp(Mathf.CeilToInt(_interrogationDeadline - Time.realtimeSinceStartup), 0, 60)
                        : -1,
                    hardcoreFailed = _hardcoreFailed
                };
                LoboSaveStore.PrepareForSave(state);
                PlayerPrefs.SetString(LoboSaveStore.PrefsKey, JsonUtility.ToJson(state));
                PlayerPrefs.Save();
                _savedStateCache = state;
                _savedSummary = LoboSaveStore.BuildSummaryLabel(state);
            }
            catch (Exception error)
            {
                Debug.LogWarning("SaveCurrentProgress failed: " + error.Message);
            }
        }

        private void TryLoadSavedSummary()
        {
            _savedStateCache = null;
            _savedSummary = "";
            if (!PlayerPrefs.HasKey(LoboSaveStore.PrefsKey)) return;
            try
            {
                string raw = PlayerPrefs.GetString(LoboSaveStore.PrefsKey, "");
                if (string.IsNullOrWhiteSpace(raw)) return;
                var state = JsonUtility.FromJson<LoboSaveState>(raw);
                if (LoboSaveStore.CanResume(state))
                {
                    _savedStateCache = state;
                    _savedSummary = LoboSaveStore.BuildSummaryLabel(state);
                }
            }
            catch (Exception) { ClearSavedCase(); }
        }

        private void ResumeSavedCase()
        {
            if (_savedStateCache == null || !LoboSaveStore.CanResume(_savedStateCache)) return;
            var s = _savedStateCache;
            try { _caseData = JsonUtility.FromJson<LoboIntroResponse>(s.caseJson); }
            catch (Exception) { ClearSavedCase(); return; }
            if (_caseData == null || string.IsNullOrEmpty(_caseData.solutionBlob)) { ClearSavedCase(); return; }

            _mode = s.mode;
            _theme = s.theme;
            _narrator = s.narrator;
            _customTheme = s.customTheme;
            _settings.mode = _mode; _settings.theme = _theme; _settings.narrator = _narrator;
            _settings.customTheme = _theme == "custom" ? _customTheme : "";
            _settings.apiUsage = "ultra";
            _round = s.round;
            _actionsRemaining = Mathf.Clamp(s.actionsRemaining, 0, LoboClientRules.StartingActionBudget);
            _actionsSpent = Mathf.Clamp(s.actionsSpent, 0, LoboClientRules.StartingActionBudget);
            _heat = s.heat;
            _nerves = s.nerves;
            _suspicion = s.suspicion;
            _score = s.score;
            _confrontBonus = s.confrontBonus;
            _confrontMistakes = s.confrontMistakes;
            _twistsUsed = s.twistsUsed;
            _scansUsed = s.scansUsed;
            _sabotageUsed = s.sabotageUsed;
            _timePenaltySeconds = s.timePenaltySeconds;
            _actionSceneIndex = s.actionSceneIndex;
            _interrogationRoundIndex = s.interrogationRoundIndex;
            _dispatchAct = s.dispatchAct;
            _dispatchAct1Choice = s.dispatchAct1Choice ?? "";
            _dispatchAct2Choice = s.dispatchAct2Choice ?? "";
            _dispatchAct3Choice = s.dispatchAct3Choice ?? "";
            ResetLab();
            _labComparisonsDone = s.labComparisonsDone;
            _uvModeEnabled = s.uvModeEnabled;
            _usedUvLampThisCase = s.uvModeEnabled;
            _dispatchSummary = s.dispatchSummary ?? "";
            _dispatchPressLine = s.dispatchPressLine ?? "";
            _dispatch = _dispatchSummary;
            _selectedSuspectId = s.selectedSuspectId ?? "";
            _selectedEvidenceId = s.selectedEvidenceId ?? "";
            _selectedMethod = s.selectedMethod ?? "";
            _selectedMotive = s.selectedMotive ?? "";
            _notebook = s.notebook ?? "";
            _fileTab = s.schemaVersion == 2 && s.fileTab >= 3 ? s.fileTab + 1 : s.fileTab;
            _revealedEvidence.Clear(); if (s.revealedEvidence != null) _revealedEvidence.AddRange(s.revealedEvidence);
            _burnedEvidence.Clear(); if (s.burnedEvidence != null) _burnedEvidence.AddRange(s.burnedEvidence);
            _actionNotes.Clear(); if (s.actionNotes != null) _actionNotes.AddRange(s.actionNotes);
            _previousQuestions.Clear(); if (s.previousQuestions != null) _previousQuestions.AddRange(s.previousQuestions);
            _testedEvidencePairs.Clear(); if (s.testedEvidencePairs != null) foreach (var pair in s.testedEvidencePairs) _testedEvidencePairs.Add(pair);
            _interrogationChoices.Clear(); if (s.interrogationChoices != null) _interrogationChoices.AddRange(s.interrogationChoices);

            _boardThreads.Clear();
            _links.Clear();
            if (s.threads != null)
            {
                foreach (var t in s.threads)
                {
                    if (t == null) continue;
                    _boardThreads.Add(new LoboBoardThread
                    {
                        Id = t.id, SuspectId = t.suspectId, SuspectName = t.suspectName,
                        EvidenceId = t.evidenceId, EvidenceTitle = t.evidenceTitle,
                        FoundAt = t.foundAt, CreatedRound = t.createdRound
                    });
                    _links.Add(t.suspectName + "   /   " + t.evidenceTitle + "   /   " + t.foundAt);
                }
            }

            _witnessStates.Clear();
            if (s.witnesses != null)
            {
                foreach (var w in s.witnesses)
                {
                    if (w == null) continue;
                    _witnessStates[w.suspectId] = new LoboWitnessState
                    {
                        SuspectId = w.suspectId, Stress = w.stress, QuestionsAsked = w.questionsAsked,
                        Hits = w.hits, Misses = w.misses, LastServerState = w.lastServerState,
                        Mood = LoboStoryEngine.ComputeMood(w.stress, w.hits, w.misses, w.lastServerState)
                    };
                }
            }

            _introActive = false;
            _hardcoreFailed = s.hardcoreFailed;
            _startedAt = Time.realtimeSinceStartup - Mathf.Clamp(s.elapsedSeconds, 0, 7200);
            _interrogationDeadline = s.interrogationRemainingSeconds >= 0
                ? Time.realtimeSinceStartup + Mathf.Clamp(s.interrogationRemainingSeconds, 0, 60)
                : -1f;
            _screen = "game";
            _status = "Wznowiono zapisaną sprawę z tego urządzenia.";
            ApplyThemePalette(_theme);
            RebuildDynamicThreads3D();
            RunBoardAnalysis();
            _audio?.PlayPaperFlip();
            ShowGame();
            TryRecoverArchivedSave();
        }

        private bool IsVercelArchiveCase()
            => _caseData != null && !string.IsNullOrEmpty(_caseData.gameId) && _caseData.gameId.StartsWith("va-", StringComparison.Ordinal);

        [Serializable]
        private sealed class ArchiveRecoveryRequest
        {
            public LoboGameSettings settings;
            public string caseId, title;
            public LoboSuspect[] suspects;
            public LoboEvidence[] evidence;
            public LoboActionScene[] actionScenes;
            public LoboInterrogationRound[] interrogationRounds;
        }

        [Serializable]
        private sealed class ArchiveRecoveryResponse
        {
            public string gameId, solutionBlob;
        }

        private void TryRecoverArchivedSave()
        {
            if (_busy || IsVercelArchiveCase() || _caseData == null || !_caseData.fallbackUsed ||
                !_mode.StartsWith("solo_", StringComparison.Ordinal) || !new Uri(_api.ApiBaseUrl).Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase)) return;
            var saved = _caseData;
            var request = new ArchiveRecoveryRequest {
                settings = _settings, caseId = saved.caseId, title = saved.title,
                suspects = saved.suspects, evidence = saved.evidence,
                actionScenes = saved.actionScenes, interrogationRounds = saved.interrogationRounds
            };
            float recoveryStarted = Time.realtimeSinceStartup;
            float remaining = _interrogationDeadline >= 0f ? Mathf.Max(0f, _interrogationDeadline - recoveryStarted) : -1f;
            _interrogationDeadline = -1f;
            void RestoreClock() {
                _startedAt += Time.realtimeSinceStartup - recoveryStarted;
                if (remaining >= 0f) _interrogationDeadline = Time.realtimeSinceStartup + remaining;
            }
            _busy = true;
            _status = "Sprawdzanie zgodności zapisanych akt z nowym archiwum…";
            ShowGame();
            StartCoroutine(_api.PostJson("api/gm/recover", JsonUtility.ToJson(request), json => {
                _busy = false;
                RestoreClock();
                ArchiveRecoveryResponse recovery = null;
                try { recovery = JsonUtility.FromJson<ArchiveRecoveryResponse>(json); } catch (Exception) {}
                if (ReferenceEquals(_caseData, saved) && recovery != null &&
                    !string.IsNullOrEmpty(recovery.gameId) && recovery.gameId.StartsWith("va-", StringComparison.Ordinal) &&
                    !string.IsNullOrEmpty(recovery.solutionBlob)) {
                    // Only the encrypted envelope changes. All existing decisions, timers, evidence and notes remain.
                    saved.gameId = recovery.gameId;
                    saved.solutionBlob = recovery.solutionBlob;
                    _status = "Odzyskano zgodne akta. Możesz kontynuować bez AI.";
                    SaveCurrentProgress();
                } else _status = "Nie potwierdzono zgodności akt. Twój zapis pozostał bez zmian.";
                ShowGame();
            }, _ => {
                _busy = false;
                RestoreClock();
                _status = "Nie udało się przenieść pieczęci. Zapis i postęp pozostają bez zmian.";
                ShowGame();
            }));
        }

        private void ClearSavedCase()
        {
            PlayerPrefs.DeleteKey(LoboSaveStore.PrefsKey);
            PlayerPrefs.Save();
            _savedStateCache = null;
            _savedSummary = "";
        }
    }
}
