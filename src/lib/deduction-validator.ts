import type {
  DeductionPlan,
  EvidenceCard,
  InterrogationRoundFull,
  NpcSuspect,
} from '@/src/types/game';

export const BANNED_CLICHES: string[] = [
  'skradziona waza',
  'skradziona kosiarka',
  'mokry paragon',
  'beton',
  'prąd',
  'maski',
  'lustra',
  'żyły',
  'rdza',
  'mrok',
  'synergia',
  'korpo',
  'nieznajomy',
  'w tym momencie',
  'mamy problem',
  'mroczne sekrety',
  'sieć kłamstw',
  'nic nie jest takie jak się wydaje',
  'plot twist',
  'game changer',
];

const TTS_ABBREV_RE = /\b(np|tj|tzw|itd)\./i;
const HH_MM_RE = /\b([01]\d|2[0-3]):([0-5]\d)\b/;

export interface MysteryValidationInput {
  caseTitle: string;
  narration: string;
  plan: DeductionPlan;
  suspects?: NpcSuspect[];
  evidence?: EvidenceCard[];
  interrogationRounds?: InterrogationRoundFull[];
}

export interface MysteryValidationResult {
  valid: boolean;
  errors: string[];
}

export function extractMinutesFromTimelineEntry(entry: string): number | null {
  const m = entry.match(HH_MM_RE);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function validateMystery(data: MysteryValidationInput): MysteryValidationResult {
  const errors: string[] = [];
  const { caseTitle, narration, plan, suspects = [], evidence = [], interrogationRounds = [] } = data;
  const culpritId = plan.culpritId || plan.culpritRef;

  // 1. Check banned clichés and TTS abbreviations
  const combinedText = `${caseTitle} ${narration}`.toLowerCase();
  for (const phrase of BANNED_CLICHES) {
    if (combinedText.includes(phrase)) {
      errors.push(`Zakazana klisza lub słowo w tekście: „${phrase}”.`);
    }
  }
  if (TTS_ABBREV_RE.test(caseTitle) || TTS_ABBREV_RE.test(narration)) {
    errors.push('Niedozwolony skrót TTS (np./tj./tzw./itd.) w tytule lub narracji.');
  }

  // 2. Suspect & evidence ID checks
  if (suspects.length > 0) {
    const suspectIds = new Set(suspects.map((s) => s.id));
    if (!suspectIds.has(culpritId)) {
      errors.push(`culpritId (${culpritId}) nie istnieje na liście podejrzanych.`);
    }
    const rhSuspect = plan.redHerring?.suspectId || plan.falseLeadRef;
    if (rhSuspect) {
      if (rhSuspect === culpritId) {
        errors.push('culpritId nie może być równy redHerring.suspectId.');
      }
      if (!suspectIds.has(rhSuspect)) {
        errors.push(`redHerring.suspectId (${rhSuspect}) nie istnieje na liście podejrzanych.`);
      }
    }
  }

  if (evidence.length > 0 && plan.redHerring) {
    const evIds = new Set(evidence.map((e) => e.id));
    if (!evIds.has(plan.redHerring.evidenceId)) {
      errors.push(`redHerring.evidenceId (${plan.redHerring.evidenceId}) nie istnieje.`);
    }
    if (!evIds.has(plan.redHerring.rebuttalEvidenceId)) {
      errors.push(`redHerring.rebuttalEvidenceId (${plan.redHerring.rebuttalEvidenceId}) nie istnieje.`);
    }
  }

  // 3. lieMatrix must reference culpritId at least once
  if (plan.lieMatrix.length > 0) {
    const hasCulpritLie = plan.lieMatrix.some((entry) => entry.npcId === culpritId);
    if (!hasCulpritLie) {
      errors.push('lieMatrix musi zawierać co najmniej jeden wpis wskazujący na culpritId.');
    }
    if (evidence.length > 0) {
      const evIds = new Set(evidence.map((e) => e.id));
      for (const entry of plan.lieMatrix) {
        if (!evIds.has(entry.evidenceId)) {
          errors.push(`lieMatrix wskazuje nieistniejący dowód: ${entry.evidenceId}.`);
        }
      }
    }
  }

  // 4. timeline must have at least 3 valid HH:MM timestamps in non-decreasing order
  const mins: number[] = [];
  for (const item of plan.timeline) {
    const parsed = extractMinutesFromTimelineEntry(item);
    if (parsed !== null) mins.push(parsed);
  }
  if (mins.length < 3) {
    errors.push('Oś czasu musi zawierać minimum 3 poprawne godziny w formacie HH:MM.');
  } else {
    let wrappedMidnight = false;
    for (let i = 1; i < mins.length; i++) {
      let prev = mins[i - 1];
      let curr = mins[i];
      if (!wrappedMidnight && prev >= 1200 && curr < 360) {
        wrappedMidnight = true;
        curr += 1440;
      } else if (wrappedMidnight) {
        prev += 1440;
        curr += 1440;
      }
      if (curr < prev) {
        errors.push('Godziny na osi czasu muszą być w kolejności rosnącej.');
        break;
      }
    }
  }

  // 5. solo_lie rounds check
  for (const round of interrogationRounds) {
    if (round.statements.length !== 4) {
      errors.push(`Runda solo_lie ${round.round} musi mieć dokładnie 4 zdania.`);
    }
    if (round.lieIndex < 0 || round.lieIndex > 3) {
      errors.push(`Nieprawidłowy lieIndex (${round.lieIndex}) w rundzie ${round.round}.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
