import {
  SCHEMA_VERSION,
  type GameSettings,
  type PassPlayActiveState,
  type PassPlayAlliance,
  type PassPlayPlayer,
  type ThemeSlug,
  type TwistBeat,
  type VoteTallyItem,
} from '@/src/types/game';
import { generateCaseEvent } from './case-events';
import { FALLBACK_CASES_A } from './fallback-cases-a';
import { FALLBACK_CASES_B } from './fallback-cases-b';
import { FALLBACK_CASES_C } from './fallback-cases-c';
import { FALLBACK_CASES_EXTRA } from './fallback-cases-extra';
import { FALLBACK_CASES_EXTRA_B } from './fallback-cases-extra-b';
import {
  FALLBACK_TWISTS,
  FORBIDDEN_WORD_POOL,
  ITEM_POOL,
  PENALTIES_18_PLUS,
  PENALTIES_FUNNY,
  type FallbackCaseBlueprint,
} from './fallback-extras';
import { assignSideRole, STARTING_INFLUENCE } from './table-mechanics';

export type PassPlayVariant = 'saboteur' | 'coop_npc';

const CASES: FallbackCaseBlueprint[] = [
  ...FALLBACK_CASES_A,
  ...FALLBACK_CASES_B,
  ...FALLBACK_CASES_C,
  ...FALLBACK_CASES_EXTRA,
  ...FALLBACK_CASES_EXTRA_B,
];

function pickCase(theme: ThemeSlug, seed: number): FallbackCaseBlueprint {
  const matching = CASES.filter((item) => item.theme === theme);
  const pool = matching.length > 0 ? matching : CASES;
  return pool[Math.abs(seed) % pool.length];
}

function pickLocalPenalty(settings: GameSettings, seed: number): string {
  if (!settings.penaltiesEnabled) return 'Brak kary — gracie wyłącznie o honor.';
  const pool =
    settings.humor === '18+' || settings.intensity >= 4 ? PENALTIES_18_PLUS : PENALTIES_FUNNY;
  return pool[Math.abs(seed) % pool.length];
}

function pickLocalTwists(count: number, seed: number, tag: 'all' | '3+' | 'duo'): TwistBeat[] {
  const pool = FALLBACK_TWISTS.filter((t) => t.tag === 'all' || t.tag === tag);
  const source = pool.length >= count ? pool : FALLBACK_TWISTS;
  return Array.from({ length: count }, (_, i) => {
    const item = source[(Math.abs(seed) + i) % source.length];
    return {
      round: Math.min(5, i + 1),
      archetype: item.archetype,
      headline: item.headline,
      narration: item.narration,
      detail: item.detail,
      stamp: item.stamp,
      hotSeatQuestion: item.hotSeatQuestion,
      leakHint: item.leakHint,
      tensionDelta: item.tensionDelta,
      timePenaltySeconds: item.timePenaltySeconds,
    };
  });
}

function makeClientGameId(seed: number): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && 'randomUUID' in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  return `pp-${seed}-${Math.floor(Math.random() * 1_000_000)}`;
}

const ALLIANCE_CODENAMES = [
  'Pakt Cienia',
  'Ciche Alibi',
  'Wspólny Kryptonim',
  'Bractwo Akt',
];

function buildAllianceForPlayer(
  cleanNicks: readonly string[],
  idx: number,
  seed: number,
  variant: PassPlayVariant
): PassPlayAlliance | undefined {
  if (cleanNicks.length < 2) return undefined;
  const partnerIdx = (idx % 2 === 0 ? idx + 1 : idx - 1) % cleanNicks.length;
  const resolvedPartnerIdx =
    partnerIdx === idx ? (idx === 0 ? 1 : 0) : partnerIdx;
  const partnerNick = cleanNicks[resolvedPartnerIdx];
  const partnerId = `pp-${resolvedPartnerIdx}`;

  if (variant === 'coop_npc') {
    return {
      id: `ally-${idx}-${resolvedPartnerIdx}`,
      partnerId,
      partnerNick,
      codename: 'Pakt Detektywów',
      objective: `Wspólnie z ${partnerNick} wskażcie prawdziwego sprawcę NPC bez rozstrzelonego głosu (+35 pkt).`,
      bonusPoints: 35,
    };
  }

  return {
    id: `ally-${idx}-${resolvedPartnerIdx}`,
    partnerId,
    partnerNick,
    codename: ALLIANCE_CODENAMES[(Math.abs(seed) + Math.floor(idx / 2)) % ALLIANCE_CODENAMES.length],
    objective: `Nie głosujcie przeciwko sobie z ${partnerNick} — jeśli zachowacie lojalność i sprawa dobiegnie werdyktu, zgarniecie premię (+35 pkt).`,
    bonusPoints: 35,
  };
}

