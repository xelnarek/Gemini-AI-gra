import type {
  IntensityLevel,
  NpcState,
  SolutionPayload,
  StingerLabel,
  TwistArchetype,
  TwistBeat,
} from '@/src/types/game';

export interface TensionStateInput {
  elapsedSeconds: number;
  mistakes: number;
  burnedCount: number;
  intensity: IntensityLevel;
  ambushActive: boolean;
}

export function computeTension(state: TensionStateInput): number {
  const timeFactor = Math.min(28, Math.floor(Math.max(0, state.elapsedSeconds) / 14));
  const mistakeFactor = Math.min(36, Math.max(0, state.mistakes) * 14);
  const burnedFactor = Math.min(24, Math.max(0, state.burnedCount) * 12);
  const intensityFactor = state.intensity * 8;
  const ambushFactor = state.ambushActive ? 14 : 0;
  return Math.max(0, Math.min(100, timeFactor + mistakeFactor + burnedFactor + intensityFactor + ambushFactor));
}

export type TensionBand = 'cool' | 'defensive' | 'alarm' | 'breaking';

export function getTensionBand(tension: number): TensionBand {
  if (tension >= 90) return 'breaking';
  if (tension >= 70) return 'alarm';
  if (tension >= 35) return 'defensive';
  return 'cool';
}

export function npcStateForTension(tension: number): NpcState {
  if (tension >= 90) return 'cornered';
  if (tension >= 70) return 'hostile';
  if (tension >= 35) return 'defensive';
  return 'calm';
}

export function shouldArmAmbush(tension: number, intensity: IntensityLevel, ambushEnabled: boolean): boolean {
  if (!ambushEnabled) return false;
  if (intensity >= 3 && tension >= 45) return true;
  return tension >= 70;
}

export function stingerForArchetype(archetype: TwistArchetype): StingerLabel {
  switch (archetype) {
    case 'betrayal':
      return 'ZDRADA';
    case 'burned_alibi':
      return 'KŁAMSTWO!';
    case 'live_sabotage':
      return 'SPALONE';
    case 'dirty_leak':
      return 'AMBUSH';
    case 'double_stakes':
      return 'EGZEKUCJA';
    case 'countdown_trap':
      return 'AMBUSH';
  }
}

export interface CausalTwistContext {
  mistakes: number;
  burnedCount: number;
  reportsCount: number;
  round: number;
}

export function pickCausalTwist(beats: TwistBeat[], ctx: CausalTwistContext): TwistBeat | undefined {
  if (beats.length === 0) return undefined;
  let preferred: TwistArchetype = 'dirty_leak';
  if (ctx.mistakes >= 2) preferred = 'live_sabotage';
  else if (ctx.burnedCount >= 1) preferred = 'countdown_trap';
  else if (ctx.reportsCount >= 2) preferred = 'betrayal';
  else if (ctx.round >= 3) preferred = 'double_stakes';
  else if (ctx.round === 2) preferred = 'burned_alibi';

  const exact = beats.find((b) => b.archetype === preferred);
  if (exact) return exact;
  return beats[(Math.max(0, ctx.round - 1)) % beats.length];
}

export interface TwistEffectPatch {
  burnedEvidenceId?: string;
  timePenaltySeconds: number;
  spotlightSeconds: number;
  tensionDelta: number;
  disabledButton?: string;
}

export function computeTwistEffect(
  archetype: TwistArchetype,
  availableEvidenceIds: string[],
  intensity: IntensityLevel
): TwistEffectPatch {
  const highIntensity = intensity >= 3;
  switch (archetype) {
    case 'live_sabotage':
      return {
        burnedEvidenceId: availableEvidenceIds.length > 1 ? availableEvidenceIds[availableEvidenceIds.length - 1] : undefined,
        timePenaltySeconds: highIntensity ? 25 : 15,
        spotlightSeconds: 0,
        tensionDelta: 18,
        disabledButton: 'twist',
      };
    case 'countdown_trap':
      return {
        timePenaltySeconds: 0,
        spotlightSeconds: 20,
        tensionDelta: 22,
      };
    case 'dirty_leak':
      return {
        timePenaltySeconds: 0,
        spotlightSeconds: 15,
        tensionDelta: 16,
      };
    case 'betrayal':
      return {
        timePenaltySeconds: highIntensity ? 10 : 0,
        spotlightSeconds: 12,
        tensionDelta: 15,
      };
    case 'burned_alibi':
      return {
        timePenaltySeconds: 0,
        spotlightSeconds: 0,
        tensionDelta: 14,
      };
    case 'double_stakes':
      return {
        timePenaltySeconds: highIntensity ? 15 : 0,
        spotlightSeconds: 15,
        tensionDelta: 20,
      };
  }
}

export interface ConfrontEvalResult {
  outcome: 'hit' | 'miss';
  npcNewState: NpcState;
  headline: string;
  npcAnswer: string;
  npcMemoryNote: string;
  tensionDelta: number;
  timePenaltySeconds: number;
  bonusPoints: number;
  stamp: StingerLabel;
  hardcoreFail: boolean;
}

export function evaluateConfrontation(params: {
  solution: SolutionPayload;
  npcId: string;
  npcName: string;
  evidenceId: string;
  hardcoreLimit: boolean;
  priorMistakes: number;
}): ConfrontEvalResult {
  const { solution, npcId, npcName, evidenceId, hardcoreLimit, priorMistakes } = params;
  const hitEntry = solution.plan.lieMatrix.find(
    (entry) => entry.npcId === npcId && entry.evidenceId === evidenceId
  );

  if (hitEntry) {
    return {
      outcome: 'hit',
      npcNewState: 'breaking',
      headline: `Pękło alibi: ${npcName}`,
      npcAnswer: `„Dobra, przestań. ${hitEntry.contradictionReason}”`,
      npcMemoryNote: `PRZYŁAPANY: ${hitEntry.claim} <-> ${hitEntry.contradictionReason}`.slice(0, 175),
      tensionDelta: -8,
      timePenaltySeconds: 0,
      bonusPoints: 75,
      stamp: 'KŁAMSTWO!',
      hardcoreFail: false,
    };
  }

  const nextMistakes = priorMistakes + 1;
  const hardcoreFail = hardcoreLimit && nextMistakes >= 2;
  const sharpReplies = [
    `„Nie masz na mnie nic. Szukaj dalej albo się wycofaj.”`,
    `„Marna prowokacja. Ten dowód nie pasuje do mojego czasu.”`,
    `„Słabe zagranie. Tracisz czas i nerwy przy złej osobie.”`,
  ];
  const reply = sharpReplies[Math.abs(npcId.length + evidenceId.length + priorMistakes) % sharpReplies.length];

  return {
    outcome: 'miss',
    npcNewState: 'hostile',
    headline: `Chybiona konfrontacja: ${npcName}`,
    npcAnswer: reply,
    npcMemoryNote: `Odrzucił dowód ${evidenceId} i przeszedł do ataku.`,
    tensionDelta: 20,
    timePenaltySeconds: 25,
    bonusPoints: 0,
    stamp: hardcoreFail ? 'EGZEKUCJA' : 'SPALONE',
    hardcoreFail,
  };
}
