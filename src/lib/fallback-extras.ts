import type {
  ActionScene,
  DeductionPlan,
  EvidenceCard,
  InterrogationRoundFull,
  NpcSuspect,
  ThemeSlug,
  TwistArchetype,
} from '@/src/types/game';

export interface DuelQuestionFull {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface FallbackCaseBlueprint {
  id: string;
  theme: ThemeSlug;
  title: string;
  themeKey: string;
  settingLabel: string;
  spark: string;
  narration: string;
  plan: DeductionPlan;
  suspects: NpcSuspect[];
  evidence: EvidenceCard[];
  motiveOptions: string[];
  methodOptions: string[];
  truthSummary: string;
  coopClues: { packA: string; packB: string };
  actionScenes: ActionScene[];
  interrogationRounds: InterrogationRoundFull[];
  duelQuestions: DuelQuestionFull[];
}

export interface TaggedTwist {
  tag: '1p' | '2p' | '3+' | 'all';
  archetype: TwistArchetype;
  headline: string;
  narration: string;
  detail: string;
  stamp: string;
  hotSeatQuestion: string;
  leakHint: string;
  tensionDelta: number;
  timePenaltySeconds: number;
}

// 30 sharp twists covering ALL 6 archetypes (5 each!)
export const FALLBACK_TWISTS: TaggedTwist[] = [
  // betrayal (5)
  { tag: 'all', archetype: 'betrayal', headline: 'Świadek zmienił front', narration: 'Najpewniejszy sojusznik właśnie wycofał swoje zeznanie. Pod stołem przesunął kartkę do winnego.', detail: 'Sojusz rozpadł się w najgorszym momencie.', stamp: 'ZDRADA', hotSeatQuestion: 'Komu właśnie przestałeś ufać i dlaczego dopiero teraz?', leakHint: 'Świadek ukrywa własną umowę z głównym podejrzanym.', tensionDelta: 16, timePenaltySeconds: 0 },
  { tag: '3+', archetype: 'betrayal', headline: 'Podwójny donos', narration: 'Gospodarz dostał dwie sprzeczne wiadomości od tej samej osoby. Ktoś sprzedał kolegę.', detail: 'Nazwisko na dole jest niepodpisane, lecz styl oczywisty.', stamp: 'ZDRADA', hotSeatQuestion: 'Dlaczego zmieniasz wersję po spojrzeniu na zegar?', leakHint: 'Jedna osoba ma z winnym wspólny dług.', tensionDelta: 18, timePenaltySeconds: 0 },
  { tag: '2p', archetype: 'betrayal', headline: 'Złamana przysięga', narration: 'Partner pominął kluczową linijkę ze swoich akt. Teraz gra wyłącznie na siebie.', detail: 'Brakująca godzina zmienia cały obraz nocy.', stamp: 'ZDRADA', hotSeatQuestion: 'Co dokładnie zataiłeś w pierwszej wymianie zdań?', leakHint: 'Porównaj godziny zapisane na odwrocie obu kopert.', tensionDelta: 17, timePenaltySeconds: 0 },
  { tag: '1p', archetype: 'betrayal', headline: 'Klucz u informatora', narration: 'Twój rozmówca rozmawiał ze sprawcą dziesięć minut temu. Nagranie urywa się przy bramie.', detail: 'Ostrzeżenie nie było przypadkowe.', stamp: 'ZDRADA', hotSeatQuestion: 'Czemu nie wspomniałeś o tym telefonie wcześniej?', leakHint: 'Rozmowa trwała dokładnie czterdzieści sekund.', tensionDelta: 15, timePenaltySeconds: 0 },
  { tag: 'all', archetype: 'betrayal', headline: 'Cichy układ w sieni', narration: 'Ktoś podał sprawcy zapasowy klucz za zamknięcie starej sprawy. Ślad został w drzwiach.', detail: 'Niewinny przestaje być czysty.', stamp: 'ZDRADA', hotSeatQuestion: 'Jaką cenę płacisz za milczenie przy tym stole?', leakHint: 'Układ zawarto jeszcze przed północą.', tensionDelta: 16, timePenaltySeconds: 0 },

  // burned_alibi (5)
  { tag: 'all', archetype: 'burned_alibi', headline: 'Podłożony dowód', narration: 'Najprostszy trop okazał się pułapką. Ktoś celowo podrzucił cudzy przedmiot na wierzch.', detail: 'Podejrzenie wraca do osoby przy oknie.', stamp: 'KŁAMSTWO!', hotSeatQuestion: 'Skąd wiesz, że ten przedmiot leżał tam od rana?', leakHint: 'Prawdziwy właściciel miał alibi poza budynkiem.', tensionDelta: 14, timePenaltySeconds: 0 },
  { tag: '1p', archetype: 'burned_alibi', headline: 'Cofnięty zegar', narration: 'Kluczowe potwierdzenie czasu było przestawione o dwadzieścia minut. Ktoś dokręcił wskazówki.', detail: 'Całe alibi z dziesiątej pęka w szwach.', stamp: 'KŁAMSTWO!', hotSeatQuestion: 'Na jakim zegarku opierasz swoją niewinność?', leakHint: 'Zegarek w korytarzu działa niezależnie od sieci.', tensionDelta: 16, timePenaltySeconds: 0 },
  { tag: '2p', archetype: 'burned_alibi', headline: 'Falsyfikat w teczce', narration: 'Pierwsza kartka jest odbita przez kalkę. Prawdziwe nazwisko zostało po drugiej stronie.', detail: 'Ktoś podmienił arkusz podczas przerwy.', stamp: 'KŁAMSTWO!', hotSeatQuestion: 'Kto miał dostęp do Twojej teczki przed minutą?', leakHint: 'Data na kopii nie zgadza się z tuszem.', tensionDelta: 15, timePenaltySeconds: 0 },
  { tag: '3+', archetype: 'burned_alibi', headline: 'Puste potwierdzenie', narration: 'Osoba, która miała potwierdzić alibi, właśnie wyszła z pokoju. Nikt nie widział ich razem.', detail: 'Podwójne kłamstwo wywala cały plan.', stamp: 'KŁAMSTWO!', hotSeatQuestion: 'Wymień jedną rzecz, którą widzieliście oboje.', leakHint: 'Wersja rozjeżdża się na kolorze płaszcza.', tensionDelta: 16, timePenaltySeconds: 0 },
  { tag: 'all', archetype: 'burned_alibi', headline: 'Przeklejona etykieta', narration: 'Pieczątka pasuje, lecz papier pochodzi z wczorajszej dostawy. Ślad prowadzi wstecz.', detail: 'Ktoś szykował tę wersję od wczoraj.', stamp: 'KŁAMSTWO!', hotSeatQuestion: 'Dlaczego użyłeś druku sprzed doby?', leakHint: 'Numer serii kończy się nieparzystą cyfrą.', tensionDelta: 14, timePenaltySeconds: 0 },

  // live_sabotage (5)
  { tag: 'all', archetype: 'live_sabotage', headline: 'Spalone akta na stole', narration: 'Zanim zdążyłeś je odczytać, jeden z dowodów zniknął w popiele. Sprawca zaciera ślady.', detail: 'Tracisz cenny czas i jedno okno weryfikacji.', stamp: 'SPALONE', hotSeatQuestion: 'Kto siedział najbliżej teczki, gdy zgasła lampa?', leakHint: 'Na mankiecie została smuga sadzy.', tensionDelta: 20, timePenaltySeconds: 25 },
  { tag: '1p', archetype: 'live_sabotage', headline: 'Urwane nagranie', narration: 'Szum zjadł ostatnie dwadzieścia sekund taśmy. Ktoś przejechał magnesem po kasecie.', detail: 'Dźwięk urywa się przed nazwiskiem.', stamp: 'SPALONE', hotSeatQuestion: 'Po co nosiłeś metalowy magnes w kieszeni?', leakHint: 'Sabotaż nastąpił tuż po pytaniu o klucz.', tensionDelta: 19, timePenaltySeconds: 20 },
  { tag: '3+', archetype: 'live_sabotage', headline: 'Odcięty dostęp', narration: 'Panel kontroli został wyłączony od środka. W tej rundzie masz mniej czasu na werdykt.', detail: 'Sprawca gra na zwłokę.', stamp: 'SPALONE', hotSeatQuestion: 'Kto zyskuje, jeśli nie zdążymy zagłosować?', leakHint: 'Przycisk blokady jest jeszcze ciepły.', tensionDelta: 22, timePenaltySeconds: 25 },
  { tag: '2p', archetype: 'live_sabotage', headline: 'Wyrwana strona', narration: 'Ze środka akt zniknęła kartka z godzinami. Został tylko postrzępiony grzbiet.', detail: 'Ktoś bał się jednej liczby.', stamp: 'SPALONE', hotSeatQuestion: 'Dlaczego tak szybko zamykasz swoją kopertę?', leakHint: 'Ostatnia liczba była mniejsza niż dwadzieścia.', tensionDelta: 18, timePenaltySeconds: 20 },
  { tag: 'all', archetype: 'live_sabotage', headline: 'Zalany protokół', narration: 'Ktoś wylał kawę prosto na rubrykę z podpisem. Atrament spłynął w czarną plamę.', detail: 'Jedno pole pozostaje nieczytelne.', stamp: 'SPALONE', hotSeatQuestion: 'Przypadek czy celowe zagranie pod presją?', leakHint: 'Kawa była jeszcze gorąca — zrobiono to przed chwilą.', tensionDelta: 20, timePenaltySeconds: 20 },

  // dirty_leak (5)
  { tag: 'all', archetype: 'dirty_leak', headline: 'Wyciek z kieszeni', narration: 'Na ekran wpadł anonimowy zrzut. Piętnaście sekund na obronę przed całym stołem.', detail: 'Reflektor świeci prosto w oczy.', stamp: 'AMBUSH', hotSeatQuestion: 'Tłumaczysz się teraz albo wszyscy uznają to za winę.', leakHint: 'Przeciek wyszedł z drugiego telefonu przy stole.', tensionDelta: 16, timePenaltySeconds: 0 },
  { tag: '3+', archetype: 'dirty_leak', headline: 'Brudny sekret wyszedł', narration: 'Ktoś wyciągnął sprawę sprzed miesiąca. Motyw nagle przestaje być teorią.', detail: 'Wszyscy patrzą na jedną osobę.', stamp: 'AMBUSH', hotSeatQuestion: 'Czy ten stary dług nadal spłacasz w gotówce?', leakHint: 'Kwota zgadza się co do złotówki.', tensionDelta: 18, timePenaltySeconds: 0 },
  { tag: '2p', archetype: 'dirty_leak', headline: 'Anonim na linii', narration: 'Przyszła krótka wiadomość bez nadawcy. Zawiera miejsce, o którym wiedziałeś tylko Ty.', detail: 'Zegarek bije głośniej.', stamp: 'AMBUSH', hotSeatQuestion: 'Kto znał hasło do tamtego pokoju oprócz Ciebie?', leakHint: 'Hasło zmieniono dopiero wczoraj wieczorem.', tensionDelta: 16, timePenaltySeconds: 0 },
  { tag: '1p', archetype: 'dirty_leak', headline: 'Dyktafon ruszył sam', narration: 'W kieszeni świadka włączył się głośnik. Padają dwa nazwiska bez żadnych uników.', detail: 'Kłamstwo wisi w powietrzu.', stamp: 'AMBUSH', hotSeatQuestion: 'Wyjaśnij drugie nazwisko z tego nagrania.', leakHint: 'Świadek nagrywał rozmowę już od bramy.', tensionDelta: 15, timePenaltySeconds: 0 },
  { tag: 'all', archetype: 'dirty_leak', headline: 'Otwarta koperta', narration: 'Pod drzwiami leży rozerwany liścik z datą dzisiejszą. Nie da się go już zamieść.', detail: 'Ktoś wysłał jasny sygnał.', stamp: 'AMBUSH', hotSeatQuestion: 'Kto napisał te dwa słowa dużymi literami?', leakHint: 'Tusz na brzegu jest jeszcze mokry.', tensionDelta: 17, timePenaltySeconds: 0 },

  // double_stakes (5)
  { tag: 'all', archetype: 'double_stakes', headline: 'Drugi motyw na jawie', narration: 'To nie była zwykła kradzież. Wychodzi szantaż, o którym nikt nie chciał mówić.', detail: 'Stawka właśnie podskoczyła dwukrotnie.', stamp: 'EGZEKUCJA', hotSeatQuestion: 'Kto oprócz sprawcy bał się ujawnienia prawdy?', leakHint: 'Wspólnik zostawił swój ślad na końcu listy.', tensionDelta: 20, timePenaltySeconds: 10 },
  { tag: '3+', archetype: 'double_stakes', headline: 'Współwinny przy stole', narration: 'Jeden sprawca nie zdążyłby sam. Ktoś krył mu plecy podczas całej akcji.', detail: 'Czas szukać pary zamiast samotnika.', stamp: 'EGZEKUCJA', hotSeatQuestion: 'Kto zbyt głośno broni podejrzanego numer jeden?', leakHint: 'Dwójka wymieniła krótkie spojrzenie przed chwilą.', tensionDelta: 22, timePenaltySeconds: 15 },
  { tag: '1p', archetype: 'double_stakes', headline: 'Podwójny szantaż', narration: 'Ofiara sama miała brudne ręce. Sprawa przestaje mieć prosty finał.', detail: 'Motyw jest głębszy niż pieniądze.', stamp: 'EGZEKUCJA', hotSeatQuestion: 'Co sprawca chciał zabrać oprócz głównego fantu?', leakHint: 'Drugi przedmiot ukryto pod podwójnym dnem.', tensionDelta: 18, timePenaltySeconds: 10 },
  { tag: '2p', archetype: 'double_stakes', headline: 'Ostatnia karta haka', narration: 'Ktoś kładzie na stole umowę bez podpisu. Jeśli upadnie jeden, pociągnie drugiego.', detail: 'Żadnych półśrodków.', stamp: 'EGZEKUCJA', hotSeatQuestion: 'Czy poświęcasz sojusznika, żeby uratować skórę?', leakHint: 'Data umowy pokrywa się z dniem straty.', tensionDelta: 21, timePenaltySeconds: 15 },
  { tag: 'all', archetype: 'double_stakes', headline: 'Nowa ofiara w tle', narration: 'Właśnie wyszło, że zniknął jeszcze drugi przedmiot. Ktoś sprzątał po obu.', detail: 'Sprawa staje się osobista.', stamp: 'EGZEKUCJA', hotSeatQuestion: 'Czego jeszcze nie zgłosiliście do protokołu?', leakHint: 'Brakuje też kopii z głównego archiwum.', tensionDelta: 19, timePenaltySeconds: 10 },

  // countdown_trap (5)
  { tag: 'all', archetype: 'countdown_trap', headline: 'Pułapka czasowa', narration: 'Dwadzieścia sekund na ruch. Bez decyzji sprawca spali kolejny dowód ze stołu.', detail: 'Zegarek nie czeka na wymówki.', stamp: 'AMBUSH', hotSeatQuestion: 'Jedno zdanie: kogo przyciskasz i czym?', leakHint: 'Bez szybkiego wskazania stracicie najsilniejszą kartę.', tensionDelta: 22, timePenaltySeconds: 0 },
  { tag: '1p', archetype: 'countdown_trap', headline: 'Ostatnie okno', narration: 'Świadek wychodzi za dwadzieścia sekund. Jeśli go nie zatrzymasz, zamknie temat.', detail: 'Płonie czerwona lampa.', stamp: 'AMBUSH', hotSeatQuestion: 'Jaki dowód rzucasz mu teraz przed oczy?', leakHint: 'Uderz dokładnie w godzinę z jego zeznania.', tensionDelta: 20, timePenaltySeconds: 0 },
  { tag: '3+', archetype: 'countdown_trap', headline: 'Błyskawiczny werdykt', narration: 'Dwadzieścia sekund na pierwsze oskarżenie. Cisza przy stole działa na korzyść winnego.', detail: 'Wskaż palcem bez wahania.', stamp: 'AMBUSH', hotSeatQuestion: 'Kogo wrzucasz pod reflektor właśnie teraz?', leakHint: 'Najcichszy gracz unika wzroku.', tensionDelta: 22, timePenaltySeconds: 0 },
  { tag: '2p', archetype: 'countdown_trap', headline: 'Zegar szantażu', narration: 'Dwadzieścia sekund do ujawnienia wiadomości. Kto pierwszy skłamie, ten płaci.', detail: 'Brak ucieczki.', stamp: 'AMBUSH', hotSeatQuestion: 'Co jest w Twojej wiadomości z wczoraj wieczorem?', leakHint: 'Ostatnie trzy znaki to numer pokoju.', tensionDelta: 21, timePenaltySeconds: 0 },
  { tag: 'all', archetype: 'countdown_trap', headline: 'Zamykanie drzwi', narration: 'Rygiel zaraz spadnie. Wybierz jeden fakt i broń go przed całym stołem.', detail: 'Koniec rundy za moment.', stamp: 'AMBUSH', hotSeatQuestion: 'Który jeden dowód zabierasz ze sobą do finału?', leakHint: 'Prawda leży na osi czasu.', tensionDelta: 24, timePenaltySeconds: 0 },
];

// 24 Hot Seat questions
export const HOT_SEAT_QUESTIONS: string[] = [
  'Gdzie byłeś pięć minut przed zniknięciem głównego dowodu?',
  'Kogo przy tym stole chronisz i ile Cię to kosztuje?',
  'Które Twoje dzisiejsze zdanie jest największym kłamstwem?',
  'Co schowałbyś, gdyby na dziesięć sekund zgasło światło?',
  'Kto z obecnych ma największy powód kłamać o godzinie?',
  'O jakim przedmiocie w kieszeni jeszcze nie wspomniałeś?',
  'Dlaczego Twoja wersja zmienia się po usłyszeniu cudzej?',
  'Kogo oskarżysz teraz, jeśli nie wolno wskazać najgłośniejszego?',
  'Które pytanie chciałbyś natychmiast unieważnić?',
  'Komu z obecnych NIE dałbyś klucza do swojego mieszkania?',
  'Kto pierwszy uciekł wzrokiem, gdy padło słowo pieniądze?',
  'Jaka jest najsłabsza dziura w Twojej własnej obronie?',
  'Kto w tym pokoju najlepiej udaje zdziwienie?',
  'Ile osób musiało milczeć, żeby ta sprawa nie wyszła wcześniej?',
  'Który drobiazg celowo pominąłeś w pierwszym zeznaniu?',
  'Kto najwięcej zyska, jeśli zaraz ukarzemy niewinną osobę?',
  'Czy ufasz osobie po swojej lewej bardziej niż przed godziną?',
  'Dlaczego bronisz człowieka, którego alibi sam nie widziałeś?',
  'Którą minutę tej nocy chciałbyś wyciąć z pamięci?',
  'Kto pierwszy użył słowa przypadek i dlaczego właśnie on?',
  'Czy potrafisz powtórzyć swoje alibi bez patrzenia w notatki?',
  'Co zrobisz, jeśli za minutę wybuchnie Twój własny sekret?',
  'Kogo przy stole najłatwiej byłoby dziś szantażować?',
  'Jedno zdanie: kto kłamie i jaki błąd go zdradził?',
];

// 18 funny penalties
export const PENALTIES_FUNNY: string[] = [
  'Złóż uroczystą przysięgę na pilocie, że od jutra nie kombinujesz.',
  'Przez dwie minuty mów o każdym przy stole wyłącznie w trzeciej osobie.',
  'Wygłoś piętnastosekundowe przeprosiny dla zaginionego dowodu jak spiker.',
  'Przynieś wszystkim po szklance wody z miną skruszonego praktykanta.',
  'Opowiedz zmyślone alibi, używając słów: kasza, koperta i winda.',
  'Narysuj na serwetce portret zwycięzcy z zamkniętymi oczami.',
  'Zaśpiewaj jedno zdanie zeznania na melodię kolędy podwórkowej.',
  'Oddaj najlepszy fotel osobie, którą niesłusznie oskarżyłeś.',
  'Przeczytaj swoją najgorszą wymówkę głosem surowego sędziego.',
  'Złóż formalną dymisję z roli detektywa na jedną kolejkę.',
  'Wymyśl dla zwycięzcy przydomek i używaj go do końca wieczoru.',
  'Udawaj przez dwadzieścia sekund zepsuty dyktafon.',
  'Pokaż najbardziej niewinną minę i wytrzymaj dziesięć sekund bez śmiechu.',
  'Przyznaj głośno, która wymówka była Twoim największym błędem.',
  'Zamień się miejscem z osobą, której najmniej ufałeś na starcie.',
  'Wygłoś krótką mowę obronną dla własnego telefonu.',
  'Oddaj prawo do wyboru następnego klimatu przegranemu obok.',
  'Zaprezentuj dramatyczne wyjście z pokoju i wejście jak w filmie.',
];

// 18 sharp 18+ penalties
export const PENALTIES_18_PLUS: string[] = [
  'Pijesz łyk wybranego napoju za każdą osobę, której alibi dziś uwierzyłeś.',
  'Zdradź jedną wstydliwą historię z imprezy, w której sam namieszałeś.',
  'Wyślij na czat ekipy jedno zdanie: „już wiedzą, nie dzwoń”.',
  'Wskazujesz przez kolejną rundę tylko ręką ze szklanką.',
  'Przyznaj, kto przy tym stole najszybciej wyprowadza Cię z równowagi.',
  'Kolejny toast wznosisz wyłącznie na cześć osoby, która Cię przejrzała.',
  'Zdradź najgorszą wymówkę, jakiej użyłeś po późnym powrocie.',
  'Pokaż osobie obok tytuł ostatniego zdjęcia z tego tygodnia.',
  'Opowiedz o najbardziej absurdalnej wpadce towarzyskiej tego roku.',
  'Zwycięzca zadaje Ci jedno pytanie prawdy — zero uników.',
  'Wypowiedz szczery komplement w stronę największego rywala.',
  'Bierzesz karnego łyka albo oddajesz muzykę na trzy utwory.',
  'Przyznaj się do małej tajemnicy, o której nikt przy stole nie wiedział.',
  'Przez jedną piosenkę siedzisz z kamienną miną szefa bez uśmiechu.',
  'Odtwórz ostatnie nagranie głosowe albo weź podwójną rundę karną.',
  'Zaproponuj toast z najgorszą radą życiową dla całej ekipy.',
  'Wskaż osobę, której najmniej ufasz po północy i uzasadnij krótko.',
  'Przez kolejną sprawę nie możesz użyć słowa „przypadek” — za wpadkę kara.',
];

export const ITEM_POOL: string[] = [
  'Klucz od zsypu',
  'Zgnieciony kwit',
  'Stary dyktafon',
  'Koperta bez znaczka',
  'Zapalniczka z grawerem',
  'Klisza bez opisu',
  'Cudzy pendrive',
  'Karta wejściowa',
  'Szkic na serwetce',
  'Stempel bez daty',
  'Bilet nocny',
  'Metalowa fiolka',
];

export const ABILITY_POOL: string[] = [
  'Raz w grze odsłoń jedną zakrytą kartę ze stołu.',
  'Raz zablokuj jedno pytanie kierowane do Ciebie.',
  'Raz zamień kolejność na gorącym krześle.',
  'Raz wymuś odpowiedź wyłącznie: tak lub nie.',
  'Raz podejrzyj liczbę donosów u gospodarza.',
  'Raz unieważnij pierwszą plotkę w rundzie.',
];

export const FORBIDDEN_WORD_POOL: string[] = [
  'alibi',
  'klucz',
  'pieniądze',
  'dowód',
  'prawda',
  'telefon',
  'zegarek',
  'koperta',
  'przerwa',
  'sekret',
  'policja',
  'świadek',
];
