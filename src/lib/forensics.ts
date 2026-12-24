import type { BluffActionCard, EvidenceCard, ForensicSample, RoundObjective } from '@/src/types/game';

export const DEFAULT_BLUFF_CARDS: readonly BluffActionCard[] = [
  {
    id: 'kontralibi',
    title: 'Kontralibi',
    tag: 'Obrona',
    tensionCost: 10,
    effect: 'shield',
    description: 'Blokuje wpadkę przy błędnej konfrontacji i chroni przed eskalacją podejrzeń świadka.',
  },
  {
    id: 'fantom',
    title: 'Fantomowy Świadek',
    tag: 'Podstęp',
    tensionCost: 15,
    effect: 'force_clue',
    description: 'Rzekome zeznanie osoby trzeciej zmusza podejrzanego do nerwowego sprostowania.',
  },
  {
    id: 'blef_zastraszenie',
    title: 'Blef Prokuratorski',
    tag: 'Atak',
    tensionCost: 20,
    effect: 'reveal',
    description: 'Groźba natychmiastowego nakazu rewizji natychmiast ujawnia ukryty motyw lub sekret.',
  },
  {
    id: 'podrobiony_kwit',
    title: 'Podrobiony Kwit',
    tag: 'Podstęp',
    tensionCost: 12,
    effect: 'reduce_pressure',
    description: 'Podsuwa fałszywy dokument z magazynu, obniżając czujność świadka o 15 punktów.',
  },
  {
    id: 'tajny_mikrofilm',
    title: 'Kopia Mikrofilmu',
    tag: 'Obrona',
    tensionCost: 18,
    effect: 'shield',
    description: 'Twardy dowód w teczce – gwarantuje trafienie w następnej turze przesłuchania.',
  },
];

export function generateForensicSamples(
  evidence: readonly Pick<EvidenceCard, 'id' | 'title' | 'category' | 'description'>[]
): ForensicSample[] {
  if (!evidence || evidence.length === 0) return [];

  return evidence.slice(0, 4).map((ev, idx) => {
    switch (idx % 4) {
      case 0:
        return {
          id: `lab-${ev.id}-fingerprint`,
          evidenceId: ev.id,
          evidenceTitle: ev.title,
          category: 'odcisk',
          title: `Odciski palców: ${ev.title}`,
          prompt: 'Pod mikroskopem porównawczym ujawniono fragmentaryczne linie papilarne na powierzchni przedmiotu.',
          visualClue: 'Pętlica lewa z wyraźnym minucją rozwidlenia przy krawędzi.',
          options: [
            {
              id: 'opt-whorl',
              label: 'Wir podwójny (rękawica ze śladem talku)',
              isMatch: false,
              explanation: 'Niezgodność układu minucji – wir nie pasuje do odkrytej pętlicy.',
            },
            {
              id: 'opt-loop',
              label: 'Pętlica lewa (świeży ślad potowo-tłuszczowy)',
              isMatch: true,
              explanation: 'Pełna zgodność 12 punktów minucji z profilem daktyloskopijnym!',
            },
            {
              id: 'opt-arch',
              label: 'Łuk płaski (stary zatarty odcisk technika)',
              isMatch: false,
              explanation: 'Ślad zanieczyszczenia laboratoryjnego, brak wartości dowodowej.',
            },
          ],
          resolved: false,
        };
      case 1:
        return {
          id: `lab-${ev.id}-ballistics`,
          evidenceId: ev.id,
          evidenceTitle: ev.title,
          category: 'balistyka',
          title: `Ekspertyza balistyczna: ${ev.title}`,
          prompt: 'Badanie mikroskopowe bruzd gwintu i siły uderzenia iglicy w spłonkę.',
          visualClue: 'Cztery bruzdy prawoskrętne, charakterystyczne ścięcie iglicy kalibru 7.62 mm.',
          options: [
            {
              id: 'opt-762',
              label: 'Oryginalny kaliber 7.62 mm z prawoskrętnym gwintem',
              isMatch: true,
              explanation: 'Identyczny profil ryglowania i mikroskopijny zadzior na iglicy.',
            },
            {
              id: 'opt-9mm',
              label: 'Pistolet służbowy 9 mm Parabellum',
              isMatch: false,
              explanation: 'Średnica przewodu lufy i skok gwintu wykluczają kaliber 9 mm.',
            },
            {
              id: 'opt-blank',
              label: 'Nabój hukowy z gazowym ładunkiem ćwiczebnym',
              isMatch: false,
              explanation: 'Ślady ołowiu w bruzdach potwierdzają użycie ostrej amunicji bojowej.',
            },
          ],
          resolved: false,
        };
      case 2:
        return {
          id: `lab-${ev.id}-chemical`,
          evidenceId: ev.id,
          evidenceTitle: ev.title,
          category: 'chemiczny',
          title: `Spektrometria osadu: ${ev.title}`,
          prompt: 'Próbka chemiczna pobrana z krawędzi przedmiotu wykazuje śladowe zanieczyszczenia organiczne.',
          visualClue: 'Ciemnobrązowy osad z domieszką glikolu i aromatu tytoniu klubowego.',
          options: [
            {
              id: 'opt-oil',
              label: 'Zwykła oliwa maszynowa z warsztatu',
              isMatch: false,
              explanation: 'Brak węglowodorów aromatycznych charakterystycznych dla badanego osadu.',
            },
            {
              id: 'opt-poison',
              label: 'Nalewka z tojeści i destylat gorzkich migdałów',
              isMatch: true,
              explanation: 'Reakcja barwna z odczynnikiem potwierdza obecność alkaloidów roślinnych!',
            },
            {
              id: 'opt-water',
              label: 'Woda deszczowa z rynny kamienicy',
              isMatch: false,
              explanation: 'Stężenie związków czynnych wielokrotnie przewyższa czyste opady atmosferyczne.',
            },
          ],
          resolved: false,
        };
      default:
        return {
          id: `lab-${ev.id}-timestamp`,
          evidenceId: ev.id,
          evidenceTitle: ev.title,
          category: 'podpis',
          title: `Grafologia i pieczęć: ${ev.title}`,
          prompt: 'Analiza nacisku stalówki i składu chemicznego tuszu stempla na dokumencie.',
          visualClue: 'Ubytek w prawej obwódce pieczęci nagłówkowej i atrament żelazowo-galusowy.',
          options: [
            {
              id: 'opt-stamp-match',
              label: 'Pieczęć kancelarii z 1978 r. z wyszczerbioną koroną',
              isMatch: true,
              explanation: 'Mikroskopijne wyszczerbienie matrycy odpowiada pieczątce z gabinetu dyrektora.',
            },
            {
              id: 'opt-stamp-fake',
              label: 'Współczesna faksymile z gumowego stempla',
              isMatch: false,
              explanation: 'Skład chemiczny atramentu jednoznacznie wyklucza nowoczesne pigmenty.',
            },
            {
              id: 'opt-stamp-official',
              label: 'Standardowy datownik pocztowy z dworca głównego',
              isMatch: false,
              explanation: 'Układ liter i krój czcionki nie odpowiadają normom pocztowym.',
            },
          ],
          resolved: false,
        };
    }
  });
}

