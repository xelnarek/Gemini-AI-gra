import type {
  PassPlayAuctionState,
  PassPlayLiveChallenge,
  PassPlayPlayer,
  PassPlaySideRole,
} from '@/src/types/game';

export const STARTING_INFLUENCE = 3;

export const COURT_REACTIONS = ['Wierzę', 'Ściema!', 'Zarzut!'] as const;
export type CourtReactionLabel = (typeof COURT_REACTIONS)[number];

export const SIDE_ROLE_POOL: PassPlaySideRole[] = [
  {
    id: 'sensacja',
    title: 'Łowca Sensacji',
    goal: 'Zdobądź +45 pkt, jeśli w głosowaniu pojawi się przynajmniej jeden błąd lub remis.',
    bonusPoints: 45,
  },
  {
    id: 'szantazysta',
    title: 'Szantażysta',
    goal: 'Zachowaj min. 2 żetony wpływów do końca fazy Sądu (+50 pkt).',
    bonusPoints: 50,
  },
  {
    id: 'podwojny',
    title: 'Podwójny Agent',
    goal: 'Wykonaj podkradnięcie tropu albo wygraj licytację dowodu (+55 pkt).',
    bonusPoints: 55,
  },
  {
    id: 'obronca',
    title: 'Obrońca',
    goal: 'Oddaj trafny głos lub wstrzymaj się przy remisie — zero paniki (+40 pkt).',
    bonusPoints: 40,
  },
  {
    id: 'ksiegowy',
    title: 'Księgowy Chaosu',
    goal: 'Wydaj choć 1 żeton wpływów na licytację lub akcję przy stole (+45 pkt).',
    bonusPoints: 45,
  },
  {
    id: 'prowokator',
    title: 'Prowokator Sali',
    goal: 'Wywołaj w fazie Sądu minimum 2 ostre reakcje stołu („Ściema!” lub „Zarzut!”) (+50 pkt).',
    bonusPoints: 50,
  },
  {
    id: 'archiwista',
    title: 'Archiwista Akt',
    goal: 'Odsłoń przy stole co najmniej 2 dowody i uniknij remisu w głosowaniu (+45 pkt).',
    bonusPoints: 45,
  },
  {
    id: 'egzekutor',
    title: 'Egzekutor Werdyktu',
    goal: 'Traf winnego i zainwestuj minimum 1 żeton wpływów w trakcie śledztwa (+55 pkt).',
    bonusPoints: 55,
  },
];

export const LIVE_CHALLENGES_POOL: Array<Omit<PassPlayLiveChallenge, 'id' | 'status'>> = [
  {
    title: 'Zgaszone światło',
    prompt: 'Sabotażysta wyłączył korek. Ktoś próbuje podmienić kartkę z godziną!',
    secondsLeft: 15,
    defendLabel: 'Zablokuj teczkę (Szybka obrona)',
    failPenalty: 'Napięcie +16% i utrata tropu.',
  },
  {
    title: 'Fałszywy świadek',
    prompt: 'Do pokoju wpada „kurier” z lewym alibi. Macie chwilę, by je wyśmiać.',
    secondsLeft: 15,
    defendLabel: 'Podważ kwit kuriera',
    failPenalty: 'Napięcie +14% — stół łyknął ściemę.',
  },
  {
    title: 'Wyciek do prasy',
    prompt: 'Tabloid właśnie drukuje nazwisko niewinnego. Złapcie przeciek zanim wyschnie tusz.',
    secondsLeft: 12,
    defendLabel: 'Wstrzymaj druk (Sprawdź fakt)',
    failPenalty: 'Napięcie +18% — chaos na korytarzu.',
  },
  {
    title: 'Znikające akta',
    prompt: 'Ktoś chowa ostatnią stronę raportu pod marynarkę. Zatrzymajcie ruch!',
    secondsLeft: 12,
    defendLabel: 'Przeszukaj stół teraz',
    failPenalty: 'Napięcie +15% i +1 punkt dla sabotażysty.',
  },
  {
    title: 'Fałszywy alarm pożarowy',
    prompt: 'Na korytarzu wyje syrena ewakuacyjna — sprawca chce opróżnić pokój przesłuchań!',
    secondsLeft: 14,
    defendLabel: 'Zarygluj drzwi aktami',
    failPenalty: 'Napięcie +16% — dowód wymknął się w zamieszaniu.',
  },
  {
    title: 'Podmieniona koperta',
    prompt: 'Ktoś na stole podmienił numerowaną kopertę z dowodem na pustą kartkę!',
    secondsLeft: 13,
    defendLabel: 'Porównaj lak i pieczęć',
    failPenalty: 'Napięcie +15% — zmyłka przechodzi do protokołu.',
  },
  {
    title: 'Szum na linii alarmowej',
    prompt: 'Ktoś zagłusza połączenie z centralą kryminalistyczną akurat przy odczycie wyniku!',
    secondsLeft: 13,
    defendLabel: 'Przepnij kabel na zapasowy kanał',
    failPenalty: 'Napięcie +14% — opóźnienie raportu.',
  },
  {
    title: 'Sabotaż zamka w sejfie',
    prompt: 'Zamek pancernej kasety blokuje się z ułamanym kluczem w środku!',
    secondsLeft: 15,
    defendLabel: 'Wyciągnij klamrę przed kliknięciem',
    failPenalty: 'Napięcie +17% — sejf zamyka się do końca rundy.',
  },
];

