'use client';

import { NightFile } from './NightFile';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  EyeOff,
  Fingerprint,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  type BluffActionCard,
  type FinaleResponse,
  type GameSettings,
  type PassPlayActiveState,
} from '@/src/types/game';
import { DEFAULT_BLUFF_CARDS } from '@/src/lib/forensics';
import { audioEngine } from '@/src/lib/audio';
import { generateCaseEvent } from '@/src/lib/case-events';
import { getIntensityMeta, getThemeMeta } from '@/src/lib/constants';
import { authFetch, getAuthIdToken } from '@/src/lib/firebase';
import {
  buildPassPlaySession,
  scoreAllianceBonus,
  scorePassPlayCoopNpc,
  type PassPlayVariant,
} from '@/src/lib/pass-play';
import { getPassPlaySteps } from '@/src/lib/game-stages';
import { generateFinalePosterPng } from '@/src/lib/poster';
import { scorePassPlayVotes } from '@/src/lib/scoring';
import { savePassPlay } from '@/src/lib/storage';
import {
  applyAuctionBid,
  evaluateStealOutcome,
  pickLiveChallenge,
  scoreSideRoleBonus,
  STARTING_INFLUENCE,
  type CourtReactionLabel,
} from '@/src/lib/table-mechanics';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import { CaseEventPanel } from './CaseEventPanel';
import { StingerOverlay } from './StingerOverlay';
import {
  AllianceDossierSection,
  CourtroomPanel,
  EvidenceAuctionCard,
  LiveSabotageChallengeCard,
  SideRoleCard,
} from './TableMechanicsPanels';
import { TensionMeter } from './TensionMeter';
import { ThemeArtwork } from './ThemeArtwork';

interface PassPlayViewProps {
  settings: GameSettings;
  initialSession?: PassPlayActiveState | null;
  onExit: () => void;
  onSceneStageChange?: (stage: NoirCameraStage) => void;
}

