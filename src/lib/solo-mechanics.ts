import type {
  EvidenceCard,
  InterrogationApproach,
  NpcState,
  SolutionPayload,
  ThemeSlug,
} from '@/src/types/game';
import type { FallbackCaseBlueprint } from './fallback-extras';

export interface TestedPair {
  npcId: string;
  evidenceId: string;
  outcome: 'hit' | 'miss';
  note: string;
}

export const INTERROGATION_APPROACHES: Record<InterrogationApproach, {
  label: string;
  tensionDelta: number;
  description: string;
  instruction: string;
  opening: string;
}> = {
  calm: {
    label: 'Spokojnie',
    tensionDelta: 3,
    description: 'Mniejsze ryzyko. Daj świadkowi mówić i wyłapuj szczegóły.',
    instruction: 'Odpowiadaj ostrożnie, z pozorną gotowością do współpracy. Dodaj jeden konkretny szczegół, jeśli wynika z alibi.',
    opening: 'Świadek odpowiada po chwili namysłu.',
  },
  pressure: {
    label: 'Presja',
    tensionDelta: 10,
    description: 'Mocny nacisk. Odpowiedź może być bardziej nerwowa, ale rośnie napięcie.',
    instruction: 'Świadek czuje presję. Reaguje defensywnie, może zdradzić drobną niekonsekwencję, ale nie przyznaje się wprost.',
    opening: 'Podniesiony ton wyraźnie zmienia zachowanie świadka.',
  },
  bluff: {
    label: 'Blef',
    tensionDelta: 7,
    description: 'Zasugeruj, że znasz brakujący fakt. Świadek może próbować Cię sprawdzić.',
    instruction: 'Gracz blefuje, sugerując że zna pominięty fakt. Świadek reaguje na blef i może go podważyć; nie wymyślaj nowego dowodu ani faktu.',
    opening: 'Blef pada na stół. Świadek najpierw sprawdza Twoją reakcję.',
  },
};

export function getInterrogationReaction(
  approach: InterrogationApproach,
  question: string,
  answer: string
): { npcNewState?: NpcState; npcMemoryNote: string } {
  const profile = INTERROGATION_APPROACHES[approach];
  const npcNewState: NpcState | undefined =
    approach === 'pressure' ? 'hostile' : approach === 'bluff' ? 'defensive' : undefined;
  const safeQuestion = question.trim().slice(0, 64);
  const safeAnswer = answer.trim().slice(0, 96);
  return {
    npcNewState,
    npcMemoryNote: `${profile.label}: pytanie „${safeQuestion}” → odpowiedź „${safeAnswer}”`.slice(0, 175),
  };
}

export function getConfrontableEvidence(
  evidence: readonly EvidenceCard[],
  revealedEvidenceIds: readonly string[],
  burnedEvidenceIds: readonly string[]
): EvidenceCard[] {
  const revealed = new Set(revealedEvidenceIds);
  const burned = new Set(burnedEvidenceIds);
  return evidence.filter((item) =>
    !item.burned && !burned.has(item.id) && (item.isRevealed || revealed.has(item.id))
  );
}

export interface InvestigationProgress {
  revealedCount: number;
  totalEvidence: number;
  pinnedCount: number;
  hitsCount: number;
  testedCount: number;
  readinessPct: number;
  coachingTip: string;
}

export function isPairTested(
  testedPairs: readonly TestedPair[],
  npcId: string,
  evidenceId: string
): boolean {
  return testedPairs.some((p) => p.npcId === npcId && p.evidenceId === evidenceId);
}

export function getTestedForNpc(
  testedPairs: readonly TestedPair[],
  npcId: string
): TestedPair[] {
  return testedPairs.filter((p) => p.npcId === npcId);
}

export function computeInvestigationProgress(params: {
  totalEvidence: number;
  revealedCount: number;
  pinnedCount: number;
  testedPairs: readonly TestedPair[];
  abilityUsed: boolean;
  abilityAvailable: boolean;
}): InvestigationProgress {
  const hitsCount = params.testedPairs.filter((p) => p.outcome === 'hit').length;
  const testedCount = params.testedPairs.length;
  const evScore = params.totalEvidence > 0 ? Math.min(1, params.revealedCount / params.totalEvidence) * 35 : 0;
  const pinScore = Math.min(1, params.pinnedCount / 2) * 25;
  const hitScore = hitsCount > 0 ? 40 : Math.min(20, testedCount * 10);
  const readinessPct = Math.min(100, Math.round(evScore + pinScore + hitScore));

  let coachingTip = 'Zbierz ślady lupą i przypnij kluczowe tropy na tablicę.';
  if (hitsCount > 0) {
    coachingTip = 'Masz złamane alibi w aktach — połącz motyw i metodę w Werdykcie.';
  } else if (params.pinnedCount > 0 && testedCount === 0) {
    coachingTip = 'Masz przypięty trop. Przejdź do Świadków i uderz dowodem w alibi.';
  } else if (params.abilityAvailable && !params.abilityUsed) {
    coachingTip = 'Użyj zdolności Prześwietl alibi na podejrzanym, by zawęzić cel.';
  } else if (params.revealedCount < Math.min(2, params.totalEvidence)) {
    coachingTip = 'Odtajnienie przynajmniej dwóch dowodów odsłoni sprzeczność w godzinach.';
  }

  return {
    revealedCount: params.revealedCount,
    totalEvidence: params.totalEvidence,
    pinnedCount: params.pinnedCount,
    hitsCount,
    testedCount,
    readinessPct,
    coachingTip,
  };
}

