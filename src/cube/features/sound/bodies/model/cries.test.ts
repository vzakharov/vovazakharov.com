import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { beginsAt, cryAt, turnAt } from './cries';

const SCREAMS = 8;
const run = (seed: number, count = SCREAMS) =>
  Array.from({ length: 60 }, (_, turn) => cryAt(seed, turn, count));

describe('cryAt', () => {
  it('never screams the same scream twice running, and gets round to them all', () => {
    for (const count of [SCREAMS, 7]) {
      const which = run(5, count).map((cry) => cry.which);
      assert.ok(which.every((one, n) => one !== which[n + 1]));
      assert.equal(new Set(which).size, count);
      assert.ok(Math.max(...which) < count);
    }
  });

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
