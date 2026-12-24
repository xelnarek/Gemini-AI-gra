import { z } from 'zod';

export const SCHEMA_VERSION = 1 as const;

export const ThemeSlugSchema = z.enum([
  'prl',
  'classic',
  'spy',
  'wesele',
  'biuro',
  'rod',
  'hotel',
  'horror',
  'occult',
  'scifi',
  'cyber',
  'fantasy',
  'custom',
]);
export type ThemeSlug = z.infer<typeof ThemeSlugSchema>;

export const ThemeCategorySchema = z.enum(['all', 'crime', 'unhinged', 'horror', 'scifi']);
export type ThemeCategory = z.infer<typeof ThemeCategorySchema>;

export const NarratorStyleSchema = z.enum([
  'noir',
  'kronikarz',
  'przyrodniczy',
  'reporter',
  'wujek',
]);
export type NarratorStyle = z.infer<typeof NarratorStyleSchema>;

export const ApiUsageModeSchema = z.enum(['ultra', 'eco', 'dynamic']);
export type ApiUsageMode = z.infer<typeof ApiUsageModeSchema>;

export const IntensityLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
export type IntensityLevel = z.infer<typeof IntensityLevelSchema>;

export const HumorLevelSchema = z.enum(['lekki', 'zlosliwy', '18+']);
export type HumorLevel = z.infer<typeof HumorLevelSchema>;

export const AbsurdLevelSchema = z.enum(['realny', 'groteska', 'odjazd']);
export type AbsurdLevel = z.infer<typeof AbsurdLevelSchema>;

export const TwistPaceSchema = z.enum(['wolne', 'srednie', 'ostre']);
export type TwistPace = z.infer<typeof TwistPaceSchema>;

export const TempoPresetSchema = z.enum(['blitz60', 'blitz90', 'normal', 'none']);
export type TempoPreset = z.infer<typeof TempoPresetSchema>;

export const VoteStyleSchema = z.enum(['tajne', 'jawne']);
export type VoteStyle = z.infer<typeof VoteStyleSchema>;

export const NpcStateSchema = z.enum(['calm', 'defensive', 'hostile', 'breaking', 'cornered']);
export type NpcState = z.infer<typeof NpcStateSchema>;

export const InterrogationApproachSchema = z.enum(['calm', 'pressure', 'bluff']);
export type InterrogationApproach = z.infer<typeof InterrogationApproachSchema>;

export const TwistArchetypeSchema = z.enum([
  'betrayal',
  'burned_alibi',
  'live_sabotage',
  'dirty_leak',
  'double_stakes',
  'countdown_trap',
]);
export type TwistArchetype = z.infer<typeof TwistArchetypeSchema>;

export const StingerLabelSchema = z.enum([
  'ZDRADA',
  'KŁAMSTWO!',
  'SPALONE',
  'AMBUSH',
  'EGZEKUCJA',
  'WERDYKT',
]);
export type StingerLabel = z.infer<typeof StingerLabelSchema>;

export const GamePhaseSchema = z.enum([
  'lobby',
  'intro',
  'round',
  'twist',
  'vote',
  'runoff',
  'finale',
]);
export type GamePhase = z.infer<typeof GamePhaseSchema>;

export const GameModeSchema = z.enum([
  'solo_noir',
  'solo_action',
  'solo_interrogate',
  'pass_play',
  'duo_coop',
  'duo_duel',
  'duo_blackmail',
  'party_saboteur',
  'party_liars',
  'party_chain',
  'party_coop',
  'party_double',
  'party_court',
]);
export type GameMode = z.infer<typeof GameModeSchema>;

export const EvidenceCategorySchema = z.enum([
  'klucz',
  'koperta',
  'telefon',
  'butelka',
  'paragon',
  'noz',
  'dysk',
  'notatka',
  'zdjecie',
  'badge',
  'ticket',
  'flask',
  'raport',
  'przedmiot',
]);
export type EvidenceCategory = z.infer<typeof EvidenceCategorySchema>;

export const MechanicsConfigSchema = z.object({
  evidenceAndItems: z.boolean().default(true),
  specialAbility: z.boolean().default(true),
  silentReport: z.boolean().default(true),
  secretLeaks: z.boolean().default(true),
  hotSeat: z.boolean().default(true),
  forbiddenWord: z.boolean().default(false),
  redHerrings: z.boolean().default(true),
  silentSabotage: z.boolean().default(false),
});
export type MechanicsConfig = z.infer<typeof MechanicsConfigSchema>;

