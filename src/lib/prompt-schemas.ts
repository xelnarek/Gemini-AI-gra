export const PLAN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    culpritId: { type: 'string' },
    culpritRef: { type: 'string' },
    culpritName: { type: 'string' },
    crimeMethod: { type: 'string' },
    motive: { type: 'string' },
    timeline: { type: 'array', items: { type: 'string' } },
    contradiction: { type: 'string' },
    lieMatrix: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          npcId: { type: 'string' },
          claim: { type: 'string' },
          evidenceId: { type: 'string' },
          contradictionReason: { type: 'string' },
        },
        required: ['npcId', 'claim', 'evidenceId', 'contradictionReason'],
      },
    },
    redHerring: {
      type: 'object',
      properties: {
        suspectId: { type: 'string' },
        evidenceId: { type: 'string' },
        rebuttalEvidenceId: { type: 'string' },
        rebuttal: { type: 'string' },
      },
      required: ['suspectId', 'evidenceId', 'rebuttalEvidenceId', 'rebuttal'],
    },
    falseLeadRef: { type: 'string' },
    rebuttal: { type: 'string' },
    npcSecrets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          npcId: { type: 'string' },
          secret: { type: 'string' },
        },
        required: ['npcId', 'secret'],
      },
    },
  },
  required: [
    'culpritId',
    'culpritRef',
    'culpritName',
    'crimeMethod',
    'motive',
    'timeline',
    'contradiction',
    'lieMatrix',
    'falseLeadRef',
    'rebuttal',
  ],
};

export const EVIDENCE_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    category: {
      type: 'string',
      enum: [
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
      ],
    },
    description: { type: 'string' },
    foundAt: { type: 'string' },
    isRevealed: { type: 'boolean' },
    unlockRound: { type: 'integer' },
  },
  required: ['id', 'title', 'category', 'description', 'foundAt', 'isRevealed', 'unlockRound'],
};

export const SUSPECT_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string' },
    alibi: { type: 'string' },
    motive: { type: 'string' },
    testimony: { type: 'string' },
    trait: { type: 'string' },
    avatarShape: { type: 'string', enum: ['round', 'square', 'diamond', 'hex'] },
    accessory: { type: 'string', enum: ['glasses', 'collar', 'scar', 'hood', 'tie'] },
    color: { type: 'string' },
  },
  required: ['id', 'name', 'role', 'alibi', 'motive', 'testimony', 'trait', 'avatarShape', 'color'],
};

export const PREBAKED_TWIST_SCHEMA = {
  type: 'object',
  properties: {
    round: { type: 'integer' },
    archetype: {
      type: 'string',
      enum: ['betrayal', 'burned_alibi', 'live_sabotage', 'dirty_leak', 'double_stakes', 'countdown_trap'],
    },
    headline: { type: 'string' },
    narration: { type: 'string' },
    detail: { type: 'string' },
    stamp: { type: 'string' },
    hotSeatQuestion: { type: 'string' },
    leakHint: { type: 'string' },
    tensionDelta: { type: 'integer' },
    timePenaltySeconds: { type: 'integer' },
  },
  required: ['round', 'archetype', 'headline', 'narration', 'detail', 'stamp', 'hotSeatQuestion', 'leakHint'],
};
