import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chanceAt } from './chance';
import { worldHash } from './hash';
import { roll } from './roll';

const THROWS = Array.from({ length: 4000 }, (_, nth) => nth);

describe('chanceAt', () => {
  it('is the word of that number in the world of that seed', () => {
    const word = worldHash('1984');
    for (const nth of THROWS.slice(0, 50)) {
      assert.equal(chanceAt(1984, nth), roll.uniform(0, 1).decode(word(nth)));
    }
  });

  it('throws alike however the throws of two seeds are mixed', () => {
    const alone = THROWS.map((nth) => chanceAt(7, nth));
    const mixed = THROWS.map((nth) => [chanceAt(7, nth), chanceAt(8, nth)]);
    assert.deepEqual(
      mixed.map(([one]) => one),
      alone,
    );
    assert.ok(mixed.every(([one, other]) => one !== other));
  });

  it('comes up anywhere between 0 and 1, as often as anywhere else', () => {
    const tenths = new Map<number, number>();
    for (const nth of THROWS) {
      const tenth = Math.floor(chanceAt(11, nth) * 10);
      tenths.set(tenth, (tenths.get(tenth) ?? 0) + 1);
    }
    assert.deepEqual(
      [...tenths.keys()].toSorted((a, b) => a - b),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    );
    assert.ok(
      [...tenths.values()].every((times) => times > 320 && times < 480),
    );
  });
});
