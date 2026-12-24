import type { DeductionPlan } from '@/src/types/game';

export type HypothesisLabel =
  | 'Kłamie o godzinie'
  | 'Miał klucz / dostęp'
  | 'Motyw osobisty'
  | 'Fałszywy trop';

export const HYPOTHESIS_OPTIONS: HypothesisLabel[] = [
  'Kłamie o godzinie',
  'Miał klucz / dostęp',
  'Motyw osobisty',
  'Fałszywy trop',
];

export interface EvidenceLink {
  id: string;
  evidenceId: string;
  suspectId: string;
  label: HypothesisLabel;
}

export type TacticalAceId =
  | 'blef_dowod'
  | 'zdemaskuj'
  | 'zimny_pot'
  | 'skan'
  | 'pieczec'
  | 'kontralibi';
export type LegacyTacticalAceId = TacticalAceId | 'blef';
export type AceRiskKind = 'safe' | 'risky';
export type AceOutcomeStatus = 'hit' | 'backfire' | 'safe';

export interface AceOutcomeEntry {
  cardId: string;
  title: string;
  status: AceOutcomeStatus;
  note: string;
  pointsDelta: number;
}

export interface TacticalAceMeta {
  id: TacticalAceId;
  title: string;
  suit: '♠' | '♦' | '♣' | '♥';
  risk: AceRiskKind;
  riskLabel: string;
  effect: string;
  noirEffect: string;
  interrogateEffect: string;
  cost: string;
  stamp: string;
}

export const TACTICAL_ACES: TacticalAceMeta[] = [
  {
    id: 'blef_dowod',
    title: 'Fikcyjny dowód',
    suit: '♦',
    risk: 'risky',
    riskLabel: 'Ryzykowny blef',
    effect: 'Podrzuca zmyśloną poszlakę i wymusza nerwową reakcję świadka.',
    noirEffect: 'Trafienie obnaża lukę w alibi (+30 pkt). Pudło podbija podejrzenia (+12) i napięcie (+14%).',
    interrogateEffect: 'Sprawdza kłamliwość świadka tej serii: trafienie daje +30 pkt i wskazówkę, pudło +12% napięcia.',
    cost: 'Wysoka stawka · 1× na sprawę',
    stamp: 'BLEF!',
  },
  {
    id: 'zdemaskuj',
    title: 'Zdemaskuj kłamstwo',
    suit: '♠',
    risk: 'risky',
    riskLabel: 'Ryzykowny blef',
    effect: 'Stawiasz wszystko na jedną kartę: podwójny zysk albo bolesna kara.',
    noirEffect: 'Ryzykowny atak na wybranego świadka: celny cios (+45 pkt), pudło (+18% napięcia, błąd).',
    interrogateEffect: 'Podwójna stawka serii: trafienie daje 2× pkt, błąd zeruje serię i dodaje +16% napięcia.',
    cost: '2× nagroda / kara',
    stamp: 'RYZYKO!',
  },
  {
    id: 'zimny_pot',
    title: 'Zimny pot',
    suit: '♣',
    risk: 'safe',
    riskLabel: 'Pewny as',
    effect: 'Zatrzymuje zegar przesłuchania i chłodzi emocje w pokoju.',
    noirEffect: 'Obniża napięcie o 12% i dodaje +30 s spokoju na analizę tropów.',
    interrogateEffect: 'Zamraża zegar bieżącej serii do odpowiedzi i zbija napięcie o 12%.',
    cost: 'Napięcie -12% · Bezpieczny',
    stamp: 'ZIMNY POT',
  },
  {
    id: 'skan',
    title: 'Skan z centrali',
    suit: '♠',
    risk: 'safe',
    riskLabel: 'Pewny as',
    effect: 'Wyciąga z archiwum twardy fakt lub usuwa jedną zmyłkę.',
    noirEffect: 'Odsłania ukryty trop z akt i dodaje +25 pkt premii (napięcie +6%).',
    interrogateEffect: 'Odrzuca jedno fałszywe zdanie z bieżącej serii przesłuchania (50/50).',
    cost: 'Gwarantowany efekt',
    stamp: 'PRZECIEK',
  },
  {
    id: 'pieczec',
    title: 'Żelazna pieczęć',
    suit: '♥',
    risk: 'safe',
    riskLabel: 'Pewny as',
    effect: 'Chroni kluczowy trop przed spaleniem albo ratuje serię trafień.',
    noirEffect: 'Zabezpiecza przypięty dowód przed spaleniem i zbija napięcie o 14%.',
    interrogateEffect: 'Tarcza serii: pierwsza pomyłka nie przerywa passy i łagodzi karę napięcia.',
    cost: 'Ochrona · 1× na sprawę',
    stamp: 'PIECZĘĆ',
  },
  {
    id: 'kontralibi',
    title: 'Kontr-alibi',
    suit: '♦',
    risk: 'safe',
    riskLabel: 'Pewny as',
    effect: 'Zderza zeznania z ograniczeniem fizycznym i wyciąga twardy zgrzyt czasu.',
    noirEffect: 'Konfrontuje alibi wybranego świadka z logistyką zbrodni (+20 pkt, -6% napięcia).',
    interrogateEffect: 'Dodaje +10 s do zegara bieżącej serii i zbija napięcie o 10%.',
    cost: 'Logika akt · Bezpieczny',
    stamp: 'KONTRA!',
  },
];

