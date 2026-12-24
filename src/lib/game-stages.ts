import type { ActionChoice, InterrogationRoundFull } from '@/src/types/game';

export type NoirStageId = 'akta' | 'podejrzani' | 'notatka' | 'werdykt';

export interface NoirStageMeta {
  id: NoirStageId;
  step: number;
  label: string;
  shortGoal: string;
  done: boolean;
  counter?: string;
}

export interface NoirStageSummary {
  stages: NoirStageMeta[];
  recommendedStage: NoirStageId;
  nextCtaLabel: string;
  nextTarget: NoirStageId | null;
}

export function computeNoirStages(params: {
  totalEvidence: number;
  revealedCount: number;
  pinnedCount: number;
  testedCount: number;
  crackedCount: number;
  notesLength: number;
  twistCount: number;
  eventsResolved: number;
  currentTab: NoirStageId;
}): NoirStageSummary {
  const safeTotal = Math.max(1, params.totalEvidence);
  const evGoalDone = params.revealedCount >= Math.min(2, safeTotal) || params.pinnedCount >= 1;
  const suspectGoalDone = params.crackedCount >= 1 || params.testedCount >= 2;
  const notesGoalDone =
    params.notesLength >= 10 || params.twistCount >= 1 || params.eventsResolved >= 1;

  const stages: NoirStageMeta[] = [
    {
      id: 'akta',
      step: 1,
      label: 'Oględziny',
      shortGoal: 'Odtajnij i przypnij tropy',
      done: evGoalDone,
      counter: `${params.revealedCount}/${params.totalEvidence}`,
    },
    {
      id: 'podejrzani',
      step: 2,
      label: 'Przesłuchanie',
      shortGoal: 'Uderz dowodem w alibi',
      done: suspectGoalDone,
      counter: params.crackedCount > 0 ? `${params.crackedCount} złamane` : `${params.testedCount} prób`,
    },
    {
      id: 'notatka',
      step: 3,
      label: 'Analiza akt',
      shortGoal: 'Zbierz zdarzenia i notatki',
      done: notesGoalDone,
      counter: `${params.twistCount + params.eventsResolved} wpisów`,
    },
    {
      id: 'werdykt',
      step: 4,
      label: 'Werdykt',
      shortGoal: 'Wskaż sprawcę, motyw i metodę',
      done: false,
    },
  ];

  const recommendedStage: NoirStageId = !evGoalDone
    ? 'akta'
    : !suspectGoalDone
      ? 'podejrzani'
      : 'werdykt';

  let nextTarget: NoirStageId | null = null;
  let nextCtaLabel = '';

  if (params.currentTab === 'akta') {
    nextTarget = 'podejrzani';
    nextCtaLabel = evGoalDone
      ? 'Dalej: Przesłuchanie świadków'
      : 'Przejdź do przesłuchania';
  } else if (params.currentTab === 'podejrzani') {
    nextTarget = suspectGoalDone ? 'werdykt' : 'notatka';
    nextCtaLabel = suspectGoalDone
      ? 'Przejdź do werdyktu'
      : 'Dalej: Analiza akt i notatki';
  } else if (params.currentTab === 'notatka') {
    nextTarget = 'werdykt';
    nextCtaLabel = 'Dalej: Wydaj werdykt';
  }

  return {
    stages,
    recommendedStage,
    nextCtaLabel,
    nextTarget,
  };
}

export interface ActionChoiceMeta {
  styleLabel: string;
  tone: 'safe' | 'direct' | 'risky';
  riskLevel: 'niskie' | 'średnie' | 'wysokie';
  chips: string[];
}

