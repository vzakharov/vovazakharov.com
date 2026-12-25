import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from './rolls';

const NAMES = Array.from({ length: 2000 }, (_, n) => String(n));

describe('rollsOf', () => {
  const rolls = rollsOf('1984');

  it('comes up the same each time a name is thrown, and is another for another', () => {
    assert.equal(rolls.share('a'), rollsOf('1984').share('a'));
    assert.notEqual(rolls.share('a'), rolls.share('b'));
    assert.notEqual(rolls.share('a'), rollsOf('1985').share('a'));
    assert.notEqual(rolls.share('a'), rolls.under('part').share('a'));
  });

  it('throws whole numbers from the least to the most, both among them', () => {
    const thrown = new Set(NAMES.map((name) => rolls.whole(name, 3, 6)));
    assert.deepEqual(
      [...thrown].toSorted((one, other) => one - other),
      [3, 4, 5, 6],
    );
  });

  it('weighs what it is asked to weigh', () => {
    const heavy = NAMES.filter(
      (name) =>
        rolls.weighed(name, [
          ['never', 0],
          ['heavy', 3],
          ['light', 1],
        ]) === 'heavy',
    );
    assert.ok(heavy.length > 1400 && heavy.length < 1600);
    assert.throws(() => rolls.weighed('none', [['never', 0]]));
  });

  it('shuffles without losing any', () => {
    assert.deepEqual(rolls.shuffled('all', NAMES).toSorted(), NAMES.toSorted());
  });
});
