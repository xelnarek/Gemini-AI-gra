using System;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

namespace Lobo.UnityRuntime
{
    public sealed partial class LoboUnityShell
    {
        private VisualElement _interrogationTimerFill;
        private VisualElement _gameNav;
        private Label _privateVoteTimerLabel;
        private VisualElement _privateVoteTimerFill;

        private void SwitchGameTab(int index)
        {
            if (_busy || _showSecret || _ballotOpen) return;
            _fileTab = Mathf.Clamp(index, 0, 5);
            SaveCurrentProgress();
            ShowGame();
        }

        private void DrawGameNavigation()
        {
            var bar = new VisualElement();
            _gameNav = bar;
            bar.style.flexDirection = FlexDirection.Row;
            bar.style.flexWrap = Wrap.Wrap;
            bar.style.flexShrink = 0;
            bar.style.alignSelf = Align.Center;
            bar.style.width = Length.Percent(100);
            bar.style.maxWidth = 1080;
            bar.style.backgroundColor = new Color(.028f,.039f,.05f,.97f);
            bar.style.marginBottom = 5;
            string[] labels = { "AKTA", "DOWODY", "ŚWIADKOWIE", "LAB", "NOTATKI", "WERDYKT" };
            var buttons = new Button[labels.Length];
            for (int i = 0; i < labels.Length; i++)
            {
                int current = i;
                buttons[i] = Action(bar, labels[i], () => SwitchGameTab(current), i == _fileTab);
                buttons[i].style.minHeight = 44;
                buttons[i].style.marginLeft = 0;
                buttons[i].style.marginTop = 0;
                buttons[i].style.marginRight = 0;

                buttons[i].style.marginBottom = 4;
                buttons[i].style.paddingLeft = buttons[i].style.paddingRight = 2;
                buttons[i].style.fontSize = 13;
                buttons[i].style.flexGrow = 0;
                buttons[i].style.flexShrink = 0;
                if (i == _fileTab) { buttons[i].style.borderBottomWidth = 3; buttons[i].style.borderBottomColor = _paper; }
            }
            bar.RegisterCallback<GeometryChangedEvent>(evt => {
                int columns = LoboClientRules.MenuNavigationColumns(evt.newRect.width);
                float width = LoboClientRules.NavigationCellWidth(evt.newRect.width, columns, 4f);
                for (int i = 0; i < buttons.Length; i++) {
                    buttons[i].style.width = width;
                    buttons[i].style.minWidth = 0;
                    buttons[i].style.marginRight = i % columns == columns - 1 ? 0f : 4f;
                }
            });
            _root.Insert(_root.IndexOf(_body), bar);
            FrameOffice();
        }

        private VisualElement AddProgress(VisualElement parent, string label, int complete, int total, Color color)
        {
            Text(parent,label,13,true,color);
            var track = new VisualElement();
            track.style.height = 9; track.style.marginBottom = 9;
            track.style.backgroundColor = new Color(.14f,.18f,.21f);
            track.style.borderTopLeftRadius = track.style.borderTopRightRadius = track.style.borderBottomLeftRadius = track.style.borderBottomRightRadius = 4;
            track.style.overflow = Overflow.Hidden;
            var fill = new VisualElement();
            fill.style.height = Length.Percent(100);
            fill.style.width = Length.Percent(LoboClientRules.ProgressPercent(complete,total));
            fill.style.backgroundColor = color;
            track.Add(fill); parent.Add(track);
            return fill;
        }