export function buildPassPlaySession(
  settings: GameSettings,
  nicks: string[],
  seed: number = Math.floor(Date.now() / 1000),
  requestedVariant?: PassPlayVariant,
  roundSeconds: number = 0
): PassPlayActiveState {
  const cleanNicks = [
    ...new Set(nicks.map((nick) => nick.trim()).filter(Boolean).map((nick) => nick.slice(0, 18))),
  ].slice(0, 8);
  if (cleanNicks.length < 2) {
    throw new Error('Pass & Play wymaga co najmniej dwóch różnych graczy.');
  }

  const safeSeed = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : Math.floor(Date.now() / 1000);
  const modeVariant: PassPlayVariant =
    cleanNicks.length === 2 ? 'coop_npc' : requestedVariant ?? 'saboteur';
  const bp = pickCase(settings.theme, safeSeed);
  const gameId = makeClientGameId(safeSeed);

  if (modeVariant === 'coop_npc') {
    const culpritId = bp.plan.culpritId;
    const culpritName = bp.plan.culpritName;
    const publicEvidence = bp.evidence.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      foundAt: item.foundAt,
      unlockRound: item.unlockRound,
    }));
    const revealedEvidenceIds = bp.evidence
      .filter((item) => item.isRevealed && !item.burned)
      .map((item) => item.id);

    const lieEntries = bp.plan.lieMatrix;
    const npcSecrets = bp.plan.npcSecrets;
    const activeEvent = generateCaseEvent(gameId, 1, 'multiplayer', {
      caseTitle: bp.title,
      theme: settings.theme,
      settingLabel: bp.settingLabel,
      suspects: bp.suspects,
      evidence: bp.evidence,
      revealedEvidenceIds,
    });

    const players: PassPlayPlayer[] = cleanNicks.map((nick, idx) => {
      const isPackA = idx % 2 === 0;
      const cluePack = isPackA ? bp.coopClues.packA : bp.coopClues.packB;
      const secretSlice = npcSecrets.filter((_, secretIdx) => secretIdx % cleanNicks.length === idx);
      const assignedLie = lieEntries.length > 0 ? lieEntries[idx % lieEntries.length] : undefined;
      const assignedEvidence =
        bp.evidence.length > 0 ? bp.evidence[(safeSeed + idx) % bp.evidence.length] : undefined;
      const assignedSuspect =
        bp.suspects.length > 0
          ? bp.suspects.find((s) => s.id === assignedLie?.npcId) ??
            bp.suspects[idx % bp.suspects.length]
          : undefined;

      const privateBrief = [
        `Twoja teczka śledcza (${isPackA ? 'Zestaw A' : 'Zestaw B'}): ${cluePack}`,
        assignedEvidence
          ? `Poufny odczyt śladu „${assignedEvidence.title}”: ${assignedEvidence.description}`
          : '',
        assignedLie && assignedSuspect
          ? `Zauważasz zgrzyt u ${assignedSuspect.name}: twierdzi „${assignedLie.claim}”, co kłóci się z materiałem w aktach.`
          : '',
        secretSlice.length > 0
          ? `Zasłyszane sekrety: ${secretSlice
              .map((entry) => {
                const owner = bp.suspects.find((s) => s.id === entry.npcId)?.name ?? 'świadek';
                return `${owner} — ${entry.secret}`;
              })
              .join(' | ')}`
          : '',
        idx === 0 && bp.plan.redHerring
          ? `Uwaga na fałszywy trop wokół ${
              bp.suspects.find((s) => s.id === bp.plan.redHerring?.suspectId)?.name ?? 'jednego z gości'
            }: coś tu wygląda zbyt gładko.`
          : idx === 1 && bp.plan.physicalConstraint
            ? `Ograniczenie techniczne miejsca zdarzenia: ${bp.plan.physicalConstraint}`
            : '',
      ]
        .filter(Boolean)
        .join(' ');

      return {
        id: `pp-${idx}`,
        nick,
        roleTitle: isPackA ? 'ŚLEDCZY · TECZKA A' : 'ŚLEDCZY · TECZKA B',
        isCulprit: false,
        secret: privateBrief,
        objective:
          'Porównajcie swoje prywatne tropy przy stole, otwierajcie kolejne akta i wskażcie prawdziwego sprawcę spośród podejrzanych NPC.',
        item: settings.mechanics.evidenceAndItems
          ? ITEM_POOL[(safeSeed + idx) % ITEM_POOL.length]
          : '',
        forbiddenWord: '',
        voteTarget: '',
        sideRole: assignSideRole(safeSeed, idx),
        alliance: buildAllianceForPlayer(cleanNicks, idx, safeSeed, 'coop_npc'),
        influence: STARTING_INFLUENCE,
        stolenEvidenceCount: 0,
      };
    });

    return {
      schemaVersion: SCHEMA_VERSION,
      gameId,
      settings,
      modeVariant: 'coop_npc',
      caseTitle: bp.title,
      settingLabel: bp.settingLabel,
      spark: bp.spark,
      narration: bp.narration,
      culpritId,
      culpritName,
      motive: bp.plan.motive,
      method: bp.plan.crimeMethod,
      truthSummary: bp.truthSummary,
      contradiction: bp.plan.contradiction,
      falseLeadReveal: bp.plan.redHerring?.rebuttal || bp.plan.rebuttal,
      timeline: bp.plan.timeline,
      suspects: bp.suspects,
      publicEvidence,
      revealedEvidenceIds,
      penaltySuggestion: pickLocalPenalty(settings, safeSeed),
      twists: pickLocalTwists(3, safeSeed, 'duo'),
      activeTwistIndex: -1,
      activeEvent,
      caseEventIndex: 1,
      eventLog: [],
      roundSeconds: Math.max(0, Math.min(600, roundSeconds)),
      stage: 'deal',
      players,
      currentIndex: 0,
      tension: Math.min(84, settings.intensity * 8 + 10),
      auction: publicEvidence[0]
        ? {
            evidenceId: publicEvidence[0].id,
            evidenceTitle: publicEvidence[0].title,
            evidenceDescription: publicEvidence[0].description,
            currentBid: 0,
            leaderId: null,
            leaderNick: null,
            closed: false,
          }
        : null,
      liveChallenge: null,
      court: null,
      finale: null,
    };
  }

  const culpritIdx = safeSeed % cleanNicks.length;
  const culpritId = `pp-${culpritIdx}`;
  const culpritName = cleanNicks[culpritIdx];
  const originalCulpritName = bp.plan.culpritName;
  const retarget = (text: string) =>
    originalCulpritName ? text.split(originalCulpritName).join(culpritName) : text;

  const witnessSuspects = bp.suspects.filter((suspect) => suspect.id !== bp.plan.culpritId);
  const availableSuspects = witnessSuspects.length > 0 ? witnessSuspects : bp.suspects;
  const witnessObjectives = [
    'Ułóż oś czasu. Pilnuj minut, miejsc i tego, kto miał dostęp.',
    'Sprawdź, czyja wersja nie zgadza się z konkretnym dowodem.',
    'Broń wiarygodnego świadka, ale nie ukrywaj faktów, które go obciążają.',
    'Oddziel prawdziwy motyw od prywatnego wstydu i pobocznych długów.',
    'Zwracaj uwagę na szczegóły. Jedna godzina może obalić całe alibi.',
    'Zadawaj krótkie pytania. Nie zdradzaj od razu całej swojej karty.',
    'Sprawdź fałszywy trop i znajdź dowód, który go obala.',
  ];

  const publicEvidence = bp.evidence.map((item) => ({
    id: item.id,
    title: item.title,
    description: retarget(item.description),
    foundAt: item.foundAt,
    unlockRound: item.unlockRound,
  }));
  const revealedEvidenceIds = bp.evidence
    .filter((item) => item.isRevealed && !item.burned)
    .map((item) => item.id);
  const activeEvent = generateCaseEvent(gameId, 1, 'multiplayer', {
    caseTitle: bp.title,
    theme: settings.theme,
    settingLabel: bp.settingLabel,
    suspects: bp.suspects,
    evidence: bp.evidence,
    revealedEvidenceIds,
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    gameId,
    settings,
    modeVariant: 'saboteur',
    caseTitle: bp.title,
    settingLabel: bp.settingLabel,
    spark: retarget(bp.spark),
    narration: retarget(bp.narration),
    culpritId,
    culpritName,
    motive: retarget(bp.plan.motive),
    method: retarget(bp.plan.crimeMethod),
    truthSummary: retarget(bp.truthSummary),
    contradiction: retarget(bp.plan.contradiction),
    falseLeadReveal: retarget(bp.plan.redHerring?.rebuttal || bp.plan.rebuttal),
    timeline: bp.plan.timeline.map(retarget),
    suspects: bp.suspects,
    publicEvidence,
    revealedEvidenceIds,
    penaltySuggestion: pickLocalPenalty(settings, safeSeed),
    twists: pickLocalTwists(3, safeSeed, '3+'),
    activeTwistIndex: -1,
    activeEvent,
    caseEventIndex: 1,
    eventLog: [],
    roundSeconds: Math.max(0, Math.min(600, roundSeconds)),
    stage: 'deal',
    players: cleanNicks.map((nick, idx) => {
      const isCulprit = idx === culpritIdx;
      const witnessIndex = idx < culpritIdx ? idx : idx - 1;
      const suspect = availableSuspects[Math.max(0, witnessIndex) % availableSuspects.length];
      const privateSecret = suspect
        ? bp.plan.npcSecrets.find((item) => item.npcId === suspect.id)?.secret
        : undefined;
      const evidence =
        bp.evidence.length > 0
          ? bp.evidence[(safeSeed + Math.max(0, witnessIndex)) % bp.evidence.length]
          : undefined;
      const contradiction = suspect
        ? bp.plan.lieMatrix.find((item) => item.npcId === suspect.id)
        : undefined;
      const contradictionEvidence = contradiction
        ? bp.evidence.find((item) => item.id === contradiction.evidenceId)
        : undefined;
      const witnessPack =
        (Math.max(0, witnessIndex) + safeSeed) % 2 === 0
          ? bp.coopClues.packA
          : bp.coopClues.packB;

      const culpritBrief = [
        `To Ty jesteś sabotażystą przy sprawie „${bp.title}”.`,
        `Prawdziwa metoda: ${retarget(bp.plan.crimeMethod)}.`,
        `Prawdziwy motyw: ${retarget(bp.plan.motive)}.`,
        `Wiesz, co wydarzyło się naprawdę: ${retarget(bp.truthSummary)}.`,
        'Broń swojej wersji, podważaj cudze godziny i kieruj rozmowę na wiarygodny fałszywy trop.',
        'Nie wymyślaj nowej metody. Trzymaj się faktów z karty, bo sprzeczności Cię zdradzą.',
      ].join(' ');

      const witnessBrief = [
        suspect ? `Postać: ${suspect.name}, ${suspect.role}.` : 'Postać: świadek sprawy.',
        suspect ? `Twoje oficjalne alibi: ${retarget(suspect.alibi)}` : '',
        suspect ? `Twoje zeznanie: ${retarget(suspect.testimony)}` : '',
        privateSecret ? `Prywatny sekret: ${retarget(privateSecret)}` : '',
        evidence
          ? `Twój ślad: ${retarget(evidence.title)} — ${retarget(evidence.description)}`
          : '',
        contradictionEvidence
          ? `Pamiętasz też: ${retarget(contradictionEvidence.title)} potwierdza, że „${retarget(
              contradiction?.claim ?? ''
            )}” nie trzyma się faktów.`
          : '',
        witnessPack ? `Dodatkowa informacja: ${retarget(witnessPack)}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      return {
        id: `pp-${idx}`,
        nick,
        roleTitle: isCulprit ? 'SABOTAŻYSTA / SPRAWCA' : `ŚWIADEK · ${suspect?.role || 'Z TAJEMNICĄ'}`,
        isCulprit,
        secret: isCulprit ? culpritBrief : witnessBrief,
        objective: isCulprit
          ? 'Przechytrz stół. Odpowiadaj konkretnie, nie zmieniaj wersji i nie dopuść do połączenia dwóch kluczowych dowodów.'
          : witnessObjectives[Math.max(0, witnessIndex) % witnessObjectives.length],
        item: settings.mechanics.evidenceAndItems
          ? ITEM_POOL[(safeSeed + idx) % ITEM_POOL.length]
          : '',
        forbiddenWord: settings.mechanics.forbiddenWord
          ? FORBIDDEN_WORD_POOL[(safeSeed + idx) % FORBIDDEN_WORD_POOL.length]
          : '',
        voteTarget: '',
        sideRole: assignSideRole(safeSeed + 2, idx),
        alliance: buildAllianceForPlayer(cleanNicks, idx, safeSeed, 'saboteur'),
        influence: STARTING_INFLUENCE,
        stolenEvidenceCount: 0,
      };
    }),
    currentIndex: 0,
    tension: Math.min(88, settings.intensity * 8 + 12),
    auction: publicEvidence[0]
      ? {
          evidenceId: publicEvidence[0].id,
          evidenceTitle: publicEvidence[0].title,
          evidenceDescription: publicEvidence[0].description,
          currentBid: 0,
          leaderId: null,
          leaderNick: null,
          closed: false,
        }
      : null,
    liveChallenge: null,
    court: null,
    finale: null,
  };
}

export function scorePassPlayCoopNpc(
  players: PassPlayPlayer[],
  culpritNpcId: string
): { culpritCaught: boolean; isTie: boolean; awards: VoteTallyItem[] } {
  const counts = new Map<string, number>();
  for (const player of players) {
    if (!player.voteTarget) continue;
    counts.set(player.voteTarget, (counts.get(player.voteTarget) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const topVotes = ranked[0]?.[1] ?? 0;
  const leaders = ranked.filter(([, value]) => value === topVotes).map(([id]) => id);
  const isTie = topVotes === 0 || leaders.length > 1;
  const consensusId = isTie ? '' : leaders[0];
  const anyCorrect = players.some((player) => player.voteTarget === culpritNpcId);
  const culpritCaught = consensusId === culpritNpcId;

  const awards: VoteTallyItem[] = players.map((player) => {
    const correct = player.voteTarget === culpritNpcId;
    const points = correct ? 120 : culpritCaught ? 50 : anyCorrect ? 30 : 10;
    return {
      uid: player.id,
      nick: player.nick,
      votes: correct ? 1 : 0,
      correct,
      points,
      titleAward: correct
        ? 'Sokole Oko'
        : player.voteTarget
          ? 'Mylny Trop'
          : 'Wstrzymał głos',
    };
  });

  return { culpritCaught, isTie, awards };
}

export function scoreAllianceBonus(
  player: PassPlayPlayer,
  players: readonly PassPlayPlayer[],
  context: {
    modeVariant: PassPlayVariant;
    culpritId: string;
    culpritCaught: boolean;
    isTie: boolean;
  }
): number {
  const alliance = player.alliance;
  if (!alliance) return 0;
  const partner = players.find((p) => p.id === alliance.partnerId);
  if (!partner) return 0;

  if (context.modeVariant === 'coop_npc') {
    const bothCorrect =
      context.culpritCaught &&
      player.voteTarget === context.culpritId &&
      partner.voteTarget === context.culpritId;
    return bothCorrect ? alliance.bonusPoints : 0;
  }

  const betrayedEachOther =
    player.voteTarget === partner.id || partner.voteTarget === player.id;
  if (betrayedEachOther) return 0;

  if (player.isCulprit) {
    return !context.culpritCaught ? alliance.bonusPoints : 0;
  }
  return !context.isTie && context.culpritCaught ? alliance.bonusPoints : 0;
}
