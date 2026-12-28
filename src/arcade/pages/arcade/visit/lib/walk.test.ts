import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isDark,
  isStanding,
  setOff,
  standingAt,
  strangenessAt,
  type Walk,
  walked,
} from './walk';

/** Every place on the way from `walk` to its end, at 60 steps a second. */
function wayOf(walk: Walk): Walk[] {
  const way = [walk];
  for (let now = walk; !isStanding(now); way.push(now)) {
    assert.ok(way.length < 600, 'never gets there');
    now = walked(now, 1 / 60);
  }
  return way;
}

describe('a walk', () => {
  it('passes every machine on its way to one near by', () => {
    const way = wayOf(setOff(standingAt(4), 7));
    const passed = new Set(way.map(({ position }) => Math.round(position)));
    assert.deepEqual([...passed], [4, 5, 6, 7]);
    assert.ok(way.every((walk) => !isDark(walk)));
  });

  it('runs to one far away with the lights out, and passes few', () => {
    const way = wayOf(setOff(standingAt(4), 90_000));
    const passed = new Set(way.map(({ position }) => Math.round(position)));
    assert.ok(passed.size < 16);
    assert.ok(way.some((walk) => isDark(walk)));
    assert.deepEqual(
      walked(way.at(-1) ?? standingAt(0), 1),
      standingAt(90_000),
    );
  });

  it('runs back as it runs there', () => {
    const [last] = wayOf(setOff(standingAt(90_000), 1)).slice(-1);
    assert.equal(last?.position, 1);
  });
});

describe('strangenessAt', () => {
  it('starts at a known game and never gets to the end of the scale', () => {
    assert.equal(strangenessAt(1), 0);
    assert.equal(strangenessAt(25), 0.5);
    assert.ok(strangenessAt(999_999) < 1);
  });
});