        private void DrawModeProgress(VisualElement parent)
        {
            int done, total, target;
            string title, instruction, next;
            Color accent = _amber;
            switch (_mode)
            {
                case "solo_action":
                    title = "AKCJA TERENOWA";
                    done = _actionSceneIndex; total = _caseData?.actionScenes?.Length ?? 0;
                    target = CanFinalizeCurrentMode() ? 5 : 0;
                    instruction = _suspicion >= 95 ? "Przykrywka spalona. Złóż raport." : "Wybierz taktykę. Obserwuj nerwy i podejrzenia; każda decyzja ma konsekwencje.";
                    next = target == 5 ? "RAPORT" : "SCENA TERENOWA"; accent = Color.Lerp(_amber,new Color(1f,.42f,.25f),.42f);
                    break;
                case "solo_interrogate":
                    title = "PRZESŁUCHANIE NA CZAS";
                    done = _interrogationRoundIndex; total = InterrogationTotal;
                    target = CanFinalizeCurrentMode() ? 5 : 0;
                    instruction = "Przeczytaj trop i wybierz sprzeczne zeznanie. Ocenę poznasz dopiero w raporcie.";
                    next = target == 5 ? "RAPORT" : "RUNDA PRZESŁUCHANIA"; accent = new Color(.48f,.88f,.95f);
                    break;
                case "pass_play":
                    total = _seats.Count;
                    int roles = _seats.Count(s=>s.IsRevealed);
                    bool ready = LoboClientRules.CanStartPrivateVoting(total,roles);
                    title = ready ? "TAJNE GŁOSOWANIE" : "ODPRAWA DRUŻYNY";
                    done = ready ? _currentVoterIndex : roles;
                    target = ready && done>=total ? 5 : 0;
                    instruction = ready ? "Przekazuj urządzenie kolejno. Każdy głos jest zapieczętowany przed oddaniem telefonu." : "Każda osoba musi przeczytać własną kopertę przed głosowaniem.";
                    next = target == 5 ? "URNA" : "DRUŻYNA"; accent = new Color(.61f,.9f,.73f);
                    break;
                default:
                    title = "ŚLEDZTWO NOIR";
                    done = UsableEvidenceCount(); total = _caseData?.evidence?.Length ?? 0;
                    target = _hardcoreFailed || _actionsRemaining <= 0 ? 5 : done == 0 || string.IsNullOrEmpty(_selectedSuspectId) ? 1 : 2;
                    instruction = target == 5 ? "Złóż świadomy werdykt na podstawie zebranych informacji." : target == 1 ? "Odtajnij materiał i wybierz świadka. Odtajnienie kosztuje jedną akcję." : "Sprawdź alibi świadka, połącz fakty lub skonfrontuj z dowodem.";
                    next = target == 5 ? "WERDYKT" : target == 1 ? "DOWODY" : "ŚWIADEK";
                    break;
            }
            var mode = new VisualElement();
            mode.style.paddingTop = 9; mode.style.paddingBottom = 7; mode.style.paddingLeft = 10; mode.style.paddingRight = 10;
            mode.style.borderLeftWidth = 3; mode.style.borderLeftColor = accent;
            mode.style.backgroundColor = new Color(.025f,.039f,.048f,.8f);
            parent.Add(mode);
            Text(mode,title,15,true,accent);
            AddProgress(mode, done + " / " + total + (_mode == "solo_noir" ? " dowodów" : " ukończone"),done,total,accent);
            if (_fileTab == 0 || _fileTab == 5) Text(mode,instruction,13,false,_paper);
            if (_fileTab != target && !_busy && !_hardcoreFailed)
                Action(mode,"→ " + next,()=>SwitchGameTab(target),true);
        }

        private void DrawPrivateVoteCurtain(VisualElement parent)
        {
            var player = _seats[Mathf.Clamp(_currentVoterIndex,0,_seats.Count-1)];
            var card = Surface(parent,"PRYWATNA KARTA GŁOSOWANIA");
            card.style.backgroundColor = new Color(.035f,.055f,.065f,1f);
            Text(card,player.Name.ToUpperInvariant(),28,true,new Color(.61f,.9f,.73f));
            Text(card,"Pozostali gracze nie powinni widzieć tego ekranu. Po zatwierdzeniu karta zostanie automatycznie schowana.",14,false,_paper);
            DrawBallot(card);
        }
    }
}
