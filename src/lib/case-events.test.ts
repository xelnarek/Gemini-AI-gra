import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  generateCaseEvent,
  getCaseEventRevealIds,
  inferPolishGender,
  resolveCaseEventVotes,
} from './case-events';

test('events are deterministic for the same case and sequence', () => {
  assert.deepEqual(generateCaseEvent('game-123', 3), generateCaseEvent('game-123', 3));
  assert.notEqual(generateCaseEvent('game-123', 3).id, generateCaseEvent('game-456', 3).id);
});

test('all twelve event cards rotate without repetition', () => {
  const events = Array.from({ length: 12 }, (_, index) => generateCaseEvent('game-rotation', index + 1));
  assert.equal(new Set(events.map((event) => event.title)).size, 12);
  assert.equal(new Set(events.map((event) => event.id)).size, 12);
});

test('multiplayer event resolution follows the majority choice', () => {
  const event = generateCaseEvent('game-majority', 1, 'multiplayer');
  const result = resolveCaseEventVotes(event, {
    playerA: event.options[1].id,
    playerB: event.options[1].id,
    playerC: event.options[0].id,
  });
  assert.equal(result.option.id, event.options[1].id);
  assert.equal(result.counts.secure, 1);
  assert.equal(result.counts.risk, 2);
  assert.equal(result.voteCount, 3);
});

test('ties or empty ballots choose the cautious first option', () => {
  const event = generateCaseEvent('game-tie', 2, 'multiplayer');
  assert.equal(resolveCaseEventVotes(event, { a: 'secure', b: 'risk' }).option.id, event.options[0].id);
  const empty = resolveCaseEventVotes(event, {});
  assert.equal(empty.option.id, event.options[0].id);
  assert.equal(empty.voteCount, 0);
});

test('case-aware events continue the actual dossier and offer three distinct evidence paths', () => {
  const evidence = [
    { id: 'ev-a', title: 'Rejestr wejść', description: 'Kopia listy wejść.', foundAt: 'Portiernia', isRevealed: true, unlockRound: 1 },
    { id: 'ev-b', title: 'Bilet nocny', description: 'Bilet z godziną.', foundAt: 'Kieszeń płaszcza', isRevealed: false, unlockRound: 2 },
    { id: 'ev-c', title: 'Ślad lakieru', description: 'Czerwony osad.', foundAt: 'Korytarz B', isRevealed: false, unlockRound: 1 },
    { id: 'ev-d', title: 'Druga kopia protokołu', description: 'Korekta godziny.', foundAt: 'Archiwum', isRevealed: false, unlockRound: 2 },
  ];
  const context = {
    caseTitle: 'Zniknięcie z rampy',
    settingLabel: 'Magazyn, nocna zmiana',
    suspects: [
      { id: 's-1', name: 'Marta Lis', role: 'Dyspozytorka', alibi: 'Byłam w biurze.', testimony: 'Nie wychodziłam na rampę.' },
      { id: 's-2', name: 'Jan Kurek', role: 'Ochroniarz', alibi: 'Sprawdzałem bramę.', testimony: 'Nie widziałem nikogo.' },
    ],
    evidence,
  };
  const event = generateCaseEvent('case-story', 2, 'multiplayer', context);
  assert.equal(event.options.length, 3);
  assert.ok(event.narration.includes(context.caseTitle));
  assert.ok(context.suspects.some((suspect) => event.narration.includes(suspect.name)));
  const revealPaths = event.options.map((option) =>
    getCaseEventRevealIds(evidence, option, event.round)
  );
  assert.equal(revealPaths.filter((ids) => ids.length === 1).length, 3);
  assert.equal(new Set(revealPaths.flat()).size, 3);
});

