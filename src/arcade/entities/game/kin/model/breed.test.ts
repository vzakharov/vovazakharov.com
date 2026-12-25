import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { compile, complete } from '../../grammar';
import { bred } from './breed';
import { nearestTo } from './nearest';

const madeBy = (nth: number, sixes?: number) =>
  bred((nth % 11) / 10, rollsOf(String(nth)), sixes);

const THROWN = Array.from({ length: 60 }, (_, nth) => nth);

describe('bred', () => {
  it('numbers a game by as many sixes of digits as it is asked for', () => {
    for (const nth of THROWN) {
      const [short, long] = [madeBy(nth), madeBy(nth, 3)];
      if (short !== null) assert.match(short.number, /^[1-9]\d{0,5}$/);
      if (long !== null) assert.match(long.number, /^[1-9]\d{12,17}$/);
    }
  });

  it('makes a game more often than not, however strange', () => {
    const made = THROWN.filter((nth) => madeBy(nth) !== null);
    assert.ok(made.length > THROWN.length / 2);
  });

  it('makes none that does not hold together with the dice it is numbered by', () => {
    for (const nth of THROWN) {
      const made = madeBy(nth);
      if (made === null) continue;
      const { genome, number } = made;
      assert.deepEqual(complete(genome, rollsOf(number)), genome);
      assert.notEqual(compile(genome, rollsOf(number)), null);
    }
  });

  it('strays the farther from the known games the stranger it is asked to be', () => {
    const [near, half, far] = [0, 0.5, 1].map((strangeness) => {
      const all = THROWN.flatMap(
        (nth) => bred(strangeness, rollsOf(String(nth))) ?? [],
      );
      const likeness = all.map(({ genome }) => nearestTo(genome).likeness);
      return likeness.reduce((sum, one) => sum + one, 0) / all.length;
    });
    assert.ok((near ?? 0) > 0.95, String(near));
    assert.ok((half ?? 1) < (near ?? 0) && (half ?? 0) > (far ?? 1));
    assert.ok((far ?? 1) < 0.6, String(far));
  });
});