export function selectNextFallbackCase(
  cases: readonly FallbackCaseBlueprint[],
  theme: ThemeSlug,
  pastThemes: readonly string[],
  seed: number = 0
): FallbackCaseBlueprint {
  const matching = cases.filter((c) => c.theme === theme);
  const pool = matching.length > 0 ? matching : cases;
  const recentSet = new Set(pastThemes.slice(-8));
  const unseen = pool.filter((c) => !recentSet.has(c.id) && !recentSet.has(c.themeKey));
  const candidates = unseen.length > 0 ? unseen : pool;
  return candidates[Math.abs(seed) % candidates.length];
}

export interface SuspectScanResult {
  headline: string;
  narration: string;
  detail: string;
  npcNewState: NpcState;
  npcMemoryNote: string;
  scanSecret: string;
  tensionDelta: number;
}

export function evaluateSuspectScan(params: {
  solution: SolutionPayload;
  npcId: string;
  npcName: string;
}): SuspectScanResult {
  const { solution, npcId, npcName } = params;
  const lieEntry = solution.plan.lieMatrix.find((entry) => entry.npcId === npcId);
  const secretEntry = solution.plan.npcSecrets.find((s) => s.npcId === npcId);
  const isRedHerring =
    solution.redHerringId === npcId || solution.plan.redHerring?.suspectId === npcId;

  if (lieEntry) {
    const partialClaim = lieEntry.claim.slice(0, 72);
    return {
      headline: `Pęknięcie pod presją: ${npcName}`,
      narration: `Prześwietlenie wykazało niespójność w zeznaniu: „${partialClaim}”. Uderz odpowiednim dowodem z akt!`,
      detail: 'Wykryto lukę w osi czasu podejrzanego. Warto skonfrontować ten wątek.',
      npcNewState: 'cornered',
      npcMemoryNote: `SKAN: Wykryto lukę wokół stwierdzenia „${partialClaim}”.`,
      scanSecret: secretEntry?.secret ?? 'Świadek wyraźnie nerwowo pilnuje swojej wersji godzin.',
      tensionDelta: 4,
    };
  }

  if (isRedHerring && solution.rebuttal) {
    return {
      headline: `Fałszywy trop oczyszczony: ${npcName}`,
      narration: `Weryfikacja potwierdza okoliczność łagodzącą: ${solution.rebuttal}`,
      detail: 'Ten podejrzany prawdopodobnie kryje drobny sekret, ale nie stoi za główną sprawą.',
      npcNewState: 'defensive',
      npcMemoryNote: `SKAN: ${solution.rebuttal}`.slice(0, 175),
      scanSecret: secretEntry?.secret ?? solution.rebuttal,
      tensionDelta: -4,
    };
  }

  if (secretEntry) {
    return {
      headline: `Ukryty brudny sekret: ${npcName}`,
      narration: `${npcName} milczał o tym szczególe: ${secretEntry.secret}`,
      detail: 'Sekret świadka tłumaczy jego nerwowość, choć brak bezpośredniej sprzeczności w alibi.',
      npcNewState: 'defensive',
      npcMemoryNote: `SKAN: ${secretEntry.secret}`.slice(0, 175),
      scanSecret: secretEntry.secret,
      tensionDelta: 2,
    };
  }

  return {
    headline: `Czysty rejestr: ${npcName}`,
    narration: `Wstępna weryfikacja nie wykazuje bezpośredniej luki w godzinach dla ${npcName}.`,
    detail: 'Skup konfrontację na osobach powiązanych z zabezpieczonym tropem.',
    npcNewState: 'defensive',
    npcMemoryNote: 'SKAN: Brak bezpośredniej sprzeczności w zegarze zdarzeń.',
    scanSecret: 'Świadek pilnuje spójności swojego alibi.',
    tensionDelta: 2,
  };
}

export function pickContextualFallbackInterrogation(params: {
  npcName: string;
  question: string;
  round: number;
  caseTitle: string;
}): { npcAnswer: string; detail: string; narration: string } {
  const q = params.question.toLowerCase();
  const who = params.npcName;

  if (/gdzie|kiedy|godzin|czas|minut|zegar/.test(q)) {
    return {
      npcAnswer: `„Pilnuj swoich notatek o godzinach. Przed zgaśnięciem światła nikt z nas nie stał na miejscu.”`,
      detail: `${who} nerwowo ucina pytanie o dokładną minutę.`,
      narration: `${who} omija podanie minuty. Zestaw tę lukę z godziną na dowodzie z akt.`,
    };
  }
  if (/klucz|drzwi|zamek|kod|karta|wej/.test(q)) {
    return {
      npcAnswer: `„Dostęp miał każdy, kto kręcił się wtedy po korytarzu. Sprawdź, gdzie zniknął ślad po otwarciu.”`,
      detail: `${who} przerzuca uwagę na kontrolę dostępu.`,
      narration: `${who} szybko odbija wątek dostępu. Sprawdź ślady przy zamku w aktach.`,
    };
  }
  if (/dlaczego|motyw|pieni|dług|kasa|zysk/.test(q)) {
    return {
      npcAnswer: `„Nie mieszaj moich spraw z tym bałaganem. Zobacz najpierw, kto naprawdę bał się jutrzejszego dnia.”`,
      detail: `${who} broni swojego motywu podniesionym głosem.`,
      narration: `W reakcji ${who} słychać wyraźny strach przed konsekwencjami w sprawie „${params.caseTitle}”.`,
    };
  }

  return {
    npcAnswer: `„Powiedziałem wszystko w pierwszym zeznaniu. Jeśli masz twardy dowód z akt, połóż go na stół.”`,
    detail: `${who} zamyka temat w rundzie ${params.round}.`,
    narration: `${who} unika wprost odpowiedzi — użyj Konfrontacji, by zmusić go do reakcji na konkretny trop.`,
  };
}
