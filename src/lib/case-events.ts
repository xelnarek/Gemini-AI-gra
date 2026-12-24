import type { CaseEventCard, CaseEventOption, EvidenceCard, NpcSuspect, ThemeSlug } from '@/src/types/game';

type EventTemplate = Omit<CaseEventCard, 'id' | 'round'>;

const DECK: readonly EventTemplate[] = [
  {
    kicker: 'POŁĄCZENIE / LINIA NIEUSTALONA',
    title: 'Telefon z budki przy dworcu',
    narration: 'Telefon dyżurny odzywa się dwa razy. Nieznany rozmówca twierdzi, że widział coś, czego nie ma w aktach. Nie chce podać nazwiska.',
    detail: 'Rozmówca zna godzinę zdarzenia, ale może równie dobrze prowadzić śledczych na manowce.',
    options: [
      { id: 'secure', label: 'Zabezpiecz rozmowę i sprawdź źródło', description: 'Poproś o szczegół możliwy do zweryfikowania. Nie zdradzaj, co już wiesz.', consequence: 'Anonimowe zgłoszenie trafia do protokołu. Dostajesz czas na sprawdzenie jednego śladu.', effects: { tensionDelta: -4, nervesDelta: -3, suspicionDelta: -2, scoreDelta: 15, revealEvidenceCount: 1, timeDeltaSeconds: 15 } },
      { id: 'risk', label: 'Zaryzykuj i umów spotkanie', description: 'Jedź na miejsce bez wsparcia. Możesz zdobyć trop, ale ktoś może zastawić pułapkę.', consequence: 'Spotkanie kończy się nerwową wymianą zdań. Zyskujesz inicjatywę, lecz sprawa robi się głośniejsza.', effects: { tensionDelta: 10, nervesDelta: 5, suspicionDelta: 8, scoreDelta: 35, revealEvidenceCount: 0, timeDeltaSeconds: -10 } },
    ],
  },
  {
    kicker: 'MATERIAŁ WIDEO / USZKODZONY ZAPIS',
    title: 'Siedem minut z monitoringu',
    narration: 'Technik odzyskuje fragment nagrania z kamery, która oficjalnie nie działała. W środku zapisu brakuje dokładnie siedmiu minut.',
    detail: 'Ktoś mógł usunąć materiał. Równie dobrze luka może wynikać z awarii zasilania.',
    options: [
      { id: 'secure', label: 'Zleć kopię i analizę techniczną', description: 'Zachowaj oryginał, odnotuj sumę kontrolną i poproś o niezależną kopię.', consequence: 'Oryginał zostaje zabezpieczony. Analiza wskazuje dodatkowy szczegół, który można sprawdzić.', effects: { tensionDelta: 1, nervesDelta: -2, suspicionDelta: -5, scoreDelta: 20, revealEvidenceCount: 1, timeDeltaSeconds: 10 } },
      { id: 'risk', label: 'Skonfrontuj technika natychmiast', description: 'Postaw go pod ścianą, zanim zdąży uzgodnić wersję z kimkolwiek.', consequence: 'Technik zaczyna mówić, ale alarmuje ludzi, którzy wiedzą o nagraniu.', effects: { tensionDelta: 12, nervesDelta: 7, suspicionDelta: 11, scoreDelta: 40, revealEvidenceCount: 0, timeDeltaSeconds: -15 } },
    ],
  },
  {
    kicker: 'ŚWIADEK / PRÓBA ODDALENIA SIĘ',
    title: 'Świadek znika z korytarza',
    narration: 'Osoba wezwana do złożenia wyjaśnień wychodzi bocznym wyjściem. Nie wiadomo, czy ucieka, czy próbuje uniknąć kłopotów, które nie mają związku ze sprawą.',
    detail: 'Każda minuta zwiększa ryzyko utraty kontaktu, ale pościg może spalić dyskrecję.',
    options: [
      { id: 'secure', label: 'Zabezpiecz wyjścia i wezwij patrol', description: 'Nie rób widowiska. Utrzymaj kontakt wzrokowy i działaj zgodnie z procedurą.', consequence: 'Świadek zostaje odnaleziony bez eskalacji. Można wrócić do rozmowy.', effects: { tensionDelta: 4, nervesDelta: 1, suspicionDelta: -2, scoreDelta: 20, revealEvidenceCount: 1, timeDeltaSeconds: -5 } },
      { id: 'risk', label: 'Ruszasz śladem natychmiast', description: 'Samodzielnie przecinasz drogę uciekinierowi, zanim zniknie za rogiem.', consequence: 'Udaje się zatrzymać świadka, ale całe otoczenie wie już, że śledztwo nabrało tempa.', effects: { tensionDelta: 14, nervesDelta: 10, suspicionDelta: 15, scoreDelta: 55, revealEvidenceCount: 1, timeDeltaSeconds: -20 } },
    ],
  },
  {
    kicker: 'MEDIA / PRZECIEK',
    title: 'Redakcja zna szczegóły',
    narration: 'Dziennikarz dzwoni z pytaniem o rzecz, której nie ujawniono publicznie. Ktoś wyniósł fragment akt albo blefuje, licząc na potwierdzenie.',
    detail: 'Odpowiedź może ochronić śledztwo albo zdradzić, jak dużo naprawdę wie redakcja.',
    options: [
      { id: 'secure', label: 'Odmów komentarza i sprawdź obieg akt', description: 'Nie potwierdzaj żadnego faktu. Ustal, kto miał dostęp do dokumentów.', consequence: 'Przeciek zostaje odcięty od oficjalnego stanowiska. Wewnętrzny obieg akt staje się czytelniejszy.', effects: { tensionDelta: 1, nervesDelta: -1, suspicionDelta: 2, scoreDelta: 15, revealEvidenceCount: 0, timeDeltaSeconds: 10 } },
      { id: 'risk', label: 'Podrzuć kontrolowany fałszywy szczegół', description: 'Sprawdź, czy informacja wróci do ciebie z konkretnego źródła.', consequence: 'Pułapka informacyjna rusza, ale jeżeli ktoś ją rozpozna, twoja wiarygodność ucierpi.', effects: { tensionDelta: 10, nervesDelta: 6, suspicionDelta: 12, scoreDelta: 40, revealEvidenceCount: 1, timeDeltaSeconds: -10 } },
    ],
  },
  {
    kicker: 'ARCHIWUM / ROZBIEŻNOŚĆ',
    title: 'Dwa różne protokoły',
    narration: 'W archiwum są dwie wersje tego samego protokołu. Różnią się jedną godziną i podpisem osoby, która zarzeka się, że nie była wtedy na miejscu.',
    detail: 'Błąd mógł powstać przy przepisywaniu. Zmiana mogła też być celowa.',
    options: [
      { id: 'secure', label: 'Porównaj kopie i ścieżkę zmian', description: 'Zabezpiecz obie wersje. Sprawdź daty, autorów i kolejność wprowadzonych korekt.', consequence: 'Powstaje czytelna historia dokumentu. Sprzeczność można zestawić z innym dowodem.', effects: { tensionDelta: -5, nervesDelta: -2, suspicionDelta: -4, scoreDelta: 25, revealEvidenceCount: 1, timeDeltaSeconds: 15 } },
      { id: 'risk', label: 'Oskarż autora o fałszowanie dokumentu', description: 'Zażądaj wyjaśnień przy świadkach, zanim dokument zniknie z obiegu.', consequence: 'Autor protokołu traci spokój. Jednocześnie całe archiwum zaczyna pilnować własnych interesów.', effects: { tensionDelta: 8, nervesDelta: 4, suspicionDelta: 9, scoreDelta: 45, revealEvidenceCount: 1, timeDeltaSeconds: -5 } },
    ],
  },
  {
    kicker: 'PRZESYŁKA / BRAK NADAWCY',
    title: 'Koperta bez adresu zwrotnego',
    narration: 'Na biurku ląduje koperta bez znaczka i nazwiska. W środku znajduje się krótka notatka oraz przedmiot owinięty w papier.',
    detail: 'Przesyłka może być autentycznym tropem, prowokacją lub próbą skażenia materiału dowodowego.',
    options: [
      { id: 'secure', label: 'Zabezpiecz przesyłkę według procedury', description: 'Udokumentuj stan koperty i uruchom standardową procedurę przyjęcia materiału.', consequence: 'Materiał trafia do ewidencji bez zbędnego zamieszania. Można go później zweryfikować.', effects: { tensionDelta: 0, nervesDelta: -2, suspicionDelta: -1, scoreDelta: 20, revealEvidenceCount: 1, timeDeltaSeconds: 5 } },
      { id: 'risk', label: 'Sprawdź zawartość na miejscu', description: 'Nie czekasz na technika. Otwierasz kopertę, zanim nadawca zmieni zdanie.', consequence: 'W środku jest coś użytecznego, ale naruszona procedura może zostać wykorzystana przeciwko tobie.', effects: { tensionDelta: 11, nervesDelta: 7, suspicionDelta: 6, scoreDelta: 45, revealEvidenceCount: 1, timeDeltaSeconds: -12 } },
    ],
  },
  {
    kicker: 'DOWODY / PODEJRZENIE SABOTAŻU',
    title: 'Plomba wygląda inaczej',
    narration: 'Pracownik magazynu dowodów zauważa, że plomba na jednym z opakowań jest nowsza niż wpis w rejestrze. Nikt nie przyznaje się do wymiany.',
    detail: 'Nie wiadomo jeszcze, czy doszło do ingerencji, czy do zwykłego błędu ewidencji.',
    options: [
      { id: 'secure', label: 'Zamknij dostęp i zinwentaryzuj materiał', description: 'Wstrzymaj wydawanie dowodów. Sprawdź rejestr wejść i numery plomb.', consequence: 'Magazyn zostaje zabezpieczony. Nie ma natychmiastowego przełomu, ale ograniczasz ryzyko utraty materiału.', effects: { tensionDelta: 7, nervesDelta: 2, suspicionDelta: 0, scoreDelta: 10, revealEvidenceCount: 0, timeDeltaSeconds: 5 } },
      { id: 'risk', label: 'Zastaw pułapkę na osobę z dostępem', description: 'Zostaw kontrolowany ślad i obserwuj, kto spróbuje go ruszyć.', consequence: 'Ktoś reaguje na przynętę. Zdobywasz inicjatywę, ale ryzykujesz kolejną ingerencję.', effects: { tensionDelta: 18, nervesDelta: 10, suspicionDelta: 13, scoreDelta: 45, revealEvidenceCount: 0, timeDeltaSeconds: -20 } },
    ],
  },
  {
    kicker: 'AWARIA / KLATKA SCHODOWA',
    title: 'Zgaszone światło na klatce',
    narration: 'Na kilkanaście sekund gaśnie zasilanie na głównym pionie. Gdy wraca prąd, na poręczy pojawia się wilgotny ślad rękawiczki, którego wcześniej tam nie było.',
    detail: 'Bezpiecznik mógł wybić przypadek albo ktoś celowo kupił sobie chwilę w ciemności.',
    options: [
      { id: 'secure', label: 'Sprawdź tablicę rozdzielczą i zbierz ślad', description: 'Zabezpiecz odcisk oraz sprawdź, czy wyłącznik został ręcznie opuszczony.', consequence: 'Potwierdzasz celowe odcięcie zasilania i zapisujesz godzinę awarii w aktach.', effects: { tensionDelta: -3, nervesDelta: -1, suspicionDelta: -2, scoreDelta: 20, revealEvidenceCount: 1, timeDeltaSeconds: 10 } },
      { id: 'risk', label: 'Rusz w górę po ciemku z latarką', description: 'Próbujesz zaskoczyć osobę, która jeszcze nie zdążyła zejść z półpiętra.', consequence: 'Słyszysz zamykane drzwi na ostatnim piętrze. Napięcie rośnie, ale wiesz już, dokąd pobiegł.', effects: { tensionDelta: 12, nervesDelta: 8, suspicionDelta: 9, scoreDelta: 42, revealEvidenceCount: 1, timeDeltaSeconds: -12 } },
    ],
  },
  {
    kicker: 'ALIBI / ROZBIEŻNOŚĆ TRANSPORTU',
    title: 'Bilet kolejowy z inną godziną',
    narration: 'W kieszeni płaszcza zostaje skasowany bilet podmiejski. Pieczątka konduktora wyprzedza deklarowaną godzinę przyjazdu świadka prawie o czterdzieści minut.',
    detail: 'Różnica może oznaczać zwykłą pomyłkę zegarka albo zaplanowane okno na ukrycie śladów.',
    options: [
      { id: 'secure', label: 'Zweryfikuj rozkład jazdy i kasownik', description: 'Porównaj numer pociągu z dziennikiem dyspozytora, zanim ujawnisz sprzeczność.', consequence: 'Zyskujesz twardy zapis czasowy, którego świadek nie podważy jednym zdaniem.', effects: { tensionDelta: -4, nervesDelta: -2, suspicionDelta: -3, scoreDelta: 25, revealEvidenceCount: 1, timeDeltaSeconds: 12 } },
      { id: 'risk', label: 'Połóż bilet na stole bez ostrzeżenia', description: 'Zaskocz podejrzanego i obserwuj jego pierwszą reakcję, zanim zdąży wymyślić wymówkę.', consequence: 'Świadek plącze się w godzinach i wymienia nazwisko kolejnej osoby ze stacji.', effects: { tensionDelta: 11, nervesDelta: 6, suspicionDelta: 10, scoreDelta: 40, revealEvidenceCount: 0, timeDeltaSeconds: -8 } },
    ],
  },
  {
    kicker: 'FINANSE / SZANTAŻ',
    title: 'Weksel bez nazwiska wierzyciela',
    narration: 'Pod podwójnym dnem szuflady leży podpisany weksel na wysoką kwotę. Pole wierzyciela zostało starannie wycięte nożykiem do papieru.',
    detail: 'Cichy dług tłumaczy nerwowość, choć jeszcze nie przesądza, kto przekroczył granicę.',
    options: [
      { id: 'secure', label: 'Prześwietl papier i sprawdź datę wykupu', description: 'Zabezpiecz dokument bez zdradzania, że wiesz o jego istnieniu.', consequence: 'Datownik wskazuje dzień tuż przed zdarzeniem. Kolejny element układanki trafia na tablicę.', effects: { tensionDelta: 2, nervesDelta: -2, suspicionDelta: -2, scoreDelta: 22, revealEvidenceCount: 1, timeDeltaSeconds: 6 } },
      { id: 'risk', label: 'Rozpuść plotkę o znalezionym wekslu', description: 'Zobacz, kto pierwszy przyjdzie zapytać o szczegóły dokumentu.', consequence: 'Ktoś popełnia błąd i pyta o kwotę, której nie podano publicznie.', effects: { tensionDelta: 13, nervesDelta: 7, suspicionDelta: 12, scoreDelta: 48, revealEvidenceCount: 1, timeDeltaSeconds: -14 } },
    ],
  },
  {
    kicker: 'FONOSKOPIA / TŁO NAGRANIA',
    title: 'Dźwięk z taśmy w tle',
    narration: 'Na starym nagraniu radiowym, między wypowiedziami świadka, słychać charakterystyczne stuknięcie drzwi lub dzwon zegara, którego nie powinno być w tamtym miejscu.',
    detail: 'Krótki dźwięk w tle zdradza lokalizację rozmowy lepiej niż same słowa.',
    options: [
      { id: 'secure', label: 'Zleć oczyszczenie ścieżki i pomiar pogłosu', description: 'Spokojnie porównaj nagranie z akustyką kluczowych pomieszczeń.', consequence: 'Analiza potwierdza inne miejsce rozmowy i otwiera dostęp do nowego śladu.', effects: { tensionDelta: -2, nervesDelta: -3, suspicionDelta: -4, scoreDelta: 25, revealEvidenceCount: 1, timeDeltaSeconds: 10 } },
      { id: 'risk', label: 'Odtwórz fragment na głos przy świadkach', description: 'Sprawdź, kto zareaguje spojrzeniem albo spróbuje zagłuszyć nagranie.', consequence: 'W pokoju zapada ciężka cisza. Jedna z osób nie wytrzymuje i prosi o przerwę.', effects: { tensionDelta: 10, nervesDelta: 6, suspicionDelta: 9, scoreDelta: 38, revealEvidenceCount: 0, timeDeltaSeconds: -6 } },
    ],
  },
  {
    kicker: 'NACISK / TELEFON Z GÓRY',
    title: 'Polecenie szybkiego zamknięcia akt',
    narration: 'Przełożony dzwoni z krótką sugestią: zamknij sprawę na najprostszą hipotezę jeszcze przed końcem zmiany. Oficjalny powód to oszczędność czasu i spokój w mediach.',
    detail: 'Spełnienie prośby zdejmie z ciebie presję, ale ryzykujesz, że prawdziwy winny wyjdzie z pokoju bez szwanku.',
    options: [
      { id: 'secure', label: 'Poproś o polecenie na piśmie i graj na zwłokę', description: 'Formalna prośba studzi pośpiech i kupuje cenne minuty na sprawdzenie faktów.', consequence: 'Po drugiej stronie zapada milczenie. Otrzymujesz jeszcze trochę czasu na domknięcie dowodów.', effects: { tensionDelta: 4, nervesDelta: -1, suspicionDelta: 3, scoreDelta: 20, revealEvidenceCount: 1, timeDeltaSeconds: 15 } },
      { id: 'risk', label: 'Odrzuć sugestię i zaostrz śledztwo', description: 'Otwarcie dajesz do zrozumienia, że sprawa nie zostanie zamieciona pod dywan.', consequence: 'Zyskujesz pełną swobodę ruchu i wysoką stawkę, ale zegar przyspiesza.', effects: { tensionDelta: 15, nervesDelta: 9, suspicionDelta: 14, scoreDelta: 50, revealEvidenceCount: 1, timeDeltaSeconds: -18 } },
    ],
  },
];

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