export function normalizeUsedAceIds(used?: string[]): TacticalAceId[] {
  if (!Array.isArray(used) || used.length === 0) return [];
  const valid = new Set<TacticalAceId>([
    'blef_dowod',
    'zdemaskuj',
    'zimny_pot',
    'skan',
    'pieczec',
    'kontralibi',
  ]);
  const out = new Set<TacticalAceId>();
  for (const raw of used) {
    if (raw === 'blef') out.add('blef_dowod');
    else if (valid.has(raw as TacticalAceId)) out.add(raw as TacticalAceId);
  }
  return Array.from(out);
}

export function getDeckForMode(mode: 'solo_noir' | 'solo_interrogate'): Array<TacticalAceMeta & { activeEffect: string }> {
  return TACTICAL_ACES.map((card) => ({
    ...card,
    activeEffect: mode === 'solo_interrogate' ? card.interrogateEffect : card.noirEffect,
  }));
}

export function applyInterrogationModifiers(
  evalResult: {
    correct: boolean;
    pointsAwarded: number;
    nextStreak: number;
    headline: string;
    explanation: string;
  },
  currentStreak: number,
  mods: { doubleStakes?: boolean; shieldActive?: boolean }
): {
  pointsAwarded: number;
  nextStreak: number;
  tensionDelta: number;
  headline: string;
  consumedDoubleStakes: boolean;
  consumedShield: boolean;
  outcome?: AceOutcomeEntry;
} {
  let pointsAwarded = evalResult.pointsAwarded;
  let nextStreak = evalResult.nextStreak;
  let tensionDelta = evalResult.correct ? -4 : 10;
  let headline = evalResult.headline;
  let consumedDoubleStakes = false;
  let consumedShield = false;
  let outcome: AceOutcomeEntry | undefined;

  if (mods.doubleStakes) {
    consumedDoubleStakes = true;
    if (evalResult.correct) {
      pointsAwarded = evalResult.pointsAwarded * 2;
      tensionDelta = -8;
      headline = `${evalResult.headline} · Podwójna stawka trafiona!`;
      outcome = {
        cardId: 'zdemaskuj',
        title: 'Zdemaskuj kłamstwo',
        status: 'hit',
        note: 'Blef się opłacił — podwójna premia za trafne uderzenie.',
        pointsDelta: evalResult.pointsAwarded,
      };
    } else {
      tensionDelta = 16;
      nextStreak = 0;
      headline = 'Podwójna stawka spalona — świadek przejął inicjatywę.';
      outcome = {
        cardId: 'zdemaskuj',
        title: 'Zdemaskuj kłamstwo',
        status: 'backfire',
        note: 'Zbyt wczesny blef kosztował utratę serii i +16% napięcia.',
        pointsDelta: -20,
      };
      pointsAwarded = Math.max(0, pointsAwarded - 20);
    }
  }

  if (!evalResult.correct && mods.shieldActive) {
    consumedShield = true;
    nextStreak = currentStreak;
    tensionDelta = Math.min(tensionDelta, 4);
    headline = `${headline} · Żelazna pieczęć obroniła serię.`;
    if (!outcome) {
      outcome = {
        cardId: 'pieczec',
        title: 'Żelazna pieczęć',
        status: 'safe',
        note: 'Tarcza serii przyjęła błąd i ocaliła Twoją passę.',
        pointsDelta: 0,
      };
    }
  }

  return {
    pointsAwarded,
    nextStreak,
    tensionDelta,
    headline,
    consumedDoubleStakes,
    consumedShield,
    outcome,
  };
}

export function summarizeAceOutcomes(outcomes?: AceOutcomeEntry[]): {
  total: number;
  hits: number;
  backfires: number;
  safes: number;
  netPoints: number;
} {
  if (!outcomes || outcomes.length === 0) {
    return { total: 0, hits: 0, backfires: 0, safes: 0, netPoints: 0 };
  }
  return outcomes.reduce(
    (acc, item) => ({
      total: acc.total + 1,
      hits: acc.hits + (item.status === 'hit' ? 1 : 0),
      backfires: acc.backfires + (item.status === 'backfire' ? 1 : 0),
      safes: acc.safes + (item.status === 'safe' ? 1 : 0),
      netPoints: acc.netPoints + item.pointsDelta,
    }),
    { total: 0, hits: 0, backfires: 0, safes: 0, netPoints: 0 }
  );
}

export function addEvidenceLink(
  links: EvidenceLink[],
  evidenceId: string,
  suspectId: string,
  label: HypothesisLabel,
  maxLinks = 8
): EvidenceLink[] {
  if (!evidenceId || !suspectId) return links;
  const exists = links.some(
    (link) => link.evidenceId === evidenceId && link.suspectId === suspectId
  );
  if (exists) {
    return links.map((link) =>
      link.evidenceId === evidenceId && link.suspectId === suspectId
        ? { ...link, label }
        : link
    );
  }
  const next: EvidenceLink = {
    id: `${evidenceId}__${suspectId}`,
    evidenceId,
    suspectId,
    label,
  };
  return [...links, next].slice(-maxLinks);
}

