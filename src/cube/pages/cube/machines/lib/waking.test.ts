import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wakingOf } from './waking';

const ALL = Array.from({ length: 300 }, (_, nth) =>
  wakingOf({ number: String(nth * 100), strangeness: 0 }),
);

describe('wakingOf', () => {
  it('has a machine come on in the one way, however strange its game', () => {
    assert.deepEqual(
      wakingOf({ number: '1700', strangeness: 0.9 }),
      wakingOf({ number: '1700', strangeness: 0 }),
    );
  });

  it('has no two come on alike', () => {
    const kinds = new Set(ALL.map((waking) => JSON.stringify(waking)));
    assert.equal(kinds.size, ALL.length);
  });

  it('strikes the glass well inside its rim', () => {
    for (const { struckAt } of ALL) {
      for (const off of struckAt) assert.ok(Math.abs(off) <= 0.6);
    }
  });

  it('draws most lines across, and some up and down', () => {
    const upright = ALL.filter(({ isUpright }) => isUpright).length;
    assert.ok(upright > ALL.length / 12 && upright < ALL.length / 3);
  });
});