export function assignSideRole(seed: number, playerIndex: number): PassPlaySideRole {
  const idx = Math.abs(Math.trunc(seed) + playerIndex) % SIDE_ROLE_POOL.length;
  return SIDE_ROLE_POOL[idx];
}

export function pickLiveChallenge(seed: number, roundIndex: number): PassPlayLiveChallenge {
  const idx = Math.abs(Math.trunc(seed) + roundIndex) % LIVE_CHALLENGES_POOL.length;
  const tpl = LIVE_CHALLENGES_POOL[idx];
  return {
    id: `chal-${idx}-${roundIndex}-${Math.abs(Math.trunc(seed)) % 999}`,
    ...tpl,
    status: 'active',
  };
}

export function applyAuctionBid(params: {
  auction: PassPlayAuctionState;
  bidderId: string;
  bidderNick: string;
  bidderInfluence: number;
  amount: number;
}): { ok: true; auction: PassPlayAuctionState } | { ok: false; error: string } {
  const { auction, bidderId, bidderNick, bidderInfluence, amount } = params;
  if (auction.closed) {
    return { ok: false, error: 'Ta licytacja została już zamknięta.' };
  }
  const cleanBid = Math.trunc(amount);
  if (cleanBid <= auction.currentBid) {
    return { ok: false, error: `Oferta musi być wyższa niż ${auction.currentBid} żet.` };
  }
  if (cleanBid > bidderInfluence) {
    return { ok: false, error: 'Za mało żetonów wpływów na taką ofertę.' };
  }
  return {
    ok: true,
    auction: {
      ...auction,
      currentBid: cleanBid,
      leaderId: bidderId,
      leaderNick: bidderNick,
    },
  };
}

export function evaluateStealOutcome(params: {
  attackerNick: string;
  targetNick: string;
  attackerInfluence: number;
  seed: number;
}): {
  ok: true;
  success: boolean;
  tensionDelta: number;
  nextAttackerInfluence: number;
  logText: string;
} | { ok: false; error: string } {
  if (params.attackerInfluence < 1) {
    return { ok: false, error: 'Potrzebujesz 1 żetonu wpływów, żeby zaryzykować podkradnięcie.' };
  }
  const success = Math.abs(Math.trunc(params.seed)) % 3 !== 0; // ~67% dramatic success
  return {
    ok: true,
    success,
    tensionDelta: success ? 8 : 14,
    nextAttackerInfluence: params.attackerInfluence - 1,
    logText: success
      ? `${params.attackerNick} zgarnął kopertę spod łokcia ${params.targetNick}! (Czysta robota)`
      : `${params.attackerNick} przyłapany przy cudzej teczce ${params.targetNick}! Ręce do góry (+14% napięcia).`,
  };
}

export function scoreSideRoleBonus(
  player: PassPlayPlayer,
  ctx: {
    wonAuction: boolean;
    anyWrongVoteOrTie: boolean;
    correctVote: boolean;
    isTie: boolean;
    courtTensionReactions?: number;
    revealedEvidenceCount?: number;
  }
): number {
  const role = player.sideRole;
  if (!role) return 0;
  const inf = player.influence ?? STARTING_INFLUENCE;
  if (role.id === 'sensacja' && ctx.anyWrongVoteOrTie) return role.bonusPoints;
  if (role.id === 'szantazysta' && inf >= 2) return role.bonusPoints;
  if (role.id === 'podwojny' && ((player.stolenEvidenceCount ?? 0) > 0 || ctx.wonAuction)) return role.bonusPoints;
  if (role.id === 'obronca' && (ctx.correctVote || ctx.isTie)) return role.bonusPoints;
  if (role.id === 'ksiegowy' && inf < STARTING_INFLUENCE) return role.bonusPoints;
  if (role.id === 'prowokator' && (ctx.courtTensionReactions ?? 0) >= 2) return role.bonusPoints;
  if (role.id === 'archiwista' && (ctx.revealedEvidenceCount ?? 0) >= 2 && !ctx.isTie) return role.bonusPoints;
  if (role.id === 'egzekutor' && ctx.correctVote && inf < STARTING_INFLUENCE) return role.bonusPoints;
  return 0;
}