export const GameSettingsSchema = z.object({
  theme: ThemeSlugSchema.default('prl'),
  customTheme: z.string().max(80).default(''),
  customMoodChips: z.array(z.string().max(24)).max(4).default([]),
  mode: GameModeSchema.default('solo_noir'),
  narrator: NarratorStyleSchema.default('noir'),
  intensity: IntensityLevelSchema.default(4),
  ambushEnabled: z.boolean().default(true),
  aiDeception: z.boolean().default(true),
  hardcoreLimit: z.boolean().default(true),
  tempoPreset: TempoPresetSchema.default('none'),
  rounds: z.number().int().min(2).max(5).default(5),
  roundMinutes: z.number().min(0).max(7).default(0),
  humor: HumorLevelSchema.default('18+'),
  absurd: AbsurdLevelSchema.default('odjazd'),
  twistPace: TwistPaceSchema.default('ostre'),
  voteStyle: VoteStyleSchema.default('tajne'),
  penaltiesEnabled: z.boolean().default(true),
  apiUsage: ApiUsageModeSchema.default('dynamic'),
  audioEnabled: z.boolean().default(true),
  sfxEnabled: z.boolean().default(true),
  sfxVolume: z.number().min(0).max(1).default(1),
  ambientEnabled: z.boolean().default(true),
  ambientVolume: z.number().min(0).max(1).default(1),
  speechRate: z.number().min(0.7).max(1.4).default(1.35),
  subtitlesOnly: z.boolean().default(false),
  reducedMotion: z.boolean().default(false),
  mechanics: MechanicsConfigSchema.default(() => ({
    evidenceAndItems: true,
    specialAbility: true,
    silentReport: true,
    secretLeaks: true,
    hotSeat: true,
    forbiddenWord: true,
    redHerrings: true,
    silentSabotage: true,
  })),
});
export type GameSettings = z.infer<typeof GameSettingsSchema>;

export const LieMatrixEntrySchema = z.object({
  npcId: z.string().min(1).max(80),
  claim: z.string().min(4).max(200),
  evidenceId: z.string().min(1).max(60),
  contradictionReason: z.string().min(4).max(240),
});
export type LieMatrixEntry = z.infer<typeof LieMatrixEntrySchema>;

export const RedHerringPlanSchema = z.object({
  suspectId: z.string().min(1).max(80),
  evidenceId: z.string().min(1).max(60),
  looksLike: z.string().min(4).max(180),
  rebuttalEvidenceId: z.string().min(1).max(60),
  rebuttal: z.string().min(4).max(240),
});
export type RedHerringPlan = z.infer<typeof RedHerringPlanSchema>;

export const NpcDirtySecretSchema = z.object({
  npcId: z.string().min(1).max(80),
  secret: z.string().min(4).max(200),
});
export type NpcDirtySecret = z.infer<typeof NpcDirtySecretSchema>;

// _plan: ALWAYS first field in AI intro schema; server strips it and seals into solutionBlob!
export const DeductionPlanSchema = z.object({
  culpritId: z.string().min(1).max(80),
  culpritRef: z.string().min(1).max(80).default(''),
  culpritName: z.string().min(1).max(80),
  accompliceId: z.string().max(80).optional(),
  crimeMethod: z.string().min(2).max(160),
  motive: z.string().min(2).max(160),
  physicalConstraint: z.string().min(4).max(220).default('Zamknięte drzwi i jedno okno czasowe.'),
  timeline: z.array(z.string().min(4).max(180)).min(3).max(5),
  contradiction: z.string().min(6).max(260),
  lieMatrix: z.array(LieMatrixEntrySchema).min(2).max(6).default([]),
  redHerring: RedHerringPlanSchema.optional(),
  falseLeadRef: z.string().max(80).default(''),
  rebuttal: z.string().max(240).default(''),
  npcSecrets: z.array(NpcDirtySecretSchema).default([]),
});
export type DeductionPlan = z.infer<typeof DeductionPlanSchema>;
export const CasePlanSchema = DeductionPlanSchema;
export type CasePlan = DeductionPlan;

