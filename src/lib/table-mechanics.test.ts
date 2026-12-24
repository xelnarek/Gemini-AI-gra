import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LIVE_CHALLENGES_POOL,
  SIDE_ROLE_POOL,
  applyAuctionBid,
  assignSideRole,
  evaluateStealOutcome,
  pickLiveChallenge,
  scoreSideRoleBonus,
} from './table-mechanics';

test('assignSideRole distributes expanded 8 side roles deterministically across players', () => {
  assert.equal(SIDE_ROLE_POOL.length, 8);
  assert.equal(LIVE_CHALLENGES_POOL.length, 8);
  const r0 = assignSideRole(10, 0);
  const r1 = assignSideRole(10, 1);
  assert.notEqual(r0.id, r1.id);
  assert.ok(r0.bonusPoints > 0);
});

test('applyAuctionBid validates closed state, minimum raise, and influence balance', () => {
  const base = {
    evidenceId: 'ev-1',
    evidenceTitle: 'Rachunek z baru',
    evidenceDescription: 'Sekret',
    currentBid: 1,
    leaderId: 'p0',
    leaderNick: 'Ala',
    closed: false,
  };
  const tooLow = applyAuctionBid({ auction: base, bidderId: 'p1', bidderNick: 'Jan', bidderInfluence: 3, amount: 1 });
  assert.equal(tooLow.ok, false);

  const broke = applyAuctionBid({ auction: base, bidderId: 'p1', bidderNick: 'Jan', bidderInfluence: 1, amount: 2 });
  assert.equal(broke.ok, false);

  const ok = applyAuctionBid({ auction: base, bidderId: 'p1', bidderNick: 'Jan', bidderInfluence: 3, amount: 2 });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.auction.currentBid, 2);
    assert.equal(ok.auction.leaderNick, 'Jan');
  }
});

test('evaluateStealOutcome consumes 1 influence token and escalates tension', () => {
  const failNoToken = evaluateStealOutcome({ attackerNick: 'A', targetNick: 'B', attackerInfluence: 0, seed: 2 });
  assert.equal(failNoToken.ok, false);

  const steal = evaluateStealOutcome({ attackerNick: 'A', targetNick: 'B', attackerInfluence: 2, seed: 2 });
  assert.equal(steal.ok, true);
  if (steal.ok) {
    assert.equal(steal.nextAttackerInfluence, 1);
    assert.equal(steal.success, true);
    assert.ok(steal.tensionDelta > 0);
  }
});

test('pickLiveChallenge creates active timed sabotage event and scoreSideRoleBonus awards classic + new goals', () => {
  const ch = pickLiveChallenge(7, 1);
  assert.equal(ch.status, 'active');
  assert.ok(ch.secondsLeft >= 10);

  const basePlayer = {
    id: 'p1',
    nick: 'Ala',
    roleTitle: 'Świadek',
    isCulprit: false,
    secret: 's',
    objective: 'o',
    item: '',
    forbiddenWord: '',
    voteTarget: '',
    influence: 3,
  };

  const bonus = scoreSideRoleBonus(
    {
      ...basePlayer,
      sideRole: { id: 'szantazysta', title: 'Szantażysta', goal: 'g', bonusPoints: 50 },
    },
    { wonAuction: false, anyWrongVoteOrTie: false, correctVote: false, isTie: false }
  );
  assert.equal(bonus, 50);

  assert.equal(
    scoreSideRoleBonus(
      { ...basePlayer, sideRole: { id: 'prowokator', title: 'Prowokator', goal: 'g', bonusPoints: 50 } },
      { wonAuction: false, anyWrongVoteOrTie: false, correctVote: false, isTie: false, courtTensionReactions: 2 }
    ),
    50
  );
  assert.equal(
    scoreSideRoleBonus(
      { ...basePlayer, sideRole: { id: 'archiwista', title: 'Archiwista', goal: 'g', bonusPoints: 45 } },
      { wonAuction: false, anyWrongVoteOrTie: false, correctVote: false, isTie: false, revealedEvidenceCount: 2 }
    ),
    45
  );
  assert.equal(
    scoreSideRoleBonus(
      { ...basePlayer, influence: 2, sideRole: { id: 'egzekutor', title: 'Egzekutor', goal: 'g', bonusPoints: 55 } },
      { wonAuction: false, anyWrongVoteOrTie: false, correctVote: true, isTie: false }
    ),
    55
  );
});
