import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Doors, Walls } from '@/cube/entities/world';

import { carried } from './carried';
import { FOUND_NONE, placeOf, wallKey } from './found';

/** Rooms on floor 5, `[x, y]`. */
type At = readonly [x: number, y: number];
const room = ([x, y]: At) => ({ n: 5, x: BigInt(x), y: BigInt(y) });
const keys = (rooms: readonly At[]) =>
  rooms.map((at) => placeOf(room(at))).toSorted();
const east = (at: At) => wallKey({ ...room(at), isEast: true });

/** Walls all over, but for the ways east out of `open`, and a door in the one out of `doors`. */
const plan = (
  open: readonly At[],
  doors: readonly At[] = [],
): Walls & Doors => ({
  isOpenEast: (_, x, y) => keys(open).includes(placeOf({ x, y })),
  isOpenSouth: () => false,
  isDoor: ({ isEast, ...at }) => isEast && keys(doors).includes(placeOf(at)),
});

/** The rooms a map has, stood in or only seen. */
type Made = { walked: readonly At[]; seen?: readonly At[] };
/** What the map `made` in another maze is in that of `walls`. */
const now = (walls: Walls & Doors, { walked, seen = [] }: Made) => {
  const { rooms, ...rest } = carried(walls, {
    ...FOUND_NONE,
    rooms: [...walked, ...seen].map((at) => room(at)),
    walked: walked.map((at) => room(at)),
  });
  return {
    ...rest,
    rooms: rooms.map((at) => placeOf(at)).toSorted(),
    walls: new Set(rest.walls.map((wall) => wallKey(wall))),
    crossed: rest.crossed.map((wall) => wallKey(wall)),
  };
};

describe('a map carried into another maze', () => {
  it('has every room stood in, and the walls now across the walk', () => {
    const walked: At[] = [
      [0, 0],
      [1, 0],
      [2, 0],
    ];
    const { rooms, walls, crossed } = now(plan([[0, 0]]), { walked });
    assert.deepEqual(rooms, keys(walked));
    assert.deepEqual(crossed, [east([0, 0])]);
    assert.ok(walls.has(east([1, 0])));
    assert.ok(!walls.has(east([0, 0])));
  });

  it('has a room only seen while rooms of the map join it to one stood in', () => {
    const open: At[] = [
      [0, 0],
      [1, 0],
      [3, 0],
      [5, 0],
    ];
    const { rooms } = now(plan(open), {
      walked: [[0, 0]],
      // The last two are joined to each other alone.
      seen: [
        [1, 0],
        [2, 0],
        [3, 0],
        [4, 0],
      ],
    });
    const joined: At[] = [
      [0, 0],
      [1, 0],
      [2, 0],
    ];
    assert.deepEqual(rooms, keys(joined));
  });

  it('does not see through a door', () => {
    const { rooms, walls } = now(plan([], [[0, 0]]), {
      walked: [[0, 0]],
      seen: [[1, 0]],
    });
    assert.deepEqual(rooms, keys([[0, 0]]));
    assert.ok(walls.has(east([0, 0])));
  });

  it('leaves a way on to a room it never had untold', () => {
    const { rooms, walls, crossed } = now(plan([[0, 0]]), {
      walked: [[0, 0]],
    });
    assert.deepEqual(rooms, keys([[0, 0]]));
    assert.ok(!walls.has(east([0, 0])));
    assert.deepEqual(crossed, []);
  });
});
