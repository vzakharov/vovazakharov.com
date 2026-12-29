import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { createPace, type Pace, pacedLoop, strideOf } from './pace';

/** How many `pace` draws of `count` animation frames `everyMs` apart, the first at `start`. */
const drawnBy = (
  pace: Pace,
  everyMs: number,
  count: number,
  start = 0,
): number =>
  Array.from({ length: count }, (_, index) =>
    pace.due(start + index * everyMs),
  ).filter(Boolean).length;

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
    assert.equal(drawnBy(createPace(), 1000 / 60, 120), 120);
  });

  it('draws half the frames of a 120 Hz display', () => {
    assert.equal(drawnBy(createPace(), 1000 / 120, 240), 120);
  });

  it('draws every frame a slow GPU spaces by its own time', () => {
    assert.equal(drawnBy(createPace(), 41, 60), 60);
  });

  it('draws every frame while the clock stands still', () => {
    assert.equal(drawnBy(createPace(), 0, 60), 60);
  });

  it('keeps its stride through one long gap, as a hidden tab leaves', () => {
    const pace = createPace();
    const refresh = 1000 / 120;
    drawnBy(pace, refresh, 40);
    const back = 40 * refresh + 60_000;
    assert.equal(drawnBy(pace, refresh, 40, back), 20);
  });

  it('draws every frame of a clock that stands still', () => {
    assert.equal(drawnBy(createPace(), 0, 200), 200);
  });

  it('draws every frame from the moment its clock stops, and keeps its stride once it goes on', () => {
    const pace = createPace();
    const refresh = 1000 / 120;
    drawnBy(pace, refresh, 40);
    assert.equal(drawnBy(pace, 0, 5, 39 * refresh), 5);
    assert.equal(drawnBy(pace, refresh, 40, 40 * refresh), 20);
  });
});

describe('pacedLoop', () => {
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis;
  afterEach(() => {
    Object.assign(globalThis, { requestAnimationFrame, cancelAnimationFrame });
  });

  it('calls for every second frame at 120 Hz, until it is stopped', () => {
    const asked = new Map<number, FrameRequestCallback>();
    let id = 0;
    Object.assign(globalThis, {
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        id += 1;
        asked.set(id, callback);
        return id;
      },
      cancelAnimationFrame: (cancelled: number) => {
        asked.delete(cancelled);
      },
    });
    const refresh = (time: number): void => {
      const due = [...asked.values()];
      asked.clear();
      for (const callback of due) callback(time);
    };
    let calls = 0;
    const loop = pacedLoop(() => {
      calls += 1;
    });
    loop.start();
    for (let frame = 0; frame < 240; frame += 1) refresh((frame * 1000) / 120);
    assert.equal(calls, 120);
    loop.stop();
    refresh(2000);
    assert.equal(calls, 120);
    assert.equal(asked.size, 0);
  });
});
