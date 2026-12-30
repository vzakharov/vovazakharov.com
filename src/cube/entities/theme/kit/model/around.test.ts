import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NINE_ROOMS, type WallsAround, wallWords } from './around';

const OPEN: WallsAround = {
  standsEast: () => false,
  standsSouth: () => false,
  slant: () => null,
};

/** The words of rooms with no wall about them but what `over` says. */
const wordsOf = (over: Partial<WallsAround>) => wallWords({ ...OPEN, ...over });

/** The word of rooms among which one half of one room's east wall stands. */
const eastBits = (...which: Parameters<WallsAround['standsEast']>) =>
  wordsOf({ standsEast: (...at) => String(at) === String(which) }).wallBits;

/** The same of a south wall. */
const southBits = (...which: Parameters<WallsAround['standsSouth']>) =>
  wordsOf({ standsSouth: (...at) => String(at) === String(which) }).wallBits;

/** The words of rooms among which one has `slant`. */
const slantedAt = (
  which: readonly [number, number],
  slant: ReturnType<WallsAround['slant']>,
) =>
  wordsOf({
    slant: (...at) => (String(at) === String(which) ? slant : null),
  });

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
    assert.deepEqual(wordsOf({}), { wallBits: 0, slantBits: 0 });
  });

  it('has walls and slants everywhere side by side, unsigned', () => {
    const full = wallWords({
      standsEast: () => true,
      standsSouth: () => true,
      slant: () => ({ corner: 3, givenThrough: 0 }),
    });
    assert.deepEqual(full, { wallBits: 2 ** 28 - 1, slantBits: 2 ** 32 - 1 });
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

  it('tells a slant by its corner and by who has the floor behind it', () => {
    const own = (slant: ReturnType<WallsAround['slant']>) => {
      const { wallBits, slantBits } = slantedAt([0, 0], slant);
      assert.equal(slantBits, 0);
      return wallBits / 2 ** 24;
    };
    assert.equal(own({ corner: 0, givenThrough: null }), 0b0100);
    assert.equal(own({ corner: 2, givenThrough: null }), 0b0110);
    assert.equal(own({ corner: 1, givenThrough: 1 }), 0b1001);
    assert.equal(own({ corner: 1, givenThrough: 2 }), 0b1101);
    assert.equal(own({ corner: 3, givenThrough: 0 }), 0b1111);
  });

  it('gives each room around its own four bits', () => {
    const others = NINE_ROOMS.filter((_, place) => place !== 4);
    assert.deepEqual(
      others.map((which) => slantedAt(which, { corner: 1, givenThrough: 2 })),
      others.map((_, place) => ({
        wallBits: 0,
        slantBits: 0b1101 * 2 ** (4 * place),
      })),
    );
  });
});
