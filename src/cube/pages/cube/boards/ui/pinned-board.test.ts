import assert from 'node:assert/strict';
import test from 'node:test';

import { type Pinned, UNALTERED } from '@/cube/entities/ledger';
import { type Pose, roomKey } from '@/cube/entities/world';
import type { PinSpot } from '@/cube/features/decor';

import type { Cry } from '../../pinned';
import { pinnedAt } from './pinned-board';

const AT = { n: 4, x: 1n, y: 1n, u: 0.5, v: 0.5 };
const POSE: Pose = { ...AT, eyeAbove: 0.3, yaw: 0, elevation: 0, scale: 1 };
const ROOM = { n: 4, x: 2n, y: 1n };
const SPOT: PinSpot = {
  at: { u: 0.2, v: 0.1 },
  facing: { u: 0, v: 1 },
  hungAt: 0.3,
  stall: { least: [0, 0, 0], most: [0.3, 0.46, 0.3] },
};
/** A clock that runs true and stood at the start of its night at the epoch. */
const PACE = { speedup: 1, stoodAt: 20, isBackwards: false };

/** Every cry heard, or about to be, in the first hour of the night of the drawing `pinned`. */
function criesOf(pinned: Pinned): Cry[] {
  const hung = pinnedAt(
    POSE,
    [{ room: ROOM, pace: PACE }],
    new Map([[roomKey(ROOM), SPOT]]),
    () => ({ data: new ArrayBuffer(0), ranges: [] }),
  );
  const drawings = new Map([[roomKey(ROOM), pinned]]);
  const world = { ...UNALTERED, drawings };
  return Array.from({ length: 360 }, (_, nth) =>
    hung({ world, epochMs: nth * 10_000, drawingOf: () => [] }, (sheets) =>
      sheets.map(({ id, scenery }) => ({
        id,
        scenery,
        image: () => {
          throw new Error('Nobody looks');
        },
      })),
    ),
  ).flatMap(({ cries }) => cries);
}

await test('a drawing cries by night from where it hangs', () => {
  const cries = criesOf({ pinnedAt: 1 });
  assert.ok(cries.length > 100, String(cries.length));
  for (const { cue, room, source } of cries) {
    assert.deepEqual([cue, room, source], ['cry', ROOM, [0.2, 0.3, 0.1]]);
  }
});

await test('one given a creature, or taken off the wall, is silent', () => {
  assert.deepEqual(criesOf({ pinnedAt: 1, fate: 'retired' }), []);
  assert.deepEqual(criesOf({ pinnedAt: 1, fate: 'hidden' }), []);
});
