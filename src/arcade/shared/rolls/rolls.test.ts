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

  it('keeps the whole of a long number', () => {
    const long = '418000000000000000000000000000000000007';
    const others = Array.from(long, (digit, at) => {
      const other = (Number(digit) % 9) + 1;
      return long.slice(0, at) + String(other) + long.slice(at + 1);
    });
    const thrown = [long, ...others].map((number) =>
      ['a', 'b'].map((name) => rollsOf(number).share(name)).join(','),
    );
    assert.equal(new Set(thrown).size, thrown.length);
    assert.throws(() => rollsOf('12345678901 or so'));
  });

  it('tells the lanes of a long number apart', () => {
    assert.notEqual(
      rollsOf('1000000002000000003').share('a'),
      rollsOf('1000000003000000002').share('a'),
    );
    const shares = NAMES.map((name) => rollsOf(`99${name.padStart(12, '0')}`));
    const mean =
      shares.reduce((sum, one) => sum + one.share('a'), 0) / NAMES.length;
    assert.ok(Math.abs(mean - 0.5) < 0.03);
  });
});
