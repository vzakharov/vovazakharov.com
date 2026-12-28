import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { designOf, machineOf } from '../../machine/index.test-only';
import { LATIN, STAND_INS } from '../config/letters';
import { type Script, strokesOf } from './strokes';

const SCRIPT: Script = {
  glyphs: null,
  stem: 1,
  bar: 1,
  square: false,
  waist: 3,
};

describe('the strokes letters are written in', () => {
  it('are known for every letter a machine has to say', () => {
    const missing = new Set<string>();
    for (let number = 1; number <= 60; number += 1) {
      const { words } = machineOf(designOf(number), number);
      for (const letter of JSON.stringify(words).toUpperCase()) {
        const known = STAND_INS[letter] ?? letter;
        // What holds the words together here, and no machine says.
        if (' {}[]_\\'.includes(letter)) continue;
        if (LATIN[known] === undefined) missing.add(letter);
      }
    }
    assert.deepEqual([...missing], []);
  });

  it('are a box for a letter there is none of, and none for a space', () => {
    assert.equal(strokesOf('Ж', SCRIPT).length, 1);
    assert.deepEqual(strokesOf(' ', SCRIPT), []);
  });

  it('are the machine’s own where it has another script', () => {
    const own = { ...SCRIPT, glyphs: { A: '00 46' } };
    assert.equal(strokesOf('a', own).length, 1);
    assert.deepEqual(strokesOf('B', own), strokesOf('B', SCRIPT));
  });
});
