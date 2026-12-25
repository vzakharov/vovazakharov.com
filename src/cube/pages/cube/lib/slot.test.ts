import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { slotOf } from './slot';

const SETTING = {
  closed: [false, false, false, false],
  doors: [false, false, false, false],
  hole: null,
} as const;

const at = (n: number, grain: number, nth = 0) =>
  slotOf({ ...SETTING, room: { n, x: 0n, y: 0n }, grain }, nth);

const GRAINS = Array.from({ length: 200 }, (_, i) => i * 104_729);

describe('slotOf', () => {
  it('is the same for the same place, and another for any other', () => {
    assert.deepEqual(at(10, 5), at(10, 5));
    const numbers = GRAINS.flatMap((grain) =>
      [0, 1, 2].map((nth) => at(10, grain, nth).number),
    );
    assert.equal(new Set(numbers).size, numbers.length);
  });

  it('gives a whole number’s digits', () => {
    for (const grain of GRAINS) assert.match(at(10, grain).number, /^\d+$/u);
  });

  it('is stranger the deeper it is, from 0 to 1', () => {
    const means = [2, 20, 40, 66].map((n) => {
      const all = GRAINS.map((grain) => at(n, grain).strangeness);
      assert.ok(all.every((one) => one >= 0 && one <= 1));
      return all.reduce((sum, one) => sum + one, 0) / all.length;
    });
    assert.deepEqual(
      means,
      means.toSorted((a, b) => a - b),
    );
    assert.ok((means[0] ?? 1) < 0.25 && (means[3] ?? 0) > 0.75);
  });
});