export const EvidenceCardSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().min(2).max(80),
  category: EvidenceCategorySchema,
  description: z.string().min(4).max(260),
  foundAt: z.string().max(60).default(''),
  isRevealed: z.boolean().default(false),
  burned: z.boolean().optional(),
  unlockRound: z.number().int().min(1).max(5).default(1),
});
export type EvidenceCard = z.infer<typeof EvidenceCardSchema>;

export const NpcSuspectSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(2).max(60),
  role: z.string().min(2).max(80),
  alibi: z.string().min(4).max(240),
  motive: z.string().max(160).default(''),
  testimony: z.string().min(4).max(280),
  trait: z.string().max(80).default(''),
  accessory: z.enum(['glasses', 'collar', 'scar', 'hood', 'tie']).default('collar'),
  avatarShape: z.enum(['round', 'square', 'diamond', 'hex']).default('round'),
  color: z.string().max(16).default('#d97706'),
  portraitUrl: z.string().max(1_500_000).optional(),
});
export type NpcSuspect = z.infer<typeof NpcSuspectSchema>;

export const ActionChoiceSchema = z.object({
  id: z.enum(['A', 'B', 'C']),
  label: z.string().min(2).max(120),
  consequence: z.string().min(4).max(240),
  nervesDelta: z.number().int().min(-30).max(40),
  tensionDelta: z.number().int().min(-20).max(40).default(10),
  suspicionDelta: z.number().int().min(-30).max(40),
  scoreDelta: z.number().int().min(-20).max(120),
});
export type ActionChoice = z.infer<typeof ActionChoiceSchema>;

export const ActionSceneSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().min(2).max(90),
  narration: z.string().min(4).max(320),
  choices: z.array(ActionChoiceSchema).length(3),
});
export type ActionScene = z.infer<typeof ActionSceneSchema>;

export const PublicInterrogationRoundSchema = z.object({
  round: z.number().int().min(1).max(5),
  evidenceHint: z.string().min(4).max(220),
  statements: z.array(z.string().min(4).max(220)).length(4),
});
export type PublicInterrogationRound = z.infer<typeof PublicInterrogationRoundSchema>;

export const SealedInterrogationKeySchema = z.object({
  round: z.number().int().min(1).max(5),
  lieIndex: z.number().int().min(0).max(3),
  reason: z.string().min(4).max(220),
});
export type SealedInterrogationKey = z.infer<typeof SealedInterrogationKeySchema>;

export const InterrogationRoundFullSchema = PublicInterrogationRoundSchema.extend({
  lieIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(4).max(220),
});
export type InterrogationRoundFull = z.infer<typeof InterrogationRoundFullSchema>;

export const PublicDuelQuestionSchema = z.object({
  id: z.string().min(1).max(40),
  question: z.string().min(4).max(200),
  options: z.array(z.string().min(1).max(100)).length(4),
});
export type PublicDuelQuestion = z.infer<typeof PublicDuelQuestionSchema>;

export const SealedDuelKeySchema = z.object({
  id: z.string().min(1).max(40),
  correctIndex: z.number().int().min(0).max(3),
});

export const TwistBeatSchema = z.object({
  round: z.number().int().min(1).max(5),
  archetype: TwistArchetypeSchema.default('dirty_leak'),
  headline: z.string().min(2).max(100),
  narration: z.string().min(4).max(260),
  detail: z.string().max(220).default(''),
  stamp: z.string().max(30).default('ZDRADA'),
  hotSeatQuestion: z.string().max(200).default(''),
  leakHint: z.string().max(200).default(''),
  tensionDelta: z.number().int().min(-10).max(35).default(14),
  timePenaltySeconds: z.number().int().min(0).max(40).default(0),
});
export type TwistBeat = z.infer<typeof TwistBeatSchema>;

export const SealedLeakEntrySchema = z.object({
  id: z.string().min(1).max(60),
  round: z.number().int().min(1).max(6),
  targetUid: z.string().min(1).max(128),
  blob: z.string().min(10),
});
export type SealedLeakEntry = z.infer<typeof SealedLeakEntrySchema>;

export const DecryptedLeakPayloadSchema = z.object({
  id: z.string().min(1).max(60),
  gameId: z.string().min(1).max(80),
  uid: z.string().min(1).max(128),
  round: z.number().int().min(1).max(6),
  text: z.string().min(4).max(260),
});
export type DecryptedLeakPayload = z.infer<typeof DecryptedLeakPayloadSchema>;

