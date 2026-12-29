import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sides } from '@/cube/shared/lib/sides';

import { NINE_ROOMS, type WallsAround, wallWords } from './around';

const NONE: Sides = [false, false, false, false];
const ALL: Sides = [true, true, true, true];

const OPEN: WallsAround = {
  standsEast: () => false,
  standsSouth: () => false,
  cuts: () => NONE,
  past: NONE,
};

/** The words of rooms with no wall about them but what `over` says. */
const wordsOf = (over: Partial<WallsAround>) => wallWords({ ...OPEN, ...over });

/** The word of rooms among which one half of one room's east wall stands. */
const eastBits = (...which: Parameters<WallsAround['standsEast']>) =>
  wordsOf({ standsEast: (...at) => String(at) === String(which) }).wallBits;

/** The same of a south wall. */
const southBits = (...which: Parameters<WallsAround['standsSouth']>) =>
  wordsOf({ standsSouth: (...at) => String(at) === String(which) }).wallBits;

/** The word of rooms among which one is cut across all its corners. */
const cutBitsOf = (which: readonly [number, number]) =>
  wordsOf({
    cuts: (...at) => (String(at) === String(which) ? ALL : NONE),
  }).cutBits;

describe('NINE_ROOMS', () => {
  it('runs row by row from the north-west room, the room itself fifth', () => {
    assert.deepEqual(NINE_ROOMS[0], [-1, -1]);
    assert.deepEqual(NINE_ROOMS[1], [0, -1]);
    assert.deepEqual(NINE_ROOMS[4], [0, 0]);
    assert.deepEqual(NINE_ROOMS[8], [1, 1]);
  });
});

describe('wallWords', () => {
  it('has nothing to tell of rooms with no wall about them', () => {
    assert.deepEqual(wordsOf({}), { wallBits: 0, cutBits: 0 });
  });

  it('fills both words with walls everywhere, unsigned', () => {
    const full = wallWords({
      standsEast: () => true,
      standsSouth: () => true,
      cuts: () => ALL,
      past: ALL,
    });
    assert.deepEqual(full, { wallBits: 2 ** 32 - 1, cutBits: 2 ** 32 - 1 });
  });

  it('counts the halves of a line from the north of the row before', () => {
    // The room's west side is its west neighbour's east one.
    assert.equal(eastBits(-1, -1, 0), 2 ** 0);
    assert.equal(eastBits(-1, 0, 1), 2 ** 3);
    assert.equal(eastBits(0, 0, 0), 2 ** 8);
    assert.equal(eastBits(0, 1, 1), 2 ** 11);
  });

  it('has the lines crossed going south after those crossed going east', () => {
    assert.equal(southBits(-1, -1, 0), 2 ** 12);
    assert.equal(southBits(0, 0, 0), 2 ** 20);
    assert.equal(southBits(1, 0, 1), 2 ** 23);
  });

  it('tells the room’s own cut corners from those its floor goes past', () => {
    const own = wordsOf({
      cuts: (east, south) =>
        east === 0 && south === 0 ? [true, false, false, false] : NONE,
    });
    assert.deepEqual(own, { wallBits: 2 ** 24, cutBits: 0 });
    assert.deepEqual(wordsOf({ past: [false, true, false, false] }), {
      wallBits: 2 ** 29,
      cutBits: 0,
    });
  });

  it('gives each room around its own four corners', () => {
    const others = NINE_ROOMS.filter((_, place) => place !== 4);
    assert.deepEqual(
      others.map((which) => cutBitsOf(which)),
      others.map((_, place) => 0b1111 * 2 ** (4 * place)),
    );
  });
});