export function describeActionChoice(choice: ActionChoice): ActionChoiceMeta {
  const tension = choice.tensionDelta ?? 8;
  const riskScore = Math.max(0, choice.suspicionDelta) + Math.max(0, choice.nervesDelta) + Math.max(0, tension);
  const tone: ActionChoiceMeta['tone'] =
    choice.id === 'A' ? 'safe' : choice.id === 'B' ? 'direct' : 'risky';
  const styleLabel =
    tone === 'safe' ? 'Ostrożny' : tone === 'direct' ? 'Bezpośredni' : 'Ryzykowny';
  const riskLevel: ActionChoiceMeta['riskLevel'] =
    riskScore <= 12 ? 'niskie' : riskScore <= 24 ? 'średnie' : 'wysokie';

  const fmt = (label: string, delta: number) => `${label} ${delta > 0 ? '+' : ''}${delta}`;
  const chips: string[] = [];
  if (choice.scoreDelta !== 0) chips.push(fmt('Pkt', choice.scoreDelta));
  if (choice.nervesDelta !== 0) chips.push(fmt('Nerwy', choice.nervesDelta));
  if (choice.suspicionDelta !== 0) chips.push(fmt('Podejrzenie', choice.suspicionDelta));
  if (tension !== 0) chips.push(fmt('Napięcie', tension));

  return { styleLabel, tone, riskLevel, chips };
}

export interface InterrogationEval {
  correct: boolean;
  lieIndex: number;
  pickedIndex: number;
  nextStreak: number;
  pointsAwarded: number;
  headline: string;
  explanation: string;
}

export function evaluateInterrogationAnswer(params: {
  round: InterrogationRoundFull;
  pickedIndex: number;
  currentStreak: number;
  secondsLeft: number;
}): InterrogationEval {
  const { round, pickedIndex, currentStreak, secondsLeft } = params;
  const correct = pickedIndex === round.lieIndex;
  const nextStreak = correct ? currentStreak + 1 : 0;
  const timeBonus = correct ? Math.max(0, Math.min(25, Math.floor(secondsLeft))) : 0;
  const streakBonus = correct ? Math.min(60, (nextStreak - 1) * 20) : 0;
  const pointsAwarded = correct ? 50 + timeBonus + streakBonus : 0;

  return {
    correct,
    lieIndex: round.lieIndex,
    pickedIndex,
    nextStreak,
    pointsAwarded,
    headline: correct
      ? nextStreak >= 2
        ? `Kłamstwo złapane · seria x${nextStreak}`
        : 'Kłamstwo złapane'
      : pickedIndex < 0
        ? 'Czas minął — świadek się wywinął'
        : 'Zmyłka — to zdanie było prawdziwe',
    explanation: round.explanation,
  };
}

export function pickEliminatedStatementIndex(
  round: Pick<InterrogationRoundFull, 'statements' | 'lieIndex'>,
  seed: number = 0
): number | null {
  const candidates = round.statements
    .map((_: string, idx: number) => idx)
    .filter((idx: number) => idx !== round.lieIndex);
  if (candidates.length === 0) return null;
  return candidates[Math.abs(Math.trunc(seed)) % candidates.length];
}

export type PassPlayStageId = 'setup' | 'deal' | 'play' | 'court' | 'vote' | 'finale';

export interface PassPlayStep {
  id: Exclude<PassPlayStageId, 'setup'>;
  step: number;
  label: string;
  state: 'done' | 'active' | 'pending';
}

export function getPassPlaySteps(stage: PassPlayStageId): PassPlayStep[] {
  const order: Array<{ id: Exclude<PassPlayStageId, 'setup'>; step: number; label: string }> = [
    { id: 'deal', step: 1, label: 'Rozdanie' },
    { id: 'play', step: 2, label: 'Śledztwo' },
    { id: 'court', step: 3, label: 'Sąd' },
    { id: 'vote', step: 4, label: 'Głosowanie' },
    { id: 'finale', step: 5, label: 'Werdykt' },
  ];
  const currentIdx = order.findIndex((item) => item.id === stage);
  return order.map((item, idx) => ({
    ...item,
    state: currentIdx === -1 ? 'pending' : idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'pending',
  }));
}