export const AiPlayerSecretItemSchema = z.object({
  playerId: z.string().min(1).max(128),
  role: z.string().min(2).max(60),
  secretTruth: z.string().min(4).max(280),
  goal: z.string().min(4).max(220),
  startingItem: z.string().max(100).default(''),
  ability: z.string().max(120).default(''),
  isSaboteur: z.boolean().default(false),
  forbiddenWord: z.string().max(40).default(''),
  targetNick: z.string().max(40).default(''),
  partnerNick: z.string().max(40).default(''),
  courtRole: z.string().max(40).default(''),
});
export type AiPlayerSecretItem = z.infer<typeof AiPlayerSecretItemSchema>;

export const PlayerSecretPayloadSchema = z.object({
  gameId: z.string().min(1).max(80),
  uid: z.string().min(1).max(128),
  nick: z.string().min(1).max(40),
  roleTitle: z.string().min(2).max(60),
  isCulprit: z.boolean(),
  objective: z.string().min(4).max(220),
  secret: z.string().min(4).max(280),
  item: z.string().max(100).default(''),
  ability: z.string().max(120).default(''),
  forbiddenWord: z.string().max(40).default(''),
  targetNick: z.string().max(40).default(''),
  partnerNick: z.string().max(40).default(''),
  courtRole: z.string().max(40).default(''),
  clue: z.string().max(260).default(''),
});
export type PlayerSecretPayload = z.infer<typeof PlayerSecretPayloadSchema>;

export const SolutionPayloadSchema = z.object({
  gameId: z.string().min(1).max(80),
  caseId: z.string().min(1).max(80),
  mode: GameModeSchema,
  plan: DeductionPlanSchema,
  culpritId: z.string().min(1).max(80),
  culpritName: z.string().min(1).max(80),
  motive: z.string().min(2).max(160),
  method: z.string().min(2).max(160),
  contradiction: z.string().max(260).default(''),
  redHerringId: z.string().max(60).default(''),
  rebuttal: z.string().max(240).default(''),
  truthSummary: z.string().min(4).max(420),
  penaltySuggestion: z.string().max(180).default(''),
  motivesOptions: z.array(z.string()).default([]),
  methodsOptions: z.array(z.string()).default([]),
  interrogationKeys: z.array(SealedInterrogationKeySchema).default([]),
  duelKeys: z.array(SealedDuelKeySchema).default([]),
});
export type SolutionPayload = z.infer<typeof SolutionPayloadSchema>;

export const PlayerSummaryInputSchema = z.object({
  uid: z.string().min(1).max(128),
  nick: z.string().min(1).max(40),
  trait: z.string().max(80).default(''),
  isSpectator: z.boolean().optional(),
});
export type PlayerSummaryInput = z.infer<typeof PlayerSummaryInputSchema>;

export const IntroRequestSchema = z.object({
  presetId: z.string().min(1).max(80).optional(),
  settings: GameSettingsSchema,
  players: z.array(PlayerSummaryInputSchema).max(12).default([]),
  pastThemes: z.array(z.string().max(100)).max(20).default([]),
  roomCode: z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/).optional(),
});
export type IntroRequest = z.infer<typeof IntroRequestSchema>;

export const IntroResponseSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION).default(SCHEMA_VERSION),
  gameId: z.string().min(1).max(80),
  caseId: z.string(),
  title: z.string().min(2).max(80),
  themeKey: z.string().max(80),
  spark: z.string().min(4).max(180),
  narration: z.string().min(4).max(420),
  settingLabel: z.string().max(100),
  suspects: z.array(NpcSuspectSchema).default([]),
  evidence: z.array(EvidenceCardSchema).default([]),
  motiveOptions: z.array(z.string()).default([]),
  methodOptions: z.array(z.string()).default([]),
  twists: z.array(TwistBeatSchema).default([]),
  hotSeatQuestions: z.array(z.string()).default([]),
  actionScenes: z.array(ActionSceneSchema).default([]),
  interrogationRounds: z.array(PublicInterrogationRoundSchema).default([]),
  duelQuestions: z.array(PublicDuelQuestionSchema).default([]),
  solutionBlob: z.string().min(10),
  sealedSecrets: z.record(z.string(), z.string()).default({}),
  fallbackUsed: z.boolean().default(false),
  fallbackReason: z.string().optional(),
});
export type IntroResponse = z.infer<typeof IntroResponseSchema>;

