using System;
using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    public sealed partial class LoboUnityShell
    {
        private Color MenuAccent
        {
            get {
                var p=_activePalette??LoboThemePalettes.Get(_theme);
                var c=new Color(p.Accent.R,p.Accent.G,p.Accent.B,1f);
                return Color.Lerp(c,Color.white,.20f);
            }
        }

        private void RefreshMenuKeepingScroll()
        {
            float y=_body==null?0:_body.scrollOffset.y;
            ShowMenu();
            var view=_body;
            if(view!=null) view.schedule.Execute(()=>{
                if(_body==view && _screen=="menu")view.scrollOffset=new Vector2(0,y);
            }).ExecuteLater(1);
        }

        private void ChooseMenuWorld(int index)
        {
            index=LoboClientRules.WrapMenuIndex(index,_themeIds.Length);
            if(_theme==_themeIds[index])return;
            _presetId="";
            _theme=_themeIds[index];
            _catalogPage=0;
            ApplyThemePalette(_theme);
            RefreshMenuKeepingScroll();
        }

        private void DrawMenuIllustration(VisualElement parent)
        {
            var frame=new VisualElement();
            float logicalHeight=_height/Mathf.Max(.1f,_panelSettings.scale);
            frame.style.height=logicalHeight<520?88:logicalHeight<750?135:175;
            frame.style.flexShrink=0;
            frame.style.marginBottom=9;
            frame.style.overflow=Overflow.Hidden;
            frame.style.borderBottomWidth=3;
            frame.style.borderBottomColor=MenuAccent;
            parent.Add(frame);
            var art=new Image {image=LoboIcons.LoadThemeBackdrop(_theme),scaleMode=ScaleMode.ScaleAndCrop,pickingMode=PickingMode.Ignore};
            art.style.flexGrow=1;
            frame.Add(art);
            var badge=new Label("ŚWIAT  /  "+LoboThemePalettes.Get(_theme).Label.ToUpperInvariant());
            badge.pickingMode=PickingMode.Ignore;
            badge.style.position=Position.Absolute;
            badge.style.left=8;
            badge.style.bottom=8;
            badge.style.maxWidth=Length.Percent(94);
            badge.style.backgroundColor=new Color(.025f,.035f,.043f,.94f);
            badge.style.color=MenuAccent;
            badge.style.paddingLeft=9;badge.style.paddingRight=9;badge.style.paddingTop=6;badge.style.paddingBottom=6;
            badge.style.fontSize=13;
            badge.style.whiteSpace=WhiteSpace.Normal;
            badge.style.unityFontStyleAndWeight=FontStyle.Bold;
            frame.Add(badge);
        }

        // Real UI Toolkit buttons: keyboard, touch and pointer use the same callback.
        private Button MenuTile(VisualElement parent,string title,string description,Texture2D art,bool selected,bool thumbnail,Action activate)
        {
            Color accent=MenuAccent;
            Color idle=selected?Color.Lerp(new Color(.07f,.10f,.12f),accent,.16f):new Color(.071f,.098f,.119f);
            Color over=Color.Lerp(idle,accent,.18f);
            Color pressed=Color.Lerp(idle,accent,.33f);
            var button=new Button(()=>{
                _audio?.UnlockOnUserGesture();
                activate?.Invoke();
            }){text="",tooltip=title+" — "+description};
            button.SetEnabled(!_busy);
            button.style.flexDirection=FlexDirection.Column;
            button.style.alignItems=Align.Stretch;
            button.style.justifyContent=Justify.FlexStart;
            button.style.flexShrink=0;
            button.style.marginLeft=0;
            button.style.marginRight=6;
            button.style.marginBottom=7;
            button.style.paddingTop=7;
            button.style.paddingBottom=7;
            button.style.paddingLeft=7;
            button.style.paddingRight=7;
            button.style.minHeight=thumbnail?100:108;
            button.style.backgroundColor=idle;
            button.style.borderTopWidth=button.style.borderLeftWidth=button.style.borderRightWidth=1;
            button.style.borderBottomWidth=selected?3:1;
            Color edge=selected?accent:new Color(.24f,.31f,.34f,.95f);
            button.style.borderTopColor=button.style.borderLeftColor=button.style.borderRightColor=button.style.borderBottomColor=edge;
            button.style.borderTopLeftRadius=button.style.borderTopRightRadius=button.style.borderBottomLeftRadius=button.style.borderBottomRightRadius=8;
            if(art!=null){
                var image=new Image{image=art,scaleMode=thumbnail?ScaleMode.ScaleAndCrop:ScaleMode.ScaleToFit,pickingMode=PickingMode.Ignore};
                image.style.height=thumbnail?50:34;
                image.style.flexShrink=0;
                image.style.marginBottom=4;
                button.Add(image);
            }
            var headline=Text(button,(selected?"✓ ":"")+title,thumbnail?13:15,true,selected?accent:_paper);
            headline.pickingMode=PickingMode.Ignore;
            headline.style.unityTextAlign=TextAnchor.MiddleCenter;
            var detail=Text(button,selected?"WYBRANO":description,13,false,_muted);
            detail.pickingMode=PickingMode.Ignore;
            detail.style.unityTextAlign=TextAnchor.MiddleCenter;
            detail.style.marginBottom=0;
            button.RegisterCallback<PointerEnterEvent>(_=>button.style.backgroundColor=over);
            button.RegisterCallback<PointerLeaveEvent>(_=>button.style.backgroundColor=idle);
            button.RegisterCallback<PointerDownEvent>(_=>button.style.backgroundColor=pressed);
            button.RegisterCallback<PointerUpEvent>(_=>button.style.backgroundColor=over);
            button.RegisterCallback<FocusInEvent>(_=>{
                button.style.borderTopColor=button.style.borderLeftColor=button.style.borderRightColor=button.style.borderBottomColor=Color.white;
            });
            button.RegisterCallback<FocusOutEvent>(_=>{
                button.style.borderTopColor=button.style.borderLeftColor=button.style.borderRightColor=button.style.borderBottomColor=edge;
                button.style.backgroundColor=idle;
            });
            parent.Add(button);
            return button;
        }

        private void DrawWorldCarousel(VisualElement card)
        {
            int chosen=Math.Max(0,Array.IndexOf(_themeIds,_theme));
            var p=LoboThemePalettes.Get(_theme);
            Text(card,p.Label+"  /  "+(chosen+1)+" z "+_themeIds.Length,17,true,MenuAccent);
            Text(card,p.Tagline,13,false,_muted);
            var grid=new VisualElement();
            grid.style.flexDirection=FlexDirection.Row;
            grid.style.flexWrap=Wrap.Wrap;
            card.Add(grid);
            for(int offset=-1;offset<=1;offset++){
                int index=LoboClientRules.WrapMenuIndex(chosen+offset,_themeIds.Length);
                var palette=LoboThemePalettes.Get(_themeIds[index]);
                MenuTile(grid,_themeLabels[index],offset==0?"USTAWIONY ŚWIAT":palette.StampCode,LoboIcons.LoadThemeBackdrop(_themeIds[index]),offset==0,true,()=>ChooseMenuWorld(index));
            }
            grid.RegisterCallback<GeometryChangedEvent>(evt=>{
                int columns=LoboClientRules.WorldGalleryColumns(evt.newRect.width);
                float unit=Mathf.Floor((evt.newRect.width-6*(columns-1)-2)/columns);
                for(int i=0;i<grid.childCount;i++){
                    grid[i].style.width=Mathf.Max(0,unit);
                    grid[i].style.marginRight=i%columns==columns-1?0:6;
                }
            });
            // Direct access to all thirteen worlds remains available.
            var all=new DropdownField("Wszystkie światy",new System.Collections.Generic.List<string>(_themeLabels),chosen);
            all.RegisterValueChangedCallback(_=>{if(all.index>=0)ChooseMenuWorld(all.index);});
            card.Add(all);
        }
    }
}
