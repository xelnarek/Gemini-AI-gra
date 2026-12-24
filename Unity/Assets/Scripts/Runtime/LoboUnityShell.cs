using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    /// <summary>
    /// Unity-native client shell. Game truth, AI generation, confrontation checks
    /// and final scoring remain on the existing authenticated server.
    /// </summary>
    public sealed partial class LoboUnityShell : MonoBehaviour
    {
        private sealed class Seat
        {
            public string Name;
            public LoboFirebaseIdentity Identity;
            public LoboTableRoleKind TableRole;
            public bool AbilityUsed;
            public string SealedRole;
            public string VoteTarget;
            public string RevealedRole;
            public bool IsRevealed;
        }

        private readonly List<Seat> _seats = new List<Seat>();
        private readonly List<string> _actionNotes = new List<string>();
        private readonly List<string> _previousQuestions = new List<string>();
        private readonly List<int> _interrogationChoices = new List<int>();
        private readonly List<string> _burnedEvidence = new List<string>();
        private readonly List<string> _revealedEvidence = new List<string>();
        private readonly List<string> _usedThemes = new List<string>();

        private readonly string[] _themeIds =
        {
            "prl", "classic", "spy", "wesele", "biuro", "rod", "hotel",
            "horror", "occult", "scifi", "cyber", "fantasy", "custom"
        };

        private readonly string[] _themeLabels =
        {
            "PRL", "Klasyczny kryminał", "Szpiegowski", "Wesele", "Biuro",
            "Działki ROD", "Grand Hotel", "Horror", "Okultyzm", "Sci-fi",
            "Cyberpunk", "Fantasy", "Własny świat"
        };

        private readonly string[] _modeIds =
        {
            "solo_noir", "solo_action", "solo_interrogate", "pass_play"
        };

        private readonly string[] _modeLabels =
        {
            "Solo Noir", "Solo Akcja", "Przesłuchanie", "Pass & Play"
        };

        private LoboApiClient _api;
        private LoboFirebaseClient _firebase;
        private LoboTtsClient _tts;
        private UIDocument _document;
        private PanelSettings _panelSettings;
        private VisualElement _root;
        private ScrollView _body;

        private LoboGameSettings _settings = new LoboGameSettings();
        private LoboIntroResponse _caseData;
        private LoboTwistResponse _latestTwist;
        private LoboFinaleResponse _finale;

        private string _mode = "solo_noir";
        private string _theme = "prl";
        private string _narrator = "noir";
        private string _selectedSuspectId = "";
        private string _selectedEvidenceId = "";
        private string _selectedMotive = "";
        private string _selectedMethod = "";
        private string _question = "";
        private string _approach = "calm";
        private string _status = "";
        private string _screen = "menu";
        private string _customTheme = "";
        private string _secretModalText = "";
        private string _secretModalTitle = "";

        private int _round = 1;
        private int _actionsRemaining = LoboClientRules.StartingActionBudget;
        private int _actionsSpent;
        private int _heat = 22;
        private int _suspicion = 20;
        private int _score;
        private int _confrontBonus;
        private int _confrontMistakes;
        private int _twistsUsed;
        private int _scansUsed;
        private int _timePenaltySeconds;
        private readonly HashSet<string> _testedEvidencePairs = new HashSet<string>();
        private readonly Dictionary<string, List<string>> _witnessMemory = new Dictionary<string, List<string>>();
        private int _currentSeatIndex;
        private int _currentVoterIndex;
        private int _actionSceneIndex;
        private int _interrogationRoundIndex;
        private int _selectedStatementIndex;
        private float _startedAt;
        private float _ambientVolume = 0.32f;
        private bool _busy;
        private bool _hardcoreFailed;
        private bool _showSecret;
        private bool _motionReduced;

        private Light _keyLight;
        private Light _lampLight;
        private float _flickerSeed;
        private Texture2D _grainTexture;
        private Color _amber => _activePalette == null ? new Color(.98f,.65f,.28f) : Color.Lerp(new Color(_activePalette.Accent.R,_activePalette.Accent.G,_activePalette.Accent.B),Color.white,.20f);
        private Color _paper => _activePalette == null ? new Color(.88f,.85f,.78f) : Color.Lerp(new Color(_activePalette.Paper.R,_activePalette.Paper.G,_activePalette.Paper.B),Color.white,.12f);
        private readonly Color _panel = new Color(.042f,.077f,.094f,.92f);
        private readonly Color _panelRaised = new Color(0.09f, 0.092f, 0.103f, 0.98f);
        private Color _muted => _activePalette == null ? new Color(.71f,.76f,.76f) : Color.Lerp(new Color(_activePalette.Muted.R,_activePalette.Muted.G,_activePalette.Muted.B),Color.white,.20f);

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void EnsureRuntime()
        {
            if (FindObjectOfType<LoboUnityShell>() != null) return;
            var host = new GameObject("LOBO Unity Client");
            host.AddComponent<LoboUnityShell>();
            DontDestroyOnLoad(host);
        }

        private void Awake()
        {
            _qualityProfile = Mathf.Clamp(PlayerPrefs.GetInt("lobo.graphics",0),0,2);
            ApplyGraphics();
            _api = gameObject.AddComponent<LoboApiClient>();
            _firebase = gameObject.AddComponent<LoboFirebaseClient>();
            _tts = gameObject.AddComponent<LoboTtsClient>();
            _audio = gameObject.AddComponent<LoboAudioEngine>();
            _audio.Initialize();

            TextAsset firebaseConfig = Resources.Load<TextAsset>("LoboFirebaseConfig");
            if (firebaseConfig != null)
            {
                _firebase.Configure(JsonUtility.FromJson<LoboFirebasePublicConfig>(firebaseConfig.text));
            }

            _settings.subtitlesOnly = PlayerPrefs.GetInt("lobo.captions",0) == 1;
            _motionReduced = PlayerPrefs.GetInt("lobo.still", 0) == 1;
            _sfxEnabled = PlayerPrefs.GetInt("lobo.sfx", 1) == 1;
            LoadCampaignState();
            _ambientEnabled = PlayerPrefs.GetInt("lobo.ambient", 1) == 1;
            _ambientVolume = PlayerPrefs.GetFloat("lobo.ambient_vol", 0.45f);
            _voteTimerPresetSeconds = PlayerPrefs.GetInt("lobo.vote_timer", 0);
            _activePalette = LoboThemePalettes.Get(_theme);
            TryLoadSavedSummary();
            BuildDocument();
            _remoteRoomCodeInput = LoboClientRules.RoomCodeFromInvite(Application.absoluteURL);
            if (!string.IsNullOrEmpty(_remoteRoomCodeInput)) { _menuSection = 3; _remotePanelOpen = true; }
            ShowMenu();
            // The interface remains usable if optional scene art fails on a device.
            try { BuildNoirEnvironment(); ApplyThemePalette(_theme); }
            catch (Exception error) { Debug.LogException(error); }
        }

        private bool IsCompactDevice
        {
            get {
                if(Application.isMobilePlatform)return true;
                #if UNITY_WEBGL && !UNITY_EDITOR
                return Mathf.Min(Screen.width,Screen.height)/Mathf.Max(.1f,LoboWebRenderScale())<720f;
                #else
                return false;
                #endif
            }
        }

        private void Update()
        {
            UpdateRoom();
            UpdateInterrogationClock();
            UpdateThemeLighting();


        }

        private Texture2D CreateNoirGrain()
        {
            const int size = 192;
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, false, true);
            texture.name = "LOBO subtle film grain";
            texture.wrapMode = TextureWrapMode.Repeat;
            texture.filterMode = FilterMode.Bilinear;

            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float nx = (x / (float)(size - 1) - 0.5f) * 2f;
                    float ny = (y / (float)(size - 1) - 0.5f) * 2f;
                    int noise = ((x * 37 + y * 17 + x * y * 3) % 5) - 2;
                    byte red = (byte)Mathf.Clamp(9 + noise, 0, 255);
                    byte green = (byte)Mathf.Clamp(10 + noise, 0, 255);
                    byte blue = (byte)Mathf.Clamp(14 + noise, 0, 255);
                    pixels[y * size + x] = new Color32(red, green, blue, (byte)(48 + 55 * Mathf.Clamp01(nx * nx + ny * ny)));
                }
            }

            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }

        private void BuildDocument()
        {
            _grainTexture = CreateNoirGrain();
            _panelSettings = ScriptableObject.CreateInstance<PanelSettings>();
            _panelSettings.themeStyleSheet = Resources.Load<ThemeStyleSheet>("LoboTheme");
            _panelSettings.scaleMode = PanelScaleMode.ConstantPixelSize;
            ScalePanel();
            _document = gameObject.AddComponent<UIDocument>();
            _document.panelSettings = _panelSettings;
            _root = _document.rootVisualElement;
            _root.style.flexGrow = 1;
            _root.style.backgroundColor = Color.clear;
            _root.style.backgroundImage = Background.FromTexture2D(_grainTexture);
            _root.style.color = _paper;
        }

        private void BuildNoirEnvironment()
        {
            Camera camera = Camera.main;
            if (camera == null)
            {
                var cameraObject = new GameObject("LOBO Noir Camera");
                cameraObject.tag = "MainCamera";
                camera = cameraObject.AddComponent<Camera>();
                cameraObject.transform.position = new Vector3(0f, 3.8f, -9.5f);
                cameraObject.transform.LookAt(new Vector3(0f, 1.5f, 0.7f));
            }

            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = new Color(0.012f, 0.014f, 0.021f);
            camera.fieldOfView = 43f;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 65f;

            Material floor = MakeMaterial(new Color(0.035f, 0.04f, 0.048f), Color.black);
            Material wood = MakeMaterial(new Color(0.105f, 0.062f, 0.038f), Color.black);
            Material board = MakeMaterial(new Color(0.12f, 0.075f, 0.044f), Color.black);
            Material brass = MakeMaterial(new Color(0.43f, 0.25f, 0.10f), new Color(0.18f, 0.075f, 0.018f));
            Material red = MakeMaterial(new Color(0.36f, 0.045f, 0.035f), new Color(0.14f, 0.008f, 0.005f));
            Material paper = MakeMaterial(new Color(0.72f, 0.67f, 0.54f), Color.black);

            _decor = new GameObject("LOBO static room art");
            TextureDesk(floor,wood,board,paper);
            GameObject ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Noir concrete floor";
            ground.transform.SetParent(_decor.transform,true);
            ground.transform.position = new Vector3(0f, -0.02f, 2f);
            ground.transform.localScale = new Vector3(2.2f, 1f, 2.2f);
            ground.GetComponent<Renderer>().sharedMaterial = floor;
            Destroy(ground.GetComponent<Collider>());

            CreateBlock("Investigation desk", new Vector3(0f, 0.76f, 0.6f), new Vector3(8.4f, 0.24f, 4.1f), wood);
            CreateBlock("Cork evidence board", new Vector3(0f, 3.4f, 2.9f), new Vector3(7.5f, 3.4f, 0.18f), board);
            CreateBlock("Desk brass edge", new Vector3(0f, 0.9f, -1.42f), new Vector3(8.45f, 0.045f, 0.05f), brass);

            for (int i = 0; i < 7; i++)
            {
                float x = -2.7f + i * 0.9f;
                GameObject file = CreateBlock(
                    "Evidence folder " + i,
                    new Vector3(x, 0.91f, 0.15f + (i % 2) * 0.65f),
                    new Vector3(0.56f, 0.045f, 0.83f),
                    i % 3 == 0 ? red : paper);
                file.transform.rotation = Quaternion.Euler(0f, (i % 2 == 0 ? -8f : 7f), 0f);
            }

            for (int i = 0; i < 6; i++)
            {
                float x = -2.55f + i * 1.02f;
                GameObject photo = CreateBlock(
                    "Pinned case photo " + i,
                    new Vector3(x, 3.25f + (i % 2) * 0.18f, 2.78f),
                    new Vector3(0.56f, 0.74f, 0.035f),
                    i % 2 == 0 ? paper : red);
                photo.transform.rotation = Quaternion.Euler(0f, 0f, (i % 2 == 0 ? -4f : 4f));
            }

            Vector3[] threadStarts =
            {
                new Vector3(-2.55f, 3.95f, 2.68f),
                new Vector3(-2.2f, 2.85f, 2.68f),
                new Vector3(-1.25f, 3.72f, 2.68f),
                new Vector3(0.1f, 2.88f, 2.68f),
                new Vector3(1.05f, 3.9f, 2.68f)
            };
            Vector3[] threadEnds =
            {
                new Vector3(2.45f, 2.86f, 2.68f),
                new Vector3(2.25f, 3.92f, 2.68f),
                new Vector3(2.7f, 3.15f, 2.68f),
                new Vector3(-2.55f, 3.55f, 2.68f),
                new Vector3(-2.7f, 2.95f, 2.68f)
            };

            for (int i = 0; i < threadStarts.Length; i++)
            {
                CreateThreadLine("Red evidence thread " + i, threadStarts[i], threadEnds[i], red);
                CreateEvidencePin("Brass pin start " + i, threadStarts[i], brass);
                CreateEvidencePin("Brass pin end " + i, threadEnds[i], brass);
            }

            DressRoom(camera, brass, paper, wood);
            BuildInteractiveDeskProps(wood, brass, paper, MakeMaterial(Color.gray, Color.black));
            var key = new GameObject("Noir key light");
            key.transform.position = new Vector3(-3.5f, 6f, -4f);
            key.transform.rotation = Quaternion.Euler(48f, -28f, 0f);
            _keyLight = key.AddComponent<Light>();
            _keyLight.type = LightType.Directional;
            _keyLight.intensity = 1.24f;
            _keyLight.color = new Color(0.64f, 0.72f, 0.86f);
            _keyLight.shadows = IsCompactDevice ? LightShadows.Hard : LightShadows.Soft;

            var lamp = new GameObject("Amber desk lamp");
            lamp.transform.position = new Vector3(3.2f, 2.2f, -0.4f);
            _lampLight = lamp.AddComponent<Light>();
            _lampLight.type = LightType.Point;
            _lampLight.range = 8.5f;
            _lampLight.intensity = 1.45f;
            _lampLight.color = new Color(1f, 0.55f, 0.22f);
            _flickerSeed = UnityEngine.Random.Range(0.05f, 0.95f);

            var particles = new GameObject("Floating dust");
            particles.transform.position = new Vector3(0f, 2.5f, 0.5f);
            var system = particles.AddComponent<ParticleSystem>();
            _dust = system;
            if (_motionReduced) system.Pause();
            var main = system.main;
            main.startLifetime = 12f;
            main.startSpeed = 0.06f;
            main.startSize = 0.025f;
            main.maxParticles = IsCompactDevice ? 36 : 100;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.startColor = new Color(0.88f, 0.66f, 0.38f, 0.5f);
            var emission = system.emission;
            emission.rateOverTime = IsCompactDevice ? 3f : 7f;
            var shape = system.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(12f, 5f, 12f);
            var particleRenderer = particles.GetComponent<ParticleSystemRenderer>();
            particleRenderer.sharedMaterial = MakeMaterial(Color.white, new Color(0.2f, 0.12f, 0.05f));

            BuildStudioProps(brass, paper, wood);
            StaticBatchingUtility.Combine(_decor);
            ApplyGraphics();
            UpdateThemeLighting();
        }

        private void CreateThreadLine(string name, Vector3 start, Vector3 end, Material material)
        {
            var lineObject = new GameObject(name);
            var line = lineObject.AddComponent<LineRenderer>();
            line.useWorldSpace = true;
            line.positionCount = 2;
            line.SetPosition(0, start);
            line.SetPosition(1, end);
            line.startWidth = 0.018f;
            line.endWidth = 0.014f;
            line.numCapVertices = 4;
            line.alignment = LineAlignment.View;
            line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            line.receiveShadows = false;
            line.sharedMaterial = material;
        }

        private void CreateEvidencePin(string name, Vector3 position, Material material)
        {
            GameObject pin = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            pin.name = name;
            if(_decor!=null)pin.transform.SetParent(_decor.transform,true);
            pin.transform.position = position;
            pin.transform.localScale = new Vector3(0.075f, 0.075f, 0.055f);
            pin.GetComponent<Renderer>().sharedMaterial = material;
            Destroy(pin.GetComponent<Collider>());
        }

        private Material MakeMaterial(Color color, Color emission)
        {
            var source = Resources.Load<Material>(emission.maxColorComponent > .001f ? "LoboGlow" : "LoboSurface");
            var material = source != null ? new Material(source) : new Material(Shader.Find("Standard"));
            material.color = color;
            if (emission.maxColorComponent > 0.001f)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", emission);
            }
            return material;
        }

        private GameObject CreateBlock(string name, Vector3 position, Vector3 scale, Material material)
        {
            GameObject block = GameObject.CreatePrimitive(PrimitiveType.Cube);
            block.name = name;
            if(_decor!=null)block.transform.SetParent(_decor.transform,true);
            block.transform.position = position;
            block.transform.localScale = scale;
            block.GetComponent<Renderer>().sharedMaterial = material;
            Destroy(block.GetComponent<Collider>());
            return block;
        }

        private VisualElement NewRoot()
        {
            _root.Clear();
            _menuNav = _menuFooter = _gameNav = null;
            _root.style.flexDirection = FlexDirection.Column;
            float inset = IsCompactDevice ? 5f : 10f;
            _root.style.paddingLeft = _root.style.paddingRight = _root.style.paddingTop = _root.style.paddingBottom = inset;

            var top = new VisualElement();
            top.AddToClassList("lobo-topbar");
            top.style.flexWrap = Wrap.Wrap;
            top.style.flexShrink = 0;
            if (IsCompactDevice) {
                top.style.paddingTop = top.style.paddingBottom = 5;
                top.style.paddingLeft = top.style.paddingRight = 7;
                top.style.marginBottom = 5;
            }

            var brandWrap = new VisualElement();
            var brand = new Label("LOBO  /  TAJNE AKTA");
            brand.style.whiteSpace = WhiteSpace.Normal;
            brand.style.color = _screen=="menu"?MenuAccent:_amber;
            brand.style.fontSize = IsCompactDevice ? 15f : 18f;
            brandWrap.style.flexShrink = 1;
            brandWrap.style.minWidth = 0;
            brand.style.unityFontStyleAndWeight = FontStyle.Bold;
            brandWrap.Add(brand);

            LoboThemePalette p = _activePalette ?? LoboThemePalettes.Get(_theme);
            _themeTagLabel = new Label(p.District.ToUpperInvariant() + "  /  " + p.StampCode);
            _themeTagLabel.style.color = _muted;
            _themeTagLabel.style.fontSize = 10f;
            _themeTagLabel.style.whiteSpace = WhiteSpace.Normal;
            brandWrap.Add(_themeTagLabel);
            top.Add(brandWrap);

            var status = new Label(_busy ? "ŁĄCZENIE Z CENTRALĄ…" : "NOCNA ZMIANA");
            status.style.color = _muted;
            status.style.fontSize = 10f;
            status.style.unityFontStyleAndWeight = FontStyle.Bold;
            if (Screen.width / Mathf.Max(.1f, _panelSettings.scale) >= 680) top.Add(status);

            _root.Add(top);
            if (_screen == "menu" && !_busy) DrawMenuNavigation(_root);
            DrawActiveRoomBanner(_root);

            _body = new ScrollView(ScrollViewMode.Vertical);
            _body.style.flexGrow = 1f;
            _body.style.minHeight = 0;
            _body.style.paddingLeft = 4f;
            _body.style.paddingRight = 4f;
            _root.Add(_body);
            _body.style.maxWidth = _screen == "menu" ? 980 : 1080;
            _body.style.width = Length.Percent(100);
            _body.style.alignSelf = Align.Center;
            _body.style.backgroundColor = new Color(.022f,.036f,.048f,.72f);
            _body.style.paddingTop = IsCompactDevice ? 6 : 12;
            _body.style.paddingBottom = IsCompactDevice ? 12 : 36;
            _body.verticalScroller.style.width = IsCompactDevice ? 5 : 9;
            _body.verticalScroller.lowButton.style.display = DisplayStyle.None;
            _body.verticalScroller.highButton.style.display = DisplayStyle.None;
            _body.verticalScroller.style.backgroundColor = new Color(.05f,.08f,.1f);
            _body.style.paddingLeft = _body.style.paddingRight = IsCompactDevice ? 5 : 12;

            _interrogationTimerLabel = null; _interrogationTimerFill = null;
            _privateVoteTimerLabel = null; _privateVoteTimerFill = null;
            _vignette = new VisualElement();
            _vignette.pickingMode = PickingMode.Ignore;
            _vignette.AddToClassList("lobo-vignette");
            float vignetteWidth = IsCompactDevice ? 3f : 10f;
            _vignette.style.borderLeftWidth = _vignette.style.borderRightWidth = _vignette.style.borderTopWidth = _vignette.style.borderBottomWidth = vignetteWidth;
            _root.Add(_vignette);

            InstallOfficeView(top);
            return _body;
        }

        private VisualElement Surface(VisualElement parent, string title = null)
        {
            var card = new VisualElement();
            var themePanel=(_activePalette??LoboThemePalettes.Get(_theme)).Panel;
            card.style.backgroundColor = new Color(themePanel.R,themePanel.G,themePanel.B,.96f);
            card.style.paddingLeft = card.style.paddingRight = IsCompactDevice ? 10f : 18f;
            card.style.paddingTop = card.style.paddingBottom = IsCompactDevice ? 9f : 15f;
            card.style.marginBottom = IsCompactDevice ? 7f : 12f;
            card.style.borderTopWidth = 1f;
            card.style.borderBottomWidth = 1f;
            card.style.borderLeftWidth = 1f;
            card.style.borderRightWidth = 1f;
            Color rim=_screen=="menu"?MenuAccent:_amber;
            card.style.borderTopColor = new Color(rim.r,rim.g,rim.b,.48f);
            card.style.borderBottomColor = new Color(1f, 1f, 1f, 0.045f);
            card.style.borderLeftColor = new Color(1f, 1f, 1f, 0.045f);
            card.style.borderRightColor = new Color(1f, 1f, 1f, 0.045f);
            card.style.borderTopLeftRadius = 10f;
            card.style.borderTopRightRadius = 10f;
            card.style.borderBottomLeftRadius = 10f;
            card.style.borderBottomRightRadius = 10f;

            if (!string.IsNullOrEmpty(title))
            {
                var heading = new Label(title.ToUpperInvariant());
                heading.style.color = _screen=="menu"?MenuAccent:_amber;
                heading.style.fontSize = 12f;
                heading.style.unityFontStyleAndWeight = FontStyle.Bold;
                heading.style.marginBottom = 10f;
                card.Add(heading);
            }
            parent.Add(card);
            return card;
        }

        private Label Text(VisualElement parent, string value, int size = 14, bool strong = false, Color? color = null)
        {
            var label = new Label(value ?? "");
            label.style.fontSize = Mathf.Max(13, size);
            label.style.flexShrink = 1;
            label.style.color = color ?? _paper;
            label.style.whiteSpace = WhiteSpace.Normal;
            if (strong) label.style.unityFontStyleAndWeight = FontStyle.Bold;
            label.style.marginBottom = 5f;
            parent.Add(label);
            return label;
        }

        private Button Action(VisualElement parent, string label, Action callback, bool primary = false)
        {
            var button = new Button(() =>
            {
                _audio?.UnlockOnUserGesture();
                callback?.Invoke();
            });
            button.text = label;
            button.style.minHeight = 48f;
            button.style.whiteSpace = WhiteSpace.Normal;
            button.style.maxWidth = Length.Percent(100);
            button.SetEnabled(!_busy);
            button.style.paddingLeft = 13f;
            button.style.paddingRight = 13f;
            button.style.paddingTop = 8f;
            button.style.paddingBottom = 8f;
            button.style.marginLeft = 0f;
            button.style.marginRight = 7f;
            button.style.marginBottom = 7f;
            Color primaryColor=_screen=="menu"?MenuAccent:_amber;
            button.style.backgroundColor = primary ? primaryColor : new Color(0.12f, 0.15f, 0.18f);
            button.style.color = primary ? new Color(0.08f, 0.065f, 0.05f) : _paper;
            button.style.unityFontStyleAndWeight = FontStyle.Bold;
            button.style.fontSize = 14f;
            button.style.borderTopWidth = 1f;
            button.style.borderBottomWidth = 1f;
            button.style.borderLeftWidth = 1f;
            button.style.borderRightWidth = 1f;
            Color edge = new Color(.38f,.43f,.45f,.65f);
            button.style.borderTopColor = button.style.borderBottomColor = button.style.borderLeftColor = button.style.borderRightColor = edge;
            button.RegisterCallback<FocusInEvent>(evt=>button.style.borderTopColor=button.style.borderBottomColor=button.style.borderLeftColor=button.style.borderRightColor=Color.white);
            button.RegisterCallback<FocusOutEvent>(evt=>button.style.borderTopColor=button.style.borderBottomColor=button.style.borderLeftColor=button.style.borderRightColor=edge);
            button.style.borderTopLeftRadius = 7f;
            button.style.borderTopRightRadius = 7f;
            button.style.borderBottomLeftRadius = 7f;
            button.style.borderBottomRightRadius = 7f;
            var normal = button.style.backgroundColor;
            button.RegisterCallback<PointerEnterEvent>(evt => button.style.backgroundColor =
                primary ? Color.Lerp(primaryColor,Color.white,.20f) : Color.Lerp(new Color(.12f,.15f,.18f),primaryColor,.23f));
            button.RegisterCallback<PointerLeaveEvent>(evt => button.style.backgroundColor = normal);
            parent.Add(button);
            return button;
        }

        private int _menuSection;
        private VisualElement _menuNav, _menuFooter;
        private readonly string[] _menuTabs = { "GRAJ", "SCENARIUSZE", "KAMPANIA", "ONLINE", "PROFIL", "OPCJE" };
        private readonly string[] _menuTitles = { "Nocny dyżur", "Archiwum scenariuszy", "Kampania", "Pokoje online", "Profil śledczego", "Ustawienia" };
        private readonly string[] _menuCaptions = {
            "Wybierz tryb, klimat i otwórz akta. Możesz wznowić zapisaną sprawę.",
            "Otwórz gotową sprawę z katalogu lub wylosuj scenariusz.",
            "Odkrywaj kolejne akty, awansuj i zdobywaj osiągnięcia.",
            "Dołącz po kodzie lub utwórz pokój. Tryby specjalistyczne dostępne także w kliencie webowym.",
            "Twoja historia, ranga i najlepsze wyniki w centrali.",
            "Dostosuj lektora, efekty, grafikę i ułatwienia dostępu."
        };

        private void SelectMenuSection(int index)
        {
            _menuSection = Mathf.Clamp(index, 0, _menuTabs.Length - 1);
            _remotePanelOpen = _menuSection == 3;
            _cloudArchiveOpen = _menuSection == 4;
            if (_cloudArchiveOpen && _cloudArchiveData == null && !_cloudArchiveLoading)
            {
                RefreshCloudArchive();
                return;
            }
            ShowMenu();
        }

        private void DrawMenuNavigation(VisualElement parent)
        {
            var bar = new VisualElement();
            _menuNav=bar;
            bar.style.flexDirection = FlexDirection.Row;
            bar.style.flexWrap = Wrap.Wrap;
            bar.style.justifyContent = Justify.Center;
            bar.style.width = Length.Percent(100);
            bar.style.maxWidth = 980;
            bar.style.alignSelf = Align.Center;
            bar.style.flexShrink = 0;
            bar.style.marginBottom = 5;
            bar.style.paddingLeft = bar.style.paddingRight = 5;
            bar.style.paddingTop = 3;
            bar.style.backgroundColor = new Color(.028f,.039f,.05f,.97f);
            parent.Add(bar);
            for (int i=0;i<_menuTabs.Length;i++)
            {
                int index=i;
                bool selected=index==_menuSection;
                var button=Action(bar,_menuTabs[i]+(index==3 && _remoteRoom!=null ? " •" : ""),()=>SelectMenuSection(index),selected);
                button.style.minHeight=42;
                button.style.marginLeft=0;
                button.style.marginBottom=5;
                button.style.paddingLeft=button.style.paddingRight=3;
                button.style.fontSize=13;
                button.style.flexShrink=0;
                if(selected){
                    button.style.backgroundColor=MenuAccent;
                    button.style.borderBottomWidth=3;
                    button.style.borderBottomColor=_paper;
                    button.RegisterCallback<PointerLeaveEvent>(_=>button.style.backgroundColor=MenuAccent);
                }
            }
            bar.RegisterCallback<GeometryChangedEvent>(evt=>{
                float width=evt.newRect.width-10;
                int columns=LoboClientRules.MenuNavigationColumns(width);
                float itemWidth=Mathf.Floor((width-5*(columns-1)-2)/columns);
                for(int i=0;i<bar.childCount;i++){
                    bar[i].style.width=Mathf.Max(0,itemWidth);
                    bar[i].style.marginRight=i%columns==columns-1?0:5;
                }
            });
        }

        private void DrawThemePicker(VisualElement parent)
        {
            var card=Surface(parent,"Klimat sprawy");
            DrawWorldCarousel(card);
            if(_theme=="custom"){
                var custom=new TextField("Własne miejsce akcji"){value=_customTheme,maxLength=80};
                custom.RegisterValueChangedCallback(evt=>_customTheme=evt.newValue);
                card.Add(custom);
            }
            var chosen=_catalogEntries.FirstOrDefault(c=>c.id==_presetId);
            Text(card,chosen!=null?"Wybrana sprawa: "+chosen.title : string.IsNullOrEmpty(_presetId)?"Nowa sprawa AI":"Wybrana sprawa z archiwum",14,true,_amber);
            if(!string.IsNullOrEmpty(_presetId)) Action(card,"NOWA SPRAWA AI",()=>{_presetId="";ShowMenu();});
            if(_menuSection==0)Action(card,"WYBIERZ GOTOWY SCENARIUSZ",()=>SelectMenuSection(1));
        }

        private void ShowMenu()
        {
            _screen = "menu";
            VisualElement body = NewRoot();
            var marquee = Surface(body);
            if(_menuSection==0) DrawMenuIllustration(marquee);
            Text(marquee, "WYDZIAŁ SPRAW NIEWYJAŚNIONYCH  /  02:17", 12, true, MenuAccent);
            Text(marquee,_menuTitles[_menuSection], 27, true);
            Text(marquee,_menuCaptions[_menuSection], 14);
            if(_menuSection==0) Text(marquee,"Zamknięte akta: "+PlayerPrefs.GetInt("lobo.cases",0)+"  •  Rekord: "+PlayerPrefs.GetInt("lobo.best",0)+" pkt",13,false,_muted);
            if (_busy) { Text(body, _status, 16, true, _amber); return; }
            if (!string.IsNullOrEmpty(_status)) Text(body, _status, 13, false, _amber);
            switch (_menuSection)
            {
                case 1:
                    DrawThemePicker(body);
                    DrawArchive(body);
                    Action(body, "PRZEJDŹ DO STARTU GRY",()=>SelectMenuSection(0),true);
                    return;
                case 2:
                    DrawCampaignPanel(body,true);
                    return;
                case 3:
                    DrawRemoteRoomsPanel(body);
                    return;
                case 4:
                    DrawCloudArchivePanel(body);
                    return;
                case 5:
                    DrawMenuSettings(body);
                    return;
            }

            if (!string.IsNullOrEmpty(_savedSummary))
            {
                var resumeCard = Surface(body, "Zapisana sprawa offline");
                AddStamp(resumeCard, "DO WZNOWIENIA", "teal");
                Text(resumeCard, _savedSummary, 14, true, _paper);
                var resumeRow = new VisualElement();
                resumeRow.style.flexDirection = FlexDirection.Row;
                resumeRow.style.flexWrap = Wrap.Wrap;
                resumeCard.Add(resumeRow);
                Action(resumeRow, "WZNÓW SPRAWĘ", ResumeSavedCase, true);
                Action(resumeRow, "USUŃ ZAPIS", () => {
                    _screen="confirm";
                    var confirm=Surface(NewRoot(),"Usunąć zapis offline?");
                    Text(confirm,"Nie będzie można wznowić zapisanej sprawy.");
                    Action(confirm,"ZACHOWAJ",ShowMenu,true);
                    Action(confirm,"USUŃ",()=>{ClearSavedCase();ShowMenu();});
                });
            }


            var modeCard = Surface(body, "Wybierz tryb rozgrywki");
            var modeGrid = new VisualElement();
            modeGrid.style.flexDirection = FlexDirection.Row;
            modeGrid.style.flexWrap = Wrap.Wrap;
            modeCard.Add(modeGrid);

            for (int i = 0; i < _modeIds.Length; i++)
            {
                string modeId = _modeIds[i];
                string label = _modeLabels[i];
                string detail=modeId=="solo_noir"?"Śledztwo":modeId=="solo_action"?"Decyzje":modeId=="solo_interrogate"?"Zeznania":"Wspólna gra";
                string icon=modeId=="solo_noir"?"notatka":modeId=="solo_action"?"klucz":modeId=="solo_interrogate"?"telefon":"badge";
                var modeButton=MenuTile(modeGrid,label,detail,LoboIcons.GetCategoryIcon(icon),_mode==modeId,false,()=>
                {
                    _mode = modeId;
                    if (modeId == "pass_play" && _seats.Count < 2)
                    {
                        while (_seats.Count < 2)
                            _seats.Add(new Seat { Name = "Gracz " + (_seats.Count + 1) });
                    }
                    RefreshMenuKeepingScroll();
                });
                modeButton.style.flexGrow = 0;
                // Unity's default button margin otherwise pushes the last tile onto a new row.
                modeButton.style.marginLeft = 0;
                modeButton.style.paddingLeft = modeButton.style.paddingRight = 5;
                modeButton.style.fontSize = 15;
            }
            modeGrid.RegisterCallback<GeometryChangedEvent>(evt =>
            {
                float width = evt.newRect.width;
                int columns = LoboClientRules.MenuColumns(width);
                for (int i = 0; i < modeGrid.childCount; i++)
                {
                    var tile = modeGrid[i];
                    float gap = i % columns == columns - 1 ? 0f : 8f;
                    tile.style.marginRight = gap;
                    // Leave room for fractional pixels at non-integer panel scales.
                    float tileWidth = Mathf.Floor((width - 2f - 8f * (columns - 1)) / columns);
                    tile.style.width = Mathf.Max(0f, tileWidth);

                }
            });

            Text(modeCard, Briefing(), 14, false, _paper);
            string modePlayers = _mode == "pass_play" ? "2–8 osób · jedno urządzenie · prywatne role" : "1 osoba · gra na tym urządzeniu";
            Text(modeCard, modePlayers, 13, true, MenuAccent);
            Text(modeCard, "Pokoje i tryby dla większej grupy znajdziesz w zakładce ONLINE.", 13, false, _muted);
            DrawThemePicker(body);
            if (_mode == "pass_play") DrawSeatSetup(Surface(body, "Obsada przy stole"));
            // Keep the main action visible while the setup card scrolls.
            _menuFooter=new VisualElement();
            _menuFooter.style.flexShrink=0;
            _menuFooter.style.paddingTop=6;
            _menuFooter.style.paddingLeft=_menuFooter.style.paddingRight=10;
            _menuFooter.style.backgroundColor=new Color(.025f,.034f,.046f,.98f);
            _root.Insert(_root.IndexOf(_body)+1,_menuFooter);
            var startButton=Action(_menuFooter,"OTWÓRZ AKTA  /  "+_modeLabels[Array.IndexOf(_modeIds,_mode)].ToUpperInvariant(),StartNewCase,true);
            startButton.style.minHeight=52;
            startButton.style.marginRight=startButton.style.marginLeft=0;
            startButton.style.fontSize=16;
            startButton.style.backgroundColor=MenuAccent;
            startButton.RegisterCallback<PointerLeaveEvent>(_=>startButton.style.backgroundColor=MenuAccent);
            FrameOffice();
        }

        private void DrawMenuSettings(VisualElement body)
        {
            var settingsCard = Surface(body, "Narracja i trudność");
            settingsCard.SetEnabled(!_busy);
            var narrators = new List<string> { "Noir", "Kronikarz", "Reporter", "Przyrodniczy", "Wujek" };
            var narratorIds = new[] { "noir", "kronikarz", "reporter", "przyrodniczy", "wujek" };
            int narratorIndex = Math.Max(0, Array.IndexOf(narratorIds, _narrator));
            var narrator = new DropdownField("Narrator", narrators, narratorIndex);
            narrator.style.marginBottom = 10f;
            narrator.RegisterValueChangedCallback(evt =>
            {
                int index = narrators.IndexOf(evt.newValue);
                if (index >= 0) _narrator = narratorIds[index];
            });
            settingsCard.Add(narrator);

            var intensity = new Slider("Intensywność", 1f, 4f);
            intensity.value = _settings.intensity;
            intensity.showInputField = true;
            intensity.style.marginBottom = 8f;
            intensity.RegisterValueChangedCallback(evt => _settings.intensity = Mathf.Clamp(Mathf.RoundToInt(evt.newValue), 1, 4));
            settingsCard.Add(intensity);

            settingsCard=Surface(body,"Dźwięk i napisy");

            var audioToggle = new Toggle("Lektor AI — narracja po polsku");
            audioToggle.value = _settings.audioEnabled;
            audioToggle.RegisterValueChangedCallback(evt => { _settings.audioEnabled = evt.newValue; if (!evt.newValue) _tts.Stop(); });
            settingsCard.Add(audioToggle);

            var subtitleToggle = new Toggle("Tylko napisy — wycisz lektora");
            subtitleToggle.value = _settings.subtitlesOnly;
            subtitleToggle.RegisterValueChangedCallback(evt => {
                _settings.subtitlesOnly = evt.newValue;
                if (evt.newValue) _tts.Stop();
                PlayerPrefs.SetInt("lobo.captions",evt.newValue ? 1 : 0);
                PlayerPrefs.Save();
            });
            settingsCard.Add(subtitleToggle);

            var voiceVolume = new Slider("Głośność lektora", 0f, 1f);
            voiceVolume.value = _settings.sfxVolume;
            voiceVolume.RegisterValueChangedCallback(evt => _settings.sfxVolume = evt.newValue);
            settingsCard.Add(voiceVolume);
            var speechRate = new Slider("Tempo lektora", .75f, 1.35f) { value = _settings.speechRate };
            speechRate.RegisterValueChangedCallback(evt => _settings.speechRate = evt.newValue);
            settingsCard.Add(speechRate);

            settingsCard=Surface(body,"Dostępność");
            var still = new Toggle("Ogranicz ruch i migotanie") { value = _motionReduced };
            still.RegisterValueChangedCallback(evt => {
                _motionReduced = evt.newValue;
                PlayerPrefs.SetInt("lobo.still", _motionReduced ? 1 : 0);
                PlayerPrefs.Save();
                ApplyGraphics();
            });
            settingsCard.Add(still);
            settingsCard=Surface(body,"Efekty i otoczenie");
            var sfxToggle = new Toggle("Efekty dźwiękowe (maszyna, stempel, bicie serca)") { value = _sfxEnabled };
            sfxToggle.RegisterValueChangedCallback(evt =>
            {
                _sfxEnabled = evt.newValue;
                PlayerPrefs.SetInt("lobo.sfx", _sfxEnabled ? 1 : 0);
                PlayerPrefs.Save();
                UpdateAudioConfig();
                if (_sfxEnabled) _audio?.PlayStamp();
            });
            settingsCard.Add(sfxToggle);

            var ambientToggle = new Toggle("Deszcz i klimat biura") { value = _ambientEnabled };
            ambientToggle.RegisterValueChangedCallback(evt =>
            {
                _ambientEnabled = evt.newValue;
                PlayerPrefs.SetInt("lobo.ambient", _ambientEnabled ? 1 : 0);
                PlayerPrefs.Save();
                UpdateAudioConfig();
            });
            settingsCard.Add(ambientToggle);

            var ambientVol = new Slider("Głośność deszczu", 0f, 1f) { value = _ambientVolume };
            ambientVol.RegisterValueChangedCallback(evt =>
            {
                _ambientVolume = evt.newValue;
                PlayerPrefs.SetFloat("lobo.ambient_vol", _ambientVolume);
                UpdateAudioConfig();
            });
            settingsCard.Add(ambientVol);

            settingsCard=Surface(body,"Pass & Play");
            var timerLabels = new List<string> { "Bez limitu", "30 sekund", "60 sekund", "90 sekund" };
            int timerIdx = Math.Max(0, Array.IndexOf(LoboClientRules.VoteTimerPresets, _voteTimerPresetSeconds));
            var voteTimer = new DropdownField("Zegar głosu (Pass & Play)", timerLabels, timerIdx);
            voteTimer.RegisterValueChangedCallback(evt =>
            {
                int idx = timerLabels.IndexOf(evt.newValue);
                if (idx >= 0)
                {
                    _voteTimerPresetSeconds = LoboClientRules.VoteTimerPresets[idx];
                    PlayerPrefs.SetInt("lobo.vote_timer", _voteTimerPresetSeconds);
                    PlayerPrefs.Save();
                }
            });
            settingsCard.Add(voteTimer);

            var sabotageToggle = new Toggle("Cichy sabotaż w Pass & Play") { value = _settings.mechanics.silentSabotage };
            sabotageToggle.RegisterValueChangedCallback(evt => _settings.mechanics.silentSabotage = evt.newValue);
            settingsCard.Add(sabotageToggle);

            DrawGraphicsSettings(Surface(body,"Grafika i wydajność"));
        }

        private void DrawSeatSetup(VisualElement parent)
        {
            for (int i = 0; i < _seats.Count; i++)
            {
                int seatIndex = i;
                var field = new TextField("Gracz " + (i + 1));
                field.maxLength = 40;
                field.value = _seats[i].Name;
                field.RegisterValueChangedCallback(evt => _seats[seatIndex].Name = evt.newValue);
                parent.Add(field);
            }

            var row = new VisualElement();
            row.style.flexDirection = FlexDirection.Row;
            row.style.flexWrap = Wrap.Wrap;
            parent.Add(row);

            Action(row, "＋ DODAJ GRACZA", () =>
            {
                if (_seats.Count < LoboClientRules.LocalSeatLimit)
                {
                    _seats.Add(new Seat { Name = "Gracz " + (_seats.Count + 1) });
                    ShowMenu();
                }
            });
            Action(row, "－ USUŃ OSTATNIEGO", () =>
            {
                if (_seats.Count > 2)
                {
                    _seats.RemoveAt(_seats.Count - 1);
                    ShowMenu();
                }
            });
        }

        private void StartNewCase()
        {
            if (_busy) return;
            if (_mode == "pass_play")
            {
                for (int i=0; i<_seats.Count; i++)
                    _seats[i].Name = string.IsNullOrWhiteSpace(_seats[i].Name) ? "Gracz " + (i+1) : _seats[i].Name.Trim();
                if (_seats.Count < 2 || _seats.Count > LoboClientRules.LocalSeatLimit)
                {
                    _status = "BŁĄD: Pass & Play wymaga od dwóch do ośmiu graczy.";
                    ShowMenu();
                    return;
                }
                StartCoroutine(PreparePassAndPlay());
                return;
            }
            _seats.Clear();
            CreateCase();
        }

        private IEnumerator PreparePassAndPlay()
        {
            _busy = true;
            _status = "Tworzenie oddzielnych tożsamości uczestników…";
            ShowMenu();

            for (int i = 0; i < _seats.Count; i++)
            {
                bool completed = false;
                string error = null;
                LoboFirebaseIdentity identity = null;

                yield return _firebase.SignInAnonymously(
                    value => { identity = value; completed = true; },
                    message => { error = message; completed = true; });

                while (!completed) yield return null;
                if (!string.IsNullOrEmpty(error) || identity == null)
                {
                    _busy = false;
                    _status = "BŁĄD FIREBASE: " + (error ?? "Nie utworzono tożsamości.");
                    ShowMenu();
                    yield break;
                }

                _seats[i].Identity = identity;
                _seats[i].SealedRole = "";
                _seats[i].IsRevealed = false;
            }

            _busy = false;
            CreateCase();
        }

        private void CreateCase()
        {
            _tts.Stop();
            _busy = true;
            _status = string.IsNullOrEmpty(_presetId) ? "Centrala otwiera akta i pieczętuje rozwiązanie…" : "Centrala otwiera wybrany scenariusz…";
            _settings.reducedMotion = _motionReduced;
            ShowMenu();
            _settings.mode = _mode;
            _settings.theme = _theme;
            _settings.narrator = _narrator;
            _settings.customTheme = _theme == "custom" ? _customTheme : "";
            _settings.intensity = Mathf.Clamp(_settings.intensity, 1, 4);

            var players = new List<LoboPlayerSummary>();
            foreach (Seat seat in _seats)
            {
                if (_mode != "pass_play" || seat.Identity == null) continue;
                players.Add(new LoboPlayerSummary
                {
                    uid = seat.Identity.Uid,
                    nick = string.IsNullOrWhiteSpace(seat.Name) ? "Gracz" : seat.Name.Trim(),
                    trait = "",
                    isSpectator = false
                });
            }

            var request = new LoboIntroRequest
            {
                settings = _settings,
                presetId = _presetId,
                players = players.ToArray(),
                pastThemes = _usedThemes.ToArray()
            };
            string json = StripEmptyOptional(JsonUtility.ToJson(request));
            StartCoroutine(_api.CreateCase(json, OnCaseCreated, OnApiError));
        }

        private void OnCaseCreated(string json)
        {
            _busy = false;
            try { _caseData = JsonUtility.FromJson<LoboIntroResponse>(json); }
            catch (Exception) { _caseData = null; }
            if (_caseData == null || string.IsNullOrEmpty(_caseData.solutionBlob))
            {
                _status = "BŁĄD: serwer zwrócił niekompletne akta.";
                ShowMenu();
                return;
            }

            Dictionary<string, string> sealedRoles = ExtractStringMap(json, "sealedSecrets");
            foreach (Seat seat in _seats)
            {
                string role;
                seat.SealedRole = seat.Identity != null && sealedRoles.TryGetValue(seat.Identity.Uid, out role) ? role : "";
                seat.IsRevealed = false;
                seat.RevealedRole = "";
                seat.VoteTarget = "";
            }

            // Refuse an incomplete mode payload before drawing a game with no legal finish.
            if ((_mode == "pass_play" && (_seats.Count < 2 || _seats.Any(s => s.Identity == null || string.IsNullOrEmpty(s.SealedRole))))
                || (_mode == "solo_action" && (_caseData.actionScenes == null || _caseData.actionScenes.Length == 0 || _caseData.actionScenes.Any(s => s == null || s.choices == null || !s.choices.Any(c=>c!=null))))
                || (_mode == "solo_interrogate" && (_caseData.interrogationRounds == null || _caseData.interrogationRounds.Length == 0 || _caseData.interrogationRounds.Take(5).Any(r => r == null || r.statements == null || r.statements.Length < 2))))
            {
                _caseData = null;
                _status = "BŁĄD: centrala nie dostarczyła pełnego zestawu scen, zeznań lub ról dla wybranego trybu. Wybierz nową sprawę.";
                ShowMenu();
                return;
            }

            _usedThemes.Add(string.IsNullOrEmpty(_caseData.themeKey) ? _theme : _caseData.themeKey);
            if (_usedThemes.Count > 20) _usedThemes.RemoveAt(0);
            _currentSeatIndex = _currentVoterIndex = 0; _ballotOpen = false;
            _showSecret = false;
            _question = _notebook = _dispatch = "";
            _interrogationDeadline = -1; _interrogationTimerLabel = null;
            _nerves = 20;
            _links.Clear();
            _revealedEvidence.Clear();
            _fileTab = 0;
            foreach (var e in _caseData.evidence ?? new LoboEvidence[0])
                if (e != null && e.isRevealed && !e.burned) _revealedEvidence.Add(e.id);

            _burnedEvidence.Clear();
            _previousQuestions.Clear();
            _actionNotes.Clear();
            _interrogationChoices.Clear();
            _latestTwist = null;
            _finale = null;
            _round = 1;
            _actionsRemaining = LoboClientRules.StartingActionBudget;
            _actionsSpent = 0;
            _nightFileHintUsed = false;
            _nightFileChoice = "";
            _nightFileResolution = "";
            _heat = 22;
            _suspicion = 20;
            _score = 0;
            _confrontBonus = 0;
            _confrontMistakes = 0;
            _twistsUsed = _scansUsed = _timePenaltySeconds = 0;
            _testedEvidencePairs.Clear();
            _witnessMemory.Clear();
            _actionSceneIndex = 0;
            _interrogationRoundIndex = 0;
            _selectedSuspectId = "";
            _selectedEvidenceId = "";
            _selectedMethod = "";
            _selectedMotive = "";
            _hardcoreFailed = false;
            _introStep = 0;
            _introActive = _mode != "pass_play";
            _dispatchAct = 1;
            ResetLab();
            var roles = LoboClientRules.AssignTableRoles(_seats.Count, UnityEngine.Random.Range(0, 100000));
            for (int i = 0; i < roles.Length; i++)
            {
                _seats[i].TableRole = roles[i];
                _seats[i].AbilityUsed = false;
            }
            _dispatchAct1Choice = _dispatchAct2Choice = _dispatchAct3Choice = _dispatchPressLine = _dispatchSummary = "";
            _dispatchEpisode = null;
            _boardThreads.Clear();
            _boardAnalysis = new LoboBoardAnalysisReport();
            _runoffRound = 0;
            _runoffCandidates.Clear();
            _sabotageUsed = 0;
            _sabotageHint = "";
            _voteDeadline = -1f;
            SyncWitnessStatesFromCase();
            RebuildDynamicThreads3D();
            ApplyThemePalette(_theme);
            _startedAt = Time.realtimeSinceStartup;
            _screen = "game";
            _status = _caseData.fallbackUsed ? (string.IsNullOrWhiteSpace(_caseData.fallbackReason) ? "Sprawa z archiwum." : _caseData.fallbackReason) + " Zacznij od dowodów." : "Akta wygenerowane. Każda czynność zostawia ślad.";
            _audio?.PlayPaperFlip();
            SaveCurrentProgress();
            ShowGame();
            SpeakNarration(_caseData.title + ". " + _caseData.spark + " " + _caseData.narration);
        }

        private void OnApiError(string message)
        {
            _busy = false;
            _status = "BŁĄD: " + (message ?? "Brak odpowiedzi").SubstringSafe(220);
            if (_screen == "menu" || _caseData == null) ShowMenu();
            else ShowGame();
        }

        private void ShowGame()
        {
            if (_caseData == null)
            {
                ShowMenu();
                return;
            }

            _screen = "game";
            VisualElement body = NewRoot();
            // A secret is shown behind its own privacy curtain; the rest of the
            // interface is not rendered until the player closes the envelope.
            if (_mode == "pass_play" && _showSecret && _seats.Count > 0) {
                var current = _seats[Mathf.Clamp(_currentSeatIndex,0,_seats.Count-1)];
                var curtain = Surface(body,"Tylko dla gracza: " + current.Name);
                curtain.style.backgroundColor = new Color(.035f,.055f,.065f,1f);
                Text(curtain,"PRYWATNA KOPERTA",25,true,_amber);
                Text(curtain,current.RevealedRole,17,true);
                var skill = LoboClientRules.GetTableRole(current.TableRole);
                Action(curtain, skill.Label + " / " + skill.AbilityTitle, ApplyTableRoleAbility)
                    .SetEnabled(!current.AbilityUsed && !_hardcoreFailed);
                Text(curtain,"Po przeczytaniu ukryj rolę i przekaż urządzenie następnej osobie.",14,false,_muted);
                Action(curtain,"ZAMKNIJ KOPERTĘ I PRZEKAŻ",()=>{ _showSecret=false; _currentSeatIndex=(_currentSeatIndex+1)%_seats.Count; ShowGame(); },true);
                return;
            }
            if (_mode == "pass_play" && _ballotOpen && _currentVoterIndex < _seats.Count)
            {
                DrawPrivateVoteCurtain(body);
                return;
            }
            if (_introActive && _mode != "pass_play")
            {
                DrawIntroSequence(body);
                return;
            }
            if (!_busy) DrawGameNavigation();
            // Fixed-round modes get their actual challenge before the lengthy case file.
            if (!_busy && (!_hardcoreFailed || _mode == "pass_play") && _fileTab == 0) {
                if (_mode == "solo_action") DrawActionScene(body);
                else if (_mode == "solo_interrogate") DrawInterrogationRound(body);
                else if (_mode == "pass_play") DrawPassAndPlay(body);
            }
            var hero = Surface(body);
            if (_fileTab != 0 && IsCompactDevice) { hero.style.paddingTop = hero.style.paddingBottom = 6; }
            if (_fileTab == 0 && _mode == "solo_noir") DrawMenuIllustration(hero);
            var heroLine = new VisualElement();
            heroLine.style.flexDirection = FlexDirection.Row;
            heroLine.style.justifyContent = Justify.SpaceBetween;
            heroLine.style.alignItems = Align.Center;
            heroLine.style.flexWrap = Wrap.Wrap;
            hero.Add(heroLine);

            Text(heroLine, "SPRAWA  /  " + (_caseData.settingLabel ?? _themeLabels[Array.IndexOf(_themeIds, _theme)]).ToUpperInvariant(), 10, true, _amber);
            Text(heroLine, "AKTA " + (_caseData.caseId ?? "").ToUpperInvariant(), 10, false, _muted);

            Text(hero, _caseData.title, _fileTab == 0 ? 27 : 17, true, _paper);
            if (_fileTab == 0) Text(hero, _caseData.spark, 15, true, _amber);
            if (_fileTab == 0) Text(hero, _caseData.narration, 15, false, _paper);

            var stats = new VisualElement();
            stats.style.flexDirection = FlexDirection.Row;
            stats.style.flexWrap = Wrap.Wrap;
            hero.Add(stats);
            if (_fileTab == 0) {
                StatChip(stats, "RUNDA", _round.ToString());
                StatChip(stats, "AKCJE ŚLEDCZE", _actionsRemaining + "/" + LoboClientRules.StartingActionBudget);
                StatChip(stats, "NAPIĘCIE", _heat + "%");
                StatChip(stats, "PUNKTY", _score.ToString());
                StatChip(stats, "DOWODY", UsableEvidenceCount() + "/" + (_caseData.evidence == null ? 0 : _caseData.evidence.Length));
                StatChip(stats, "ZWROTY", _twistsUsed + "/" + _settings.rounds);
                DrawMeter(hero,"NAPIĘCIE",_heat,new Color(.90f,.44f,.24f));
                DrawModeProgress(hero);
            } else {
                Text(stats, "RUNDA " + _round + "  ·  AKCJE " + _actionsRemaining + "  ·  NAPIĘCIE " + _heat + "%",13,true,_muted);
            }
            if(_mode=="solo_action" && _fileTab == 0) {
                DrawMeter(hero,"NERWY",_nerves,new Color(.76f,.63f,.29f));
                DrawMeter(hero,"PODEJRZENIA",_suspicion,new Color(.92f,.27f,.24f));
            }
            if(_mode=="solo_interrogate" && _interrogationDeadline>0 && _fileTab!=0)
               _interrogationTimerLabel=Text(hero,"CZAS: "+Mathf.Max(0,Mathf.CeilToInt(_interrogationDeadline-Time.realtimeSinceStartup))+" s",14,true,_amber);
            if (_hardcoreFailed) Text(hero,"LIMIT BŁĘDÓW WYCZERPANY — ZŁÓŻ RAPORT KOŃCOWY",13,true,new Color(.96f,.45f,.32f));

            if (!string.IsNullOrEmpty(_status))
            {
                var alert = Surface(body);
                Text(alert, _status, 12, false, _status.StartsWith("BŁĄD") ? new Color(0.96f, 0.40f, 0.32f) : _muted);
            }

            if (_busy) return;
            if (_hardcoreFailed && _mode != "pass_play") { DrawVerdict(body); return; }
            if (_fileTab == 0)
            {
                DrawDispatch(body);
                DrawNightFile(body);
                Action(body, "BADAJ DOWODY", () => SwitchGameTab(1), true);
            }
            if (_fileTab == 1) DrawEvidenceAndSuspects(body);
            if (_fileTab == 2) {
                if (_latestTwist != null) DrawLatestTwist(body);
                DrawInvestigativeActions(body);
            }
            if (_fileTab == 3) DrawLabPanel(body);
            if (_fileTab == 4) DrawNotebook(body);
            if (_fileTab == 5) DrawVerdict(body);
            Action(body, "ZAKOŃCZ BEZ WERDYKTU", () => {
                _screen="confirm";
                var confirm = Surface(NewRoot(), "Porzucić sprawę?");
                Text(confirm, "Utracisz bieżące postępy i notatki.");
                Action(confirm, "WRÓĆ DO ŚLEDZTWA", ShowGame, true);
                Action(confirm, "PORZUĆ SPRAWĘ", () => { _tts.Stop(); if (_mode != "pass_play") ClearSavedCase(); _caseData = null; _status = ""; _showSecret = false; ShowMenu(); });
            });
        }

        private void StatChip(VisualElement parent, string label, string value)
        {
            var chip = new VisualElement();
            chip.style.backgroundColor = Color.Lerp(new Color(.07f,.10f,.12f),_amber,.075f);
            chip.style.borderBottomWidth = 2;
            chip.style.borderBottomColor = Color.Lerp(_amber,new Color(.07f,.10f,.12f),.50f);
            chip.style.paddingLeft = 12f;
            chip.style.paddingRight = 12f;
            chip.style.paddingTop = 8f;
            chip.style.paddingBottom = 8f;
            chip.style.marginRight = 8f;
            chip.style.marginTop = 7f;
            chip.style.borderTopLeftRadius = 6f;
            chip.style.borderTopRightRadius = 6f;
            chip.style.borderBottomLeftRadius = 6f;
            chip.style.borderBottomRightRadius = 6f;
            Text(chip, label, 9, true, _muted);
            Text(chip, value, 15, true, _amber);
            parent.Add(chip);
        }

        private void DrawEvidenceAndSuspects(VisualElement parent)
        {
            var columns = new VisualElement();
            columns.style.flexDirection = FlexDirection.Column;
            parent.Add(columns);

            var evidenceCard = Surface(columns, "Zabezpieczone dowody");
            evidenceCard.style.flexGrow = 1f;
            evidenceCard.style.minWidth = 0;

            if (_caseData.evidence == null || _caseData.evidence.Length == 0)
            {
                Text(evidenceCard, "Brak dowodów. Zacznij od zebrania materiału.", 12, false, _muted);
            }
            else
            {
                foreach (LoboEvidence evidence in _caseData.evidence)
                {
                    if (evidence == null) continue;
                    bool burned = _burnedEvidence.Contains(evidence.id) || evidence.burned;
                    bool revealed = IsUsableEvidence(evidence);
                    string prefix = revealed ? "ODTAJNIONY" : "ZABEZPIECZONY";
                    if (burned) prefix = "SPALONY";
                    bool locked = !burned && _round < Mathf.Max(1,evidence.unlockRound);
                    if (locked) prefix = "ZABLOKOWANY";
                    Color stateColor = burned ? new Color(.93f,.42f,.35f) : revealed ? new Color(.48f,.9f,.75f) : locked ? _muted : _amber;
                    var item = new VisualElement();
                    item.style.paddingTop = item.style.paddingBottom = 10;
                    item.style.paddingLeft = item.style.paddingRight = 10;
                    item.style.marginBottom = 8;
                    item.style.borderLeftWidth = 3;
                    item.style.borderLeftColor = stateColor;
                    item.style.backgroundColor = Color.Lerp(new Color(.045f,.07f,.09f,.95f),stateColor,_selectedEvidenceId == evidence.id ? .16f : .055f);
                    item.style.borderTopLeftRadius = item.style.borderTopRightRadius = item.style.borderBottomLeftRadius = item.style.borderBottomRightRadius = 7;
                    evidenceCard.Add(item);
                    var heading = new VisualElement(); heading.style.flexDirection = FlexDirection.Row; heading.style.alignItems = Align.Center;
                    item.Add(heading);
                    var icon = new Image { image = LoboIcons.GetCategoryIcon(evidence.category), pickingMode = PickingMode.Ignore };
                    icon.style.width = icon.style.height = 38; icon.style.flexShrink=0; icon.style.marginRight=10; heading.Add(icon);
                    var headingText = new VisualElement(); headingText.style.flexGrow=1; headingText.style.flexShrink=1; headingText.style.minWidth=0; heading.Add(headingText);
                    Text(headingText, prefix, 13, true, stateColor);
                    Text(headingText, evidence.title, 16, true, _paper);
                    Text(item, evidence.category + " • " + evidence.foundAt, 13, false, _muted);
                    if (revealed) Text(item, evidence.description, 15, false, _paper);

                    bool canReveal = LoboClientRules.CanRevealEvidence(evidence.id,evidence.burned,evidence.unlockRound,_round,_burnedEvidence);
                    Button evidenceButton = Action(item, _selectedEvidenceId == evidence.id ? "WYBRANO" : revealed ? "WYBIERZ" : "ODTAJNIJ DOWÓD  /  1 AKCJA", () =>
                    {
                        if (!LoboClientRules.CanRevealEvidence(evidence.id,evidence.burned,evidence.unlockRound,_round,_burnedEvidence)) return;
                        if (!_revealedEvidence.Contains(evidence.id))
                        {
                            if (!SpendInvestigationAction("Odtajnienie dowodu: " + evidence.title)) { ShowGame(); return; }
                            _revealedEvidence.Add(evidence.id);
                        }
                        _selectedEvidenceId = evidence.id;
                        _status = revealed ? "Wybrano dowód: " + evidence.title : "Odtajniono: " + evidence.title;
                        SaveCurrentProgress();
                        ShowGame();
                    }, _selectedEvidenceId == evidence.id);
                    evidenceButton.SetEnabled(canReveal && (revealed || _actionsRemaining > 0));
                    if (burned) Text(item, "Materiał utracony · nie można użyć w konfrontacji", 13, false, stateColor);
                    else if (locked) Text(item, "Dostępne od rundy " + evidence.unlockRound, 13, false, _muted);
                    else if (!revealed && _actionsRemaining <= 0) Text(item,"Brak akcji na odtajnienie.",13,false,_muted);
                }
            }

            var suspectCard = Surface(columns, "Świadkowie i podejrzani");
            suspectCard.style.flexGrow = 1f;
            suspectCard.style.minWidth = 0;
            columns.RegisterCallback<GeometryChangedEvent>(evt =>
            {
                bool wide = evt.newRect.width >= 720f;
                columns.style.flexDirection = wide ? FlexDirection.Row : FlexDirection.Column;
                evidenceCard.style.marginRight = wide ? 10f : 0f;
                evidenceCard.style.flexBasis = wide ? new StyleLength(Length.Percent(49)) : new StyleLength(StyleKeyword.Auto);
                suspectCard.style.flexBasis = wide ? new StyleLength(Length.Percent(49)) : new StyleLength(StyleKeyword.Auto);
            });

            if (_caseData.suspects == null || _caseData.suspects.Length == 0)
            {
                Text(suspectCard, "Brak kartotek świadków.", 12, false, _muted);
            }
            else
            {
                for (int si = 0; si < _caseData.suspects.Length; si++)
                {
                    LoboSuspect suspect = _caseData.suspects[si];
                    if (suspect == null) continue;
                    bool selected = _selectedSuspectId == suspect.id;
                    LoboWitnessState wState = GetWitnessState(suspect.id, si * 5);
                    Color accent = _activePalette != null ? new Color(_activePalette.Accent.R, _activePalette.Accent.G, _activePalette.Accent.B) : _amber;

                    var item = new VisualElement();
                    item.AddToClassList("lobo-suspect-card");
                    if (selected) item.AddToClassList("lobo-suspect-card--selected");
                    suspectCard.Add(item);

                    var portrait = new VisualElement();
                    portrait.style.width = 58f;
                    portrait.style.height = 58f;
                    portrait.style.minWidth = 58f;
                    portrait.style.marginRight = 10f;
                    portrait.style.backgroundImage = Background.FromTexture2D(GetSuspectPortrait(suspect.id, accent));
                    item.Add(portrait);

                    var details = new VisualElement();
                    details.style.flexGrow = 1f;
                    details.style.flexShrink = 1f;
                    item.Add(details);

                    var nameRow = new VisualElement();
                    nameRow.style.flexDirection = FlexDirection.Row;
                    nameRow.style.justifyContent = Justify.SpaceBetween;
                    nameRow.style.alignItems = Align.Center;
                    nameRow.style.flexWrap = Wrap.Wrap;
                    details.Add(nameRow);
                    Text(nameRow, suspect.name, 14, true, selected ? _amber : _paper);
                    AddStamp(nameRow, LoboStoryEngine.MoodLabelPl(wState.Mood), wState.Mood == LoboWitnessMood.Cracked ? "red" : (wState.Mood == LoboWitnessMood.Calm ? "teal" : "amber"));

                    Text(details, suspect.role + "  •  " + suspect.alibi, 13, false, _muted);
                    var track = new VisualElement();
                    track.AddToClassList("lobo-stress-track");
                    var fill = new VisualElement();
                    fill.AddToClassList("lobo-stress-fill");
                    fill.style.width = Length.Percent(Mathf.Clamp(wState.Stress, 0, 100));
                    fill.style.backgroundColor = wState.Stress >= 70 ? new Color(0.92f, 0.28f, 0.24f) : (wState.Stress >= 45 ? _amber : new Color(0.24f, 0.78f, 0.72f));
                    track.Add(fill);
                    details.Add(track);
                    if (selected)
                    {
                        Text(details, LoboStoryEngine.MoodHintPl(wState.Mood), 11, false, _amber);
                        if (!string.IsNullOrWhiteSpace(suspect.testimony)) Text(details, suspect.testimony, 13);
                    }

                    Action(item, selected ? "WYBRANY" : "KARTOTEKA", () =>
                    {
                        _selectedSuspectId = suspect.id;
                        _audio?.PlayPaperFlip();
                        SwitchGameTab(2);
                    }, selected);
                }
            }
        }

        private void DrawInvestigativeActions(VisualElement parent)
        {
            var card = Surface(parent, "Czynności śledcze");
            var witnessList = (_caseData.suspects ?? Array.Empty<LoboSuspect>()).Where(s => s != null).ToList();
            var witnessLabels = new List<string> { "— wybierz świadka —" };
            witnessLabels.AddRange(witnessList.Select(s => s.name + " · " + s.role));
            int selected = witnessList.FindIndex(s => s.id == _selectedSuspectId) + 1;
            Text(card, "Świadek", 13, true, _muted);
            var witnessPicker = new DropdownField(witnessLabels, selected);
            witnessPicker.style.minHeight = 42;
            witnessPicker.RegisterValueChangedCallback(evt => {
                int index = witnessLabels.IndexOf(evt.newValue) - 1;
                _selectedSuspectId = index >= 0 ? witnessList[index].id : "";
                _question = "";
                SaveCurrentProgress(); ShowGame();
            });
            card.Add(witnessPicker);
            LoboSuspect suspect = FindSuspect(_selectedSuspectId);
            if (suspect == null)
                Text(card, "Wybierz świadka, aby rozpocząć przesłuchanie, skan lub konfrontację.", 12, false, _muted);
            else
            {
                Text(card, "Wybrany świadek: " + suspect.name + " — " + suspect.role, 12, true, _amber);
                Text(card,"Pytanie do świadka",13,true,_muted);
                var question = new TextField();
                question.multiline = true;
                question.style.minHeight = 66;
                question.style.width = Length.Percent(100);
                question.style.marginLeft = question.style.marginRight = 0;
                question.style.whiteSpace = WhiteSpace.Normal;
                question.value = _question;
                question.maxLength = 140;
                question.RegisterValueChangedCallback(evt => _question = evt.newValue);
                card.Add(question);

                var approachLabels = new List<string> { "Spokojnie", "Presja", "Blef" };
                var approachIds = new[] { "calm", "pressure", "bluff" };
                int approachIndex = Math.Max(0, Array.IndexOf(approachIds, _approach));
                Text(card,"Taktyka",13,true,_muted);
                var approach = new DropdownField(approachLabels, approachIndex);
                approach.style.minHeight = 42;
                approach.RegisterValueChangedCallback(evt =>
                {
                    int index = approachLabels.IndexOf(evt.newValue);
                    if (index >= 0) _approach = approachIds[index];
                });
                card.Add(approach);

                var row = new VisualElement();
                row.style.flexDirection = FlexDirection.Row;
                row.style.flexWrap = Wrap.Wrap;
                card.Add(row);
                Text(card, "Pytania do świadków: " + _previousQuestions.Count + "/" + LoboClientRules.MaxInterrogationQuestions, 10, false, _muted);
                Action(row, "PRZESŁUCHAJ", Interrogate, true).SetEnabled(!_hardcoreFailed && _actionsRemaining > 0 && _previousQuestions.Count < LoboClientRules.MaxInterrogationQuestions);
                Action(row, "PRZEŚWIETL ALIBI  " + (LoboClientRules.ScanLimit - _scansUsed) + "/" + LoboClientRules.ScanLimit, ScanSuspect).SetEnabled(_actionsRemaining > 0 && LoboClientRules.CanScan(_scansUsed,_settings.mechanics.specialAbility,_hardcoreFailed));
                Action(row, "KONFRONTUJ DOWODEM", ConfrontSuspect, true).SetEnabled(_actionsRemaining > 0 && CanConfront());
            }

            if (suspect != null && !string.IsNullOrEmpty(_selectedEvidenceId))
                Action(card, "POŁĄCZ Z DOWODEM W NOTATNIKU", PinLink);
            var roundRow = new VisualElement();
            roundRow.style.flexDirection = FlexDirection.Row;
            roundRow.style.flexWrap = Wrap.Wrap;
            card.Add(roundRow);
            Action(roundRow, "ZWROT AKCJI  " + _twistsUsed + "/" + _settings.rounds, RequestTwist, true).SetEnabled(_actionsRemaining > 0 && LoboClientRules.CanRequestTwist(_twistsUsed,_settings.rounds,_hardcoreFailed));
            Text(card,
                "Konfrontacja i skan są rozliczane przez serwer na podstawie zapieczętowanego rozwiązania. Klient Unity nie zna klucza odpowiedzi.",
                10, false, _muted);
        }

        private void Interrogate()
        {
            LoboSuspect suspect = FindSuspect(_selectedSuspectId);
            if (_previousQuestions.Count >= LoboClientRules.MaxInterrogationQuestions)
            {
                _status = "Wykorzystano limit pięciu pytań do świadków.";
                ShowGame();
                return;
            }
            if (_actionsRemaining <= 0)
            {
                _status = "Brak wolnych czynności. Złóż raport albo wróć do akt.";
                ShowGame();
                return;
            }
            if (_hardcoreFailed || suspect == null || string.IsNullOrWhiteSpace(_question))
            {
                _status = "Wybierz świadka i wpisz pytanie.";
                ShowGame();
                return;
            }

            var request = BuildTwistRequest("interrogate");
            request.npcId = suspect.id;
            request.npcName = suspect.name;
            request.question = _question.Trim();
            request.interrogationApproach = _approach;
            request.npcContext = ("Rola: " + suspect.role + ". Alibi: " + suspect.alibi + ". Zeznanie: " + suspect.testimony).SubstringSafe(600);
            request.previousQuestions = _previousQuestions.ToArray();
            request.evidenceContext = RevealedEvidenceContext();
            _audio?.PlayTypewriter();
            SendTwist(request, "Odpowiedź świadka");
        }

        private void ConfrontSuspect()
        {
            LoboSuspect suspect = FindSuspect(_selectedSuspectId);
            if (suspect == null || !CanConfront())
            {
                _status = "Wybierz świadka i odtajniony dowód.";
                ShowGame();
                return;
            }

            var request = BuildTwistRequest("confront");
            request.npcId = suspect.id;
            request.npcName = suspect.name;
            request.evidenceId = _selectedEvidenceId;
            request.mistakes = Mathf.Min(LoboClientRules.MaxConfrontMistakes, _confrontMistakes);
            SendTwist(request, "Konfrontacja");
        }

        private void ScanSuspect()
        {
            LoboSuspect suspect = FindSuspect(_selectedSuspectId);
            if (suspect == null || !LoboClientRules.CanScan(_scansUsed,_settings.mechanics.specialAbility,_hardcoreFailed))
            {
                _status = "Wybierz świadka lub sprawdź dostępność zdolności.";
                ShowGame();
                return;
            }
            var request = BuildTwistRequest("scan");
            request.npcId = suspect.id;
            request.npcName = suspect.name;
            SendTwist(request, "Skan alibi");
        }

        private void RequestTwist()
        {
            if (!LoboClientRules.CanRequestTwist(_twistsUsed,_settings.rounds,_hardcoreFailed)) return;
            SendTwist(BuildTwistRequest("twist"), "Zwrot akcji");
        }

        private LoboTwistRequest BuildTwistRequest(string type)
        {
            return new LoboTwistRequest
            {
                type = type,
                gameId = _caseData.gameId,
                settings = _settings,
                caseTitle = _caseData.title,
                round = type == "twist" ? _twistsUsed + 1 : Mathf.Clamp(_round, 1, 6),
                solutionBlob = _caseData.solutionBlob,
                evidenceIds = _revealedEvidence.Skip(Math.Max(0, _revealedEvidence.Count - 8)).ToArray(),
                burnedEvidenceIds = _burnedEvidence.Take(8).ToArray(),
                tension = _heat,
                mistakes = Mathf.Min(LoboClientRules.MaxConfrontMistakes, _confrontMistakes),
                npcMemory = _witnessMemory.TryGetValue(_selectedSuspectId ?? "", out var memory) ? memory.Take(5).ToArray() : new string[0],
                reports = Reports(12)
            };
        }

        private void SendTwist(LoboTwistRequest request, string label)
        {
            if (_busy) return;
            bool consumesAction = request.type == "interrogate" || request.type == "confront"
                || request.type == "scan" || request.type == "twist";
            if (consumesAction && !LoboClientRules.CanSpendActions(_actionsRemaining, 1))
            {
                _status = "Brak wolnych czynności. Złóż raport albo wróć do akt.";
                ShowGame();
                return;
            }
            _busy = true;
            _status = label + " — centrala sprawdza akta…";
            ShowGame();

            string json = StripEmptyOptional(JsonUtility.ToJson(request));
            StartCoroutine(_api.RequestTwist(json,
                response =>
                {
                    _busy = false;
                    try { _latestTwist = JsonUtility.FromJson<LoboTwistResponse>(response); }
                    catch (Exception) { _latestTwist = null; }
                    if (_latestTwist == null || string.IsNullOrWhiteSpace(_latestTwist.headline)) {
                        OnApiError("Serwer zwrócił niekompletną odpowiedź."); return;
                    }
                    if (consumesAction) SpendInvestigationAction(label);
                    if (request.type == "interrogate" && !string.IsNullOrWhiteSpace(request.question))
                    {
                        _previousQuestions.Add(request.question.Trim());
                        if (_previousQuestions.Count > LoboClientRules.MaxInterrogationQuestions)
                            _previousQuestions.RemoveAt(0);
                    }
                    ApplyTwistResponse(_latestTwist);
                    if (!string.IsNullOrEmpty(request.npcId))
                    {
                        var witnessState = GetWitnessState(request.npcId);
                        if (request.type == "interrogate")
                        {
                            LoboStoryEngine.ApplyApproach(witnessState, request.interrogationApproach);
                            if (!string.IsNullOrEmpty(_latestTwist.npcNewState))
                            {
                                witnessState.LastServerState = _latestTwist.npcNewState;
                                witnessState.Mood = LoboStoryEngine.ComputeMood(
                                    witnessState.Stress, witnessState.Hits, witnessState.Misses, witnessState.LastServerState);
                            }
                        }
                        else if (request.type == "confront")
                        {
                            LoboStoryEngine.ApplyConfrontation(
                                witnessState, _latestTwist.confrontOutcome, _latestTwist.npcNewState);
                        }
                        else if (request.type == "scan" && !string.IsNullOrEmpty(_latestTwist.npcNewState))
                        {
                            witnessState.LastServerState = _latestTwist.npcNewState;
                            witnessState.Mood = LoboStoryEngine.ComputeMood(
                                witnessState.Stress, witnessState.Hits, witnessState.Misses, witnessState.LastServerState);
                        }
                    }
                    if (request.type == "twist") { _twistsUsed++; _round = LoboClientRules.AdvanceRound(_round); _audio?.PlayAlert(); }
                    else if (request.type == "confront") _audio?.PlayStamp();
                    else if (request.type == "scan") _audio?.PlayPin();
                    if (request.type == "scan") _scansUsed++;
                    if (request.type == "confront") _testedEvidencePairs.Add(request.npcId+"\n"+request.evidenceId);
                    if (!string.IsNullOrEmpty(request.npcId) && !string.IsNullOrEmpty(_latestTwist.npcMemoryNote)) {
                        if (!_witnessMemory.TryGetValue(request.npcId,out var notes)) _witnessMemory[request.npcId] = notes = new List<string>();
                        notes.Insert(0,_latestTwist.npcMemoryNote.SubstringSafe(180));
                        if (notes.Count > 5) notes.RemoveAt(5);
                    }
                    _status = _latestTwist != null && _latestTwist.fallbackUsed
                        ? "Odpowiedź zapasowa. Centrala nie użyła modelu AI."
                        : label + " zakończona.";
                    SaveCurrentProgress();
                    ShowGame();
                    if (_latestTwist != null)
                        SpeakNarration((_latestTwist.headline ?? label) + ". " + (_latestTwist.narration ?? "") + " " + (_latestTwist.detail ?? ""));
                },
                message => {
                    if (request.type == "interrogate" && _mode.StartsWith("solo_", StringComparison.Ordinal)) {
                        var witness = FindSuspect(request.npcId);
                        if (witness != null) {
                            _busy = false;
                            _latestTwist = new LoboTwistResponse {
                                headline = "Zapisane zeznanie: " + witness.name, stamp = "AKTA LOKALNE",
                                narration = "Centrala niedostępna. Odczytano zeznanie zapisane w aktach.",
                                detail = "Nie uzyskano nowej informacji i nie zużyto akcji.",
                                npcAnswer = (witness.testimony + " " + witness.alibi).Trim(), fallbackUsed = true
                            };
                            _status = "Zapis zachowany. Odczyt zeznania bez kosztu akcji.";
                            SaveCurrentProgress(); ShowGame(); return;
                        }
                    }
                    OnApiError(message);
                }));
        }

        private void ApplyTwistResponse(LoboTwistResponse response)
        {
            if (response == null) return;
            _heat = Mathf.Clamp(_heat + response.tensionDelta, 0, 100);
            _timePenaltySeconds += Mathf.Max(0,response.timePenaltySeconds);
            _suspicion = Mathf.Clamp(_suspicion + response.suspicionShift,0,100);
            _score += response.bonusPoints;
            if (response.hardcoreFail) _hardcoreFailed = true;
            if (!string.IsNullOrEmpty(response.burnedEvidenceId) &&
                !_burnedEvidence.Contains(response.burnedEvidenceId))
                _burnedEvidence.Add(response.burnedEvidenceId);

            if (response.confrontOutcome == "miss") _confrontMistakes++;
            if (response.confrontOutcome == "hit") _confrontBonus += response.bonusPoints;

            if (response.newEvidence != null)
            {
                var list = _caseData.evidence == null
                    ? new List<LoboEvidence>()
                    : _caseData.evidence.ToList();
                if (!string.IsNullOrEmpty(response.newEvidence.id) && !list.Any(e=>e!=null && e.id==response.newEvidence.id)) {
                    list.Add(response.newEvidence);
                    if (response.newEvidence.isRevealed && !response.newEvidence.burned) _revealedEvidence.Add(response.newEvidence.id);
                    _caseData.evidence = list.ToArray();
                }
            }

            if (!string.IsNullOrEmpty(response.scanSecret)) _actionNotes.Add("Skan: " + response.scanSecret);
            if (!string.IsNullOrEmpty(response.npcAnswer))
                _actionNotes.Add("Świadek: " + response.npcAnswer);
            else if (!string.IsNullOrEmpty(response.narration))
                _actionNotes.Add(response.headline + " — " + response.narration);

            if (_actionNotes.Count > 16) _actionNotes.RemoveAt(0);
            if (_burnedEvidence.Contains(_selectedEvidenceId)) _selectedEvidenceId = "";
            if (_hardcoreFailed && _mode != "pass_play") _fileTab = 5;
        }

        private void DrawActionScene(VisualElement parent)
        {
            var card = Surface(parent, "Scena decyzyjna");
            DrawMenuIllustration(card);
            if (_actionSceneIndex > 0 && !string.IsNullOrEmpty(_status)) Text(card,_status,15,true,_paper);
            if (_caseData.actionScenes == null || _caseData.actionScenes.Length == 0)
            {
                Text(card, "Serwer nie dostarczył scen akcji dla tej sprawy.", 11, false, _muted);
                return;
            }

            if (_actionSceneIndex >= _caseData.actionScenes.Length || _suspicion >= 95) { Text(card, _suspicion>=95 ? "Przykrywka spalona. Centrala czeka na raport." : "Pościg skończony. Sprawdź zapis decyzji w notatniku."); Action(card,"RAPORT KOŃCOWY",()=>{_fileTab = 5;ShowGame();},true); return; }
            Meter(card,"NERWY",_nerves,new Color(.92f,.40f,.30f));
            Meter(card,"PODEJRZENIA",_suspicion,_amber);
            int index = Mathf.Clamp(_actionSceneIndex, 0, _caseData.actionScenes.Length - 1);
            LoboActionScene scene = _caseData.actionScenes[index];
            Text(card, "SCENA " + (index + 1) + " / " + _caseData.actionScenes.Length + "  •  " + scene.title, 15, true, _amber);
            Text(card, scene.narration, 13);
            if (scene.choices != null)
            {
                foreach (LoboActionChoice choice in scene.choices)
                {
                    if (choice == null) continue;
                    int risk = LoboClientRules.ActionRiskLevel(choice.nervesDelta,choice.tensionDelta,choice.suspicionDelta);
                    var decision = Surface(card);
                    Text(decision,risk == 2 ? "WYSOKIE RYZYKO" : risk == 1 ? "UMIARKOWANE RYZYKO" : "NIŻSZE RYZYKO",13,true,risk == 2 ? new Color(.98f,.44f,.34f) : risk == 1 ? _amber : new Color(.57f,.9f,.72f));
                    string pressure = (choice.nervesDelta > 0 ? "Nerwy rosną" : choice.nervesDelta < 0 ? "Nerwy maleją" : "Nerwy bez zmian") + " · " +
                        (choice.suspicionDelta > 0 ? "podejrzenia rosną" : choice.suspicionDelta < 0 ? "podejrzenia maleją" : "podejrzenia bez zmian");
                    Text(decision, pressure, 13, false, _muted);
                    Action(decision, choice.label, () =>
                    {
                        if (_screen != "game" || _mode != "solo_action" || _caseData?.actionScenes == null || !LoboClientRules.CanCommitActionScene(index,_actionSceneIndex,_caseData.actionScenes.Length,_suspicion,_busy,_hardcoreFailed)) return;
                        _heat = Mathf.Clamp(_heat + choice.tensionDelta, 0, 100);
                        _suspicion = Mathf.Clamp(_suspicion + choice.suspicionDelta, 0, 100);
                        _score = Mathf.Clamp(_score + choice.scoreDelta,0,1000);
                        _actionNotes.Add(scene.title + ": " + choice.label + " — " + choice.consequence);
                        _actionSceneIndex++;
                        _nerves = Mathf.Clamp(_nerves + choice.nervesDelta, 0, 100);
                        _round = Mathf.Min(6, _round + 1);
                        _status = choice.consequence;
                        if (_suspicion >= 95) { _status += " Przykrywka spalona."; _fileTab = 5; }
                        else if (_actionSceneIndex >= _caseData.actionScenes.Length) _fileTab = 5;
                        _audio?.PlayStamp();
                        SaveCurrentProgress();
                        ShowGame();
                    });
                }
            }
        }

        private float _interrogationDeadline = -1;
        private Label _interrogationTimerLabel;
        private int InterrogationTotal => Math.Min(5,_caseData?.interrogationRounds?.Length ?? 0);

        private void DrawInterrogationRound(VisualElement parent)
        {
            var card = Surface(parent, "Runda przesłuchania");
            if (InterrogationTotal == 0) { Text(card,"Brak publicznych rund przesłuchania."); return; }
            if (_interrogationRoundIndex >= InterrogationTotal) { Text(card,"Wszystkie zeznania zapisane."); Action(card,"RAPORT KOŃCOWY",()=>{_fileTab = 5;ShowGame();},true); return; }
            int index = _interrogationRoundIndex;
            var round = _caseData.interrogationRounds[index];
            Text(card,"RUNDA " + (index + 1) + " / " + InterrogationTotal,18,true,_amber);
            if (_interrogationDeadline < 0)
            {
                if (index > 0 && !string.IsNullOrEmpty(_status)) Text(card,_status,15,true,_paper);
                Text(card,"Po rozpoczęciu masz " + LoboClientRules.InterrogationSeconds(_settings.intensity) + " s na przeczytanie tropu i wybór zeznania. Zegar nie zatrzymuje się po zmianie zakładki.",15,false,_paper);
                Action(card,"ROZPOCZNIJ RUNDĘ",()=>{
                    if (_screen != "game" || _mode != "solo_interrogate" || _busy || index != _interrogationRoundIndex || _interrogationDeadline >= 0) return;
                    _interrogationDeadline = Time.realtimeSinceStartup + LoboClientRules.InterrogationSeconds(_settings.intensity);
                    SaveCurrentProgress();
                    ShowGame();
                },true);
                return;
            }
            _interrogationTimerLabel = Text(card,"CZAS: " + Mathf.Max(0,Mathf.CeilToInt(_interrogationDeadline-Time.realtimeSinceStartup)) + " s",16,true,_amber);
            int totalSeconds = LoboClientRules.InterrogationSeconds(_settings.intensity);
            _interrogationTimerFill = AddProgress(card,"POZOSTAŁY CZAS",Mathf.Max(0,Mathf.CeilToInt(_interrogationDeadline-Time.realtimeSinceStartup)),totalSeconds,new Color(.48f,.88f,.95f));
            Text(card,round.evidenceHint,17,true);
            var statements = round.statements ?? new string[0];
            for(int i=0;i<Math.Min(4,statements.Length);i++) {
                int choice=i; string statement=statements[i];
                Action(card,((char)('A'+i))+"  /  "+statement,()=>CompleteInterrogation(index,choice,statement));
            }
        }

        private void CompleteInterrogation(int index,int answer,string note)
        {
            if (_screen!="game" || _mode!="solo_interrogate" || !LoboClientRules.CanCommitInterrogationRound(index,_interrogationRoundIndex,InterrogationTotal,_interrogationDeadline>=0,_busy)) return;
            if (_interrogationDeadline>=0 && Time.realtimeSinceStartup>=_interrogationDeadline) {answer=-1;note="Czas minął";}
            _interrogationChoices.Add(answer);
            _interrogationRoundIndex++;
            _interrogationDeadline=-1;
            _round=LoboClientRules.AdvanceRound(_round);
            _actionNotes.Add("Runda nr "+(index+1)+": "+note);
            _status=answer<0 ? "Czas minął. Wybór zapisany jako brak odpowiedzi." : "Wybór zapieczętowany. Wynik będzie widoczny w finale.";
            if (_interrogationRoundIndex>=InterrogationTotal) _fileTab = 5;
            _audio?.PlayPaperFlip();
            SaveCurrentProgress();
            ShowGame();
        }

        private void UpdateInterrogationClock()
        {
            if (_screen!="game" || _mode!="solo_interrogate" || _interrogationDeadline<0 || _busy) return;
            var left=Mathf.CeilToInt(_interrogationDeadline-Time.realtimeSinceStartup);
            if (left<=0) { CompleteInterrogation(_interrogationRoundIndex,-1,"Czas minął"); return; }
            if (_interrogationTimerLabel!=null) {
                string value="CZAS: "+left+" s";
                if(_interrogationTimerLabel.text!=value) _interrogationTimerLabel.text=value;
                _interrogationTimerLabel.style.color=left<=5?new Color(.98f,.35f,.2f):_amber;
            }
            if (_interrogationTimerFill != null) {
                _interrogationTimerFill.style.width=Length.Percent(LoboClientRules.ProgressPercent(left,LoboClientRules.InterrogationSeconds(_settings.intensity)));
                _interrogationTimerFill.style.backgroundColor=left<=5?new Color(.98f,.35f,.2f):new Color(.48f,.88f,.95f);
            }
        }

        private void DrawPassAndPlay(VisualElement parent)
        {
            var card = Surface(parent, "Pass & Play — tajne role i głosowanie");
            Text(card, "Każdy gracz ma własną tożsamość Firebase i osobną zapieczętowaną rolę.", 11, false, _muted);

            var seats = new VisualElement();
            seats.style.flexDirection = FlexDirection.Row;
            seats.style.flexWrap = Wrap.Wrap;
            card.Add(seats);
            for (int i = 0; i < _seats.Count; i++)
            {
                int seatIndex = i;
                string name = _seats[i].Name;
                Action(seats, (i + 1) + ". " + name, () =>
                {
                    _ballotOpen = false;
                    _currentSeatIndex = seatIndex;
                    _showSecret = false;
                    ShowGame();
                }, i == _currentSeatIndex);
            }

            if (_seats.Count > 0)
            {
                Seat current = _seats[Mathf.Clamp(_currentSeatIndex, 0, _seats.Count - 1)];
                Text(card, "TERAZ: " + current.Name.ToUpperInvariant(), 13, true, _amber);
                if (current.IsRevealed && _showSecret)
                {
                    var secret = Surface(card, "Koperta gracza — ukryj po przeczytaniu");
                    Text(secret, current.RevealedRole, 13, true, _paper);
                    Action(secret, "ZAMKNIJ KOPERTĘ", () =>
                    {
                        _showSecret = false;
                        ShowGame();
                    });
                }
                else
                {
                    Action(card, "ODSZYFRUJ MOJĄ ROLĘ", UnsealCurrentSeat, true);
                }
            }

            if (!_showSecret) DrawBallot(card);
        }

        private void UnsealCurrentSeat()
        {
            if (_seats.Count == 0) return;
            Seat seat = _seats[Mathf.Clamp(_currentSeatIndex, 0, _seats.Count - 1)];
            if (seat.Identity == null || string.IsNullOrEmpty(seat.SealedRole))
            {
                _status = "BŁĄD: brak zapieczętowanej roli dla tego gracza.";
                ShowGame();
                return;
            }

            var request = new LoboUnsealRequest
            {
                kind = "secret",
                @sealed = seat.SealedRole,
                roomCode = "solo",
                gameId = _caseData.gameId,
                uid = seat.Identity.Uid
            };

            _busy = true;
            ShowGame();
            StartCoroutine(_api.PostJson("api/gm/unseal", JsonUtility.ToJson(request),
                json =>
                {
                    _busy = false;
                    LoboUnsealResponse response = JsonUtility.FromJson<LoboUnsealResponse>(json);
                    if (response == null || response.secret == null)
                    {
                        _status = "BŁĄD: serwer nie odszyfrował roli.";
                    }
                    else
                    {
                        LoboPlayerSecret secret = response.secret;
                        seat.RevealedRole =
                            secret.roleTitle + "\n\nCEL: " + secret.objective +
                            "\n\nTAJEMNICA: " + secret.secret +
                            (string.IsNullOrEmpty(secret.item) ? "" : "\n\nPRZEDMIOT: " + secret.item) +
                            (string.IsNullOrEmpty(secret.ability) ? "" : "\n\nZDOLNOŚĆ: " + secret.ability);
                        seat.IsRevealed = true;
                        _showSecret = true;
                    }
                    ShowGame();
                },
                OnApiError,
                seat.Identity.IdToken));
        }

        private void DrawLatestTwist(VisualElement parent)
        {
            var card = Surface(parent, "Ostatni komunikat centrali");
            Text(card, _latestTwist.stamp + "  /  " + _latestTwist.headline, 16, true, _amber);
            Text(card, _latestTwist.narration, 13, false, _paper);
            Text(card, _latestTwist.detail, 13, false, _muted);
            if (!string.IsNullOrEmpty(_latestTwist.scanSecret)) Text(card,"USTALENIE: " + _latestTwist.scanSecret,14,true,_amber);
            if (!string.IsNullOrEmpty(_latestTwist.npcAnswer))
                Text(card, "ODPOWIEDŹ: " + _latestTwist.npcAnswer, 13, false, _paper);
        }

        private void DrawVerdict(VisualElement parent)
        {
            var card = Surface(parent, "Werdykt");
            if (_mode == "pass_play" && _currentVoterIndex < _seats.Count) {
                Text(card, "Wróć do akt i zbierz wszystkie głosy.");
                return;
            }
            if (_mode == "pass_play") { Action(card, "OTWÓRZ URNĘ I POLICZ GŁOSY", ResolvePassPlayBallot, true); return; }
            if (_mode=="solo_action" || _mode=="solo_interrogate") {
                if (!CanFinalizeCurrentMode()) { Text(card,"Najpierw ukończ wszystkie sceny lub rundy."); Action(card,"WRÓĆ DO AKT",()=>{_fileTab=0;ShowGame();},true); return; }
                Text(card,_mode=="solo_action" ? "Raport terenowy rozliczy nerwy, podejrzenia i decyzje." : "Serwer sprawdzi wszystkie zapieczętowane wybory.",15);
                Action(card,"ZŁÓŻ RAPORT KOŃCOWY",SubmitFinale,true); return;
            }
            if (_hardcoreFailed) { Text(card,"Limit błędów wyczerpany. Centrala zamknie sprawę z wynikiem porażki."); Action(card,"ZŁÓŻ RAPORT KOŃCOWY",SubmitFinale,true); return; }
            Text(card, "Wskaż podejrzanego, metodę i motyw. Nie ma podpowiedzi z ukrytego rozwiązania.", 11, false, _muted);

            var suspectLabels = new List<string> { "— wybierz sprawcę —" };
            var suspectIds = new List<string> { "" };
            if (_caseData.suspects != null)
            {
                foreach (LoboSuspect suspect in _caseData.suspects)
                {
                    if (suspect == null) continue;
                    suspectLabels.Add(suspect.name);
                    suspectIds.Add(suspect.id);
                }
            }

            var suspectSelect = new DropdownField("Podejrzany", suspectLabels, Math.Max(0, suspectIds.IndexOf(_selectedSuspectId)));
            suspectSelect.RegisterValueChangedCallback(evt =>
            {
                int index = suspectLabels.IndexOf(evt.newValue);
                _selectedSuspectId = index > 0 ? suspectIds[index] : "";
                SaveCurrentProgress();
            });
            card.Add(suspectSelect);

            var methodLabels = new List<string> { "— wybierz metodę —" };
            if (_caseData.methodOptions != null) methodLabels.AddRange(_caseData.methodOptions);
            var methodSelect = new DropdownField("Metoda", methodLabels, Math.Max(0, methodLabels.IndexOf(_selectedMethod)));
            methodSelect.RegisterValueChangedCallback(evt =>
            {
                _selectedMethod = evt.newValue.StartsWith("—") ? "" : evt.newValue;
                SaveCurrentProgress();
            });
            card.Add(methodSelect);

            var motiveLabels = new List<string> { "— wybierz motyw —" };
            if (_caseData.motiveOptions != null) motiveLabels.AddRange(_caseData.motiveOptions);
            var motiveSelect = new DropdownField("Motyw", motiveLabels, Math.Max(0, motiveLabels.IndexOf(_selectedMotive)));
            motiveSelect.RegisterValueChangedCallback(evt =>
            {
                _selectedMotive = evt.newValue.StartsWith("—") ? "" : evt.newValue;
                SaveCurrentProgress();
            });
            card.Add(motiveSelect);

            Action(card, "ZAMKNIJ SPRAWĘ  /  WYŚLIJ WERDYKT", SubmitFinale, true);
        }

        private void SubmitFinale()
        {
            if (_busy) return;
            if (_mode == "pass_play" && _currentVoterIndex < _seats.Count) { _status = "Zbierz wszystkie głosy."; ShowGame(); return; }
            if (!CanFinalizeCurrentMode()) { _status="Ukończ aktywne sceny lub rundy."; ShowGame(); return; }
            if (_mode == "solo_noir" && !_hardcoreFailed && (string.IsNullOrEmpty(_selectedSuspectId) ||
                string.IsNullOrEmpty(_selectedMethod) ||
                string.IsNullOrEmpty(_selectedMotive)))
            {
                _status = "Werdykt wymaga trzech osobnych decyzji.";
                ShowGame();
                return;
            }

            var playerSummaries = _seats.Where(s => _mode == "pass_play" && s.Identity != null).Select(s => new LoboPlayerSummary
            {
                uid = s.Identity.Uid,
                nick = s.Name,
                trait = "",
                isSpectator = false
            }).ToArray();

            var request = new LoboFinaleRequest
            {
                gameId = _caseData.gameId,
                settings = _settings,
                caseTitle = _caseData.title,
                solutionBlob = _caseData.solutionBlob,
                players = playerSummaries,
                verdict = new LoboVerdict
                {
                    culpritId = _selectedSuspectId,
                    method = _selectedMethod,
                    motive = _selectedMotive,
                    cluesUsed = Mathf.Min(20,UsableEvidenceCount()),
                    elapsedSeconds = Mathf.Clamp(Mathf.RoundToInt(Time.realtimeSinceStartup - _startedAt) + _timePenaltySeconds,1,7200),
                    nerves = _mode == "solo_action" ? _nerves : _heat,
                    suspicion = _suspicion,
                    actionScore = Mathf.Clamp(_score, 0, 1000),
                    confrontBonus = Mathf.Clamp(_confrontBonus,0,500),
                    hardcoreFailed = _hardcoreFailed,
                    interrogationChoices = _interrogationChoices.ToArray()
                },
                reports = Reports(6),
                suspectIds = _caseData.suspects == null ? new string[0] : _caseData.suspects.Where(s=>s!=null).Select(s => s.id).ToArray(),
                actionNotes = Reports(16)
            };

            string json = JsonUtility.ToJson(request);
            json = json.Replace("\"votes\":\"{}\"", "\"votes\":" + BuildVotesJson());
            json = StripEmptyOptional(json);

            _busy = true;
            _status = "Werdykt przekazany centrali. Ukryte rozwiązanie zostaje rozliczone po stronie serwera.";
            ShowGame();
            StartCoroutine(_api.SubmitFinale(json, response =>
            {
                _busy = false;
                try { _finale = JsonUtility.FromJson<LoboFinaleResponse>(response); }
                catch (Exception) { _finale = null; }
                if (_finale == null)
                {
                    _status = "BŁĄD: nie udało się odczytać raportu końcowego.";
                    ShowGame();
                    return;
                }
                _screen = "finale";
                ClearSavedCase();
                _audio?.PlayGavel();
                PlayerPrefs.SetInt("lobo.cases", PlayerPrefs.GetInt("lobo.cases",0) + 1);
                PlayerPrefs.SetInt("lobo.best", Mathf.Max(_finale.score, PlayerPrefs.GetInt("lobo.best",0)));
                PlayerPrefs.Save();
                LoboCampaignStore.RecordCaseOutcome(_campaign, new LoboCampaignOutcomeInput {
                    CaseTitle = _caseData.title, ThemeId = _theme, Won = _finale.won, Score = _finale.score,
                    ThreadsPinned = _boardThreads.Count, DispatchActReached = _dispatchAct - 1,
                    UsedUvLamp = _usedUvLampThisCase, ResolvedRunoff = _resolvedRunoffThisCase,
                    ZeroMistakes = _finale.won && _confrontMistakes == 0
                });
                SaveCampaignState();
                SaveFinaleToCloudArchive();
                ShowFinale();
                SpeakNarration(_finale.epilogueNarration);
            }, OnApiError));
        }

        private string BuildVotesJson()
        {
            var values = new List<string>();
            foreach (Seat seat in _seats)
            {
                if (seat.Identity == null || string.IsNullOrEmpty(seat.VoteTarget)) continue;
                values.Add("\"" + EscapeJson(seat.Identity.Uid) + "\":\"" + EscapeJson(seat.VoteTarget) + "\"");
            }
            return "{" + string.Join(",", values) + "}";
        }

        private void ShowFinale()
        {
            VisualElement body = NewRoot();
            LoboNewspaperEdition edition = LoboStoryEngine.BuildNewspaperEdition(
                _theme,
                _caseData?.title ?? "",
                _finale.won,
                _hardcoreFailed,
                _finale.culpritName,
                _finale.rankTitle,
                _finale.epilogueNarration,
                _dispatchPressLine,
                _finale.score,
                _finale.maxScore);

            var paperCard = new VisualElement();
            paperCard.AddToClassList("lobo-newspaper");
            body.Add(paperCard);

            var masthead = new Label(edition.Masthead);
            masthead.AddToClassList("lobo-masthead");
            paperCard.Add(masthead);

            var issueLine = new Label(edition.IssueLine + "  ·  " + edition.StatusBadge);
            issueLine.style.color = new Color(0.26f, 0.22f, 0.18f);
            issueLine.style.fontSize = 11f;
            issueLine.style.unityFontStyleAndWeight = FontStyle.Bold;
            issueLine.style.unityTextAlign = TextAnchor.MiddleCenter;
            paperCard.Add(issueLine);

            AddStamp(paperCard, edition.StampLabel, _finale.won ? "teal" : "red");

            var headline = new Label(edition.Headline);
            headline.AddToClassList("lobo-news-headline");
            paperCard.Add(headline);

            var deck = new Label(edition.Deck);
            deck.style.color = new Color(0.18f, 0.14f, 0.11f);
            deck.style.fontSize = 14f;
            deck.style.whiteSpace = WhiteSpace.Normal;
            deck.style.marginBottom = 8f;
            paperCard.Add(deck);

            var quote = new Label(edition.PullQuote);
            quote.AddToClassList("lobo-news-quote");
            paperCard.Add(quote);

            var side = new Label(edition.SideColumnTitle.ToUpperInvariant() + ": " + edition.SideColumnBody);
            side.style.color = new Color(0.28f, 0.22f, 0.17f);
            side.style.fontSize = 12f;
            side.style.whiteSpace = WhiteSpace.Normal;
            paperCard.Add(side);

            var hero = Surface(body);
            Text(hero, _finale.won ? "SPRAWA ZAMKNIĘTA" : "SPRAWCA POZA ZASIĘGIEM", 11, true, _amber);
            Text(hero, _finale.rankTitle, 28, true, _paper);
            Text(hero, _finale.score + " / " + _finale.maxScore, 24, true, _amber);
            Text(hero, "Sprawca: " + _finale.culpritName, 13, true, _paper);
            Text(hero, "Metoda: " + _finale.method, 12, false, _muted);
            Text(hero, "Motyw: " + _finale.motive, 12, false, _muted);
            Text(hero, _finale.truthSummary, 13, false, _paper);

            if (_dispatch.Length > 0) Text(hero, _dispatch + (_finale.won ? " Nad ranem na odwrocie zdjęcia pojawia się data zamknięcia sprawy." : " Zdjęcie wraca w następnej przesyłce. Tym razem ktoś wyciął z niego twoją twarz."), 15, true, _amber);
            var timeline = Surface(body, "Oś prawdy");
            if (_finale.timelineBullets != null)
                foreach (string line in _finale.timelineBullets) Text(timeline, "— " + line, 12, false, _paper);

            var scoring = Surface(body, "Punktacja");
            if (_finale.breakdown != null)
                foreach (LoboScoreLine line in _finale.breakdown)
                    if (line != null) Text(scoring, line.label + "  ·  " + line.points + " pkt", 11, false, _muted);

            if (_finale.interrogationFeedback!=null && _finale.interrogationFeedback.Length>0) {
                var feedback=Surface(body,"Analiza przesłuchań");
                foreach(var f in _finale.interrogationFeedback) if(f!=null) {
                    Text(feedback,"RUNDA "+f.round+"  /  "+(f.correct?"TRAFIONE":"NIETRAFIONE"),14,true,f.correct?new Color(.4f,.9f,.7f):new Color(.95f,.48f,.36f));
                    Text(feedback,f.reason,14);
                }
            }
            var falseLead = Surface(body, "Fałszywy trop");
            Text(falseLead, _finale.falseLeadReveal, 12, false, _paper);

            var chronicle = Surface(body, "Kronika sprawy");
            Text(chronicle, _finale.chronicleText, 12, false, _muted);
            Action(body, "NOWA SPRAWA", () =>
            {
                _tts.Stop();
                _caseData = null;
                _finale = null;
                _menuSection = 0;
                _seats.ForEach(seat =>
                {
                    seat.SealedRole = "";
                    seat.IsRevealed = false;
                    seat.RevealedRole = "";
                    seat.VoteTarget = "";
                });
                ShowMenu();
            }, true);
        }

        private void SpeakNarration(string text)
        {
            if (_tts == null || _api == null || !_settings.audioEnabled || _settings.subtitlesOnly || IsVercelArchiveCase())
                return;
            if (string.IsNullOrWhiteSpace(text)) return;

            StartCoroutine(_tts.Speak(
                _api.ApiBaseUrl,
                text,
                _narrator,
                _settings.speechRate,
                _settings.sfxVolume,
                error => {
                    _settings.subtitlesOnly = true;
                    _status = "Lektor niedostępny. Dalsza część sprawy będzie wyświetlana z napisami.";
                    Debug.LogWarning("Narration unavailable, switching to captions.");
                }));
        }

        private void UnsealModalClose()
        {
            _showSecret = false;
            _secretModalText = "";
            ShowGame();
        }

        private bool CanFinalizeCurrentMode() => LoboClientRules.CanFinalizeSolo(_mode,_actionSceneIndex,_caseData?.actionScenes?.Length??0,_suspicion,_interrogationChoices.Count,InterrogationTotal,_hardcoreFailed);
        private bool SpendInvestigationAction(string label)
        {
            if (!LoboClientRules.CanSpendActions(_actionsRemaining, 1))
            {
                _status = "Brak wolnych czynności. Złóż raport albo wróć do akt.";
                return false;
            }
            _actionsRemaining = LoboClientRules.SpendActions(_actionsRemaining, 1);
            _actionsSpent++;
            _actionNotes.Add("Czynność " + _actionsSpent + ": " + label + " — pozostało " + _actionsRemaining + ".");
            if (_actionNotes.Count > 40) _actionNotes.RemoveRange(0, _actionNotes.Count - 40);
            return true;
        }

        private bool IsUsableEvidence(LoboEvidence evidence) => evidence != null &&
            LoboClientRules.CanUseEvidence(evidence.id,evidence.burned,evidence.unlockRound,_round,_revealedEvidence,_burnedEvidence);

        private int UsableEvidenceCount() => _caseData?.evidence?.Count(IsUsableEvidence) ?? 0;

        private bool CanConfront() {
            var evidence = _caseData?.evidence?.FirstOrDefault(e=>e!=null && e.id==_selectedEvidenceId);
            return !_hardcoreFailed && !string.IsNullOrEmpty(_selectedSuspectId) && IsUsableEvidence(evidence)
                && !_testedEvidencePairs.Contains(_selectedSuspectId+"\n"+_selectedEvidenceId);
        }

        private void Meter(VisualElement parent,string label,int value,Color color) {
            Text(parent,label+"  "+value+"%",13,true,color);
            var track=new VisualElement(); track.style.height=7; track.style.marginBottom=12;
            track.style.backgroundColor=new Color(.14f,.17f,.19f);
            var fill=new VisualElement(); fill.style.height=Length.Percent(100); fill.style.width=Length.Percent(Mathf.Clamp(value,0,100));
            fill.style.backgroundColor=color; track.Add(fill); parent.Add(track);
        }

        private LoboSuspect FindSuspect(string id)
        {
            if (_caseData == null || _caseData.suspects == null) return null;
            return _caseData.suspects.FirstOrDefault(s => s != null && s.id == id);
        }

        private string[] RevealedEvidenceContext()
        {
            if (_caseData.evidence == null) return new string[0];
            return _revealedEvidence
                .Skip(Math.Max(0, _revealedEvidence.Count - 4))
                .Reverse()
                .Select(id => _caseData.evidence.FirstOrDefault(e => e != null && e.id == id))
                .Where(IsUsableEvidence)
                .Select(e => (e.title + ": " + e.description).SubstringSafe(200))
                .ToArray();
        }

        private Dictionary<string, string> ExtractStringMap(string json, string property)
        {
            var result = new Dictionary<string, string>();
            Match outer = Regex.Match(json ?? "", "\"" + Regex.Escape(property) + "\"\\s*:\\s*\\{([^}]*)\\}");
            if (!outer.Success) return result;
            foreach (Match pair in Regex.Matches(outer.Groups[1].Value, "\"([^\"]+)\"\\s*:\\s*\"([^\"]*)\""))
                result[pair.Groups[1].Value] = pair.Groups[2].Value;
            return result;
        }

        private string StripEmptyOptional(string json)
        {
            json = Regex.Replace(json, ",\"roomCode\":\"\"", "");
            json = Regex.Replace(json, "\"roomCode\":\"\",", "");
            json = Regex.Replace(json, ",\"presetId\":\"\"", "");
            json = Regex.Replace(json, "\"presetId\":\"\",", "");
            json = Regex.Replace(json, ",\"roomCode\":null", "");
            json = Regex.Replace(json, "\"roomCode\":null,", "");
            return json;
        }

        private string EscapeJson(string value)
        {
            return (value ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", "\\n").Replace("\r", "");
        }

        private void ShowMenuStatus(string message)
        {
            _status = message;
            ShowMenu();
        }
    }

    internal static class LoboStringExtensions
    {
        public static string SubstringSafe(this string value, int maxLength)
        {
            if (string.IsNullOrEmpty(value)) return "";
            return value.Length <= maxLength ? value : value.Substring(0, maxLength);
        }
    }
}