export const TwistRequestSchema = z.object({
  type: z.enum(['twist', 'interrogate', 'confront', 'scan']).default('twist'),
  gameId: z.string().min(1).max(80),
  roomCode: z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/).optional(),
  settings: GameSettingsSchema,
  caseTitle: z.string().max(120),
  round: z.number().int().min(1).max(6).default(1),
  solutionBlob: z.string().min(10).optional(),
  npcId: z.string().max(40).optional(),
  npcName: z.string().max(60).optional(),
  evidenceId: z.string().max(60).optional(),
  evidenceIds: z.array(z.string().max(60)).max(8).default([]),
  burnedEvidenceIds: z.array(z.string().max(60)).max(8).default([]),
  tension: z.number().min(0).max(100).default(25),
  mistakes: z.number().int().min(0).max(20).default(0),
  question: z.string().max(140).optional(),
  interrogationApproach: InterrogationApproachSchema.default('calm'),
  npcContext: z.string().max(600).optional(),
  evidenceContext: z.array(z.string().max(200)).max(4).default([]),
  previousQuestions: z.array(z.string().max(140)).max(5).default([]),
  npcMemory: z.array(z.string().max(180)).max(5).default([]),
  reports: z.array(z.string().max(220)).max(12).default([]),
  players: z.array(PlayerSummaryInputSchema).max(12).default([]),
  existingTwist: TwistBeatSchema.optional(),
});
export type TwistRequest = z.infer<typeof TwistRequestSchema>;

export const TwistResponseSchema = z.object({
  archetype: TwistArchetypeSchema.default('dirty_leak'),
  headline: z.string().min(2).max(100),
  narration: z.string().min(4).max(360),
  detail: z.string().max(220).default(''),
  stamp: z.string().max(30).default('ZDRADA'),
  hotSeatQuestion: z.string().max(200).default(''),
  leakHint: z.string().max(200).default(''),
  newEvidence: EvidenceCardSchema.optional(),
  sealedLeaks: z.array(SealedLeakEntrySchema).default([]),
  npcAnswer: z.string().max(320).optional(),
  confrontOutcome: z.enum(['hit', 'miss']).optional(),
  npcNewState: NpcStateSchema.optional(),
  npcMemoryNote: z.string().max(180).optional(),
  burnedEvidenceId: z.string().max(60).optional(),
  timePenaltySeconds: z.number().int().min(0).max(40).default(0),
  tensionDelta: z.number().int().min(-15).max(35).default(0),
  spotlightSeconds: z.number().int().min(0).max(30).default(0),
  disabledButton: z.string().max(40).optional(),
  bonusPoints: z.number().int().min(0).max(150).default(0),
  hardcoreFail: z.boolean().default(false),
  suspicionShift: z.number().int().min(-2).max(2).default(0),
  scanSecret: z.string().max(220).optional(),
  fallbackUsed: z.boolean().default(false),
});
export type TwistResponse = z.infer<typeof TwistResponseSchema>;

export interface CaseEventEffects {
  tensionDelta: number;
  nervesDelta: number;
  suspicionDelta: number;
  scoreDelta: number;
  revealEvidenceCount: number;
  revealEvidenceIds?: string[];
  timeDeltaSeconds: number;
}
export interface CaseEventOption {
  id: string;
  label: string;
  description: string;
  consequence: string;
  effects: CaseEventEffects;
}
export interface CaseEventCard {
  id: string;
  round: number;
  kicker: string;
  title: string;
  narration: string;
  detail: string;
  actLabel?: string;
  caseTitle?: string;
  settingLabel?: string;
  caseAnchor?: string;
  focusEvidenceId?: string;
  focusEvidenceTitle?: string;
  focusSuspectName?: string;
  options: CaseEventOption[];
}
export const VerdictInputSchema = z.object({
  culpritId: z.string().max(80).default(''),
  motive: z.string().max(160).default(''),
  method: z.string().max(160).default(''),
  cluesUsed: z.number().int().min(0).max(20).default(0),
  elapsedSeconds: z.number().int().min(0).max(7200).default(0),
  nerves: z.number().int().min(0).max(100).default(0),
  suspicion: z.number().int().min(0).max(100).default(0),
  actionScore: z.number().int().min(0).max(1000).default(0),
  confrontBonus: z.number().int().min(0).max(500).default(0),
  hardcoreFailed: z.boolean().default(false),
  interrogationChoices: z.array(z.number().int().min(-1).max(3)).max(5).default([]),
  interrogationHits: z.number().int().min(0).max(10).default(0),
  maxStreak: z.number().int().min(0).max(10).default(0),
  duelAnswers: z.record(z.string(), z.record(z.string(), z.number().int().min(0).max(3))).default({}),
});
export type VerdictInput = z.infer<typeof VerdictInputSchema>;

