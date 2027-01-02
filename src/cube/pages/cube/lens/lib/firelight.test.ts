import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Firelight } from '@/cube/features/happenings';

import { litFrom } from './firelight';

const room = { n: 9, x: 40n, y: 40n };
const fire = (over: Partial<Firelight> = {}): Firelight => ({
  room,
  hangs: [0.5, 0.3, 0.5],
  shines: 1,
  flickers: 1,
  ...over,
});

describe('the fire that lights a frame', () => {
  it('is none where nothing burns', () => {
    assert.deepEqual(litFrom(room, []), [0, 0, 0, 0]);
    assert.deepEqual(litFrom(room, [fire({ shines: 0 })]), [0, 0, 0, 0]);
  });

  it('is told in the frame of the room it is seen from', () => {
    assert.deepEqual(litFrom(room, [fire()]), [0.5, 0.3, 0.5, 1]);
    const west = { ...room, x: 39n };
    assert.deepEqual(litFrom(west, [fire()]), [1.5, 0.3, 0.5, 1]);
  });

  it('is the one that reaches the room the most, whatever their order', () => {
    const next = fire({ room: { ...room, x: 41n } });
    const far = fire({ room: { ...room, x: 45n } });
    const here = fire({ shines: 0.4 });
    for (const fires of [
      [next, here, far],
      [far, next, here],
    ]) {
      assert.equal(litFrom(room, fires)[3], 0.4);
    }
    assert.equal(litFrom(room, [far, next])[0], 1.5);
  });

  it('flickers, and stays the same one as another flares over it', () => {
    for (const [flickers, over] of [
      [0.6, 1.4],
      [1, 0.6],
    ] as const) {
      const aside = fire({ hangs: [0.6, 0.3, 0.5], flickers: over });
      assert.deepEqual(litFrom(room, [aside, fire({ flickers })]), [
        0.5,
        0.3,
        0.5,
        flickers,
      ]);
    }
  });
});
