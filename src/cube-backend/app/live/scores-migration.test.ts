import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { migratedOver } from './migration.test-kit';

describe('the migration of scores', () => {
  it('leaves none that says neither its version nor its player, and all else be', () => {
    const machine = '10/1/2/0';
    const text = 'hunt #1';
    const best = [{ who: 'VOV', score: 10, seed: 1 }];
    const taken = { about: 'find', room: '6/1/2' };
    const scores = { about: 'scores', machine, text, best };
    const entries = migratedOver('0009_versioned-scores', [
      { ...scores, thing: `scores/${machine}/${text}` },
      taken,
    ]);
    assert.deepEqual(entries, [{ ...taken, seq: 2 }]);
  });
});