export const VoteTallyItemSchema = z.object({
  uid: z.string(),
  nick: z.string(),
  votes: z.number().int().min(0),
  correct: z.boolean().default(false),
  points: z.number().int().default(0),
  titleAward: z.string().default(''),
});
export type VoteTallyItem = z.infer<typeof VoteTallyItemSchema>;

export const FinaleRequestSchema = z.object({
  gameId: z.string().min(1).max(80),
  roomCode: z.string().regex(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/).optional(),
  settings: GameSettingsSchema,
  caseTitle: z.string().max(120),
  solutionBlob: z.string().min(10),
  verdict: VerdictInputSchema,
  reports: z.array(z.string().max(220)).max(16).default([]),
  players: z.array(PlayerSummaryInputSchema).max(12).default([]),
  votes: z.record(z.string(), z.string()).default({}),
  suspectIds: z.array(z.string().min(1).max(80)).max(12).default([]),
  actionNotes: z.array(z.string().max(200)).max(16).default([]),
});
export type FinaleRequest = z.infer<typeof FinaleRequestSchema>;

export const FinaleResponseSchema = z.object({
  gameId: z.string().min(1).max(80),
  caseTitle: z.string(),
  won: z.boolean(),
  voteTied: z.boolean().optional(),
  score: z.number().int().min(0),
  maxScore: z.number().int().min(1),
  rankTitle: z.string(),
  intensity: IntensityLevelSchema.default(3),
  culpritId: z.string().optional(),
  culpritName: z.string(),
  culpritSuspect: NpcSuspectSchema.optional(),
  motive: z.string(),
  method: z.string(),
  contradiction: z.string(),
  falseLeadReveal: z.string().default(''),
  timelineBullets: z.array(z.string()).default([]),
  truthSummary: z.string(),
  epilogueNarration: z.string(),
  penaltySuggestion: z.string(),
  chronicleText: z.string().default(''),
  breakdown: z.array(z.object({ label: z.string(), points: z.number().int() })),
  awards: z.array(VoteTallyItemSchema).default([]),
  interrogationFeedback: z.array(z.object({ round: z.number(), correct: z.boolean(), reason: z.string() })).default([]),
  aceOutcomes: z.array(z.object({
    cardId: z.string(),
    title: z.string(),
    status: z.enum(['hit', 'backfire', 'safe']),
    note: z.string(),
    pointsDelta: z.number().int(),
  })).optional(),
  fallbackUsed: z.boolean().default(false),
});
export type FinaleResponse = z.infer<typeof FinaleResponseSchema>;

export const UnsealRequestSchema = z.object({
  kind: z.enum(['secret', 'leak']).default('secret'),
  sealed: z.string().min(10).max(16000),
  roomCode: z.string().min(1).max(10),
  gameId: z.string().min(1).max(80),
  uid: z.string().min(1).max(128),
  round: z.number().int().min(1).max(6).optional(),
});
export type UnsealRequest = z.infer<typeof UnsealRequestSchema>;

