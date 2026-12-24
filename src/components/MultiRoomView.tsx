'use client';

import { NightFile } from './NightFile';

import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { buildLegacyRoomInvite } from '@/src/lib/room-links';
import { Eye, LogOut, ShieldAlert, Trash2, Users } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  activatePlayerAbility,
  appendSealedLeaks,
  clearPrivateVotes,
  deleteRoomCompletely,
  flushPendingActions,
  getAuthIdToken,
  getFirebaseClients,
  getPrivateVotes,
  postActionDoc,
  postPublicEventDoc,
  rematchRoom,
  revealPlayerItem,
  savePrivateVote,
  saveSealedSecrets,
  updatePlayerFields,
  updateRoomFields,
} from '@/src/lib/firebase';
import {
  pauseRoundTimer,
  pickHotSeatTarget,
  recommendedApiUsage,
  resumeRoundTimer,
  tallyMultiVotes,
} from '@/src/lib/rules';
import { tallyCooperativeVotes } from '@/src/lib/scoring';
import { audioEngine } from '@/src/lib/audio';
import { AntiPeekEnvelope } from './AntiPeekEnvelope';
import { StampBadge } from './DossierSvg';
import { FinaleView } from './FinaleView';
import { Teleprompter } from './Teleprompter';
import { TensionMeter } from './TensionMeter';
import { CaseEventPanel } from './CaseEventPanel';
import { generateCaseEvent, getCaseEventRevealIds, resolveCaseEventVotes } from '@/src/lib/case-events';
import { ThemeArtwork } from './ThemeArtwork';
import {
  CourtroomPanel,
  EvidenceAuctionCard,
  LiveSabotageChallengeCard,
} from './TableMechanicsPanels';
import {
  applyAuctionBid,
  COURT_REACTIONS,
  pickLiveChallenge,
  STARTING_INFLUENCE,
  type CourtReactionLabel,
} from '@/src/lib/table-mechanics';
import type { NoirCameraStage } from '@/src/lib/noir-scene-config';
import type {
  ActionDoc,
  DecryptedLeakPayload,
  FinaleResponse,
  IntroResponse,
  PlayerDoc,
  PlayerSecretPayload,
  PrivateVoteDoc,
  PublicEventDoc,
  RoomDoc,
  SecretDoc,
  TwistResponse,
} from '@/src/types/game';

interface MultiRoomViewProps {
  roomCode: string;
  myUid: string;
  onLeave: () => void;
  onSceneStageChange?: (stage: NoirCameraStage) => void;
}

async function readApiJson<T>(response: Response): Promise<T> {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const serverMessage =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : `Serwer zwrócił błąd HTTP ${response.status}.`;
    throw new Error(serverMessage);
  }
  if (!payload || typeof payload !== 'object') {
    throw new Error('Serwer zwrócił nieprawidłową odpowiedź. Spróbuj ponownie.');
  }
  return payload as T;
}