test('a chosen branch reveals only its named clue and never a burned clue', () => {
  const evidence = [
    { id: 'shown', title: 'Już jawny', description: 'Jawny.', foundAt: '', isRevealed: true, unlockRound: 1 },
    { id: 'chosen', title: 'Wybrany ślad', description: 'Ukryty.', foundAt: '', isRevealed: false, unlockRound: 5 },
    { id: 'burned', title: 'Spalony ślad', description: 'Zniszczony.', foundAt: '', isRevealed: false, burned: true, unlockRound: 1 },
    { id: 'other', title: 'Inny ślad', description: 'Ukryty.', foundAt: '', isRevealed: false, unlockRound: 1 },
  ];
  const event = generateCaseEvent('branch-test', 5, 'solo', {
    caseTitle: 'Sprawa testowa',
    evidence,
  });
  const selected = event.options.find((option) => option.effects.revealEvidenceIds?.includes('chosen'));
  assert.ok(selected);
  assert.deepEqual(getCaseEventRevealIds(evidence, selected!, 1), ['chosen']);
  assert.ok(!getCaseEventRevealIds(evidence, selected!, 1).includes('burned'));
});

test('case chapter narration interpolates all dossier placeholders with female grammar agreement', () => {
  const event = generateCaseEvent('placeholder-test', 1, 'solo', {
    caseTitle: 'Teczka numer siedem',
    settingLabel: 'Archiwum',
    suspects: [
      { id: 's-1', name: 'Halina', role: 'Księgowa', alibi: 'Byłam w biurze.', testimony: 'Nie wychodziłam.' },
      { id: 's-2', name: 'Marek', role: 'Portier', alibi: 'Pilnowałem wejścia.', testimony: 'Nikogo nie widziałem.' },
    ],
    evidence: [
      { id: 'ev-1', title: 'Rejestr kluczy', description: 'Kopia rejestru.', foundAt: 'Portiernia', isRevealed: true, unlockRound: 1 },
      { id: 'ev-2', title: 'Zapasowa karta', description: 'Karta bez numeru.', foundAt: 'Biuro', isRevealed: false, unlockRound: 1 },
    ],
  });
  assert.ok(event.narration.includes('Teczka numer siedem'));
  assert.ok(event.narration.includes('Halina'));
  assert.ok(event.narration.includes('Jej wersja brzmi:'));
  assert.equal(event.actLabel, 'AKT I · ZAWIĄZANIE');
  assert.equal(event.caseTitle, 'Teczka numer siedem');
  assert.equal(event.settingLabel, 'Archiwum');
  assert.equal(event.focusSuspectName, 'Halina');
  assert.ok(event.caseAnchor?.includes('nie przesądza o winie') || event.caseAnchor?.includes('Porównaj'));
  assert.ok(!/\\{(?:case|suspect|other|alibi|evidence|location|possessive|had|him)\\}/.test(event.narration));
});

test('inferPolishGender distinguishes female names and masculine -a exceptions', () => {
  assert.equal(inferPolishGender('Nina Kowal'), 'f');
  assert.equal(inferPolishGender('Katarzyna Nowak'), 'f');
  assert.equal(inferPolishGender('Kuba Zieliński'), 'm');
  assert.equal(inferPolishGender('Barnaba Lis'), 'm');
  assert.equal(inferPolishGender('Jan Kurek'), 'm');
});

test('future-round evidence cannot be unlocked by an earlier investigation event', () => {
  const evidence = [
    { id: 'future', title: 'Zapieczętowany protokół', description: 'Trop z późniejszego etapu.', foundAt: 'Archiwum', isRevealed: false, unlockRound: 4 },
  ];
  const event = generateCaseEvent('future-clue', 1, 'solo', {
    caseTitle: 'Sprawa z zamkniętym rozdziałem',
    evidence,
  });
  assert.ok(event.options.every((option) => !(option.effects.revealEvidenceIds ?? []).includes('future')));
  assert.ok(event.options.every((option) => getCaseEventRevealIds(evidence, option, 1).length === 0));
  assert.ok(!event.narration.includes('Zapieczętowany protokół'));
});
