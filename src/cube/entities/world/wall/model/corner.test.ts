import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Room } from '../../room';
import {
  isAcross,
  isPast,
  onItsFloor,
  outOfWalls,
  type Slants,
  STRAIGHT,
  throughCorners,
} from './corner';

const ROOM: Room = { n: 9, x: 40n, y: 50n };
const NEXT: Room = { n: 9, x: 41n, y: 50n };

/** A floor whose one slanted wall runs across the south-east corner of `ROOM`, and what is behind it. */
const cutTo = (beyond: Room | null): Slants => ({
  ...STRAIGHT,
  cutsOf: ({ x, y }) =>
    x === ROOM.x && y === ROOM.y ? [{ corner: 0, beyond }] : [],
});

describe('onItsFloor', () => {
  it('tells a place past a slanted wall by the room beside that has it', () => {
    const at = { ...ROOM, u: 0.75, v: 0.875 };
    assert.deepEqual(onItsFloor(cutTo(NEXT), at), {
      ...NEXT,
      u: -0.25,
      v: 0.875,
    });
    assert.equal(isAcross(cutTo(NEXT), at), true);
  });

  it('leaves every other place as it is', () => {
    for (const [slants, u] of [
      [cutTo(NEXT), 0.25],
      [cutTo(null), 0.75],
      [STRAIGHT, 0.75],
    ] as const) {
      const at = { ...ROOM, u, v: 0.875 };
      assert.deepEqual(onItsFloor(slants, at), at);
      assert.equal(isAcross(slants, at), false);
    }
  });
});

describe('throughCorners', () => {
  const SOUTH: Room = { n: 9, x: 40n, y: 51n };

  it('gives each of the two rooms beside a corner the other, whichever has it', () => {
    for (const owner of [NEXT, SOUTH]) {
      assert.deepEqual(throughCorners(cutTo(owner), NEXT), [SOUTH]);
      assert.deepEqual(throughCorners(cutTo(owner), SOUTH), [NEXT]);
    }
  });

  it('gives none through a corner walled in, nor to the room it is cut off from', () => {
    assert.deepEqual(throughCorners(cutTo(null), NEXT), []);
    assert.deepEqual(throughCorners(cutTo(NEXT), ROOM), []);
    assert.deepEqual(throughCorners(STRAIGHT, NEXT), []);
  });
});

describe('outOfWalls', () => {
  it('brings whoever is walled in out in front of the wall', () => {
    for (const [u, v] of [
      [0.99, 0.99],
      [0.75, 0.8],
      [0.55, 0.96],
    ] as const) {
      const out = outOfWalls(cutTo(null), { ...ROOM, u, v }, 0.06);
      assert.equal(isPast(out, 0, 0.0599), false);
      assert.equal(isPast(out, 0, 0.0601), true);
      assert.ok(Math.abs(out.u - out.v - (u - v)) < 1e-9);
    }
  });

  it('leaves whoever stands clear of it, or on the floor behind it', () => {
    const middle = { ...ROOM, u: 0.5, v: 0.5 };
    assert.equal(outOfWalls(cutTo(null), middle, 0.06), middle);
    const across = { ...ROOM, u: 0.9, v: 0.9 };
    assert.equal(outOfWalls(cutTo(NEXT), across, 0.06), across);
  });
});
