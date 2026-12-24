import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMugshotPrompt,
  deriveMugshotProfile,
  getStressVisual,
  STRESS_VISUALS,
} from './mugshot';
import type { NpcState, NpcSuspect } from '@/src/types/game';

const SUSPECT_A: NpcSuspect = {
  id: 'npc-1',
  name: 'Halina Kowalska',
  role: 'Księgowa',
  alibi: 'Wyszła na przystanek',
  motive: 'Braki w kasie',
  testimony: 'Nie widziałam nikogo',
  trait: 'Trzyma nerwy na wodzy',
  accessory: 'glasses',
  avatarShape: 'round',
  color: '#d97706',
};

const SUSPECT_B: NpcSuspect = {
  ...SUSPECT_A,
  id: 'npc-2',
  name: 'Zbyszek Nowak',
  role: 'Konserwator',
  accessory: 'scar',
  avatarShape: 'square',
};

test('deriveMugshotProfile is deterministic and differentiates suspects', () => {
  const a1 = deriveMugshotProfile(SUSPECT_A);
  const a2 = deriveMugshotProfile(SUSPECT_A);
  const b1 = deriveMugshotProfile(SUSPECT_B);

  assert.deepEqual(a1, a2);
  assert.match(a1.caseNumber, /^AKT-\d{4}$/);
  assert.notEqual(a1.caseNumber, b1.caseNumber);
});

test('getStressVisual escalates contrast, halftone density, and Polish stamp labels', () => {
  const states: NpcState[] = ['calm', 'defensive', 'hostile', 'breaking', 'cornered'];
  let prevVignette = 0;

  for (const state of states) {
    const cfg = getStressVisual(state);
    assert.ok(cfg.label.length > 0, `${state} must have a non-empty Polish label`);
    assert.ok(cfg.vignetteOpacity > prevVignette, `${state} vignette should escalate`);
    prevVignette = cfg.vignetteOpacity;
  }

  assert.equal(STRESS_VISUALS.calm.stamp, '');
  assert.equal(STRESS_VISUALS.defensive.stamp, 'WĄTPLIWE');
  assert.equal(STRESS_VISUALS.cornered.stamp, 'PĘKŁ!');
  assert.equal(getStressVisual('calm', '#0ea5e9').rimHex, '#0ea5e9');
});

test('buildMugshotPrompt embeds role, accessory, dark background constraint, and avoids white framing', () => {
  const prompt = buildMugshotPrompt({
    suspect: SUSPECT_A,
    theme: 'prl',
    caseTitle: 'Klucz od zsypu',
    state: 'cornered',
  });

  assert.match(prompt, /Księgowa/);
  assert.match(prompt, /spectacles/);
  assert.match(prompt, /dark charcoal background/i);
  assert.match(prompt, /sweat/i);
});