export function removeEvidenceLink(links: EvidenceLink[], linkId: string): EvidenceLink[] {
  return links.filter((link) => link.id !== linkId);
}

export function scoreEvidenceLinks(
  links: EvidenceLink[],
  plan: Pick<DeductionPlan, 'culpritId' | 'lieMatrix' | 'redHerring'>
): { exactHits: number; culpritLinks: number; bonusPoints: number; summary: string } {
  let exactHits = 0;
  let culpritLinks = 0;

  for (const link of links) {
    if (link.suspectId === plan.culpritId) culpritLinks += 1;
    const hitLie = plan.lieMatrix.some(
      (entry) => entry.npcId === link.suspectId && entry.evidenceId === link.evidenceId
    );
    const hitRedHerring =
      link.label === 'Fałszywy trop' &&
      plan.redHerring &&
      (plan.redHerring.evidenceId === link.evidenceId ||
        plan.redHerring.rebuttalEvidenceId === link.evidenceId);
    if (hitLie || hitRedHerring) exactHits += 1;
  }

  const bonusPoints = Math.min(90, exactHits * 25 + Math.min(2, culpritLinks) * 10);
  const summary =
    exactHits >= 2
      ? 'Czerwone nici trafiają w sedno — alibi rozłupane jak tania kłódka.'
      : exactHits === 1
        ? 'Jedna nić ciągnie prosto do kłamstwa. Warto ją docisnąć.'
        : culpritLinks > 0
          ? 'Krążysz wokół właściwego nazwiska, choć brakuje twardego zgrzytu.'
          : 'Ładne pajączki na tablicy, ale sprawca na razie śpi spokojnie.';

  return { exactHits, culpritLinks, bonusPoints, summary };
}

export function shuffleTimelineEvents(events: string[], seed: number): string[] {
  const arr = [...events];
  let s = Math.abs(Math.trunc(seed)) || 1337;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure the shuffled order isn't accidentally identical to the original when >=2 items
  if (arr.length >= 2 && arr.every((val, idx) => val === events[idx])) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function moveTimelineItem(items: string[], fromIdx: number, toIdx: number): string[] {
  if (
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= items.length ||
    toIdx >= items.length ||
    fromIdx === toIdx
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

export function scoreTimelineOrder(
  submitted: string[],
  canonical: string[]
): { hits: number; total: number; bonusPoints: number; perfect: boolean; verdictNote: string } {
  const total = canonical.length;
  if (total === 0) {
    return { hits: 0, total: 0, bonusPoints: 0, perfect: false, verdictNote: 'Brak osi czasu w tej sprawie.' };
  }
  let hits = 0;
  for (let i = 0; i < total; i += 1) {
    if (submitted[i] === canonical[i]) hits += 1;
  }
  const perfect = hits === total;
  const bonusPoints = perfect ? 85 : hits * 18;
  const verdictNote = perfect
    ? 'Bezbłędna chronologia — sprawca właśnie poczuł chłodny pot na karku.'
    : hits >= Math.ceil(total * 0.6)
      ? 'Blisko prawdy. Jedna przesunięta minuta zmienia winnego w świadka.'
      : 'Kolejność się rozjechała. W tym tempie alibi spisze za Ciebie sam sprawca.';

  return { hits, total, bonusPoints, perfect, verdictNote };
}

export const DARK_HUMOR_BLUFF_QUIPS = [
  'Świadek mrugnął o dwa razy za dużo. Przypadek? Jasne, tak jak zegarek na dnie stawu.',
  'Na Twoje pytanie odpowiedź padła szybciej niż rachunek z baru. To śmierdzi wyuczonym alibi.',
  'Twarz kamienna, ale dłonie właśnie przestawiły popielniczkę trzy razy. Coś tu gryzie.',
  'Zimny spokój. Albo to niewinność, albo nerwy ze stali — sprawdź twarde kwity.',
  'Świadek przełknął ślinę głośniej niż dzwon na wieży. Ta godzina w jego zeznaniu ma dziurę.',
  'Uśmiech jak z katalogu, tylko oczy uciekły prosto w stronę wyjścia ewakuacyjnego.',
];

export function computeActionMomentumBonus(
  choice: { nervesDelta: number; suspicionDelta: number; scoreDelta: number },
  nextNerves: number,
  nextSuspicion: number
): { bonusPoints: number; label: string } {
  if (choice.scoreDelta >= 35 && nextNerves <= 60 && nextSuspicion <= 60) {
    return { bonusPoints: 15, label: 'Zimna krew (+15 pkt)' };
  }
  if (choice.nervesDelta <= 0 && choice.suspicionDelta <= 0 && choice.scoreDelta > 0) {
    return { bonusPoints: 10, label: 'Czyste rozegranie (+10 pkt)' };
  }
  return { bonusPoints: 0, label: '' };
}