export interface CaseEventContext {
  caseTitle: string;
  theme?: ThemeSlug;
  settingLabel?: string;
  suspects?: readonly Pick<NpcSuspect, 'id' | 'name' | 'role' | 'alibi' | 'testimony'>[];
  evidence?: readonly Pick<EvidenceCard, 'id' | 'title' | 'description' | 'foundAt' | 'isRevealed' | 'burned' | 'unlockRound'>[];
  revealedEvidenceIds?: readonly string[];
  burnedEvidenceIds?: readonly string[];
}

interface StoryBeat {
  kicker: string;
  title: string;
  narration: string;
  detail: string;
}

const THEME_EVENT_LABELS: Record<ThemeSlug, string> = {
  prl: 'PROTOKÓŁ OSIEDLOWY',
  classic: 'AKTA REZYDENCJI',
  spy: 'SZYFR / WYWIAD',
  wesele: 'ZAPIS Z SALI',
  biuro: 'REJESTR KORPORACYJNY',
  rod: 'NOTATNIK DZIAŁKOWCA',
  hotel: 'KSIĘGA HOTELU',
  horror: 'ZAPIS Z MIEJSCA',
  occult: 'KRONIKA RYTUAŁU',
  scifi: 'DZIENNIK STACJI',
  cyber: 'LOG SYSTEMOWY',
  fantasy: 'KSIĘGA GILDII',
  custom: 'AKTA TERENU',
};

