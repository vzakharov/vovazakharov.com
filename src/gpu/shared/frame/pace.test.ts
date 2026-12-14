import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createPace, strideOf } from './pace';

/** How many of `count` animation frames `everyMs` apart a fresh pace draws. */
const drawnOf = (everyMs: number, count: number): number => {
  const pace = createPace();
  return Array.from({ length: count }, (_, index) =>
    pace.due(index * everyMs),
  ).filter(Boolean).length;
};

describe('strideOf', () => {
  it('draws every refresh of a 60 Hz display', () => {
    assert.equal(strideOf(1000 / 60), 1);
  });

  it('draws every refresh of a display a hair under 60 Hz', () => {
    assert.equal(strideOf(1000 / 59.94), 1);
  });

  it('draws every second refresh at 120 Hz', () => {
    assert.equal(strideOf(1000 / 120), 2);
  });

  it('keeps a whole stride where the rate does not divide the refresh', () => {
    assert.equal(strideOf(1000 / 144), 2);
    assert.equal(strideOf(1000 / 90), 1);
  });

  it('draws every fourth refresh at 240 Hz', () => {
    assert.equal(strideOf(1000 / 240), 4);
  });
});

describe('createPace', () => {
  it('draws the first animation frame it is asked about', () => {
    assert.equal(createPace().due(0), true);
  });

  it('draws every frame of a 60 Hz display', () => {
    assert.equal(drawnOf(1000 / 60, 120), 120);
  });

  it('draws half the frames of a 120 Hz display', () => {
    assert.equal(drawnOf(1000 / 120, 240), 120);
  });

  it('draws every frame a slow GPU spaces by its own time', () => {
    assert.equal(drawnOf(41, 60), 60);
  });

  it('keeps its stride through one long gap, as a hidden tab leaves', () => {
    const pace = createPace();
    const refresh = 1000 / 120;
    for (let index = 0; index < 40; index++) pace.due(index * refresh);
    const back = 40 * refresh + 60_000;
    const drawn = Array.from({ length: 40 }, (_, index) =>
      pace.due(back + index * refresh),
    ).filter(Boolean).length;
    assert.equal(drawn, 20);
  });
});