async function getRoomHostHeaders(): Promise<Record<string, string>> {
  const idToken = await getAuthIdToken();
  if (!idToken) {
    throw new Error('Brak aktywnej sesji Firebase. Wyjdź z pokoju i dołącz ponownie.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export function MultiRoomView({
  roomCode,
  myUid,
  onLeave,
  onSceneStageChange,
}: MultiRoomViewProps) {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [events, setEvents] = useState<PublicEventDoc[]>([]);
  const [actions, setActions] = useState<ActionDoc[]>([]);
  const [privateVotes, setPrivateVotes] = useState<Record<string, PrivateVoteDoc>>({});
  const [myVote, setMyVote] = useState<PrivateVoteDoc | null>(null);
  const [mySecret, setMySecret] = useState<PlayerSecretPayload | null>(null);
  const [myLeaks, setMyLeaks] = useState<DecryptedLeakPayload[]>([]);
  const [qrUrl, setQrUrl] = useState('');
  const [inFlight, setInFlight] = useState(false);
  const [reportText, setReportText] = useState('');
  const [localEventChoice, setLocalEventChoice] = useState<{ eventId: string; choiceId: string }>({ eventId: '', choiceId: '' });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [errorMsg, setErrorMsg] = useState('');
  const [challengeClock, setChallengeClock] = useState<{ challengeId: string; secondsLeft: number } | null>(null);
  const roomRef = useRef<RoomDoc | null>(null);
  const processedSignalIdsRef = useState(() => new Set<string>())[0];

  useEffect(() => {
    if (!onSceneStageChange) return;
    if (room?.courtActive) {
      onSceneStageChange('court');
    } else if (room?.phase === 'finale') {
      onSceneStageChange('finale');
    } else {
      onSceneStageChange('multi');
    }
  }, [room?.courtActive, room?.phase, onSceneStageChange]);

  useEffect(() => {
    if (!room || room.hostUid !== myUid || actions.length === 0) return;
    for (const action of actions) {
      const id = action.id;
      if (!id || action.kind !== 'note' || processedSignalIdsRef.has(id)) continue;
      if (action.text.startsWith('LOBO_BID:') && room.auction && !room.auction.closed) {
        const [, evidenceId, rawAmount] = action.text.split(':');
        const amount = Number(rawAmount);
        if (evidenceId === room.auction.evidenceId && Number.isFinite(amount)) {
          const checked = applyAuctionBid({
            auction: room.auction,
            bidderId: action.fromUid,
            bidderNick: action.fromNick,
            bidderInfluence: STARTING_INFLUENCE,
            amount,
          });
          if (checked.ok) {
            processedSignalIdsRef.add(id);
            void updateRoomFields(roomCode, { auction: checked.auction });
          }
        }
      } else if (
        action.text.startsWith('LOBO_DEFEND:')
        && room.activeChallenge
        && room.activeChallenge.status === 'active'
      ) {
        const challengeId = action.text.slice('LOBO_DEFEND:'.length);
        if (challengeId === room.activeChallenge.id) {
          processedSignalIdsRef.add(id);
          void updateRoomFields(roomCode, {
            tension: Math.max(0, (room.tension ?? 20) - 4),
            activeChallenge: { ...room.activeChallenge, status: 'defended', secondsLeft: 0 },
          });
        }
      } else if (action.text.startsWith('LOBO_COURT:') && room.courtActive) {
        const label = action.text.slice('LOBO_COURT:'.length) as CourtReactionLabel;
        if (COURT_REACTIONS.includes(label)) {
          processedSignalIdsRef.add(id);
          const nextCounts = {
            ...(room.courtReactions ?? { Wierzę: 0, 'Ściema!': 0, 'Zarzut!': 0 }),
          };
          nextCounts[label] = (nextCounts[label] ?? 0) + 1;
          void updateRoomFields(roomCode, { courtReactions: nextCounts });
        }
      }
    }
  }, [actions, room, myUid, roomCode, processedSignalIdsRef]);

  const challengeId = room?.activeChallenge?.id;
  const challengeStatus = room?.activeChallenge?.status;
  const challengeInitialSeconds = room?.activeChallenge?.secondsLeft ?? 0;

  useEffect(() => {
    if (!challengeId || challengeStatus !== 'active') return;

    let secondsLeft = Math.max(0, challengeInitialSeconds);
    let failureReported = false;
    const id = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      setChallengeClock({ challengeId, secondsLeft });

      if (secondsLeft === 0 && !failureReported) {
        failureReported = true;
        const latestRoom = roomRef.current;
        const latestChallenge = latestRoom?.activeChallenge;
        if (
          latestRoom?.hostUid === myUid
          && latestChallenge?.id === challengeId
          && latestChallenge.status === 'active'
        ) {
          void updateRoomFields(roomCode, {
            tension: Math.min(100, (latestRoom.tension ?? 20) + 15),
            activeChallenge: { ...latestChallenge, status: 'failed', secondsLeft: 0 },
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [challengeId, challengeStatus, challengeInitialSeconds, myUid, roomCode]);

  const challengeSecLeft = challengeStatus === 'active' && challengeId
    ? challengeClock?.challengeId === challengeId
      ? challengeClock.secondsLeft
      : challengeInitialSeconds
    : 0;

  useEffect(() => {
    const clients = getFirebaseClients();
    if (!clients) return;

    let active = true;
    let secretRevision = 0;
    let actionsUnsubscribe: (() => void) | null = null;
    let actionsHostState: boolean | null = null;
    const onListenerError = () => {
      if (active) {
        setErrorMsg('Utracono połączenie z pokojem. Sprawdź internet i uprawnienia Firebase.');
      }
    };

    const actionsRef = collection(clients.db, 'rooms', roomCode, 'actions');
    const unsubRoom = onSnapshot(
      doc(clients.db, 'rooms', roomCode),
      (snap) => {
        if (!snap.exists()) {
          onLeave();
          return;
        }
        const nextRoom = snap.data() as RoomDoc;
        roomRef.current = nextRoom;
        setRoom(nextRoom);

        const callerIsHost = nextRoom.hostUid === myUid;
        if (actionsHostState !== callerIsHost) {
          actionsUnsubscribe?.();
          actionsHostState = callerIsHost;
          const actionsQuery = callerIsHost
            ? actionsRef
            : query(actionsRef, where('fromUid', '==', myUid));
          actionsUnsubscribe = onSnapshot(
            actionsQuery,
            (actionSnap) => {
              if (active) {
                setActions(
                  actionSnap.docs.map((d) => ({ id: d.id, ...(d.data() as ActionDoc) }))
                );
              }
            },
            onListenerError
          );
        }
      },
      onListenerError
    );

    const unsubPlayers = onSnapshot(
      collection(clients.db, 'rooms', roomCode, 'players'),
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data() as PlayerDoc).sort((a, b) => a.joinedAt - b.joinedAt));
      },
      onListenerError
    );

    const unsubEvents = onSnapshot(
      collection(clients.db, 'rooms', roomCode, 'publicEvents'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as PublicEventDoc) }))
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 12);
        setEvents(list);
      },
      onListenerError
    );

    const unsubSecret = onSnapshot(
      doc(clients.db, 'rooms', roomCode, 'secrets', myUid),
      async (snap) => {
        const revision = ++secretRevision;
        if (!snap.exists()) {
          setMySecret(null);
          setMyLeaks([]);
          return;
        }

        const data = snap.data() as Partial<SecretDoc>;
        let idToken: string | null;
        try {
          idToken = await getAuthIdToken();
        } catch {
          if (active && revision === secretRevision) {
            setErrorMsg('Nie udało się potwierdzić sesji Firebase. Spróbuj ponownie.');
          }
          return;
        }
        if (!active || revision !== secretRevision) return;

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (idToken) headers.Authorization = `Bearer ${idToken}`;

        if (data.sealedRole && data.gameId) {
          try {
            const res = await fetch('/api/gm/unseal', {
              method: 'POST',
              headers,
              body: JSON.stringify({
                kind: 'secret',
                sealed: data.sealedRole,
                roomCode,
                gameId: data.gameId,
                uid: myUid,
              }),
            });
            const json = await readApiJson<{ kind: 'secret'; secret: PlayerSecretPayload }>(res);
            if (active && revision === secretRevision) setMySecret(json.secret);
          } catch {
            if (active && revision === secretRevision) {
              setErrorMsg('Nie udało się otworzyć tajnej roli. Sprawdź konfigurację API i Firebase.');
            }
          }
        }

        if (Array.isArray(data.sealedLeaks) && data.sealedLeaks.length > 0 && data.gameId) {
          const unlocked: DecryptedLeakPayload[] = [];
          for (const entry of data.sealedLeaks) {
            if (!active || revision !== secretRevision) return;
            try {
              const res = await fetch('/api/gm/unseal', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                  kind: 'leak',
                  sealed: entry.blob,
                  roomCode,
                  gameId: data.gameId,
                  uid: myUid,
                  round: entry.round,
                }),
              });
              const json = await readApiJson<{ kind: 'leak'; leak: DecryptedLeakPayload }>(res);
              unlocked.push(json.leak);
            } catch {
              if (active && revision === secretRevision) {
                setErrorMsg('Nie udało się odczytać jednego z prywatnych przecieków.');
              }
            }
          }
          if (active && revision === secretRevision) setMyLeaks(unlocked);
        } else if (active && revision === secretRevision) {
          setMyLeaks([]);
        }
      },
      onListenerError
    );

    return () => {
      active = false;
      secretRevision += 1;
      unsubRoom();
      unsubPlayers();
      unsubEvents();
      actionsUnsubscribe?.();
      actionsUnsubscribe = null;
      unsubSecret();
    };
  }, [roomCode, myUid, onLeave]);

  useEffect(() => {
    const clients = getFirebaseClients();
    if (!clients || !room || (room.phase !== 'vote' && room.phase !== 'runoff')) return;
    const canReadAllVotes = room.hostUid === myUid || room.settings.voteStyle === 'jawne';
    const onVoteError = () => setErrorMsg('Nie udało się zsynchronizować głosów. Sprawdź uprawnienia Firebase.');
    if (canReadAllVotes) {
      return onSnapshot(
        collection(clients.db, 'rooms', roomCode, 'votes'),
        (snap) => {
          const next = Object.fromEntries(
            snap.docs.map((entry) => [entry.id, entry.data() as PrivateVoteDoc])
          );
          setPrivateVotes(next);
          setMyVote(next[myUid] ?? null);
        },
        onVoteError
      );
    }
    return onSnapshot(
      doc(clients.db, 'rooms', roomCode, 'votes', myUid),
      (snap) => {
        const mine = snap.exists() ? (snap.data() as PrivateVoteDoc) : null;
        setMyVote(mine);
        setPrivateVotes(mine ? { [myUid]: mine } : {});
      },
      onVoteError
    );
  }, [room, roomCode, myUid]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const joinUrl = buildLegacyRoomInvite(window.location.origin, roomCode);
    QRCode.toDataURL(joinUrl, {
      margin: 4,
      width: 256,
      color: { dark: '#09090b', light: '#ffffff' },
    })
      .then(setQrUrl)
      .catch(() => undefined);
  }, [roomCode]);

  useEffect(() => {
    if (!room?.roundEndsAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [room?.roundEndsAt]);

  if (!room) {
    return (
      <div className="mx-auto max-w-md space-y-3 border border-[var(--border)] bg-[var(--surface)] p-6 text-center font-mono-dossier text-sm text-[var(--accent)]">
        {errorMsg ? (
          <p role="alert" className="text-red-300">{errorMsg}</p>
        ) : (
          <p>Łączenie z pokojem {roomCode}...</p>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="min-h-[42px] rounded border border-zinc-700 px-3 text-xs text-zinc-300"
        >
          Wróć do menu
        </button>
      </div>
    );
  }

  const me = players.find((p) => p.uid === myUid);
  const isHost = room.hostUid === myUid;
  const activePlayers = players.filter((p) => !p.isSpectator);
  const isDuelMode = room.settings.mode === 'duo_duel' || room.settings.mode === 'duo_blackmail';
  const isCoopCase = room.settings.mode === 'duo_coop' || room.settings.mode === 'party_coop';
  const activeUidSet = new Set(activePlayers.map((player) => player.uid));
  const voteTargetSet = new Set(isCoopCase ? room.suspects.map((suspect) => suspect.id) : activeUidSet);
  const completedVoteCount = activePlayers.filter((player) => {
    const vote = privateVotes[player.uid];
    if (isDuelMode) {
      return room.duelQuestions.length > 0
        && room.duelQuestions.every((question) => {
          const value = vote?.answers?.[question.id];
          return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
        });
    }
    return Boolean(vote?.targetUid && voteTargetSet.has(vote.targetUid)
      && (room.phase !== 'runoff' || room.tieBreakerCandidates.includes(vote.targetUid)));
  }).length;
  const allVotesComplete = activePlayers.length > 0 && completedVoteCount === activePlayers.length;
  const timeLeftSec = room.roundEndsAt ? Math.max(0, Math.round((room.roundEndsAt - nowMs) / 1000)) : null;
  const latestEventVotes = new Map<string, { choiceId: string; createdAt: number }>();
  if (room.activeEvent) {
    const prefix = 'LOBO_EVENT:' + room.activeEvent.id + ':';
    for (const action of actions) {
      if (action.kind !== 'note' || !action.text.startsWith(prefix)) continue;
      const choiceId = action.text.slice(prefix.length);
      if (!room.activeEvent.options.some((option) => option.id === choiceId)) continue;
      const previous = latestEventVotes.get(action.fromUid);
      if (!previous || action.createdAt >= previous.createdAt) latestEventVotes.set(action.fromUid, { choiceId, createdAt: action.createdAt });
    }
  }
  const eventVoteMap: Record<string, string> = Object.fromEntries(Array.from(latestEventVotes.entries()).map(([uid, entry]) => [uid, entry.choiceId]));
  if (room.activeEvent && localEventChoice.eventId === room.activeEvent.id) eventVoteMap[myUid] = localEventChoice.choiceId;
  const eventVoteCounts: Record<string, number> = {};
  room.activeEvent?.options.forEach((option) => { eventVoteCounts[option.id] = 0; });
  Object.values(eventVoteMap).forEach((choiceId) => {
    if (typeof eventVoteCounts[choiceId] === 'number') eventVoteCounts[choiceId] += 1;
  });
  const myEventChoice = room.activeEvent && localEventChoice.eventId === room.activeEvent.id
    ? localEventChoice.choiceId
    : eventVoteMap[myUid] ?? '';

  const startCase = async () => {
    if (!isHost || inFlight) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      const apiUsage = recommendedApiUsage(activePlayers.length, room.settings.apiUsage);
      const settings = { ...room.settings, apiUsage };
      const headers = await getRoomHostHeaders();
      const res = await fetch('/api/gm/intro', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          settings,
          roomCode,
          players: activePlayers.map((p) => ({ uid: p.uid, nick: p.nick, trait: p.trait })),
          pastThemes: [],
        }),
      });
      const intro = await readApiJson<IntroResponse>(res);
      await saveSealedSecrets(roomCode, intro.gameId, intro.sealedSecrets);
      const startedAtMs = new Date().getTime();
      const roundEndsAt = settings.roundMinutes > 0 ? startedAtMs + settings.roundMinutes * 60_000 : null;
      await updateRoomFields(roomCode, {
        gameId: intro.gameId,
        phase: 'round',
        round: 1,
        roundEndsAt,
        pausedRemainingMs: null,
        settings,
        caseId: intro.caseId,
        caseTitle: intro.title,
        spark: intro.spark,
        narration: intro.narration,
        settingLabel: intro.settingLabel,
        solutionBlob: intro.solutionBlob,
        suspects: intro.suspects,
        evidence: intro.evidence,
        duelQuestions: intro.duelQuestions,
        twists: intro.twists,
        activeTwist: null,
        finale: null,
        tieBreakerCandidates: [],
        voteRound: 1,
        tension: settings.intensity * 8,
        fallbackUsed: intro.fallbackUsed,
        activeEvent: generateCaseEvent(intro.gameId, 1, 'multiplayer', {
          caseTitle: intro.title,
          theme: settings.theme,
          settingLabel: intro.settingLabel,
          suspects: intro.suspects,
          evidence: intro.evidence,
        }),
      });
      audioEngine.playSfx('gong', room.settings.sfxEnabled);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Błąd uruchamiania sprawy.');
    } finally {
      setInFlight(false);
    }
  };

  const triggerTwist = async () => {
    if (!isHost || inFlight || room.activeEvent || room.phase === 'vote' || room.phase === 'runoff' || room.round >= room.settings.rounds) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      const freshlyClaimed = await flushPendingActions(roomCode);
      const reportTexts = freshlyClaimed
        .filter((action) => action.kind === 'report' || action.kind === 'sabotage')
        .map((action) => '[' + (action.kind === 'sabotage' ? 'SABOTAŻ' : 'DONOS') + ' · ' + action.fromNick + '] ' + action.text)
        .slice(0, 8);
      const nextRound = room.round + 1;
      const headers = await getRoomHostHeaders();
      const res = await fetch('/api/gm/twist', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type: 'twist',
          gameId: room.gameId,
          roomCode,
          settings: room.settings,
          caseTitle: room.caseTitle,
          round: nextRound,
          solutionBlob: room.solutionBlob,
          reports: reportTexts,
          players: activePlayers.map((p) => ({ uid: p.uid, nick: p.nick, trait: p.trait, isSpectator: p.isSpectator })),
          existingTwist: room.twists[nextRound - 1],
        }),
      });
      const tw = await readApiJson<TwistResponse>(res);
      if (tw.sealedLeaks && tw.sealedLeaks.length > 0) {
        await appendSealedLeaks(roomCode, tw.sealedLeaks);
      }
      const target = room.settings.mechanics.hotSeat
        ? pickHotSeatTarget(activePlayers, nextRound)
        : null;
      await updateRoomFields(roomCode, {
        phase: 'twist',
        round: nextRound,
        activeTwist: tw,
        activeEvent: generateCaseEvent(room.gameId, nextRound, 'multiplayer', {
          caseTitle: room.caseTitle,
          theme: room.settings.theme,
          settingLabel: room.settingLabel,
          suspects: room.suspects,
          evidence: room.evidence,
        }),
        hotSeatTargetUid: target?.uid ?? null,
        hotSeatQuestion: tw.hotSeatQuestion,
        tension: Math.min(100, (room.tension ?? 20) + (tw.tensionDelta ?? 15)),
        pausedRemainingMs: null,
        roundEndsAt: room.settings.roundMinutes > 0 ? nowMs + room.settings.roundMinutes * 60_000 : null,
      });
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: me?.nick || 'Host',
        kind: 'twist',
        text: `Zwrot akcji: ${tw.headline}`,
      });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się wygenerować zwrotu akcji.');
    } finally {
      setInFlight(false);
    }
  };

  const resolveVotesAndFinale = async () => {
    if (!isHost || inFlight || room.activeEvent) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      const latestVotes = await getPrivateVotes(roomCode);
      setPrivateVotes(latestVotes);
      setMyVote(latestVotes[myUid] ?? null);
      const votesMap: Record<string, string> = {};
      const duelAnswers: Record<string, Record<string, number>> = {};
      for (const player of activePlayers) {
        const vote = latestVotes[player.uid];
        if (vote?.targetUid) votesMap[player.uid] = vote.targetUid;
        if (vote?.answers && Object.keys(vote.answers).length > 0) duelAnswers[player.uid] = vote.answers;
      }
      const missingVotes = activePlayers.filter((player) => {
        const vote = latestVotes[player.uid];
        if (isDuelMode) {
          return !room.duelQuestions.length
            || room.duelQuestions.some((question) => {
              const value = vote?.answers?.[question.id];
              return typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3;
            });
        }
        const target = vote?.targetUid;
        return !target || !voteTargetSet.has(target)
          || (room.phase === 'runoff' && !room.tieBreakerCandidates.includes(target));
      });
      if (missingVotes.length > 0) {
        throw new Error('Brakuje głosów lub odpowiedzi od ' + missingVotes.length + ' graczy. Finał jest zablokowany do czasu kompletu.');
      }
      const tallyCheck = isCoopCase
        ? tallyCooperativeVotes(activePlayers, votesMap, '', room.suspects.map((suspect) => suspect.id))
        : tallyMultiVotes(activePlayers, votesMap, '');
      if (!isDuelMode && tallyCheck.isTie && room.phase === 'vote') {
        await clearPrivateVotes(roomCode);
        setPrivateVotes({});
        setMyVote(null);
        await updateRoomFields(roomCode, {
          phase: 'runoff',
          voteRound: 2,
          tieBreakerCandidates: tallyCheck.topVotedUids,
        });
        await postPublicEventDoc(roomCode, {
          actorUid: myUid,
          actorNick: 'System',
          kind: 'vote',
          text: 'Remis! Dogrywka wyłącznie między liderami głosowania.',
        });
        return;
      }

      const claimedActions = await flushPendingActions(roomCode);
      const headers = await getRoomHostHeaders();
      const res = await fetch('/api/gm/finale', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          gameId: room.gameId,
          roomCode,
          settings: room.settings,
          caseTitle: room.caseTitle,
          solutionBlob: room.solutionBlob,
          verdict: {
            culpritId: '',
            motive: '',
            method: '',
            cluesUsed: 0,
            elapsedSeconds: 0,
            nerves: 0,
            suspicion: 0,
            actionScore: 0,
            interrogationChoices: [],
            interrogationHits: 0,
            maxStreak: 0,
            confrontBonus: 0,
            hardcoreFailed: false,
            duelAnswers,
          },
          reports: Array.from(new Map(
            [...actions, ...claimedActions]
              .filter((action) => action.kind === 'report' || action.kind === 'sabotage')
              .map((action) => [action.id || (action.fromUid + ':' + action.createdAt), action])
          ).values())
            .map((action) => '[' + (action.kind === 'sabotage' ? 'SABOTAŻ' : 'DONOS') + ' · ' + action.fromNick + '] ' + action.text)
            .slice(-16),
          players: activePlayers.map((p) => ({ uid: p.uid, nick: p.nick, trait: p.trait, isSpectator: p.isSpectator })),
          votes: votesMap,
          suspectIds: isCoopCase ? room.suspects.map((suspect) => suspect.id) : [],
          actionNotes: events.map((e) => e.text).slice(0, 10),
        }),
      });
      const finale = await readApiJson<FinaleResponse>(res);
      await updateRoomFields(roomCode, { phase: 'finale', finale, roundEndsAt: null, pausedRemainingMs: null });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zamknąć sprawy.');
    } finally {
      setInFlight(false);
    }
  };

  const openVoting = async () => {
    if (!isHost || inFlight || room.activeEvent) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      await clearPrivateVotes(roomCode);
      // Remove legacy vote fields from rooms created by older app versions.
      await Promise.all(activePlayers.map((player) =>
        updatePlayerFields(roomCode, player.uid, {
          voteTarget: '',
          voteAnswers: {},
          hasVoted: false,
        })
      ));
      await updateRoomFields(roomCode, {
        phase: 'vote',
        voteRound: 1,
        tieBreakerCandidates: [],
      });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się rozpocząć głosowania.');
    } finally {
      setInFlight(false);
    }
  };

  const resetForNewGame = async () => {
    if (!isHost || inFlight) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      await rematchRoom(roomCode);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się przygotować nowej partii.');
    } finally {
      setInFlight(false);
    }
  };

  const togglePauseTimer = async () => {
    if (!isHost) return;
    setErrorMsg('');
    try {
      if (room.pausedRemainingMs !== null) {
        await updateRoomFields(roomCode, {
          roundEndsAt: resumeRoundTimer(room.pausedRemainingMs),
          pausedRemainingMs: null,
        });
      } else if (room.roundEndsAt !== null) {
        await updateRoomFields(roomCode, {
          pausedRemainingMs: pauseRoundTimer(room.roundEndsAt),
          roundEndsAt: null,
        });
      }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zmienić stanu zegara.');
    }
  };

  const chooseActiveEvent = async (choiceId: string) => {
    const event = room.activeEvent;
    if (!event || !event.options.some((option) => option.id === choiceId) || me?.isSpectator) return;
    setErrorMsg('');
    try {
      await postActionDoc(roomCode, {
        fromUid: myUid,
        fromNick: me?.nick || 'Gracz',
        kind: 'note',
        text: 'LOBO_EVENT:' + event.id + ':' + choiceId,
        round: room.round,
      });
      setLocalEventChoice({ eventId: event.id, choiceId });
      audioEngine.playSfx('click', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zapisać głosu w zdarzeniu.');
    }
  };

  const resolveActiveEvent = async () => {
    if (!isHost || inFlight || !room.activeEvent) return;
    setInFlight(true);
    setErrorMsg('');
    try {
      const event = room.activeEvent;
      const result = resolveCaseEventVotes(event, eventVoteMap);
      const effects = result.option.effects;
      const newlyRevealedIds = getCaseEventRevealIds(room.evidence, result.option, event.round);
      const revealIds = new Set(newlyRevealedIds);
      const revealedTitles = room.evidence.filter((item) => revealIds.has(item.id)).map((item) => item.title);
      const evidence = room.evidence.map((item) => revealIds.has(item.id) ? { ...item, isRevealed: true } : item);
      const tension = Math.max(0, Math.min(100, (room.tension ?? 0) + effects.tensionDelta));
      const roundEndsAt = room.roundEndsAt === null
        ? null
        : Math.max(Date.now() + 5000, room.roundEndsAt + effects.timeDeltaSeconds * 1000);
      await updateRoomFields(roomCode, { activeEvent: null, tension, evidence, roundEndsAt });
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: 'System',
        kind: 'system',
        text: ('Zdarzenie: ' + event.title + '. Wybrano: ' + result.option.label + '. ' + result.option.consequence
          + (revealedTitles.length ? ' Odtajniono: ' + revealedTitles.join(', ') + '.' : '')).slice(0, 240),
      });
      setLocalEventChoice({ eventId: '', choiceId: '' });
      audioEngine.playSfx('stampSlam', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się rozstrzygnąć zdarzenia.');
    } finally {
      setInFlight(false);
    }
  };

  const sendReport = async (kind: 'report' | 'sabotage') => {
    if (!reportText.trim()) return;
    setErrorMsg('');
    try {
      await postActionDoc(roomCode, {
        fromUid: myUid,
        fromNick: me?.nick || 'Gracz',
        kind,
        text: reportText.trim().slice(0, 200),
        round: room.round,
      });
      setReportText('');
      audioEngine.playSfx('radio', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się wysłać zgłoszenia.');
    }
  };

  // Derive synced auction / court / sabotage signals from active players' actions (host reconciles)
  const myBidCount = actions.filter(
    (a) => a.fromUid === myUid && a.kind === 'note' && a.text.startsWith('LOBO_BID:')
  ).length;
  const myInfluenceLeft = Math.max(0, STARTING_INFLUENCE - (room.auction?.leaderId === myUid && room.auction.closed ? room.auction.currentBid : myBidCount > 0 ? 0 : 0));

  const courtReactionCounts: Record<string, number> = {};
  for (const label of COURT_REACTIONS) {
    courtReactionCounts[label] = room.courtReactions?.[label] ?? 0;
  }
  const recentCourtEvents = events
    .filter((ev) => ev.text.startsWith('SĄD · '))
    .slice(0, 6)
    .map((ev) => {
      const matched = COURT_REACTIONS.find((r) => ev.text.includes(r));
      return matched ? { nick: ev.actorNick, label: matched } : null;
    })
    .filter((item): item is { nick: string; label: CourtReactionLabel } => Boolean(item));

  const openMultiAuction = async () => {
    if (!isHost || inFlight) return;
    const candidate = room.evidence.find((e) => !e.isRevealed) ?? room.evidence[0];
    if (!candidate) return;
    setErrorMsg('');
    try {
      await updateRoomFields(roomCode, {
        auction: {
          evidenceId: candidate.id,
          evidenceTitle: candidate.title,
          evidenceDescription: candidate.description,
          currentBid: 0,
          leaderId: null,
          leaderNick: null,
          closed: false,
        },
      });
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: me?.nick || 'Host',
        kind: 'system',
        text: `Otwarto licytację dowodu: ${candidate.title}`,
      });
      audioEngine.playSfx('lampClick', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się otworzyć licytacji.');
    }
  };

  const placeMultiBid = async (amount: number) => {
    if (!room.auction || room.auction.closed || me?.isSpectator) return;
    const checked = applyAuctionBid({
      auction: room.auction,
      bidderId: myUid,
      bidderNick: me?.nick || 'Gracz',
      bidderInfluence: STARTING_INFLUENCE,
      amount,
    });
    if (!checked.ok) {
      setErrorMsg(checked.error);
      return;
    }
    setErrorMsg('');
    try {
      if (isHost) {
        await updateRoomFields(roomCode, { auction: checked.auction });
      } else {
        await postActionDoc(roomCode, {
          fromUid: myUid,
          fromNick: me?.nick || 'Gracz',
          kind: 'note',
          text: `LOBO_BID:${room.auction.evidenceId}:${amount}`,
          round: room.round,
        });
      }
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: me?.nick || 'Gracz',
        kind: 'system',
        text: `Oferta na licytacji: ${amount} żet. za „${room.auction.evidenceTitle}”.`,
      });
      audioEngine.playSfx('coinClink', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się wysłać oferty.');
    }
  };

  const closeMultiAuction = async () => {
    if (!isHost || !room.auction || room.auction.closed) return;
    setErrorMsg('');
    try {
      const winner = room.auction.leaderNick;
      const evidence = winner
        ? room.evidence.map((e) => (e.id === room.auction?.evidenceId ? { ...e, isRevealed: true } : e))
        : room.evidence;
      await updateRoomFields(roomCode, {
        evidence,
        auction: { ...room.auction, closed: true },
      });
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: 'Sędzia',
        kind: 'system',
        text: winner
          ? `Licytacja zamknięta! Wygrywa ${winner} (${room.auction.currentBid} żet.).`
          : 'Licytacja zamknięta bez ofert.',
      });
      audioEngine.playSfx('gavel', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zamknąć licytacji.');
    }
  };

  const triggerMultiChallenge = async () => {
    if (!isHost || inFlight) return;
    const challenge = pickLiveChallenge(Math.floor(Date.now() / 1000), room.round);
    setErrorMsg('');
    try {
      await updateRoomFields(roomCode, { activeChallenge: challenge });
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: 'ALARM',
        kind: 'sabotage',
        text: `Sabotaż na żywo: ${challenge.title}! Macie ${challenge.secondsLeft} s.`,
      });
      audioEngine.playSfx('twistDrop', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się uruchomić wyzwania.');
    }
  };

  const defendMultiChallenge = async () => {
    if (!room.activeChallenge || room.activeChallenge.status !== 'active' || me?.isSpectator) return;
    setErrorMsg('');
    try {
      if (isHost) {
        await updateRoomFields(roomCode, {
          tension: Math.max(0, (room.tension ?? 20) - 4),
          activeChallenge: { ...room.activeChallenge, status: 'defended', secondsLeft: 0 },
        });
      } else {
        await postActionDoc(roomCode, {
          fromUid: myUid,
          fromNick: me?.nick || 'Gracz',
          kind: 'note',
          text: `LOBO_DEFEND:${room.activeChallenge.id}`,
          round: room.round,
        });
      }
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: me?.nick || 'Gracz',
        kind: 'system',
        text: `Odparto sabotaż „${room.activeChallenge.title}” na czas!`,
      });
      audioEngine.playSfx('click', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się wysłać obrony.');
    }
  };

  const toggleMultiCourt = async (active: boolean) => {
    if (!isHost || inFlight) return;
    setErrorMsg('');
    try {
      const firstNick = activePlayers[0]?.nick ?? 'Ekipa';
      await updateRoomFields(roomCode, {
        courtActive: active,
        courtSpeakerNick: active ? firstNick : '',
        courtReactions: active ? { Wierzę: 0, 'Ściema!': 0, 'Zarzut!': 0 } : room.courtReactions,
      });
      if (active) {
        await postPublicEventDoc(roomCode, {
          actorUid: myUid,
          actorNick: 'SĄD',
          kind: 'system',
          text: `Otwarto fazę Sądu i mów końcowych. Głos ma: ${firstNick}.`,
        });
        audioEngine.playSfx('gavel', room.settings.sfxEnabled);
      }
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się przełączyć fazy Sądu.');
    }
  };

  const advanceMultiSpeaker = async () => {
    if (!isHost || !activePlayers.length) return;
    const curIdx = activePlayers.findIndex((p) => p.nick === room.courtSpeakerNick);
    const nextNick = activePlayers[(curIdx + 1) % activePlayers.length]?.nick ?? activePlayers[0].nick;
    try {
      await updateRoomFields(roomCode, { courtSpeakerNick: nextNick });
      audioEngine.playSfx('gavel', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zmienić mówcy.');
    }
  };

  const reactMultiCourt = async (label: CourtReactionLabel) => {
    if (!room.courtActive || me?.isSpectator) return;
    setErrorMsg('');
    try {
      if (isHost) {
        const nextCounts = {
          ...(room.courtReactions ?? { Wierzę: 0, 'Ściema!': 0, 'Zarzut!': 0 }),
        };
        nextCounts[label] = (nextCounts[label] ?? 0) + 1;
        await updateRoomFields(roomCode, { courtReactions: nextCounts });
      } else {
        await postActionDoc(roomCode, {
          fromUid: myUid,
          fromNick: me?.nick || 'Gracz',
          kind: 'note',
          text: `LOBO_COURT:${label}`,
          round: room.round,
        });
      }
      await postPublicEventDoc(roomCode, {
        actorUid: myUid,
        actorNick: me?.nick || 'Gracz',
        kind: 'system',
        text: `SĄD · ${label}`,
      });
      audioEngine.playSfx(label === 'Ściema!' ? 'stampSlam' : 'click', room.settings.sfxEnabled);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zapisać reakcji.');
    }
  };

  if (room.phase === 'finale' && room.finale) {
    return (
      <FinaleView
        finale={room.finale}
        theme={room.settings.theme}
        subtitlesOnly={room.settings.subtitlesOnly}
        narrator={room.settings.narrator}
        sfxEnabled={room.settings.sfxEnabled}
        fallbackBadge={room.fallbackUsed}
        onNewCase={() => void resetForNewGame()}
        onBackHome={onLeave}
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--border-strong)] bg-[var(--surface)]/86 p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-dossier text-xs text-[var(--accent)]">POKÓJ: {room.code}</span>
            {me?.isSpectator && <StampBadge label="WIDZ" tone="muted" />}
            {room.fallbackUsed && <StampBadge label="TRYB AWARYJNY" tone="muted" />}
          </div>
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">
            {room.caseTitle || 'Poczekalnia śledcza'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {timeLeftSec !== null && (
            <span className="border border-[var(--accent)] bg-[#0c0c10] px-3 py-2 font-mono-dossier text-sm font-bold tabular-nums text-[var(--accent)]">
              {Math.floor(timeLeftSec / 60)}:{String(timeLeftSec % 60).padStart(2, '0')}
            </span>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 text-xs text-[var(--ink)]"
          >
            <LogOut className="h-4 w-4" />
            Wyjdź
          </button>
          {isHost && (
            <button
              type="button"
              onClick={async () => {
                setErrorMsg('');
                try {
                  await deleteRoomCompletely(roomCode);
                  onLeave();
                } catch (error) {
                  setErrorMsg(error instanceof Error ? error.message : 'Nie udało się usunąć pokoju.');
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#dc2626] bg-[#1a0d0d] px-3 text-xs font-semibold text-[#fca5a5]"
            >
              <Trash2 className="h-4 w-4" />
              Zamknij i usuń pokój
            </button>
          )}
        </div>
      </div>

      {errorMsg && <p className="border border-[#dc2626] bg-[#1c0c0c] p-3 text-xs text-[#fca5a5]">{errorMsg}</p>}

      {room.phase === 'lobby' ? (
        <div className="grid gap-5 md:grid-cols-12">
          <div className="space-y-4 border border-[var(--border)] bg-[var(--surface)] p-5 md:col-span-5 text-center">
            {qrUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl} alt={`Kod QR pokoju ${room.code}`} className="mx-auto h-48 w-48 border border-[var(--border-strong)]" />
            )}
            <div className="font-mono-dossier text-3xl font-bold tracking-[0.25em] text-[var(--accent)]">
              {room.code}
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Zeskanuj kod QR albo wpisz 5 znaków na telefonach graczy.
            </p>
          </div>

          <div className="space-y-4 border border-[var(--border)] bg-[var(--surface)] p-5 md:col-span-7">
            <div className="flex items-center gap-2 font-mono-dossier text-xs text-[var(--accent)]">
              <Users className="h-4 w-4" />
              EKIPA ({players.length}/12)
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {players.map((p) => (
                <div key={p.uid} className="flex items-center gap-3 border border-[var(--border)] bg-[#0c0c10] p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.avatar} alt={p.nick} className="h-11 w-11 border border-[var(--border-strong)] object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[var(--ink)]">
                      {p.nick} {p.isHost ? '(Host)' : ''}
                    </div>
                    <div className="truncate text-xs text-[var(--ink-muted)]">{p.trait || 'Bez cechy'}</div>
                  </div>
                </div>
              ))}
            </div>
            {isHost && (
              <button
                type="button"
                disabled={inFlight || activePlayers.length < 1}
                onClick={() => void startCase()}
                className="min-h-[52px] w-full bg-[var(--accent)] text-sm font-bold tracking-wider uppercase text-[var(--accent-ink)] disabled:opacity-50"
              >
                {inFlight ? 'DRUKOWANIE AKT SPRAWY...' : 'Rozpocznij sprawę'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-lg border border-zinc-800">
            <ThemeArtwork slug={room.settings.theme} className="h-28 w-full" />
          </div>
          {room.gameId && <NightFile key={room.gameId} mode={room.settings.mode} gameId={room.gameId} />}
          <TensionMeter value={room.tension ?? room.settings.intensity * 8} />
          <Teleprompter
            headline={room.activeTwist?.headline || `Runda ${room.round}/${room.settings.rounds}`}
            text={room.activeTwist?.narration || room.narration}
            subtitlesOnly={room.settings.subtitlesOnly}
            sfxEnabled={room.settings.sfxEnabled}
            allowFullscreen={isHost}
            onReplay={() =>
              audioEngine.speak(room.activeTwist?.narration || room.narration, room.settings.subtitlesOnly, undefined, room.settings.speechRate, room.settings.narrator)
            }
          />

          <CaseEventPanel
            mode="multiplayer"
            hasTimer={Boolean(room.roundEndsAt)}
            event={room.activeEvent}
            selectedChoiceId={myEventChoice}
            choiceCounts={isHost ? eventVoteCounts : undefined}
            statusText={isHost
              ? 'Głosy zapisane: ' + Object.keys(eventVoteMap).length + '/' + activePlayers.length + '. Remis lub brak głosów oznacza wariant ostrożny.'
              : me?.isSpectator
                ? 'Widzisz zdarzenie, ale nie bierzesz udziału w głosowaniu.'
                : myEventChoice
                  ? 'Twój wybór zapisano. Możesz go zmienić przed rozstrzygnięciem.'
                  : 'Wybierz wariant. Gospodarz zamknie głosowanie po zebraniu decyzji.'}
            onChoose={me?.isSpectator ? undefined : (choiceId) => void chooseActiveEvent(choiceId)}
            disabled={inFlight}
            onResolve={isHost ? () => void resolveActiveEvent() : undefined}
            resolving={inFlight}
          />

          {room.phase === 'twist' && room.hotSeatQuestion && room.hotSeatTargetUid && (
            <div className="border border-[var(--accent)] bg-[var(--surface)] p-4">
              <div className="font-mono-dossier text-[10px] uppercase tracking-wider text-[var(--accent)]">Gorące krzesło</div>
              <div className="mt-1 font-display text-lg font-bold text-[var(--ink)]">
                {activePlayers.find((player) => player.uid === room.hotSeatTargetUid)?.nick || 'Wybrany gracz'}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">{room.hotSeatQuestion}</p>
            </div>
          )}

          {!me?.isSpectator && mySecret && (
            <AntiPeekEnvelope title="Twoje tajne akta" holdMode>
              <div className="space-y-2 text-sm">
                <div className="font-mono-dossier text-xs text-[var(--accent)]">{mySecret.roleTitle}</div>
                <p className="text-[var(--ink)]">{mySecret.secret}</p>
                <p className="text-xs text-[var(--ink-muted)]">Cel: {mySecret.objective}</p>
                {mySecret.item && <p className="text-xs text-[var(--accent)]">Przedmiot: {mySecret.item}</p>}
                {mySecret.ability && <p className="text-xs text-[var(--ink-muted)]">Zdolność: {mySecret.ability}</p>}
                {mySecret.forbiddenWord && (
                  <p className="text-xs text-[#fca5a5]">Zakazane słowo: „{mySecret.forbiddenWord}”</p>
                )}
                {myLeaks.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-[var(--border)] pt-2">
                    <div className="font-mono-dossier text-[11px] text-[var(--accent)]">Prywatne przecieki</div>
                    {myLeaks.map((lk) => (
                      <p key={lk.id} className="text-xs text-[var(--ink)]">
                        Runda {lk.round}: {lk.text}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </AntiPeekEnvelope>
          )}

          {me?.isSpectator && (
            <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] p-4 text-sm text-[var(--ink-muted)]">
              <Eye className="mr-2 inline h-4 w-4 text-[var(--accent)]" />
              Dołączyłeś jako widz — widzisz jawny stół. Zagrasz od kolejnej partii po kliknięciu „Nowa gra z ekipą”.
            </div>
          )}

          {!me?.isSpectator && (
            <div className="grid gap-3 border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="font-mono-dossier text-xs text-[var(--accent)]">
                  {room.settings.mechanics.silentReport ? 'Cichy donos / notatka' : 'Opis sabotażu'}
                </label>
                <div className="flex gap-2">
                  <input
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    placeholder="Kto miesza w alibi?"
                    className="min-h-[48px] flex-1 border border-[var(--border-strong)] bg-[#0c0c10] px-3 text-sm text-[var(--ink)]"
                  />
                  {room.settings.mechanics.silentReport && (
                    <button
                      type="button"
                      onClick={() => void sendReport('report')}
                      className="min-h-[48px] bg-[var(--accent)] px-4 text-xs font-bold text-[var(--accent-ink)]"
                    >
                      Wyślij
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                {room.settings.mechanics.specialAbility && mySecret?.ability && !me?.abilityUsed && (
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      try {
                        await activatePlayerAbility(roomCode, myUid, me?.nick || 'Gracz', mySecret.ability);
                      } catch (error) {
                        setErrorMsg(error instanceof Error ? error.message : 'Nie udało się aktywować zdolności.');
                      }
                    }}
                    className="min-h-[48px] border border-[var(--accent)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--accent)]"
                  >
                    Aktywuj zdolność
                  </button>
                )}
                {room.settings.mechanics.evidenceAndItems && mySecret?.item && !me?.itemUsed && (
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      try {
                        await revealPlayerItem(roomCode, myUid, me?.nick || 'Gracz', mySecret.item);
                      } catch (error) {
                        setErrorMsg(error instanceof Error ? error.message : 'Nie udało się ujawnić przedmiotu.');
                      }
                    }}
                    className="min-h-[48px] border border-[var(--accent)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--accent)]"
                  >
                    Pokaż przedmiot
                  </button>
                )}
                {room.settings.mechanics.silentSabotage && (
                  <button
                    type="button"
                    onClick={() => void sendReport('sabotage')}
                    className="min-h-[48px] border border-[#dc2626] bg-[#1a0d0d] px-3 text-xs font-semibold text-[#fca5a5]"
                  >
                    Cichy sabotaż
                  </button>
                )}
              </div>
            </div>
          )}

          {room.phase !== 'vote' && room.phase !== 'runoff' && (
            <div className="space-y-3">
              <EvidenceAuctionCard
                auction={room.auction}
                maxInfluence={myInfluenceLeft}
                canClose={Boolean(isHost && room.auction && !room.auction.closed)}
                canStartNew={Boolean(isHost && (!room.auction || room.auction.closed))}
                onBid={!me?.isSpectator ? (amount) => void placeMultiBid(amount) : undefined}
                onClose={() => void closeMultiAuction()}
                onStartNew={() => void openMultiAuction()}
                bidderLabel={`Twoje żetony wpływów: ${myInfluenceLeft}`}
              />

              <LiveSabotageChallengeCard
                challenge={room.activeChallenge}
                secondsLeft={challengeSecLeft}
                canTrigger={Boolean(isHost && (!room.activeChallenge || room.activeChallenge.status !== 'active'))}
                onTrigger={() => void triggerMultiChallenge()}
                onDefend={!me?.isSpectator ? () => void defendMultiChallenge() : undefined}
                statusNote={
                  room.activeChallenge?.status === 'defended'
                    ? 'Ekipa zareagowała błyskawicznie.'
                    : 'Sabotaż doszedł do skutku — napięcie w pokoju rośnie.'
                }
              />

              {room.courtActive && (
                <CourtroomPanel
                  speakerNick={room.courtSpeakerNick || activePlayers[0]?.nick || 'Ekipa'}
                  reactionCounts={courtReactionCounts}
                  recentReactions={recentCourtEvents}
                  canAdvanceSpeaker={isHost && activePlayers.length > 1}
                  canFinishCourt={isHost}
                  disabled={inFlight || Boolean(me?.isSpectator)}
                  onReact={(label) => void reactMultiCourt(label)}
                  onNextSpeaker={() => void advanceMultiSpeaker()}
                  onFinishCourt={() => {
                    void toggleMultiCourt(false).then(() => openVoting());
                  }}
                />
              )}
            </div>
          )}

          {(room.phase === 'vote' || room.phase === 'runoff') && !me?.isSpectator && (
            <div className="border border-[var(--accent)] bg-[var(--surface)] p-4 space-y-3">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                {isCoopCase ? 'Werdykt zespołu' : 'Głosowanie'} ({room.phase === 'runoff' ? 'Dogrywka' : room.settings.voteStyle === 'tajne' ? 'Tajne' : 'Jawne'})
              </h2>
              {isDuelMode ? (
                <div className="space-y-4">
                  {room.duelQuestions.map((question, questionIndex) => (
                    <div key={question.id} className="space-y-2 border-t border-[var(--border)] pt-3 first:border-t-0 first:pt-0">
                      <p className="text-sm font-semibold text-[var(--ink)]">{questionIndex + 1}. {question.question}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {question.options.map((option, optionIndex) => (
                          <button
                            key={optionIndex}
                            type="button"
                            onClick={() => {
                              const answers = { ...(myVote?.answers ?? {}), [question.id]: optionIndex };
                              setMyVote({ targetUid: '', answers, updatedAt: Date.now() });
                              setErrorMsg('');
                              void savePrivateVote(roomCode, myUid, { targetUid: '', answers }).catch((error: unknown) =>
                                setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zapisać odpowiedzi.')
                              );
                            }}
                            className={`min-h-[46px] border px-3 py-2 text-left text-xs font-semibold ${
                              myVote?.answers?.[question.id] === optionIndex
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'border-[var(--border-strong)] bg-[#0c0c10] text-[var(--ink)]'
                            }`}
                          >
                            {String.fromCharCode(65 + optionIndex)}. {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {room.duelQuestions.length === 0 && <p className="text-sm text-red-300">Brak pytań do pojedynku. Gospodarz powinien ponownie wygenerować sprawę.</p>}
                </div>
              ) : isCoopCase ? (
                <div className="space-y-2">
                  <p className="text-xs text-[var(--ink-muted)]">Wskażcie osobę z akt, która faktycznie stoi za sprawą. Głos jest tajny.</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {room.suspects
                      .filter((suspect) => room.tieBreakerCandidates.length === 0 || room.tieBreakerCandidates.includes(suspect.id))
                      .map((suspect) => (
                        <button
                          key={suspect.id}
                          type="button"
                          onClick={() => {
                            const answers = myVote?.answers ?? {};
                            setMyVote({ targetUid: suspect.id, answers, updatedAt: Date.now() });
                            setErrorMsg('');
                            void savePrivateVote(roomCode, myUid, { targetUid: suspect.id, answers }).catch((error: unknown) =>
                              setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zapisać werdyktu.')
                            );
                          }}
                          className={`flex min-h-[58px] flex-col items-start justify-center border px-3 py-2 text-left ${
                            myVote?.targetUid === suspect.id
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'border-[var(--border-strong)] bg-[#0c0c10] text-[var(--ink)]'
                          }`}
                        >
                          <span className="text-sm font-bold">{suspect.name}</span>
                          <span className="mt-0.5 font-mono-dossier text-[9px] uppercase opacity-75">{suspect.role}</span>
                        </button>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  {activePlayers
                    .filter((player) => room.tieBreakerCandidates.length === 0 || room.tieBreakerCandidates.includes(player.uid))
                    .map((player) => (
                      <button
                        key={player.uid}
                        type="button"
                        onClick={() => {
                          const answers = myVote?.answers ?? {};
                          setMyVote({ targetUid: player.uid, answers, updatedAt: Date.now() });
                          setErrorMsg('');
                          void savePrivateVote(roomCode, myUid, { targetUid: player.uid, answers }).catch((error: unknown) =>
                            setErrorMsg(error instanceof Error ? error.message : 'Nie udało się zapisać głosu.')
                          );
                        }}
                        className={`min-h-[48px] border px-3 text-sm font-semibold ${
                          myVote?.targetUid === player.uid
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-strong)] bg-[#0c0c10] text-[var(--ink)]'
                        }`}
                      >
                        {player.nick}
                      </button>
                    ))}
                </div>
              )}
              <p className="text-xs text-[var(--ink-muted)]">
                {isHost
                  ? `Komplet oddanych głosów: ${completedVoteCount}/${activePlayers.length}`
                  : myVote
                    ? (isCoopCase ? 'Twój werdykt został zapisany.' : 'Twój głos został zapisany.')
                    : (isCoopCase ? 'Twój werdykt nie został jeszcze zapisany.' : 'Twój głos nie został jeszcze zapisany.')}
              </p>
            </div>
          )}

          {isHost && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={inFlight || Boolean(room.activeEvent) || room.round >= room.settings.rounds || room.phase === 'vote' || room.phase === 'runoff'}
                onClick={() => void triggerTwist()}
                className="inline-flex min-h-[48px] items-center gap-2 border border-[var(--accent)] bg-[var(--surface-2)] px-4 text-xs font-bold text-[var(--accent)] disabled:opacity-50"
              >
                <ShieldAlert className="h-4 w-4" />
                {room.activeEvent ? 'Najpierw rozstrzygnij zdarzenie' : room.round >= room.settings.rounds ? 'Wykorzystano wszystkie rundy' : 'Następny zwrot akcji'}
              </button>
              {(room.roundEndsAt !== null || room.pausedRemainingMs !== null) && (
                <button
                  type="button"
                  onClick={() => void togglePauseTimer()}
                  className="min-h-[48px] border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-xs font-semibold text-[var(--ink)]"
                >
                  {room.pausedRemainingMs !== null ? 'Wznów czas' : 'Wstrzymaj czas'}
                </button>
              )}
              {room.phase !== 'vote' && room.phase !== 'runoff' && (
                <button
                  type="button"
                  disabled={inFlight}
                  onClick={() => void toggleMultiCourt(!room.courtActive)}
                  className="min-h-[48px] border border-[var(--accent)]/70 bg-[var(--accent-soft)] px-4 text-xs font-bold uppercase text-[var(--accent)] transition hover:brightness-110 disabled:opacity-50"
                >
                  {room.courtActive ? 'Zamknij fazę Sądu' : 'Otwórz fazę Sądu'}
                </button>
              )}
              {room.phase !== 'vote' && room.phase !== 'runoff' ? (
                <button
                  type="button"
                  disabled={inFlight || Boolean(room.activeEvent)}
                  onClick={() => {
                    setErrorMsg('');
                    void openVoting();
                  }}
                  className="min-h-[48px] bg-[var(--accent)] px-5 text-xs font-bold uppercase text-[var(--accent-ink)]"
                >
                  {room.activeEvent ? 'Najpierw rozstrzygnij zdarzenie' : 'Otwórz głosowanie'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={inFlight || Boolean(room.activeEvent) || !allVotesComplete}
                  onClick={() => void resolveVotesAndFinale()}
                  className="min-h-[48px] bg-[var(--stamp)] px-5 text-xs font-bold uppercase text-[var(--stamp-ink)] disabled:opacity-50"
                >
                  Zamknij głosowanie i finał
                </button>
              )}
            </div>
          )}

          {events.length > 0 && (
            <div className="border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2">
              <h3 className="font-mono-dossier text-xs text-[var(--ink-muted)]">Jawne wydarzenia przy stole</h3>
              <ul className="space-y-1.5 text-sm">
                {events.map((ev) => (
                  <li key={ev.id} className="text-[var(--ink)]">
                    <span className="font-semibold text-[var(--accent)]">{ev.actorNick}:</span> {ev.text}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