export interface RoomDoc {
  code: string;
  gameId: string;
  hostUid: string;
  phase: GamePhase;
  round: number;
  tension: number;
  roundEndsAt: number | null;
  pausedRemainingMs: number | null;
  settings: GameSettings;
  caseId: string | null;
  caseTitle: string;
  spark: string;
  narration: string;
  settingLabel: string;
  solutionBlob: string;
  suspects: NpcSuspect[];
  evidence: EvidenceCard[];
  duelQuestions: PublicDuelQuestion[];
  twists: TwistBeat[];
  activeTwist: TwistResponse | null;
  activeEvent?: CaseEventCard | null;
  hotSeatTargetUid: string | null;
  hotSeatQuestion: string;
  tieBreakerCandidates: string[];
  voteRound: number;
  finale: FinaleResponse | null;
  fallbackUsed: boolean;
  auction?: PassPlayAuctionState | null;
  activeChallenge?: PassPlayLiveChallenge | null;
  courtActive?: boolean;
  courtSpeakerNick?: string;
  courtReactions?: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerDoc {
  uid: string;
  nick: string;
  trait: string;
  color: string;
  avatar: string;
  isHost: boolean;
  isSpectator: boolean;
  score: number;
  /** @deprecated Legacy ballot fields cleared when older rooms enter voting. */
  voteTarget?: string;
  voteAnswers?: Record<string, number>;
  hasVoted?: boolean;
  itemUsed: boolean;
  abilityUsed: boolean;
  joinedAt: number;
}

export interface PrivateVoteDoc {
  targetUid: string;
  answers: Record<string, number>;
  updatedAt: number;
}

export interface SecretDoc {
  gameId: string;
  sealedRole: string;
  sealedLeaks: Array<{ id: string; round: number; blob: string }>;
  updatedAt: number;
}

export interface ActionDoc {
  id?: string;
  fromUid: string;
  fromNick: string;
  kind: 'report' | 'sabotage' | 'leak' | 'ability' | 'item' | 'note';
  targetUid?: string;
  text: string;
  round: number;
  processed: boolean;
  createdAt: number;
}

export interface PublicEventDoc {
  id?: string;
  actorUid: string;
  actorNick: string;
  kind: 'item_shown' | 'ability' | 'twist' | 'vote' | 'system' | 'hotseat' | 'sabotage';
  text: string;
  createdAt: number;
}

export interface SoloHistoryEntry {
  schemaVersion: number;
  id: string;
  dateIso: string;
  title: string;
  theme: ThemeSlug;
  mode: GameMode;
  won: boolean;
  score: number;
  rankTitle: string;
  culpritName: string;
}

export interface SoloStats {
  schemaVersion: number;
  played: number;
  won: number;
  bestScore: number;
  totalScore: number;
  currentStreak: number;
  bestStreak: number;
}

export interface SoloActiveState {
  schemaVersion: number;
  gameId: string;
  caseData: IntroResponse;
  settings: GameSettings;
  phase: GamePhase;
  startedAt: number;
  round: number;
  tension: number;
  lupyLeft: number;
  revealedEvidenceIds: string[];
  burnedEvidenceIds: string[];
  pinnedEvidenceIds?: string[];
  protectedEvidenceId?: string;
  abilityUsed?: boolean;
  testedPairs?: Array<{ npcId: string; evidenceId: string; outcome: 'hit' | 'miss'; note: string }>;
  leaksUnlocked?: string[];
  revealedNpcIds: string[];
  npcStates: Record<string, NpcState>;
  npcMemory: Record<string, string[]>;
  confrontMistakes: number;
  confrontBonus: number;
  customQuestionsUsed: number;
  ambushFired: boolean;
  notes: string;
  dossierOpened: boolean;
  dynamicAnswers: Array<{ npcName: string; question: string; answer: string; approach?: InterrogationApproach }>;
  twistHistory: TwistResponse[];
  activeEvent?: CaseEventCard | null;
  caseEventIndex?: number;
  caseEventLog?: string[];
  sceneIndex: number;
  nerves: number;
  suspicion: number;
  actionScore: number;
  actionLog: string[];
  interrogationIndex: number;
  interrogationChoices: number[];
  interrogationHits: number;
  interrogationStreak: number;
  maxStreak: number;
  interrogationFeedback: string;
  evidenceLinks?: Array<{
    id: string;
    evidenceId: string;
    suspectId: string;
    label: 'Kłamie o godzinie' | 'Miał klucz / dostęp' | 'Motyw osobisty' | 'Fałszywy trop';
  }>;
  usedAces?: Array<'blef' | 'blef_dowod' | 'zdemaskuj' | 'zimny_pot' | 'skan' | 'pieczec' | 'kontralibi'>;
  aceOutcomes?: Array<{
    cardId: string;
    title: string;
    status: 'hit' | 'backfire' | 'safe';
    note: string;
    pointsDelta: number;
  }>;
  interroShieldActive?: boolean;
  interroDoubleStakes?: boolean;
  interroFrozenRound?: number | null;
  timelineBonus?: number;
  timelineResult?: { hits: number; total: number; bonusPoints: number; perfect: boolean; verdictNote: string; revealedContradiction?: string } | null;
  forensicsSamples?: ForensicSample[];
  currentObjective?: RoundObjective;
  finale: FinaleResponse | null;
}

export interface PassPlaySideRole {
  id: string;
  title: string;
  goal: string;
  bonusPoints: number;
}

export interface PassPlayAuctionState {
  evidenceId: string;
  evidenceTitle: string;
  evidenceDescription: string;
  currentBid: number;
  leaderId: string | null;
  leaderNick: string | null;
  closed: boolean;
}

export interface PassPlayLiveChallenge {
  id: string;
  title: string;
  prompt: string;
  secondsLeft: number;
  defendLabel: string;
  failPenalty: string;
  status: 'active' | 'defended' | 'failed';
}

export interface PassPlayCourtState {
  speakerIndex: number;
  secondsLeft: number;
  reactions: Array<{ nick: string; label: 'Wierzę' | 'Ściema!' | 'Zarzut!' }>;
}

export interface PassPlayAlliance {
  id: string;
  partnerId: string;
  partnerNick: string;
  codename: string;
  objective: string;
  bonusPoints: number;
}

export interface PassPlayPlayer {
  id: string;
  nick: string;
  roleTitle: string;
  isCulprit: boolean;
  secret: string;
  objective: string;
  item: string;
  forbiddenWord: string;
  voteTarget: string;
  sideRole?: PassPlaySideRole;
  alliance?: PassPlayAlliance;
  influence?: number;
  stolenEvidenceCount?: number;
}

export interface ForensicSample {
  id: string;
  evidenceId: string;
  evidenceTitle: string;
  category: 'odcisk' | 'balistyka' | 'podpis' | 'chemiczny' | 'cyfrowy';
  title: string;
  prompt: string;
  visualClue: string;
  options: Array<{
    id: string;
    label: string;
    isMatch: boolean;
    explanation: string;
  }>;
  resolved: boolean;
  chosenOptionId?: string;
  isCorrect?: boolean;
}

export interface RoundObjective {
  id: string;
  title: string;
  targetType: 'confront' | 'matrix' | 'forensics' | 'bluff' | 'tension';
  description: string;
  currentCount: number;
  targetCount: number;
  rewardPoints: number;
  completed: boolean;
}

export interface BluffActionCard {
  id: 'kontralibi' | 'fantom' | 'blef_zastraszenie' | 'podrobiony_kwit' | 'tajny_mikrofilm';
  title: string;
  description: string;
  tag: 'Obrona' | 'Atak' | 'Podstęp';
  tensionCost: number;
  effect: 'shield' | 'reveal' | 'reduce_pressure' | 'force_clue';
}

export interface PassPlayActiveState {
  schemaVersion: number;
  gameId: string;
  settings: GameSettings;
  modeVariant?: 'saboteur' | 'coop_npc';
  caseTitle: string;
  settingLabel: string;
  spark: string;
  narration: string;
  culpritId: string;
  culpritName: string;
  motive: string;
  method: string;
  truthSummary: string;
  contradiction?: string;
  falseLeadReveal?: string;
  timeline?: string[];
  suspects?: NpcSuspect[];
  suspectNotes?: Record<string, 'suspect' | 'cleared' | 'prime'>;
  publicEvidence?: Array<Pick<EvidenceCard, 'id' | 'title' | 'description' | 'foundAt' | 'unlockRound'>>;
  revealedEvidenceIds?: string[];
  penaltySuggestion: string;
  twists: TwistBeat[];
  activeTwistIndex: number;
  activeEvent?: CaseEventCard | null;
  caseEventIndex?: number;
  eventLog?: string[];
  roundSeconds?: number;
  stage: 'setup' | 'deal' | 'play' | 'court' | 'vote' | 'finale';
  auction?: PassPlayAuctionState | null;
  liveChallenge?: PassPlayLiveChallenge | null;
  court?: PassPlayCourtState | null;
  players: PassPlayPlayer[];
  currentIndex: number;
  tension: number;
  evidenceLinks?: Array<{
    id: string;
    evidenceId: string;
    suspectId: string;
    label: 'Kłamie o godzinie' | 'Miał klucz / dostęp' | 'Motyw osobisty' | 'Fałszywy trop';
  }>;
  availableBluffs?: BluffActionCard[];
  usedBluffs?: string[];
  currentObjective?: RoundObjective;
  forensicsSamples?: ForensicSample[];
  finale: FinaleResponse | null;
}

