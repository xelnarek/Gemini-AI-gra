import assert from 'node:assert/strict';
import test from 'node:test';
import { splitSpeechAdaptive, splitSpeechText } from './audio';

test('splitSpeechText preserves sentence boundaries and empty input', () => {
  assert.deepEqual(splitSpeechText(''), []);
  assert.deepEqual(splitSpeechText('   '), []);
  assert.deepEqual(splitSpeechText('Pierwsze zdanie. Drugie zdanie! Trzecie?'), [
    'Pierwsze zdanie.',
    'Drugie zdanie!',
    'Trzecie?',
  ]);
});

test('splitSpeechText normalizes whitespace and keeps every word', () => {
  const input = '  Pierwsze   zdanie.\nDrugie\tzdanie!  ';
  assert.deepEqual(splitSpeechText(input), ['Pierwsze zdanie.', 'Drugie zdanie!']);
});

test('splitSpeechText chunks long narration at readable boundaries', () => {
  const sentence = ('To jest bardzo ważny fragment akt, który trzeba przeczytać wyraźnie, bez urywania wyrazów. ').repeat(8).trim();
  const chunks = splitSpeechText(sentence, 110);
  assert.ok(chunks.length > 2);
  assert.ok(chunks.every((chunk) => chunk.length <= 110));
  assert.equal(chunks.join(' ').replace(/\s+/g, ' '), sentence.replace(/\s+/g, ' '));
});

test('splitSpeechAdaptive emits a short first chunk for fast time-to-first-audio', () => {
  assert.deepEqual(splitSpeechAdaptive('   '), []);
  const narration =
    'Noc nad portem była wyjątkowo gęsta od dymu, a syreny ostrzegawcze nie milkły ani na chwilę przez kolejne minuty, gdy komisarz otwierał zapieczętowaną teczkę nr 44. W środku leżał nadpalony bilet kolejowy i lista nazwisk.';
  const chunks = splitSpeechAdaptive(narration);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks[0].length <= 160);
  assert.equal(chunks.join(' ').replace(/\s+/g, ' '), narration.replace(/\s+/g, ' '));
});