function eventActLabel(sequence: number): string {
  if (sequence <= 2) return 'AKT I · ZAWIĄZANIE';
  if (sequence <= 4) return 'AKT II · PĘKNIĘCIE WERSJI';
  return 'AKT III · DOMKNIĘCIE SPRAWY';
}

const MASCULINE_A_FIRST_NAMES = new Set([
  'kuba',
  'barnaba',
  'bonawentura',
  'kosma',
  'jarema',
  'dyzma',
  'saba',
  'nikita',
  'luka',
]);

const FEMININE_NON_A_HINTS = new Set(['beatrice', 'carmen', 'ines', 'iris', 'noemi', 'ruth', 'nel']);

export function inferPolishGender(name: string | undefined): 'f' | 'm' {
  if (!name) return 'm';
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/^["„']+|["”',.:;!?]+$/g, '');
  if (!cleaned) return 'm';
  const firstToken = cleaned.split(/\s+/)[0] ?? '';
  if (!firstToken) return 'm';
  if (MASCULINE_A_FIRST_NAMES.has(firstToken)) return 'm';
  if (FEMININE_NON_A_HINTS.has(firstToken)) return 'f';
  if (firstToken.endsWith('a')) return 'f';
  return 'm';
}

const STORY_BEATS: readonly StoryBeat[] = [
  {
    kicker: 'ETAP 1 / ZEZNANIE',
    title: 'Pierwsza wersja zaczyna pękać',
    narration: 'W sprawie „{case}” wraca zeznanie {suspect}. {possessive} wersja brzmi: „{alibi}”. Nie wiadomo jeszcze, czy to pomyłka, czy celowe zatajenie.',
    detail: 'Nie oskarżaj na wyczucie. Zabezpiecz ślad, sprawdź wersję świadka albo zastaw kontrolowaną przynętę.',
  },
  {
    kicker: 'ETAP 2 / ŁAŃCUCH DOWODOWY',
    title: 'Przedmiot zmienia znaczenie',
    narration: 'Na stół wraca {evidence}. Jego pochodzenie prowadzi do miejsca: {location}. {suspect} twierdzi, że nie {had} z nim nic wspólnego.',
    detail: 'Sprawdź drogę przedmiotu. Możesz zachować oryginał, przycisnąć świadka albo wywołać kontrolowaną reakcję.',
  },
  {
    kicker: 'ETAP 3 / OŚ CZASU',
    title: 'Godzina bez potwierdzenia',
    narration: '{suspect} utrzymuje swoją wersję: „{alibi}”. Drugi ślad nie potwierdza jeszcze tej opowieści. W aktach zostaje luka, której nie wolno wypełniać zgadywaniem.',
    detail: 'Porównaj źródła, sprawdź świadka albo podsuń {him} kontrolowaną informację i obserwuj, co wróci.',
  },
  {
    kicker: 'ETAP 4 / FAŁSZYWY TROP',
    title: 'Podejrzenie wraca do niewłaściwej osoby',
    narration: '{suspect} ponownie trafia na pierwszy plan. {other} wskazuje jednak na szczegół, którego nie ma w pierwszej wersji wydarzeń. Obie relacje wymagają sprawdzenia.',
    detail: 'Najłatwiejsze oskarżenie nie musi być trafne. Zabezpiecz kontrdowód albo sprawdź, kto korzysta na pomyłce.',
  },
  {
    kicker: 'ETAP 5 / DRUGIE DNO',
    title: 'Sekret nie jest jeszcze dowodem winy',
    narration: 'W sprawie „{case}” wychodzi na jaw przemilczany interes {suspect}. To wyjaśnia nerwowość, ale samo w sobie nie dowodzi udziału w przestępstwie.',
    detail: 'Oddziel wstydliwy sekret od motywu czynu. Możesz porównać relacje, nacisnąć świadka albo zastawić pułapkę informacyjną.',
  },
  {
    kicker: 'ETAP 6 / INGERENCJA',
    title: 'Ktoś próbował zmienić akta',
    narration: 'Ślad {evidence} nie wygląda już jak zwykły bałagan. {suspect} utrzymuje, że materiał był nienaruszony. Trzeba ustalić, kto miał do niego dostęp.',
    detail: 'Zabezpieczenie chroni materiał. Konfrontacja może dać szybszą odpowiedź, a kontrolowana przynęta może ujawnić kolejny ruch.',
  },
  {
    kicker: 'ETAP 7 / OSTATNIE OKNO',
    title: 'Ostatnia szansa na sprawdzenie wersji',
    narration: 'W sprawie „{case}” zostaje ostatnie okno na weryfikację. {suspect} nie chce już wracać do swojej wersji. Teraz liczy się dowód, nie pewność siebie.',
    detail: 'Wybierz ślad, który ma największą wartość. Możesz zamknąć go procedurą, postawić świadka pod ścianą albo zaryzykować przynętę.',
  },
];

function fillBeat(template: string, values: Record<string, string>): string {
  return template.replace(
    /\{(case|suspect|other|alibi|evidence|location|possessive|had|him)\}/g,
    (_match, key: string) => values[key] || 'brak potwierdzenia'
  );
}

function eventOption(
  id: string,
  label: string,
  description: string,
  consequence: string,
  revealId: string | undefined,
  effects: Omit<CaseEventOption['effects'], 'revealEvidenceCount' | 'revealEvidenceIds'>
): CaseEventOption {
  return {
    id,
    label,
    description,
    consequence,
    effects: {
      ...effects,
      revealEvidenceCount: 0,
      revealEvidenceIds: revealId ? [revealId] : [],
    },
  };
}

export function generateCaseEvent(
  gameId: string,
  sequence: number,
  mode: 'solo' | 'multiplayer' = 'solo',
  context?: CaseEventContext
): CaseEventCard {
  const safeSequence = Math.max(1, Math.floor(sequence));
  const seed = stableHash(gameId + ':' + mode);
  const templateIndex = (seed + safeSequence - 1) % DECK.length;

  // Without a dossier context retain the stable generic event deck for old saved rooms.
  if (!context) {
    const template = DECK[templateIndex];
    return {
      ...template,
      id: mode + '-' + seed.toString(36) + '-' + safeSequence + '-' + templateIndex,
      round: safeSequence,
      options: template.options.map((option) => ({
        ...option,
        effects: { ...option.effects },
      })),
    };
  }

  const suspects = context.suspects ?? [];
  const evidence = context.evidence ?? [];
  const revealed = new Set([
    ...(context.revealedEvidenceIds ?? []),
    ...evidence.filter((item) => item.isRevealed).map((item) => item.id),
  ]);
  const burned = new Set([
    ...(context.burnedEvidenceIds ?? []),
    ...evidence.filter((item) => item.burned).map((item) => item.id),
  ]);
  const hidden = evidence
    .filter((item) => !revealed.has(item.id) && !burned.has(item.id) && item.unlockRound <= safeSequence)
    .sort((a, b) => a.unlockRound - b.unlockRound || a.id.localeCompare(b.id));
  const suspect = suspects.length > 0
    ? suspects[(seed + safeSequence - 1) % suspects.length]
    : undefined;
  const otherSuspect = suspects.length > 1
    ? suspects[(seed + safeSequence) % suspects.length]
    : suspects[0];
  const knownEvidence = evidence.filter((item) => revealed.has(item.id));
  const publicEvidence = knownEvidence.length > 0
    ? knownEvidence[(seed + safeSequence - 1) % knownEvidence.length]
    : undefined;
  const clueA = hidden[0];
  const clueB = hidden[1];
  const clueC = hidden[2];
  const location = publicEvidence?.foundAt || context.settingLabel || 'miejsca zdarzenia';
  const suspectGender = inferPolishGender(suspect?.name);
  const values = {
    case: context.caseTitle.slice(0, 80),
    suspect: suspect?.name || 'świadek z protokołu',
    other: otherSuspect?.name || 'drugi świadek',
    alibi: suspect?.alibi || suspect?.testimony || 'nie pamiętam dokładnej godziny',
    evidence: publicEvidence?.title || 'pierwszy zabezpieczony ślad',
    location: location.slice(0, 70),
    possessive: suspectGender === 'f' ? 'Jej' : 'Jego',
    had: suspectGender === 'f' ? 'miała' : 'miał',
    him: suspectGender === 'f' ? 'jej' : 'mu',
  };
  const beat = STORY_BEATS[(safeSequence - 1) % STORY_BEATS.length];
  const focusSuspect = suspect;
  const focusEvidence = knownEvidence.length > 0
    ? knownEvidence[(seed + safeSequence - 1) % knownEvidence.length]
    : undefined;
  const caseAnchor = focusEvidence
    ? 'Porównaj ślad „' + focusEvidence.title + '” z wersją świadka. Sam trop nie przesądza o winie.'
    : focusSuspect
      ? 'Porównaj alibi ' + focusSuspect.name + ' z osią czasu i źródłami w aktach.'
      : 'Porównaj każdą nową informację z osią czasu. Nie traktuj jej jako dowodu winy bez weryfikacji.';
  const optionA = eventOption(
    'secure',
    'Zabezpiecz ślad i porównaj kopie',
    'Działasz spokojnie. Zachowujesz oryginał i sprawdzasz drogę dowodu.',
    clueA ? 'Odtajniony zostanie ślad: ' + clueA.title + (clueA.foundAt ? ' · ' + clueA.foundAt : '') + '.' : 'Zabezpieczasz materiał bez ujawnienia nowego dowodu.',
    clueA?.id,
    { tensionDelta: -5, nervesDelta: -3, suspicionDelta: -3, scoreDelta: 18, timeDeltaSeconds: 8 }
  );
  const optionB = eventOption(
    'confront',
    'Przyciśnij ' + (suspect?.name || 'świadka'),
    'Stawiasz konkretną wersję wydarzeń na stole. Możesz dostać odpowiedź, ale świadek zapamięta nacisk.',
    clueB ? 'Konfrontacja otwiera ślad: ' + clueB.title + (clueB.foundAt ? ' · ' + clueB.foundAt : '') + '.' : 'Świadek reaguje, ale nie pojawia się nowy materiał dowodowy.',
    clueB?.id,
    { tensionDelta: 8, nervesDelta: 5, suspicionDelta: 7, scoreDelta: 30, timeDeltaSeconds: -4 }
  );
  const optionC = eventOption(
    'bait',
    'Zastaw kontrolowaną przynętę',
    'Podajesz niepełną informację i obserwujesz, kto spróbuje ją skorygować. Największa szansa, ale też największy koszt.',
    clueC ? 'Przynęta naprowadza na ślad: ' + clueC.title + (clueC.foundAt ? ' · ' + clueC.foundAt : '') + '.' : 'Przynęta wywołuje reakcję, lecz nie ujawnia nowego materiału.',
    clueC?.id,
    { tensionDelta: 14, nervesDelta: 8, suspicionDelta: 10, scoreDelta: 42, timeDeltaSeconds: -12 }
  );

  const beatNarration = fillBeat(beat.narration, values);
  const caseNarration = beatNarration.includes(context.caseTitle)
    ? beatNarration
    : 'Sprawa „' + context.caseTitle.slice(0, 80) + '”. ' + beatNarration;

  return {
    id: mode + '-' + seed.toString(36) + '-' + safeSequence + '-' + templateIndex,
    round: safeSequence,
    kicker: (context.theme ? THEME_EVENT_LABELS[context.theme] + ' / ' : '') +
      fillBeat(beat.kicker, values) + (context.settingLabel ? ' / ' + context.settingLabel.slice(0, 48) : ''),
    title: fillBeat(beat.title, values),
    narration: caseNarration,
    detail: fillBeat(beat.detail, values),
    actLabel: eventActLabel(safeSequence),
    caseTitle: context.caseTitle,
    settingLabel: context.settingLabel,
    caseAnchor,
    focusEvidenceId: focusEvidence?.id,
    focusEvidenceTitle: focusEvidence?.title,
    focusSuspectName: focusSuspect?.name,
    options: [optionA, optionB, optionC],
  };
}

export function getCaseEventRevealIds(
  evidence: readonly Pick<EvidenceCard, 'id' | 'isRevealed' | 'burned' | 'unlockRound'>[],
  option: CaseEventOption,
  round: number,
  revealedEvidenceIds: readonly string[] = [],
  burnedEvidenceIds: readonly string[] = []
): string[] {
  const revealed = new Set(revealedEvidenceIds);
  const burned = new Set(burnedEvidenceIds);
  const available = evidence.filter((item) =>
    !item.isRevealed && !revealed.has(item.id) && !item.burned && !burned.has(item.id)
  );
  if (option.effects.revealEvidenceIds !== undefined) {
    const requested = new Set(option.effects.revealEvidenceIds);
    return available.filter((item) => requested.has(item.id)).map((item) => item.id);
  }
  return available
    .filter((item) => item.unlockRound <= round)
    .slice(0, Math.max(0, option.effects.revealEvidenceCount))
    .map((item) => item.id);
}

export function resolveCaseEventVotes(event: CaseEventCard, votes: Readonly<Record<string, string>>): {
  option: CaseEventOption;
  counts: Record<string, number>;
  voteCount: number;
} {
  const counts: Record<string, number> = Object.fromEntries(event.options.map((option) => [option.id, 0]));
  for (const choiceId of Object.values(votes)) {
    if (Object.prototype.hasOwnProperty.call(counts, choiceId)) counts[choiceId] += 1;
  }
  const voteCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const maxVotes = Math.max(0, ...Object.values(counts));
  const leaders = event.options.filter((option) => counts[option.id] === maxVotes);
  const option = leaders.length === 1 && voteCount > 0 ? leaders[0] : event.options[0];
  return { option, counts, voteCount };
}
