import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { beginsAt, cryAt, turnAt } from './cries';

const run = (seed: number) =>
  Array.from({ length: 60 }, (_, turn) => cryAt(seed, turn));

describe('cryAt', () => {
  it('is the same for everyone, and not for another mannequin', () => {
    assert.deepEqual(run(5), run(5));
    assert.notDeepEqual(run(5), run(6));
  });

  it('keeps every scream inside its own turn', () => {
    const lasts = 2.2;
    for (const cry of run(9)) {
      const begins = beginsAt(cry, lasts);
      assert.equal(turnAt(begins + 1e-6), cry.turn);
      assert.equal(turnAt(begins + lasts - 1e-6), cry.turn);
    }
  });
});
