import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameModeSchema } from '../types/game';
import { fileOptions, nightFiles } from './night-files';

test('Each mode has a distinct case with exactly one correct option in every rotation', () => {
  const modes = GameModeSchema.options;
  assert.equal(new Set(modes.map(mode => nightFiles[mode][0])).size, modes.length);
  for (const mode of modes) {
    for (const id of ['a','b','c']) {
      const options = fileOptions(mode, id);
      assert.equal(new Set(options).size, 3);
      assert.equal(options.filter(item => item === nightFiles[mode][3]).length, 1);
      assert.deepEqual(options, fileOptions(mode, id));
    }
  }
});
