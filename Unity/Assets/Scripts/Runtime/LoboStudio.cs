using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    public sealed partial class LoboUnityShell
    {
        private bool _tour;
        private int _view;
        private VisualElement _tourBar, _mast;
        private Button _tourButton;
        private Material _casePrint;
        private float _framing;

        private void InstallOfficeView(VisualElement top)
        {
            _mast = top;
            _tour = false;
            _tourBar = new VisualElement();
            _tourBar.style.position = Position.Absolute;
            _tourBar.style.left = 12;
            _tourBar.style.right = 12;
            _tourBar.style.bottom = 12;
            _tourBar.style.flexDirection = FlexDirection.Row;
            _tourBar.style.flexWrap = Wrap.Wrap;
            _tourBar.style.justifyContent = Justify.Center;
            _root.Add(_tourBar);
            string[] labels = { "Biuro", "Telefon", "Laboratorium", "Tablica" };
            for (int i = 0; i < labels.Length; i++)
            {
                int shot = i;
                var b = Action(_tourBar, labels[i], () => _view = shot);
                b.style.flexGrow = 0;
            }
            _tourButton = Action(top, "BIURO 3D", () =>
            {
                _tour = !_tour;
                _view = 0;
                FrameOffice();
            });
            _tourButton.style.flexGrow = 0;
            _tourButton.style.marginBottom = 0;
            _tourButton.style.minHeight = 38;
            _tourButton.style.marginRight = 0;
            _tourButton.style.fontSize = IsCompactDevice ? 12 : 14;
            _tourButton.style.paddingLeft = _tourButton.style.paddingRight = IsCompactDevice ? 8 : 13;
            _tourButton.style.display = _busy || _showSecret || _ballotOpen ? DisplayStyle.None : DisplayStyle.Flex;
            FrameOffice();
        }

        private void FrameOffice()
        {
            if (_body == null || _tourButton == null) return;
            float w = _width / Mathf.Max(.1f, _panelSettings.scale);
            bool split = w >= 820f && !_showSecret && !_ballotOpen;
            _framing = !_tour && split ? (_screen == "menu" ? .48f : .57f) : 0f;
            _body.style.display = _tour ? DisplayStyle.None : DisplayStyle.Flex;
            _body.style.alignSelf = split ? Align.FlexEnd : Align.Center;
            _body.style.width = Length.Percent(split ? _framing * 100f : 100f);
            _body.style.maxWidth = split ? w : 880f;
            _body.style.backgroundColor = new Color(.022f,.036f,.048f,.94f);
            // Menu uses its own theme illustration and doesn't waste phone height.
            _body.style.marginTop = 0;
            foreach(var menuPiece in new[]{_menuNav,_menuFooter,_gameNav})
            {
                if(menuPiece==null) continue;
                menuPiece.style.display=_tour?DisplayStyle.None:DisplayStyle.Flex;
                menuPiece.style.alignSelf=split?Align.FlexEnd:Align.Center;
                menuPiece.style.width=Length.Percent(split?_framing*100f:100f);
                menuPiece.style.maxWidth=split?w:880;
            }
            _tourBar.style.display = _tour ? DisplayStyle.Flex : DisplayStyle.None;
            _tourButton.text = _tour ? "WRÓĆ" : "BIURO 3D";
            if (_casePrint != null) SetPrint(_casePrint, _theme);
        }

        private void OfficeLens()
        {
            float aspect = Mathf.Max(.2f, _office.aspect);
            float angle = aspect < .85f ? 55f : 44f;
            var lens = Matrix4x4.Perspective(angle, aspect, _office.nearClipPlane, _office.farClipPlane);
            lens.m02 = _framing;
            _office.projectionMatrix = lens;
        }

        private void TourCamera(out Vector3 eye, out Vector3 focus)
        {
            switch (_view)
            {
                case 1: eye = new Vector3(-2.44f,2.1f,-1.62f); focus = new Vector3(-1.5f,1.22f,.4f); break;
                case 2: eye = new Vector3(.35f,3.8f,-1.1f); focus = new Vector3(0,.92f,.1f); break;
                case 3: eye = new Vector3(.4f,3.25f,-2.05f); focus = new Vector3(0,3.35f,2.8f); break;
                default: eye = new Vector3(-1.8f,3.62f,-5.1f); focus = new Vector3(.18f,1.93f,.65f); break;
            }
        }

        private static void SetPrint(Material mat, string theme)
        {
            var texture = LoboIcons.LoadThemeBackdrop(theme);
            mat.mainTexture = texture;
            mat.SetTexture("_EmissionMap", texture);
        }

        private void BuildStudioProps(Material brass, Material paper, Material wood)
        {
            var enamel = MakeMaterial(new Color(.07f,.2f,.19f), new Color(.012f,.04f,.035f));
            var ink = MakeMaterial(new Color(.04f,.05f,.06f), Color.black);
            var jade = MakeMaterial(new Color(.04f,.48f,.31f), new Color(.02f,.27f,.12f));
            var bulb = MakeMaterial(Color.white, new Color(1f,.76f,.37f));
            var rust = MakeMaterial(new Color(.62f,.09f,.055f), Color.black);
            brass.SetFloat("_Metallic", .52f);
            brass.SetFloat("_Glossiness", .64f);
            enamel.SetFloat("_Glossiness", .76f);
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(.53f,.56f,.59f);

            GameObject Part(string label, PrimitiveType shape, Vector3 pos, Vector3 size, Material mat)
            {
                var obj = GameObject.CreatePrimitive(shape);
                obj.name = label;
                obj.transform.SetParent(_decor.transform, false);
                obj.transform.position = pos;
                obj.transform.localScale = size;
                obj.GetComponent<Renderer>().sharedMaterial = mat;
                Destroy(obj.GetComponent<Collider>());
                return obj;
            }
            // Bakelite telephone. The dial, stops and finger holes share a tilted plane.
            Vector3 dial = new Vector3(-1.55f,1.245f,.29f);
            var tilt = Quaternion.Euler(-22,0,0);
            var housing = Part("Bakelite housing", PrimitiveType.Sphere, new Vector3(-1.55f,1.06f,.43f),new Vector3(1.02f,.43f,.93f),enamel);
            housing.AddComponent<BoxCollider>().size = new Vector3(1f, 2.3f, 1f);
            TagProp(housing,"dispatch","Telefon centrali");
            void Disc(string label, float radius, float height, float offset, Material mat)
            {
                var disk = Part(label,PrimitiveType.Cylinder,dial + tilt * new Vector3(0,offset,0),new Vector3(radius*2,height,radius*2),mat);
                disk.transform.rotation = tilt;
            }
            Disc("Dial rim",.271f,.025f,0,brass);
            Disc("Dial plate",.246f,.013f,.027f,enamel);
            Disc("Dial label",.102f,.006f,.042f,paper);
            Disc("Dial spindle",.034f,.009f,.05f,brass);
            for (int i=0;i<10;i++)
            {
                float a = .24f + i*.545f;
                var hole = Part("Finger hole",PrimitiveType.Cylinder,dial+tilt*new Vector3(.182f*Mathf.Sin(a),.046f,.182f*Mathf.Cos(a)),new Vector3(.074f,.008f,.074f),ink);
                hole.transform.rotation = tilt;
            }
            Part("Receiver",PrimitiveType.Capsule,new Vector3(-1.55f,1.56f,.69f),new Vector3(.14f,.5f,.14f),enamel).transform.rotation = Quaternion.Euler(0,0,90);
            foreach (float x in new[]{-1.95f,-1.15f})
            {
                Part("Earpiece",PrimitiveType.Sphere,new Vector3(x,1.48f,.69f),new Vector3(.31f,.29f,.33f),enamel);
                Part("Receiver band",PrimitiveType.Cylinder,new Vector3(x,1.405f,.69f),new Vector3(.3f,.018f,.3f),brass);
                Part("Cradle",PrimitiveType.Cylinder,new Vector3(x,1.27f,.69f),new Vector3(.19f,.12f,.19f),ink);
            }

            // Green glass banker's lamp and brass support.
            Part("Lamp foot",PrimitiveType.Cylinder,new Vector3(3.55f,.97f,-.4f),new Vector3(.78f,.09f,.68f),brass);
            Part("Lamp socket",PrimitiveType.Sphere,new Vector3(3.55f,1.1f,-.4f),new Vector3(.41f,.34f,.41f),brass);
            Part("Emerald glass",PrimitiveType.Sphere,new Vector3(3.02f,2.83f,-.4f),new Vector3(1.64f,.69f,.85f),jade);
            Part("Milk glass diffuser",PrimitiveType.Sphere,new Vector3(3.02f,2.67f,-.4f),new Vector3(1.49f,.43f,.79f),bulb);
            CreateBlock("Pull chain",new Vector3(2.54f,2.18f,-.51f),new Vector3(.014f,.66f,.014f),brass);
            Part("Pull bead",PrimitiveType.Sphere,new Vector3(2.54f,1.84f,-.51f),Vector3.one*.085f,brass);

            // Clock on the evidence wall, hands fixed at the dispatch time, 02:17.
            Vector3 centre = new Vector3(-2.96f,4.35f,2.68f);
            foreach (var m in new[]{brass,paper})
            {
                float size = m == brass ? .98f : .9f;
                Part("Clock",PrimitiveType.Cylinder,centre,new Vector3(size,.03f,size),m).transform.rotation = Quaternion.Euler(90,0,0);
                centre.z -= .04f;
            }
            for (int i=0;i<14;i++)
            {
                var turn = Quaternion.Euler(0,0,i==12 ? -68.5f : i==13 ? -102 : -i*30);
                float len = i==12 ? .21f : i==13 ? .34f : .061f;
                CreateBlock("Clock mark",centre+turn*Vector3.up*(i>=12 ? len*.5f : .38f),new Vector3(.023f,len,.02f),ink).transform.rotation=turn;
            }

            // Illustrated reference prints mounted in ivory photo borders.
            var worlds = new[]{"spy","classic","prl","hotel","cyber","horror"};
            for (int i=0;i<worlds.Length;i++)
            {
                var print = MakeMaterial(Color.white,new Color(.42f,.42f,.42f));
                SetPrint(print,worlds[i]);
                float x = -2.55f+i*1.02f;
                float y = 3.28f+(i%2)*.18f;
                CreateBlock("Scene photograph",new Vector3(x,y,2.71f),new Vector3(.5f,.52f,.009f),print);
                CreateEvidencePin("Red tack",new Vector3(x,y+.28f,2.66f),rust);
                if (i==2) _casePrint = print;
            }
            CreateBlock("Briefing mount",new Vector3(.15f,1.78f,1.61f),new Vector3(2.64f,1.66f,.08f),wood);
            CreateBlock("Briefing border",new Vector3(.15f,1.78f,1.55f),new Vector3(2.56f,1.58f,.04f),paper);
            CreateBlock("Case illustration",new Vector3(.15f,1.8f,1.51f),new Vector3(2.43f,1.38f,.016f),_casePrint);
            SetPrint(_casePrint,_theme);
            for (int i=0;i<6;i++)
            {
                float x = -3.74f+i*.17f;
                float h = .95f+.09f*(i%3);
                CreateBlock("Bound ledger",new Vector3(x,.89f+h/2,1.25f),new Vector3(.16f,h,.71f),i%2==0?rust:enamel);
                for (int k=0;k<2;k++)
                    CreateBlock("Spine tooling",new Vector3(x,1.04f+k*.52f,.89f),new Vector3(.16f,.034f,.023f),brass);
            }
        }
    }
}
