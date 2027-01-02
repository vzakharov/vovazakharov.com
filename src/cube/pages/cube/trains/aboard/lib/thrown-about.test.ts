import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { joltBy, leanAfter, pushedRight } from './thrown-about';

const isNear = (one: number, other: number): boolean =>
  Math.abs(one - other) < 1e-9;

/** A bend to the left, which pushes to the right by a fifth of one's weight. */
const SWAY = {
  push: [0, 0.2],
  thrown: [0.01, 0.02],
  rolled: 0,
  knock: 0,
  nthStretch: 0,
} as const;

describe('a head in a carriage', () => {
  it('leans out of a bend, whichever way it faces, and comes back after it', () => {
    const ahead = pushedRight(SWAY, 0);
    assert.ok(isNear(ahead, 0.2));
    assert.ok(isNear(pushedRight(SWAY, Math.PI), -ahead));
    assert.ok(isNear(pushedRight(SWAY, Math.PI / 2), 0));
    const lean = leanAfter(0, ahead, 10);
    assert.ok(lean > 0.02 && lean < ahead);
    assert.ok(Math.abs(leanAfter(lean, 0, 10)) < 1e-6);
  });

  it('gives in to a push over time and not at once', () => {
    const soon = leanAfter(0, 0.2, 0.04);
    assert.ok(soon > 0 && soon < 0.2 * leanAfter(0, 0.2, 10));
  });

  it('is jolted across its line wherever that goes', () => {
    const east = { along: 0, at: [0, 0], way: [1, 0] } as const;
    const south = { along: 0, at: [0, 0], way: [0, 1] } as const;
    assert.deepEqual(
      joltBy(east, SWAY, 1).map((way) => way + 0),
      [0, 0.01, 0.02],
    );
    assert.deepEqual(
      joltBy(south, SWAY, 0.5).map((way) => way + 0),
      [-0.01, 0.005, 0],
    );
  });
});
