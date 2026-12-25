import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { bred } from './breed';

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
});