const TIMER_OPTIONS = [
  { seconds: 0, label: 'Bez limitu' },
  { seconds: 90, label: '90 s' },
  { seconds: 180, label: '3 min' },
  { seconds: 300, label: '5 min' },
];

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PassPlayView({
  settings,
  initialSession,
  onExit,
  onSceneStageChange,
}: PassPlayViewProps) {
  const [session, setSession] = useState<PassPlayActiveState | null>(initialSession ?? null);
  const [nickDraft, setNickDraft] = useState('');
  const [nicks, setNicks] = useState<string[]>(['Gracz 1', 'Gracz 2']);
  const [preferredVariant, setPreferredVariant] = useState<PassPlayVariant>('saboteur');
  const [roundSeconds, setRoundSeconds] = useState<number>(180);
  const [timerLeft, setTimerLeft] = useState<number>(initialSession?.roundSeconds ?? 0);
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [eventModalOpen, setEventModalOpen] = useState<boolean>(false);
  const [curtainOpen, setCurtainOpen] = useState(true);
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [stinger, setStinger] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [actorIdx, setActorIdx] = useState<number>(0);
  const [stealTargetIdx, setStealTargetIdx] = useState<number>(1);
  const [challengeSecLeft, setChallengeSecLeft] = useState<number>(0);
  const [courtSecLeft, setCourtSecLeft] = useState<number>(30);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  useEffect(() => {
    if (!onSceneStageChange) return;
    if (session?.stage === 'court') {
      onSceneStageChange('court');
    } else if (session?.stage === 'finale') {
      onSceneStageChange('finale');
    } else {
      onSceneStageChange('pass_play');
    }
  }, [session?.stage, onSceneStageChange]);

  useEffect(() => {
    if (!session?.liveChallenge || session.liveChallenge.status !== 'active') return;
    if (challengeSecLeft <= 0) return;
    const id = window.setInterval(() => {
      setChallengeSecLeft((prev) => {
        if (prev <= 1) {
          audioEngine.playSfx('twistDrop', settings.sfxEnabled);
          setSession((cur) => {
            if (!cur?.liveChallenge || cur.liveChallenge.status !== 'active') return cur;
            return {
              ...cur,
              tension: Math.min(100, cur.tension + 15),
              liveChallenge: { ...cur.liveChallenge, status: 'failed', secondsLeft: 0 },
              eventLog: [
                ...(cur.eventLog ?? []),
                `Sabotaż nieodparty (${cur.liveChallenge.title}) — +15% napięcia!`,
              ].slice(-6),
            };
          });
          setStinger('KARA!');
          setTimeout(() => setStinger(null), 900);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.liveChallenge, challengeSecLeft, settings.sfxEnabled]);

  useEffect(() => {
    if (session?.stage !== 'court' || courtSecLeft <= 0) return;
    const id = window.setInterval(() => {
      setCourtSecLeft((prev) => {
        if (prev <= 1) {
          audioEngine.playSfx('gavel', settings.sfxEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.stage, courtSecLeft, settings.sfxEnabled]);

  useEffect(() => {
    const lock = () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
      setHolding(false);
      setHoldProgress(0);
      setRevealed(false);
      setCurtainOpen(true);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') lock();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', lock);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', lock);
    };
  }, []);

  useEffect(() => {
    if (!session || session.stage !== 'play' || !session.roundSeconds || timerPaused || eventModalOpen) {
      return;
    }
    if (timerLeft <= 0) return;
    const id = window.setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          audioEngine.playSfx('twistDrop', settings.sfxEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [session, timerPaused, timerLeft, eventModalOpen, settings.sfxEnabled]);

  useEffect(() => {
    if (!session) return;
    window.history.pushState({ loboPassPlay: true }, '');
    const onPop = () => {
      setNotice('Użyj przycisku wyjścia, aby bezpiecznie przerwać rozgrywkę.');
      window.history.pushState({ loboPassPlay: true }, '');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [session]);

  useEffect(() => {
    let cancelled = false;
    const result = savePassPlay(session);
    if (session && !result.ok) {
      queueMicrotask(() => {
        if (cancelled) return;
        setNotice(
          result.quotaExceeded
            ? 'Pamięć przeglądarki jest pełna — bieżący postęp nie został zapisany.'
            : 'Przeglądarka zablokowała zapis postępu tej partii.'
        );
      });
    }
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    return () => {
      if (posterUrl) URL.revokeObjectURL(posterUrl);
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    };
  }, [posterUrl]);

  const startHold = useCallback(() => {
    setHolding(true);
    setHoldProgress(0);
    holdStartRef.current = performance.now();
    if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    const tick = (now: number) => {
      const pct = Math.min(1, (now - holdStartRef.current) / 680);
      setHoldProgress(pct);
      if (pct >= 1) {
        setRevealed(true);
        audioEngine.playSfx('click', settings.sfxEnabled);
        audioEngine.vibrate(24);
        holdRafRef.current = null;
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  }, [settings.sfxEnabled]);

  const endHold = useCallback(() => {
    if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    holdRafRef.current = null;
    setHolding(false);
    setHoldProgress(0);
    setRevealed(false);
  }, []);

  useEffect(() => {
    const canPeekWithKey = session?.stage === 'deal' && !curtainOpen;
    if (!canPeekWithKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        startHold();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        endHold();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [session?.stage, curtainOpen, startHold, endHold]);

  const addNick = () => {
    const clean = nickDraft.trim();
    if (!clean || nicks.length >= 8) return;
    if (nicks.some((nick) => nick.toLocaleLowerCase() === clean.toLocaleLowerCase())) {
      setNotice('Każdy gracz musi mieć inny nick.');
      return;
    }
    setNicks((prev) => [...prev, clean.slice(0, 18)]);
    setNickDraft('');
    setNotice('');
  };

  const effectiveVariant: PassPlayVariant =
    nicks.length === 2 ? 'coop_npc' : preferredVariant;

  const startGame = () => {
    const clean = nicks.map((n) => n.trim()).filter(Boolean);
    if (clean.length < 2) {
      setNotice('Dodaj minimum 2 różnych graczy.');
      return;
    }
    const created = buildPassPlaySession(
      settings,
      clean,
      Math.floor(Date.now() / 1000),
      effectiveVariant,
      roundSeconds
    );
    setSession(created);
    setTimerLeft(roundSeconds);
    setTimerPaused(false);
    setEventModalOpen(false);
    setCurtainOpen(true);
    setRevealed(false);
    setNotice('');
    audioEngine.playSfx('stampSlam', settings.sfxEnabled);
    setStinger('WERDYKT');
    setTimeout(() => setStinger(null), 900);
  };

  const finishPlayerDeal = () => {
    if (!session) return;
    endHold();
    const nextIdx = session.currentIndex + 1;
    if (nextIdx >= session.players.length) {
      setSession({ ...session, stage: 'play', currentIndex: 0 });
      setTimerLeft(session.roundSeconds ?? 0);
      setTimerPaused(false);
    } else {
      setSession({ ...session, currentIndex: nextIdx });
    }
    setCurtainOpen(true);
  };

  const triggerNextTwist = () => {
    if (!session || session.activeTwistIndex >= Math.min(2, session.twists.length - 1)) return;
    const nextIdx = session.activeTwistIndex + 1;
    const actNumber = nextIdx + 1;
    const beat = session.twists[nextIdx];
    const revealedSet = new Set(session.revealedEvidenceIds ?? []);
    const evidence = session.publicEvidence ?? [];
    const nextEvidence =
      evidence.find((item) => item.unlockRound <= actNumber && !revealedSet.has(item.id)) ??
      evidence.find((item) => !revealedSet.has(item.id));
    if (nextEvidence) revealedSet.add(nextEvidence.id);

    const nextEventIndex = (session.caseEventIndex ?? 1) + 1;
    const nextEvent = generateCaseEvent(session.gameId, nextEventIndex, 'multiplayer', {
      caseTitle: session.caseTitle,
      theme: session.settings.theme,
      settingLabel: session.settingLabel,
      suspects: session.suspects,
      evidence: (session.publicEvidence ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        category: 'notatka',
        description: item.description,
        foundAt: item.foundAt,
        isRevealed: revealedSet.has(item.id),
        unlockRound: item.unlockRound,
      })),
      revealedEvidenceIds: [...revealedSet],
    });

    audioEngine.playSfx('twistDrop', settings.sfxEnabled);
    setStinger(beat?.stamp || 'AMBUSH');
    setTimeout(() => setStinger(null), 950);
    setSession({
      ...session,
      activeTwistIndex: nextIdx,
      revealedEvidenceIds: [...revealedSet],
      activeEvent: nextEvent,
      caseEventIndex: nextEventIndex,
      tension: Math.min(100, session.tension + (beat?.tensionDelta ?? 15)),
    });
    if (session.roundSeconds && session.roundSeconds > 0) {
      setTimerLeft(session.roundSeconds);
      setTimerPaused(false);
    }
  };

  const resolveCaseEventOption = (choiceId: string) => {
    if (!session?.activeEvent) return;
    const chosen = session.activeEvent.options.find((opt) => opt.id === choiceId);
    if (!chosen) return;
    const revealedSet = new Set(session.revealedEvidenceIds ?? []);
    if (chosen.effects.revealEvidenceIds?.length) {
      for (const id of chosen.effects.revealEvidenceIds) revealedSet.add(id);
    } else if (chosen.effects.revealEvidenceCount > 0) {
      const hidden = (session.publicEvidence ?? []).filter((item) => !revealedSet.has(item.id));
      for (const item of hidden.slice(0, chosen.effects.revealEvidenceCount)) {
        revealedSet.add(item.id);
      }
    }
    if (session.roundSeconds && chosen.effects.timeDeltaSeconds !== 0) {
      setTimerLeft((prev) => Math.max(0, prev + chosen.effects.timeDeltaSeconds));
    }
    audioEngine.playSfx('click', settings.sfxEnabled);
    setEventModalOpen(false);
    setSession({
      ...session,
      tension: Math.max(0, Math.min(100, session.tension + chosen.effects.tensionDelta)),
      revealedEvidenceIds: [...revealedSet],
      activeEvent: null,
      eventLog: [
        ...(session.eventLog ?? []),
        `${session.activeEvent.title}: ${chosen.label} — ${chosen.consequence}`,
      ].slice(-6),
    });
  };

  const placeAuctionBid = (amount: number) => {
    if (!session?.auction) return;
    const bidder = session.players[actorIdx % session.players.length];
    if (!bidder) return;
    const res = applyAuctionBid({
      auction: session.auction,
      bidderId: bidder.id,
      bidderNick: bidder.nick,
      bidderInfluence: bidder.influence ?? STARTING_INFLUENCE,
      amount,
    });
    if (!res.ok) {
      setNotice(res.error);
      return;
    }
    audioEngine.playSfx('coinClink', settings.sfxEnabled);
    setNotice('');
    setSession({
      ...session,
      auction: res.auction,
    });
  };

  const closeAuction = () => {
    if (!session?.auction || session.auction.closed) return;
    const winnerId = session.auction.leaderId;
    const bid = session.auction.currentBid;
    const updatedPlayers = winnerId
      ? session.players.map((p) =>
          p.id === winnerId
            ? { ...p, influence: Math.max(0, (p.influence ?? STARTING_INFLUENCE) - bid) }
            : p
        )
      : session.players;
    const revealedSet = new Set(session.revealedEvidenceIds ?? []);
    if (winnerId && session.auction.evidenceId) {
      revealedSet.add(session.auction.evidenceId);
    }
    audioEngine.playSfx('gavel', settings.sfxEnabled);
    setStinger(winnerId ? 'SPRZEDANO!' : 'ZAMKNIĘTO');
    setTimeout(() => setStinger(null), 900);
    setSession({
      ...session,
      players: updatedPlayers,
      revealedEvidenceIds: [...revealedSet],
      auction: { ...session.auction, closed: true },
      eventLog: [
        ...(session.eventLog ?? []),
        winnerId
          ? `${session.auction.leaderNick} wygrywa licytację za ${bid} żet. (${session.auction.evidenceTitle}).`
          : `Licytacja „${session.auction.evidenceTitle}” zamknięta bez ofert.`,
      ].slice(-6),
    });
  };

  const openNextAuction = () => {
    if (!session) return;
    const hidden = (session.publicEvidence ?? []).find(
      (item) => !(session.revealedEvidenceIds ?? []).includes(item.id)
    );
    if (!hidden) {
      setNotice('Wszystkie dowody są już jawne — brak koperty na licytację.');
      return;
    }
    audioEngine.playSfx('lampClick', settings.sfxEnabled);
    setNotice('');
    setSession({
      ...session,
      auction: {
        evidenceId: hidden.id,
        evidenceTitle: hidden.title,
        evidenceDescription: hidden.description,
        currentBid: 0,
        leaderId: null,
        leaderNick: null,
        closed: false,
      },
    });
  };

  const attemptStealEvidence = () => {
    if (!session || session.players.length < 2) return;
    const safeAttackerIdx = actorIdx % session.players.length;
    const safeTargetIdx = stealTargetIdx % session.players.length;
    if (safeAttackerIdx === safeTargetIdx) {
      setNotice('Wybierz innego gracza, któremu chcesz podkraść trop.');
      return;
    }
    const attacker = session.players[safeAttackerIdx];
    const target = session.players[safeTargetIdx];
    const outcome = evaluateStealOutcome({
      attackerNick: attacker.nick,
      targetNick: target.nick,
      attackerInfluence: attacker.influence ?? STARTING_INFLUENCE,
      seed: Math.floor(Date.now() / 1000) + safeAttackerIdx * 7 + safeTargetIdx * 13,
    });
    if (!outcome.ok) {
      setNotice(outcome.error);
      return;
    }
    const updatedPlayers = session.players.map((p, idx) =>
      idx === safeAttackerIdx
        ? {
            ...p,
            influence: outcome.nextAttackerInfluence,
            stolenEvidenceCount: (p.stolenEvidenceCount ?? 0) + (outcome.success ? 1 : 0),
          }
        : p
    );
    audioEngine.playSfx(outcome.success ? 'coinClink' : 'twistDrop', settings.sfxEnabled);
    setStinger(outcome.success ? 'PODKRADZIONO!' : 'PRZYŁAPANY!');
    setTimeout(() => setStinger(null), 950);
    setNotice('');
    setSession({
      ...session,
      players: updatedPlayers,
      tension: Math.min(100, session.tension + outcome.tensionDelta),
      eventLog: [...(session.eventLog ?? []), outcome.logText].slice(-6),
    });
  };

  const triggerLiveChallenge = () => {
    if (!session) return;
    const challenge = pickLiveChallenge(
      Math.floor(Date.now() / 1000),
      Math.max(1, session.activeTwistIndex + 1)
    );
    setChallengeSecLeft(challenge.secondsLeft);
    audioEngine.playSfx('twistDrop', settings.sfxEnabled);
    setStinger('ALARM!');
    setTimeout(() => setStinger(null), 850);
    setSession({ ...session, liveChallenge: challenge });
  };

  const defendLiveChallenge = () => {
    if (!session?.liveChallenge || session.liveChallenge.status !== 'active') return;
    audioEngine.playSfx('click', settings.sfxEnabled);
    setStinger('ODPARTO!');
    setTimeout(() => setStinger(null), 800);
    setChallengeSecLeft(0);
    setSession({
      ...session,
      tension: Math.max(0, session.tension - 4),
      liveChallenge: { ...session.liveChallenge, status: 'defended', secondsLeft: 0 },
      eventLog: [
        ...(session.eventLog ?? []),
        `Odparto sabotaż „${session.liveChallenge.title}” na czas (-4% napięcia).`,
      ].slice(-6),
    });
  };

  const enterCourtStage = () => {
    if (!session) return;
    audioEngine.playSfx('gavel', settings.sfxEnabled);
    setStinger('SĄD!');
    setTimeout(() => setStinger(null), 950);
    setCourtSecLeft(30);
    setSession({
      ...session,
      stage: 'court',
      court: {
        speakerIndex: 0,
        secondsLeft: 30,
        reactions: [],
      },
    });
  };

  const reactInCourt = (label: CourtReactionLabel) => {
    if (!session?.court) return;
    const reactor = session.players[actorIdx % session.players.length];
    if (!reactor) return;
    audioEngine.playSfx(label === 'Ściema!' ? 'stampSlam' : 'click', settings.sfxEnabled);
    setSession({
      ...session,
      court: {
        ...session.court,
        reactions: [...session.court.reactions, { nick: reactor.nick, label }].slice(-24),
      },
    });
  };

  const nextCourtSpeaker = () => {
    if (!session?.court) return;
    const nextIdx = session.court.speakerIndex + 1;
    if (nextIdx >= session.players.length) {
      setSession({ ...session, stage: 'vote', currentIndex: 0 });
      setCurtainOpen(true);
      return;
    }
    audioEngine.playSfx('gavel', settings.sfxEnabled);
    setCourtSecLeft(30);
    setSession({
      ...session,
      court: {
        ...session.court,
        speakerIndex: nextIdx,
        secondsLeft: 30,
      },
    });
  };

  const handlePlayBluffCard = (card: BluffActionCard) => {
    if (!session) return;
    audioEngine.playSfx('click', settings.sfxEnabled);
    let nextTension = session.tension;
    let nextRevealed = session.revealedEvidenceIds ?? [];
    let logEntry = '';

    if (card.id === 'kontralibi') {
      nextTension = Math.max(0, session.tension - 15);
      logEntry = `${session.players[actorIdx % session.players.length]?.nick} zagrywa Kontralibi: spadek napięcia o 15%`;
    } else if (card.id === 'fantom') {
      const unrevealed = (session.publicEvidence ?? []).find((e) => !nextRevealed.includes(e.id));
      if (unrevealed) {
        nextRevealed = [...nextRevealed, unrevealed.id];
        logEntry = `${session.players[actorIdx % session.players.length]?.nick} rzuca Fantoma: ujawniono trop ${unrevealed.title}`;
      } else {
        nextTension = Math.max(0, session.tension - 10);
        logEntry = `${session.players[actorIdx % session.players.length]?.nick} rzuca Fantoma przy stole`;
      }
    } else if (card.id === 'podrobiony_kwit') {
      nextTension = Math.max(0, session.tension - 12);
      logEntry = `${session.players[actorIdx % session.players.length]?.nick} podsuwa Podrobiony Kwit: czujność świadków spada`;
    } else {
      nextTension = Math.min(100, session.tension + 8);
      logEntry = `${session.players[actorIdx % session.players.length]?.nick} używa karty ${card.title}`;
    }

    setSession({
      ...session,
      tension: nextTension,
      revealedEvidenceIds: nextRevealed,
      usedBluffs: [...(session.usedBluffs ?? []), card.id],
      eventLog: [...(session.eventLog ?? []), logEntry],
    });
  };


  const archivePassPlaySilently = async (finishedSession: PassPlayActiveState, won: boolean) => {
    try {
      const token = await getAuthIdToken();
      if (!token) return;
      await authFetch('/api/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'pass_play',
          gameId: finishedSession.gameId,
          title: finishedSession.caseTitle,
          theme: finishedSession.settings.theme,
          playerCount: finishedSession.players.length,
          modeVariant: finishedSession.modeVariant ?? 'saboteur',
          won,
          culpritName: finishedSession.culpritName,
        }),
      });
    } catch {
      // Keep archiving silent.
    }
  };

  const castVote = (targetId: string) => {
    if (!session) return;
    const updatedPlayers = session.players.map((p, i) =>
      i === session.currentIndex ? { ...p, voteTarget: targetId } : p
    );
    const nextIdx = session.currentIndex + 1;
    if (nextIdx >= session.players.length) {
      const isCoopNpc = session.modeVariant === 'coop_npc';
      const scored = isCoopNpc
        ? scorePassPlayCoopNpc(updatedPlayers, session.culpritId)
        : scorePassPlayVotes(updatedPlayers, session.culpritId);
      const anyWrongVoteOrTie = scored.isTie || !scored.culpritCaught;
      const auctionWinnerId = session.auction?.closed ? session.auction.leaderId : null;
      const courtTensionReactions = (session.court?.reactions ?? []).filter(
        (r) => r.label === 'Ściema!' || r.label === 'Zarzut!'
      ).length;
      const revealedEvidenceCount = (session.revealedEvidenceIds ?? []).length;
      const enrichedAwards = scored.awards.map((award) => {
        const playerObj = updatedPlayers.find((p) => p.id === award.uid);
        if (!playerObj) return award;
        const sideBonus = scoreSideRoleBonus(playerObj, {
          wonAuction: auctionWinnerId === playerObj.id,
          anyWrongVoteOrTie,
          correctVote: award.correct,
          isTie: scored.isTie,
          courtTensionReactions,
          revealedEvidenceCount,
        });
        const allianceBonus = scoreAllianceBonus(playerObj, updatedPlayers, {
          modeVariant: session.modeVariant ?? 'saboteur',
          culpritId: session.culpritId,
          culpritCaught: scored.culpritCaught,
          isTie: scored.isTie,
        });
        const totalBonus = sideBonus + allianceBonus;
        if (totalBonus <= 0) return award;
        const extras: string[] = [];
        if (sideBonus > 0) extras.push(`${playerObj.sideRole?.title ?? 'Bonus'} (+${sideBonus})`);
        if (allianceBonus > 0) extras.push(`Sojusz (+${allianceBonus})`);
        return {
          ...award,
          points: award.points + totalBonus,
          titleAward: `${award.titleAward} · ${extras.join(' · ')}`,
        };
      });

      const finale: FinaleResponse = {
        gameId: session.gameId,
        caseTitle: session.caseTitle,
        won: scored.culpritCaught,
        voteTied: scored.isTie,
        score: scored.culpritCaught ? 180 : scored.isTie ? 90 : 60,
        maxScore: 220,
        rankTitle: scored.isTie
          ? 'Podzielony Stół'
          : scored.culpritCaught
            ? isCoopNpc
              ? 'Zespół Nieomylnych'
              : 'Komisarz Bez Litości'
            : isCoopNpc
              ? 'Sprawca Wymknął Się'
              : 'Duch Bez Odcisków',
        culpritName: session.culpritName,
        motive: session.motive,
        method: session.method,
        contradiction:
          session.contradiction || 'Sprzeczność wyszła podczas przesłuchania przy stole.',
        falseLeadReveal: session.falseLeadReveal || '',
        timelineBullets: session.timeline || [],
        truthSummary: session.truthSummary,
        epilogueNarration: isCoopNpc
          ? scored.isTie
            ? `REMIS! Nie udało się uzgodnić jednego sprawcy. Za wszystkim stał ${session.culpritName}.`
            : scored.culpritCaught
              ? `Świetna współpraca! Prawdziwym sprawcą okazał się ${session.culpritName}.`
              : `Tym razem zły trop. Prawdziwym sprawcą był ${session.culpritName}.`
          : scored.isTie
            ? `REMIS. Stół nie wskazał jednego podejrzanego. Sabotażystą był ${session.culpritName}.`
            : scored.culpritCaught
              ? `Ekipa trafiła! Sabotażysta: ${session.culpritName}.`
              : `Sabotażysta przechytrzył ekipę. To był ${session.culpritName}!`,
        penaltySuggestion: session.penaltySuggestion,
        chronicleText: `${session.caseTitle} — ${
          scored.isTie ? 'remis w głosowaniu' : scored.culpritCaught ? 'sprawca wskazany' : 'błędne oskarżenie'
        }: ${session.culpritName}.`,
        breakdown: enrichedAwards.map((a) => ({
          label: `${a.nick} · ${a.titleAward}`,
          points: a.points,
        })),
        awards: enrichedAwards,
        interrogationFeedback: [],
        intensity: session.settings.intensity,
        fallbackUsed: true,
      };
      audioEngine.playSfx('stampSlam', settings.sfxEnabled);
      setStinger('WERDYKT');
      setTimeout(() => setStinger(null), 1000);
      const finishedState: PassPlayActiveState = {
        ...session,
        players: updatedPlayers,
        stage: 'finale',
        finale,
      };
      setSession(finishedState);
      void archivePassPlaySilently(finishedState, finale.won);
    } else {
      setSession({ ...session, players: updatedPlayers, currentIndex: nextIdx });
      setCurtainOpen(true);
    }
  };

  const makePoster = async () => {
    if (!session?.finale) return;
    try {
      const blob = await generateFinalePosterPng(session.finale, session.settings.theme);
      if (posterUrl) URL.revokeObjectURL(posterUrl);
      setPosterUrl(URL.createObjectURL(blob));
    } catch {
      setNotice('Nie udało się wygenerować plakatu PNG.');
    }
  };

  const theme = getThemeMeta(session?.settings.theme ?? settings.theme);
  const intensity = getIntensityMeta(session?.settings.intensity ?? settings.intensity);

  if (!session) {
    return (
      <div className="pass-play-shell mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-zinc-950/76 px-4 pb-8 pt-4 text-zinc-100">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-500" />
            <h1 className="font-display text-xl font-bold uppercase tracking-wider">Pass &amp; Play</h1>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] rounded border border-zinc-800 bg-zinc-900 px-3 font-mono text-xs text-zinc-300"
          >
            WRÓĆ
          </button>
        </div>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
          Jeden telefon, <strong className="text-zinc-200">2–8 osób</strong>. W dwójkę gracie w trybie{' '}
          <span className="text-amber-400">Wspólne śledztwo (sprawca NPC)</span> z osobnymi teczkami tropów. Od 3 graczy możecie wybrać również klasycznego sabotażystę przy stole.
        </p>

        <div className="mt-4 overflow-hidden rounded-lg border border-zinc-800">
          <ThemeArtwork slug={settings.theme} className="h-28 w-full" />
          <div className="flex items-center justify-between bg-zinc-900 px-3 py-2 font-mono text-[11px]">
            <span className="text-amber-400">{theme.label}</span>
            <span className="text-red-400">
              {intensity.level}/4 · {intensity.label}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPreferredVariant('coop_npc')}
            className={`rounded-xl border p-3 text-left transition ${
              effectiveVariant === 'coop_npc'
                ? 'border-amber-500 bg-amber-950/25'
                : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                Wspólne śledztwo (NPC)
              </span>
              <span className="font-mono text-[10px] text-amber-400">2–8 os.</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Każdy dostaje inną teczkę tropów (Zestaw A / B) i wspólnie polujecie na winnego NPC.
            </p>
          </button>

          <button
            type="button"
            disabled={nicks.length < 3}
            onClick={() => setPreferredVariant('saboteur')}
            className={`rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${
              effectiveVariant === 'saboteur'
                ? 'border-red-500/80 bg-red-950/25'
                : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-bold uppercase tracking-wide text-zinc-100">
                Ukryty sabotażysta
              </span>
              <span className="font-mono text-[10px] text-red-400">3–8 os.</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Jedna osoba przy stole jest winna. Pozostali szukają sprzeczności w jej zeznaniu.
            </p>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
          <span className="inline-flex items-center gap-1.5 px-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            Czas na akt:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => setRoundSeconds(opt.seconds)}
                className={`min-h-[34px] rounded-md border px-2.5 font-mono text-[11px] font-semibold transition ${
                  roundSeconds === opt.seconds
                    ? 'border-amber-500 bg-amber-600/20 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <input
            value={nickDraft}
            onChange={(e) => setNickDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addNick()}
            placeholder="Imię / nick kolejnego gracza..."
            maxLength={18}
            className="min-h-[46px] flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:border-amber-500"
          />
          <button
            type="button"
            onClick={addNick}
            disabled={nicks.length >= 8}
            aria-label="Dodaj gracza"
            className="min-h-[46px] rounded-lg border border-amber-500/60 bg-amber-600/20 px-4 text-amber-400 disabled:opacity-40"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {nicks.map((n, i) => (
            <div
              key={`${n}-${i}`}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2"
            >
              <input
                value={n}
                maxLength={18}
                onChange={(e) => {
                  const val = e.target.value;
                  setNicks((prev) => prev.map((item, idx) => (idx === i ? val : item)));
                }}
                aria-label={`Nick gracza ${i + 1}`}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-200 outline-none focus:text-amber-300"
              />
              {nicks.length > 2 && (
                <button
                  type="button"
                  aria-label={`Usuń gracza ${n}`}
                  onClick={() => setNicks((prev) => prev.filter((_, idx) => idx !== i))}
                  className="ml-2 p-1 text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {notice && <p className="mt-3 font-mono text-xs text-red-400">{notice}</p>}

        <button
          type="button"
          onClick={startGame}
          className="mt-6 w-full rounded-lg bg-amber-600 py-3.5 font-display text-lg font-bold uppercase tracking-widest text-zinc-950 transition hover:bg-amber-500"
        >
          ROZDAJ TAJNE AKTA ({nicks.length})
        </button>
      </div>
    );
  }

  const isCoopNpc = session.modeVariant === 'coop_npc';
  const currentPlayer = session.players[session.currentIndex];
  const activeTwist = session.activeTwistIndex >= 0 ? session.twists[session.activeTwistIndex] : null;
  const visibleEvidence = (session.publicEvidence ?? []).filter((item) =>
    (session.revealedEvidenceIds ?? []).includes(item.id)
  );
  const actLabels = ['AKT I · PIERWSZA WERSJA', 'AKT II · SPRZECZNOŚCI', 'AKT III · MOTYW I METODA'];
  const currentActLabel = actLabels[Math.max(0, Math.min(2, session.activeTwistIndex))];
  const canAdvanceAct = session.activeTwistIndex < Math.min(2, session.twists.length - 1);
  const npcSuspects = session.suspects ?? [];

  return (
    <div className="pass-play-shell mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col bg-zinc-950/76 px-4 pb-8 pt-4 text-zinc-100">
      <StingerOverlay label={stinger} onDismiss={() => setStinger(null)} />

      {eventModalOpen && session.activeEvent && (
        <CaseEventPanel
          event={session.activeEvent}
          mode="multiplayer"
          hasTimer={Boolean(session.roundSeconds && session.roundSeconds > 0)}
          onChoose={resolveCaseEventOption}
          onDismiss={() => setEventModalOpen(false)}
        />
      )}

      <div className="mb-3 flex items-center justify-between border-b border-zinc-800 pb-2.5">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold uppercase text-amber-400">
            {session.caseTitle}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            {isCoopNpc ? 'WSPÓLNE ŚLEDZTWO' : 'SABOTAŻYSTA'} · {session.players.length} GRACZY
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            savePassPlay(null);
            setSession(null);
            onExit();
          }}
          className="min-h-[38px] rounded border border-zinc-800 bg-zinc-900 px-3 font-mono text-[10px] text-zinc-400"
        >
          WYJDŹ
        </button>
      </div>

      <nav aria-label="Etapy partii Pass and Play" className="mb-3 grid grid-cols-5 gap-1">
        {getPassPlaySteps(session.stage).map((st) => {
          const isActive = st.state === 'active';
          const isDone = st.state === 'done';
          return (
            <div
              key={st.id}
              aria-current={isActive ? 'step' : undefined}
              className={`rounded-lg border px-2 py-2 text-center transition ${
                isActive
                  ? 'border-amber-500 bg-amber-950/25 text-amber-300'
                  : isDone
                    ? 'border-emerald-800/70 bg-emerald-950/20 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900/60 text-zinc-500'
              }`}
            >
              <div className="flex items-center justify-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider">
                {isDone ? <Check className="h-3 w-3 shrink-0" aria-hidden="true" /> : <span>{st.step}.</span>}
                <span className="truncate">{st.label}</span>
              </div>
            </div>
          );
        })}
      </nav>

      {notice && (
        <p className="mb-2 rounded border border-red-900/60 bg-red-950/40 px-3 py-1.5 font-mono text-[11px] text-red-300">
          {notice}
        </p>
      )}

      {(session.stage === 'deal' || session.stage === 'vote') && curtainOpen && (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-amber-500/40 bg-zinc-900/90 p-6 text-center">
          <EyeOff className="mb-3 h-10 w-10 text-amber-500" />
          <p className="font-mono text-xs uppercase tracking-widest text-zinc-400">
            {session.stage === 'deal' ? 'TAJNE ROZDANIE' : 'TAJNE GŁOSOWANIE'}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold uppercase text-zinc-100">
            ODDAJ TELEFON → <span className="text-amber-400">{currentPlayer.nick}</span>
          </h2>
          <p className="mt-2 text-xs text-zinc-400">
            {session.stage === 'deal'
              ? isCoopNpc
                ? 'Odczytasz swoją prywatną teczkę tropów (nie pokazuj drugiemu śledczemu!).'
                : 'Odczytasz swoją tajną rolę i zeznanie.'
              : isCoopNpc
                ? 'Wskaż sprawcę spośród podejrzanych NPC.'
                : 'Wskaż gracza, którego podejrzewasz.'}
          </p>
          <button
            type="button"
            onClick={() => setCurtainOpen(false)}
            className="mt-6 min-h-[52px] w-full rounded-lg bg-amber-600 font-display text-lg font-bold uppercase tracking-widest text-zinc-950"
          >
            TO JA — {currentPlayer.nick}
          </button>
        </div>
      )}

      {session.stage === 'deal' && !curtainOpen && (
        <div className="flex flex-1 flex-col gap-4">
          <button
            type="button"
            data-testid="hold-to-reveal-pad"
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerLeave={endHold}
            onPointerCancel={endHold}
            onContextMenu={(e) => e.preventDefault()}
            style={{ WebkitTouchCallout: 'none' }}
            className="flex min-h-[290px] touch-none select-none flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-500/60 bg-zinc-900 p-5 text-center transition-colors hover:border-amber-400"
          >
            {!revealed ? (
              <>
                <div className="relative mb-3 flex h-24 w-24 items-center justify-center">
                  <div
                    aria-hidden="true"
                    className={`biometric-halo pointer-events-none absolute inset-1 rounded-full bg-amber-500/15 ${
                      holding ? 'scale-110 bg-amber-500/25' : ''
                    }`}
                  />
                  <svg viewBox="0 0 88 88" className="relative inset-0 h-24 w-24 -rotate-90" aria-hidden="true">
                    <circle cx="44" cy="44" r="38" fill="none" stroke="#27272a" strokeWidth="4" />
                    <circle
                      cx="44"
                      cy="44"
                      r="38"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="4"
                      strokeDasharray={2 * Math.PI * 38}
                      strokeDashoffset={2 * Math.PI * 38 * (1 - holdProgress)}
                    />
                  </svg>
                  <Fingerprint
                    className={`absolute h-10 w-10 transition-colors ${
                      holding ? 'text-amber-400' : 'text-zinc-500'
                    }`}
                  />
                </div>
                <p className="font-display text-xl font-bold uppercase tracking-wider text-amber-400">
                  {holding
                    ? `ODPIECZĘTOWUJĘ… ${Math.round(holdProgress * 100)}%`
                    : 'PRZYTRZYMAJ, ABY ODKRYĆ'}
                </p>
                <p className="mt-1 font-mono-dossier text-[11px] text-zinc-400">
                  Przytrzymaj ekran lub Spację (~0,7 s), aby ujawnić akta. Puść, by zasłonić.
                </p>
              </>
            ) : (
              <div className="w-full space-y-2 text-left" data-testid="pass-play-secret-dossier">
                <div
                  className={`font-mono-dossier text-[10px] font-bold uppercase tracking-[0.16em] ${
                    currentPlayer.isCulprit ? 'text-red-400' : 'text-amber-400'
                  }`}
                >
                  {currentPlayer.roleTitle}
                </div>
                <p className="text-sm font-semibold leading-relaxed text-zinc-100">
                  {currentPlayer.secret}
                </p>
                <p className="text-xs text-zinc-300">Cel: {currentPlayer.objective}</p>
                {currentPlayer.item && (
                  <p className="font-mono text-[11px] text-amber-300">
                    Przedmiot: {currentPlayer.item}
                  </p>
                )}
                {currentPlayer.forbiddenWord && (
                  <p className="font-mono text-[11px] text-red-400">
                    Zakazane słowo: „{currentPlayer.forbiddenWord}”
                  </p>
                )}
                {currentPlayer.alliance && (
                  <AllianceDossierSection alliance={currentPlayer.alliance} />
                )}
                {currentPlayer.sideRole && (
                  <SideRoleCard
                    role={currentPlayer.sideRole}
                    influence={currentPlayer.influence ?? STARTING_INFLUENCE}
                    stolenCount={currentPlayer.stolenEvidenceCount ?? 0}
                  />
                )}
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={finishPlayerDeal}
            className="mt-auto min-h-[48px] w-full rounded-lg border border-amber-500/60 bg-zinc-900 font-display text-base font-bold uppercase tracking-wider text-amber-400"
          >
            ZAKRYJ I PRZEKAŻ DALEJ
          </button>
        </div>
      )}

      {session.stage === 'play' && (
        <div className="flex flex-1 flex-col gap-3">
          <NightFile key={session.gameId} mode="pass_play" gameId={session.gameId} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <TensionMeter value={session.tension} />
            </div>
            {session.roundSeconds && session.roundSeconds > 0 ? (
              <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5">
                <Clock
                  className={`h-3.5 w-3.5 ${
                    timerLeft <= 20 ? 'text-red-400' : 'text-amber-400'
                  }`}
                />
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    timerLeft <= 20 ? 'text-red-400' : 'text-zinc-100'
                  }`}
                >
                  {formatTimer(timerLeft)}
                </span>
                <button
                  type="button"
                  aria-label={timerPaused ? 'Wznów licznik' : 'Wstrzymaj licznik'}
                  onClick={() => setTimerPaused((p) => !p)}
                  className="ml-1 text-zinc-400 hover:text-amber-400"
                >
                  {timerPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
              </div>
            ) : null}
          </div>

          <div className="rounded-xl border border-amber-700/50 bg-amber-950/15 px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">
                {currentActLabel}
              </p>
              <p className="font-mono text-[10px] tabular-nums text-zinc-500">
                {Math.max(1, session.activeTwistIndex + 1)}/{session.twists.length} AKTÓW
              </p>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1" aria-hidden="true">
              {session.twists.map((beat, index) => (
                <span
                  key={beat.round}
                  className={
                    index <= session.activeTwistIndex
                      ? 'h-1 rounded-full bg-amber-500'
                      : 'h-1 rounded-full bg-zinc-800'
                  }
                />
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber-500">
              {session.settingLabel}
            </p>
            <p className="mt-1 text-sm font-semibold text-zinc-100">{session.spark}</p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">{session.narration}</p>
          </div>

          {npcSuspects.length > 0 && (
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/75 p-3.5">
              <p className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                <UserCheck className="h-3.5 w-3.5 text-amber-400" />
                Podejrzani w aktach ({npcSuspects.length})
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {npcSuspects.map((suspect) => {
                  const noteMark = session.suspectNotes?.[suspect.id];
                  const toggleSuspectNote = (mark: 'suspect' | 'cleared' | 'prime') => {
                    const prev = session.suspectNotes ?? {};
                    const nextVal = prev[suspect.id] === mark ? undefined : mark;
                    const nextNotes = { ...prev };
                    if (nextVal) nextNotes[suspect.id] = nextVal;
                    else delete nextNotes[suspect.id];
                    setSession({ ...session, suspectNotes: nextNotes });
                  };
                  return (
                    <article
                      key={suspect.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/80 p-3"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-display text-sm font-bold uppercase text-zinc-100">
                            {suspect.name}
                          </p>
                          <span className="truncate font-mono text-[9px] uppercase text-amber-400">
                            {suspect.role}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                          <strong className="text-zinc-400">Alibi:</strong> {suspect.alibi}
                        </p>
                      </div>
                      <div className="grid grid-cols-3 gap-1 border-t border-zinc-800/80 pt-2">
                        {(
                          [
                            { id: 'suspect', label: 'Podejrzany', cls: 'border-amber-500/75 bg-amber-950/50 text-amber-200' },
                            { id: 'cleared', label: 'Oczyszczony', cls: 'border-emerald-500/75 bg-emerald-950/45 text-emerald-200' },
                            { id: 'prime', label: 'Cel', cls: 'border-red-500/75 bg-red-950/50 text-red-200' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={noteMark === opt.id}
                            onClick={() => toggleSuspectNote(opt.id)}
                            className={`min-h-[28px] rounded border px-1.5 font-mono text-[9px] uppercase transition ${
                              noteMark === opt.id
                                ? opt.cls
                                : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {visibleEvidence.length > 0 && (
            <section className="rounded-xl border border-emerald-900/60 bg-emerald-950/15 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <BookOpen className="h-3.5 w-3.5" /> Dowody dostępne dla stołu
                </p>
                <span className="font-mono text-[10px] text-zinc-500">
                  {visibleEvidence.length}/{session.publicEvidence?.length ?? visibleEvidence.length}
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {visibleEvidence.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-lg border border-emerald-900/40 bg-zinc-950/70 p-3"
                  >
                    <p className="font-display text-sm font-bold uppercase text-zinc-100">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">{item.description}</p>
                    {item.foundAt && (
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                        Miejsce: {item.foundAt}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTwist && (
            <div className="rounded-xl border border-red-900/70 bg-red-950/30 p-4">
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase text-red-400">
                <ShieldAlert className="h-4 w-4" />
                {activeTwist.stamp} · {activeTwist.headline}
              </div>
              <p className="mt-1.5 text-xs text-zinc-200">{activeTwist.narration}</p>
              {activeTwist.hotSeatQuestion && (
                <p className="mt-2 font-mono text-[11px] text-amber-300">
                  Gorące krzesło: {activeTwist.hotSeatQuestion}
                </p>
              )}
            </div>
          )}

          {(session.eventLog ?? []).length > 0 && (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                Zdarzenia przy stole
              </p>
              <p className="mt-1 text-xs text-zinc-300">
                {session.eventLog?.[session.eventLog.length - 1]}
              </p>
            </div>
          )}

          <EvidenceAuctionCard
            auction={session.auction}
            maxInfluence={session.players[actorIdx % session.players.length]?.influence ?? STARTING_INFLUENCE}
            canClose={Boolean(session.auction && !session.auction.closed)}
            canStartNew={Boolean(!session.auction || session.auction.closed)}
            onBid={placeAuctionBid}
            onClose={closeAuction}
            onStartNew={openNextAuction}
            bidderLabel={`Oferuje: ${session.players[actorIdx % session.players.length]?.nick ?? ''} (${session.players[actorIdx % session.players.length]?.influence ?? STARTING_INFLUENCE} żet.)`}
            bidderPicker={
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Aktywny gracz:
                </span>
                {session.players.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActorIdx(idx)}
                    className={`min-h-[36px] rounded-md border px-2.5 font-mono text-[10px] font-semibold transition ${
                      actorIdx % session.players.length === idx
                        ? 'border-amber-500 bg-amber-950/40 text-amber-300'
                        : 'border-zinc-800 bg-zinc-950/80 text-zinc-400 hover:border-zinc-600'
                    }`}
                  >
                    {p.nick} · {p.influence ?? STARTING_INFLUENCE}
                  </button>
                ))}
              </div>
            }
          />

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/78 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                  Podkradnij trop (1 żeton wpływów)
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {session.players[actorIdx % session.players.length]?.nick} ryzykuje rękę w teczce sąsiada.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Cel podkradnięcia"
                  value={stealTargetIdx % session.players.length}
                  onChange={(e) => setStealTargetIdx(Number(e.target.value))}
                  className="min-h-[44px] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 font-mono text-xs text-zinc-200"
                >
                  {session.players.map((p, idx) => (
                    <option key={p.id} value={idx}>
                      {p.nick}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={attemptStealEvidence}
                  className="min-h-[44px] rounded-lg border border-amber-600/60 bg-amber-950/30 px-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-900/45"
                >
                  Podkradnij
                </button>
              </div>
            </div>
          </div>

          <LiveSabotageChallengeCard
            challenge={session.liveChallenge}
            secondsLeft={challengeSecLeft}
            canTrigger={!session.liveChallenge || session.liveChallenge.status !== 'active'}
            onTrigger={triggerLiveChallenge}
            onDefend={defendLiveChallenge}
            statusNote={
              session.liveChallenge?.status === 'defended'
                ? 'Stół zachował zimną krew. Możesz odpalić kolejny alarm.'
                : 'Sabotaż wszedł w życie — napięcie rośnie!'
            }
          />

          <section className="rounded-xl border border-zinc-800 bg-zinc-900/78 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Karty blefu i podstępu stołu
              </p>
              <span className="font-mono text-[9px] text-zinc-500">
                Aktywny: {session.players[actorIdx % session.players.length]?.nick}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DEFAULT_BLUFF_CARDS.slice(0, 4).map((card) => {
                const used = (session.usedBluffs ?? []).includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={used}
                    onClick={() => handlePlayBluffCard(card)}
                    className={`flex flex-col rounded-lg border p-2 text-left transition ${
                      used
                        ? 'border-zinc-800/40 bg-zinc-950/40 text-zinc-600 line-through'
                        : 'border-zinc-700 bg-zinc-950/90 text-zinc-200 hover:border-amber-500'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono uppercase text-amber-400">
                      <span>{card.tag}</span>
                      <span>{used ? 'Zużyte' : `-${card.tensionCost}%`}</span>
                    </div>
                    <div className="mt-1 font-display text-xs font-bold uppercase text-zinc-100">
                      {card.title}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[10px] text-zinc-400">
                      {card.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="mt-auto flex flex-col gap-2">
            {session.activeEvent && (
              <button
                type="button"
                onClick={() => setEventModalOpen(true)}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-amber-500/70 bg-amber-950/30 font-mono text-xs font-bold uppercase tracking-wider text-amber-300 transition hover:bg-amber-950/55"
              >
                <Sparkles className="h-4 w-4" />
                OTWÓRZ ZDARZENIE: {session.activeEvent.title}
              </button>
            )}
            <button
              type="button"
              onClick={triggerNextTwist}
              disabled={!canAdvanceAct}
              className="min-h-[46px] w-full rounded-lg border border-red-700/70 bg-red-950/50 font-display text-base font-bold uppercase tracking-wider text-red-300 transition hover:bg-red-950/80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {canAdvanceAct
                ? `OTWÓRZ AKT ${session.activeTwistIndex + 2} · UJAWNIJ ŚLAD`
                : 'WSZYSTKIE TRZY AKTA OTWARTE'}
            </button>
            <button
              type="button"
              onClick={enterCourtStage}
              className="min-h-[52px] w-full rounded-lg bg-amber-600 font-display text-lg font-bold uppercase tracking-widest text-zinc-950 transition hover:bg-amber-500"
            >
              PRZEJDŹ DO SĄDU
            </button>
          </div>
        </div>
      )}

      {session.stage === 'court' && (
        <div className="flex flex-1 flex-col gap-3">
          <TensionMeter value={session.tension} />
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/75 p-2.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Kto reaguje:
            </span>
            {session.players.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActorIdx(idx)}
                className={`min-h-[36px] rounded-md border px-2.5 font-mono text-[10px] font-semibold transition ${
                  actorIdx % session.players.length === idx
                    ? 'border-amber-500 bg-amber-950/40 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950/80 text-zinc-400 hover:border-zinc-600'
                }`}
              >
                {p.nick}
              </button>
            ))}
          </div>
          <CourtroomPanel
            speakerNick={session.players[session.court?.speakerIndex ?? 0]?.nick ?? currentPlayer.nick}
            speakerIndex={session.court?.speakerIndex ?? 0}
            totalSpeakers={session.players.length}
            secondsLeft={courtSecLeft}
            reactionCounts={(session.court?.reactions ?? []).reduce<Record<string, number>>((acc, item) => {
              acc[item.label] = (acc[item.label] ?? 0) + 1;
              return acc;
            }, {})}
            recentReactions={session.court?.reactions ?? []}
            canAdvanceSpeaker={(session.court?.speakerIndex ?? 0) < session.players.length - 1}
            canFinishCourt
            onReact={reactInCourt}
            onNextSpeaker={nextCourtSpeaker}
            onFinishCourt={() => {
              audioEngine.playSfx('gavel', settings.sfxEnabled);
              setSession({ ...session, stage: 'vote', currentIndex: 0 });
              setCurtainOpen(true);
            }}
          />
        </div>
      )}

      {session.stage === 'vote' && !curtainOpen && (
        <div className="flex flex-1 flex-col gap-3">
          <p className="font-mono text-xs uppercase tracking-wider text-amber-400">
            {currentPlayer.nick}: {isCoopNpc ? 'który podejrzany NPC jest sprawcą?' : 'kogo oskarżasz?'}
          </p>
          <div className="flex flex-col gap-2">
            {isCoopNpc
              ? npcSuspects.map((suspect) => (
                  <button
                    key={suspect.id}
                    type="button"
                    onClick={() => castVote(suspect.id)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-left transition hover:border-amber-500"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-bold uppercase text-zinc-100">
                        {suspect.name}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-amber-400">
                        {suspect.role}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">{suspect.alibi}</p>
                  </button>
                ))
              : session.players
                  .filter((p) => p.id !== currentPlayer.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => castVote(p.id)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 text-left font-display text-lg font-bold uppercase text-zinc-100 hover:border-amber-500 hover:text-amber-400"
                    >
                      {p.nick}
                    </button>
                  ))}
          </div>
          <button
            type="button"
            onClick={() => castVote('')}
            className="mt-auto min-h-[46px] w-full rounded-lg border border-zinc-700 bg-zinc-900 font-mono text-xs font-bold uppercase tracking-wider text-zinc-300 transition hover:border-amber-500 hover:text-amber-300"
          >
            WSTRZYMUJĘ SIĘ OD GŁOSU
          </button>
        </div>
      )}

      {session.stage === 'finale' && session.finale && (
        <div className="flex flex-1 flex-col gap-3">
          <div className="rounded-xl border border-amber-500/50 bg-zinc-900 p-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
              {session.finale.voteTied
                ? 'REMIS · BRAK WERDYKTU'
                : session.finale.won
                  ? isCoopNpc
                    ? 'SPRAWCA ZDEMASKOWANY'
                    : 'SABOTAŻYSTA WYKRYTY'
                  : isCoopNpc
                    ? 'SPRAWCA UCIEKŁ'
                    : 'SABOTAŻYSTA PRZECHYTRZYŁ EKIPĘ'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold uppercase text-zinc-100">
              {isCoopNpc ? 'SPRAWCA: ' : 'SABOTAŻYSTA: '}
              {session.finale.culpritName}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-zinc-300">
              {session.finale.truthSummary}
            </p>
            {session.finale.contradiction && (
              <p className="mt-2 border-t border-zinc-800 pt-2 text-xs leading-relaxed text-amber-200">
                Kluczowa sprzeczność: {session.finale.contradiction}
              </p>
            )}
            {session.finale.falseLeadReveal && (
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Obalony fałszywy trop: {session.finale.falseLeadReveal}
              </p>
            )}
            {session.finale.timelineBullets.length > 0 && (
              <ol className="mt-2 list-inside list-decimal space-y-1 border-t border-zinc-800 pt-2 text-xs leading-relaxed text-zinc-400">
                {session.finale.timelineBullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            )}
            <p className="mt-2 font-mono text-[11px] text-red-400">
              Konsekwencja wieczoru: {session.finale.penaltySuggestion}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Wyniki głosowania i tajnych sojuszy
            </p>
            {session.finale.awards.map((a) => (
              <div
                key={a.uid}
                className="flex items-center justify-between border-b border-zinc-800/70 py-1.5 text-xs last:border-0"
              >
                <span className="text-zinc-200">
                  {a.nick} · <span className="text-amber-400">{a.titleAward}</span>
                </span>
                <span className="font-mono text-zinc-400">{a.points} pkt</span>
              </div>
            ))}
            {session.players.some((p) => p.alliance) && (
              <div className="mt-3 border-t border-zinc-800 pt-2.5">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-400/90">
                  Ujawnione sojusze przy stole
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {session.players.map((p) => {
                    if (!p.alliance) return null;
                    const bonus = scoreAllianceBonus(p, session.players, {
                      modeVariant: session.modeVariant ?? 'saboteur',
                      culpritId: session.culpritId,
                      culpritCaught: Boolean(session.finale?.won),
                      isTie: Boolean(session.finale?.voteTied),
                    });
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-md border border-zinc-800/80 bg-zinc-950/75 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="text-zinc-300">
                          <strong className="text-zinc-100">{p.nick}</strong> ↔ {p.alliance.partnerNick}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase ${
                            bonus > 0 ? 'text-emerald-400' : 'text-zinc-500'
                          }`}
                        >
                          {bonus > 0 ? `+${bonus} pkt` : p.alliance.codename}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={posterUrl}
              alt="Plakat sprawy"
              className="mx-auto max-h-64 rounded-lg border border-zinc-800"
            />
          )}

          <div className="mt-auto flex flex-col gap-2">
            <button
              type="button"
              onClick={makePoster}
              className="min-h-[46px] w-full rounded-lg border border-amber-500/60 bg-zinc-900 font-mono text-xs font-bold uppercase tracking-wider text-amber-400"
            >
              POBIERZ / POKAŻ PLAKAT PNG
            </button>
            <button
              type="button"
              onClick={() => {
                savePassPlay(null);
                setPosterUrl(null);
                setSession(null);
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-amber-600 font-display text-base font-bold uppercase tracking-wider text-zinc-950"
            >
              <RotateCcw className="h-4 w-4" /> NOWA PARTIA PASS &amp; PLAY
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
