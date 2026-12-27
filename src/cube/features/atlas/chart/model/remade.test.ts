import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FOUND_NONE, placeOf, wallKey } from './found';
import { type Plan, remade } from './remade';

/** Rooms on floor 5, `[x, y]`. */
type At = readonly [x: number, y: number];
const room = ([x, y]: At) => ({ n: 5, x: BigInt(x), y: BigInt(y) });
const keys = (rooms: readonly At[]) =>
  rooms.map((at) => placeOf(room(at))).toSorted();
const east = (at: At) => wallKey({ ...room(at), isEast: true });

/** Walls all over, but for the ways east out of `open`, a door in those out of `doors`, and a portal in those out of `portals`. */
const plan = (
  open: readonly At[],
  doors: readonly At[] = [],
  portals: readonly At[] = [],
): Plan => ({
  isOpenEast: (_, x, y) => keys(open).includes(placeOf({ x, y })),
  isOpenSouth: () => false,
  isDoor: ({ isEast, ...at }) =>
    isEast && keys([...doors, ...portals]).includes(placeOf(at)),
  isPortal: (at) => keys(portals).includes(placeOf(at)),
});

/** The rooms a map has, stood in or only seen, and those the door east out of was opened. */
type Made = Partial<Record<'walked' | 'seen' | 'opened', readonly At[]>>;
/** What the map `made` in another maze is in that of `walls`. */
const now = (walls: Plan, { walked = [], seen = [], opened = [] }: Made) => {
  const made = remade(walls, {
    ...FOUND_NONE,
    rooms: [...walked, ...seen].map((at) => room(at)),
    opened: opened.map((at) => ({ ...room(at), isEast: true })),
    walked: walked.map((at) => room(at)),
  });
  const keysOf = (kind: 'walls' | 'opened' | 'portals' | 'crossed') =>
    new Set(made[kind].map((wall) => wallKey(wall)));
  return {
    rooms: made.rooms.map((at) => placeOf(at)).toSorted(),
    walls: keysOf('walls'),
    opened: keysOf('opened'),
    portals: keysOf('portals'),
    crossed: keysOf('crossed'),
  };
};

describe('a map made in another maze', () => {
  it('has every room stood in, and the walls now across the walk', () => {
    const walked: At[] = [
      [0, 0],
      [1, 0],
      [2, 0],
    ];
    const { rooms, walls, crossed } = now(plan([[0, 0]]), { walked });
    assert.deepEqual(rooms, keys(walked));
    assert.deepEqual(crossed, new Set([east([0, 0])]));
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

  it('has a door opened, opened while it is there, and what it lets through to', () => {
    const made: Made = {
      walked: [[0, 0]],
      seen: [[1, 0]],
      opened: [[0, 0]],
    };
    const { rooms, opened, portals } = now(plan([], [[0, 0]]), made);
    assert.deepEqual(opened, new Set([east([0, 0])]));
    assert.equal(portals.size, 0);
    assert.equal(rooms.length, 2);
    const gone = now(plan([]), made);
    assert.equal(gone.opened.size, 0);
    assert.ok(gone.walls.has(east([0, 0])));
  });

  it('has a door opened as a portal found where it is one now', () => {
    const { rooms, portals, crossed } = now(plan([], [], [[0, 0]]), {
      walked: [[0, 0]],
      seen: [[1, 0]],
      opened: [[0, 0]],
    });
    assert.deepEqual(portals, new Set([east([0, 0])]));
    assert.equal(rooms.length, 2, 'it is a door too, while it leads nowhere');
    assert.deepEqual(crossed, new Set([east([0, 0])]));
  });

  it('does not see through a door never opened', () => {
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
    assert.equal(crossed.size, 0);
  });
});
