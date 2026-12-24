import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SETTINGS } from './constants';
import { buildPassPlaySession, scorePassPlayCoopNpc } from './pass-play';
import { scorePassPlayVotes } from './scoring';

test('Pass & Play rotates through existing cases in the same theme', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const first = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 1);
  const second = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 2);
  assert.notEqual(first.caseTitle, second.caseTitle);
});

test('Pass & Play gives different witnesses distinct private information', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina', 'Daniel'], 1);
  const witnesses = session.players.filter((player) => !player.isCulprit);
  assert.ok(witnesses.length >= 2);
  assert.equal(new Set(witnesses.map((player) => player.secret)).size, witnesses.length);
  assert.ok(witnesses.every((player) => player.secret.length > 20));
});

test('the culprit receives both motive and method in the private brief', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 3);
  const culprit = session.players.find((player) => player.isCulprit);
  assert.ok(culprit);
  assert.ok(culprit.secret.includes(session.motive));
  assert.ok(culprit.secret.includes(session.method));
});

test('Pass & Play keeps the human saboteur consistent with the case truth', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 3);
  const saboteur = session.players.find((player) => player.isCulprit);
  assert.ok(saboteur);
  assert.equal(saboteur.id, session.culpritId);
  assert.equal(saboteur.nick, session.culpritName);
  assert.ok(saboteur.secret.includes('To Ty jesteś sabotażystą'));
  assert.ok(!session.truthSummary.includes('Czesław Wróbel'));
  assert.ok(session.contradiction && session.contradiction.length > 10);
  assert.ok(!session.contradiction?.includes('Czesław Wróbel'));
});

test('Pass & Play reveals evidence progressively across three acts', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 3);
  assert.equal(session.twists.length, 3);
  assert.ok((session.revealedEvidenceIds ?? []).length < (session.publicEvidence ?? []).length);
  assert.ok((session.publicEvidence ?? []).every((item) => item.unlockRound >= 1));
});

test('Pass & Play supports 2 players in co-op NPC investigation mode with distinct clue packs', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys'], 2);
  assert.equal(session.modeVariant, 'coop_npc');
  assert.equal(session.players.length, 2);
  assert.ok(session.players.every((player) => !player.isCulprit));
  assert.notEqual(session.players[0].secret, session.players[1].secret);
  assert.ok(session.players[0].roleTitle.includes('TECZKA A'));
  assert.ok(session.players[1].roleTitle.includes('TECZKA B'));
  assert.ok((session.suspects ?? []).length >= 3);
  assert.ok(session.suspects?.some((suspect) => suspect.id === session.culpritId));
  assert.ok(session.activeEvent);
});

test('Pass & Play co-op NPC voting scores consensus, split tie, and wrong accusation', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'classic' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys'], 1);
  const wrongId = (session.suspects ?? []).find((s) => s.id !== session.culpritId)?.id ?? 'other';

  const won = scorePassPlayCoopNpc(
    session.players.map((p) => ({ ...p, voteTarget: session.culpritId })),
    session.culpritId
  );
  assert.equal(won.culpritCaught, true);
  assert.equal(won.isTie, false);

  const tied = scorePassPlayCoopNpc(
    [
      { ...session.players[0], voteTarget: session.culpritId },
      { ...session.players[1], voteTarget: wrongId },
    ],
    session.culpritId
  );
  assert.equal(tied.culpritCaught, false);
  assert.equal(tied.isTie, true);

  const missed = scorePassPlayCoopNpc(
    session.players.map((p) => ({ ...p, voteTarget: wrongId })),
    session.culpritId
  );
  assert.equal(missed.culpritCaught, false);
  assert.equal(missed.isTie, false);
});

test('Pass & Play rejects fewer than two unique players', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  assert.throws(
    () => buildPassPlaySession(settings, ['Ada'], 1),
    /co najmniej dwóch różnych graczy/
  );
  assert.throws(
    () => buildPassPlaySession(settings, ['Ada', 'Ada'], 1),
    /co najmniej dwóch różnych graczy/
  );
});

test('a unanimous abstention is a no-verdict tie, not a saboteur escape result', () => {
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };
  const session = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina'], 4);
  const abstentions = session.players.map((player) => ({ ...player, voteTarget: '' }));
  const result = scorePassPlayVotes(abstentions, session.culpritId);
  assert.equal(result.isTie, true);
  assert.equal(result.culpritCaught, false);
});

test('Pass & Play assigns secret alliances and scores mutual loyalty or co-op consensus', async () => {
  const { scoreAllianceBonus } = await import('./pass-play');
  const settings = { ...DEFAULT_SETTINGS, theme: 'prl' as const, mode: 'pass_play' as const };

  const coop = buildPassPlaySession(settings, ['Ada', 'Borys'], 2);
  assert.equal(coop.players[0].alliance?.partnerNick, 'Borys');
  assert.equal(coop.players[1].alliance?.partnerNick, 'Ada');

  const coopVoted = coop.players.map((p) => ({ ...p, voteTarget: coop.culpritId }));
  assert.equal(
    scoreAllianceBonus(coopVoted[0], coopVoted, {
      modeVariant: 'coop_npc',
      culpritId: coop.culpritId,
      culpritCaught: true,
      isTie: false,
    }),
    35
  );

  const sab = buildPassPlaySession(settings, ['Ada', 'Borys', 'Celina', 'Daniel'], 5);
  assert.ok(sab.players.every((p) => Boolean(p.alliance?.partnerNick)));

  const innocentA = sab.players.find((p) => !p.isCulprit && !sab.players.find((q) => q.id === p.alliance?.partnerId)?.isCulprit);
  if (innocentA) {
    const loyalPlayers = sab.players.map((p) => ({ ...p, voteTarget: sab.culpritId }));
    assert.equal(
      scoreAllianceBonus(innocentA, loyalPlayers, {
        modeVariant: 'saboteur',
        culpritId: sab.culpritId,
        culpritCaught: true,
        isTie: false,
      }),
      35
    );

    const betrayedPlayers = sab.players.map((p) =>
      p.id === innocentA.id ? { ...p, voteTarget: innocentA.alliance!.partnerId } : { ...p, voteTarget: sab.culpritId }
    );
    assert.equal(
      scoreAllianceBonus(betrayedPlayers.find((p) => p.id === innocentA.id)!, betrayedPlayers, {
        modeVariant: 'saboteur',
        culpritId: sab.culpritId,
        culpritCaught: true,
        isTie: false,
      }),
      0
    );
  }
});
