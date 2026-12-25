import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { entriesMigrated } from './migrated-entries.test-kit';

describe('the migration of scores', () => {
  it('leaves none that says neither its version nor its player, and all else be', () => {
    const machine = '10/1/2/0';
    const text = 'hunt #1';
    const best = [{ who: 'VOV', score: 10, seed: 1 }];
    const taken = { about: 'find', room: '6/1/2' };
    const entries = entriesMigrated('0006_versioned-scores', [
      [`scores/${machine}/${text}`, { about: 'scores', machine, text, best }],
      ['find/6/1/2', taken],
    ]);
    assert.deepEqual(entries, [{ ...taken, seq: 2 }]);
  });
});