export function evaluateForensicChoice(
  sample: ForensicSample,
  chosenOptionId: string
): { sample: ForensicSample; isCorrect: boolean; bonusPoints: number; message: string } {
  const option = sample.options.find((o) => o.id === chosenOptionId);
  const isCorrect = Boolean(option?.isMatch);
  const resolvedSample: ForensicSample = {
    ...sample,
    resolved: true,
    chosenOptionId,
    isCorrect,
  };

  return {
    sample: resolvedSample,
    isCorrect,
    bonusPoints: isCorrect ? 25 : 0,
    message: option
      ? isCorrect
        ? `Trafna ekspertyza! ${option.explanation}`
        : `Błąd analityczny: ${option.explanation}`
      : 'Brak wskazanej opcji.',
  };
}

export function generateRoundObjective(roundOrAct: number): RoundObjective {
  const objectives: RoundObjective[] = [
    {
      id: 'obj-confront-1',
      title: 'Wytrop pierwsze kłamstwo',
      targetType: 'confront',
      description: 'Skonfrontuj podejrzanego ze sprzeczną poszlaką i zdobądź trafienie w macierzy.',
      targetCount: 1,
      currentCount: 0,
      rewardPoints: 30,
      completed: false,
    },
    {
      id: 'obj-forensics-1',
      title: 'Ekspertyza kryminalistyczna',
      targetType: 'forensics',
      description: 'Zbadaj ślad laboratoryjny w teczce akt i wskaż prawidłowy wynik analizy.',
      targetCount: 1,
      currentCount: 0,
      rewardPoints: 25,
      completed: false,
    },
    {
      id: 'obj-bluff-1',
      title: 'Blef taktyczny przy stole',
      targetType: 'bluff',
      description: 'Zastosuj kartę asa lub kontralibi, aby odwrócić uwagę lub zbić presję śledztwa.',
      targetCount: 1,
      currentCount: 0,
      rewardPoints: 20,
      completed: false,
    },
    {
      id: 'obj-confront-2',
      title: 'Zacieśnij pętlę podejrzeń',
      targetType: 'confront',
      description: 'Wykaż drugą niespójność w zeznaniach kluczowego świadka.',
      targetCount: 2,
      currentCount: 0,
      rewardPoints: 40,
      completed: false,
    },
  ];

  return objectives[(roundOrAct - 1) % objectives.length];
}

export function updateObjectiveProgress(
  objective: RoundObjective,
  eventType: RoundObjective['targetType'],
  delta = 1
): { objective: RoundObjective; completedNow: boolean } {
  if (objective.completed || objective.targetType !== eventType) {
    return { objective, completedNow: false };
  }

  const nextCount = Math.min(objective.targetCount, objective.currentCount + delta);
  const completed = nextCount >= objective.targetCount;
  return {
    objective: {
      ...objective,
      currentCount: nextCount,
      completed,
    },
    completedNow: completed,
  };
}
