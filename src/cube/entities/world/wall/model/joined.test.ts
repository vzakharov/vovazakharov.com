import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Sides } from '@/cube/shared/lib/sides';

import { type Room, roomKey } from '../../room';
import { type Slants, STRAIGHT } from './corner';
import { joinedTo } from './joined';
import { slantsOf } from './slant';
import { pathWalls } from './walls.test-kit';

/** A room `east` and `south` of one far from the edges of its floor. */
const at = (east: number, south: number): Room => ({
  n: 30,
  x: 1000n + BigInt(east),
  y: 1000n + BigInt(south),
});

/**
 * A staircase down and to the east. Its bends (2, 2) and (0, 1) take the near
 * quarters of (2, 1) and (0, 2) from them.
 */
const STAIRS = [at(0, 0), at(0, 1), at(1, 1), at(1, 2), at(2, 2), at(2, 3)];
const NONE: Sides = [false, false, false, false];

const slants = slantsOf(pathWalls(STAIRS), {
  hasDoor: () => false,
  isSquare: () => false,
  tunnelCornerOf: () => null,
});

const suite =
  (...rooms: Room[]) =>
  (key: string): boolean =>
    rooms.some((room) => roomKey(room) === key);

const joined = (room: Room, among: Slants, ...others: Room[]) =>
  joinedTo(room, among, suite(room, ...others));

describe('joinedTo', () => {
  it('tells which sides and which corners between them go on', () => {
    const { beside, across } = joined(at(0, 0), STRAIGHT, at(1, 0), at(1, 1));
    assert.deepEqual(beside, [
      [true, false, false, false],
      [true, false, false, false],
    ]);
    assert.deepEqual(across, [true, false, false, false]);
  });

  it('is alone among rooms that are not its suite’s', () => {
    assert.deepEqual(joined(at(1, 1), slants), {
      beside: [NONE, NONE],
      across: NONE,
    });
  });

  it('goes on past a slanted wall to the room that has what is behind it', () => {
    // The corner cut off (2, 1) is a part of the staircase's room (2, 2).
    const own = joined(at(2, 1), slants, at(2, 2));
    assert.deepEqual(own.across, [false, true, false, false]);
    const across = joined(at(1, 2), slants, at(2, 2));
    assert.deepEqual(across.across, [false, false, false, true]);
    const other = joined(at(1, 2), slants, at(2, 1));
    assert.deepEqual(other.across, NONE);
  });

  it('is joined through the half of a side that is its suite’s', () => {
    // East of (1, 1) is (2, 1), its south-west quarter (2, 2)'s.
    const { beside } = joined(at(1, 1), slants, at(2, 2));
    assert.deepEqual(beside, [NONE, [true, false, false, false]]);
  });

  it('is joined to what it has of the square beside it, whoever that is', () => {
    const { beside } = joined(at(2, 2), slants);
    assert.deepEqual(beside, [[false, false, false, true], NONE]);
  });

  it('is not joined across a corner walled in', () => {
    // The bend (0, 1) cuts its own closed corner, which nobody has.
    const { across } = joined(at(0, 1), slants, at(-1, 2));
    assert.deepEqual(across, NONE);
    const beyond = joined(at(-1, 2), slants, at(0, 1));
    assert.deepEqual(beyond.across, NONE);
  });
});
