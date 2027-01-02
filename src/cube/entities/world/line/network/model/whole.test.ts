import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { floorBy, legsOn } from './floor.test-kit';
import { crossroadsIn, haltBy, type Leg } from './halts';
import {
  lineNumbered,
  stretchBetween,
  type WholeLine,
  wholeLine,
} from './whole';

const FLOOR = floorBy(0);

/** Every leg of the floor, and the whole line it is of. */
const TOLD: ReadonlyArray<readonly [Leg, WholeLine]> = legsOn(FLOOR).map(
  (leg) => [leg, wholeLine(FLOOR, leg)],
);
const LINES: ReadonlyMap<number, WholeLine> = new Map(
  TOLD.map(([, whole]) => [whole.number, whole]),
);

const bordersOf = ({ past, isCircle }: WholeLine): string[] =>
  [...past.slice(1), ...(isCircle ? past.slice(0, 1) : [])].map((to, nth) =>
    stretchBetween(past[nth] ?? to, to).join('/'),
  );

describe('a whole line', () => {
  it('is the same from every stretch of it, each among its own', () => {
    assert.ok(TOLD.length > 1000);
    for (const [leg, whole] of TOLD) {
      assert.deepEqual(whole, LINES.get(whole.number));
      const { at, line, nthCorner: nth } = leg;
      const [from, to] = [line.corners[nth], line.corners[nth + 1]];
      assert.ok(from !== undefined && to !== undefined);
      const border = stretchBetween(
        crossroadsIn(at, from),
        crossroadsIn(at, to),
      );
      assert.ok(bordersOf(whole).includes(border.join('/')));
    }
  });

  it('shares no border with another', () => {
    const borders = [...LINES.values()].flatMap((whole) => bordersOf(whole));
    assert.equal(new Set(borders).size, borders.length);
    assert.equal(borders.length, TOLD.length);
  });

  it('is found by its number, and by no other', () => {
    for (const whole of LINES.values()) {
      assert.deepEqual(lineNumbered(FLOOR, whole.number), whole);
      if (!LINES.has(whole.number + 1))
        assert.equal(lineNumbered(FLOOR, whole.number + 1), null);
    }
  });

  it('has a station at either end, and wherever its halts say alone', () => {
    for (const { past, halts, isCircle } of LINES.values()) {
      assert.ok(halts.length > 1);
      for (const [nth, at] of past.entries())
        assert.equal(halts.includes(nth), haltBy(FLOOR, at) !== null);
      if (!isCircle)
        assert.deepEqual([halts[0], halts.at(-1)], [0, past.length - 1]);
    }
  });

  it('goes on past a Central as another that ends there', () => {
    let shared = 0;
    for (const { number, past, beyond, isCircle } of LINES.values()) {
      if (isCircle) assert.deepEqual(beyond, [null, null]);
      for (const [end, next] of beyond.entries()) {
        const at = end === 0 ? past[0] : past.at(-1);
        if (next === null || at === undefined) continue;
        const border = stretchBetween(at, next).join('/');
        const other = [...LINES.values()].find((one) =>
          bordersOf(one).includes(border),
        );
        assert.ok(other !== undefined && other.number !== number);
        const ends = [other.past[0], other.past.at(-1)];
        assert.ok(ends.some((one) => one?.join('/') === at.join('/')));
        shared += 1;
      }
    }
    assert.ok(shared > 10);
  });
});
