import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import {
  type Doors,
  type DoorWall,
  leafLine,
  type Pose,
  type Slants,
  STRAIGHT,
  type Walls,
} from '@/cube/entities/world';

import { sighted } from './sighting';

const has = (list: readonly string[], x: bigint, y: bigint, side: string) =>
  list.includes(`${String(x)}/${String(y)}/${side}`);
const inside = (x: bigint, y: bigint) => x >= 0n && y >= 0n && x < 4n && y < 4n;

/** Floor 3, four rooms across, open only where `open` names a wall and doored where `doors` does. */
function plan(
  open: readonly string[],
  doors: readonly string[] = [],
): Walls & Doors {
  return {
    isOpenEast: (_, x, y) =>
      inside(x, y) && inside(x + 1n, y) && has(open, x, y, 'e'),
    isOpenSouth: (_, x, y) =>
      inside(x, y) && inside(x, y + 1n) && has(open, x, y, 's'),
    isDoor: ({ x, y, isEast }) => has(doors, x, y, isEast ? 'e' : 's'),
  };
}

/** The eye in room `(x, y)` of floor 3, halfway across and `v` down it, looking `yaw`. */
const eye = (x: bigint, y: bigint, yaw: number, v = 0.5): Pose => ({
  n: 3,
  x,
  y,
  u: 0.5,
  v,
  yaw,
  elevation: 0,
  eyeAbove: 1,
  scale: 1,
});

const wallNames = (walls: readonly DoorWall[]): string[] =>
  walls
    .map(
      ({ x, y, isEast }) => `${String(x)}/${String(y)}/${isEast ? 'e' : 's'}`,
    )
    .toSorted();
const names = ({ rooms, sides, crossed }: ReturnType<typeof sighted>) => ({
  rooms: rooms.map(({ x, y }) => `${String(x)}/${String(y)}`).toSorted(),
  sides: wallNames(sides),
  crossed: wallNames(crossed),
});

const NARROW = { across: 0.2, reach: 24 };
/** One line of sight. */
const RAY = { across: 0, reach: 24 };
const EAST = 0;
const WEST = Math.PI;
const OPEN = {
  n: 3,
  x: 0n,
  y: 0n,
  isEast: true,
  toward: 1 as const,
  angle: Math.PI / 2,
};

describe('what one look takes in of a floor', () => {
  it('sees through a way to the wall behind it, and not round the corner', () => {
    // (0,0) opens east to (1,0), which opens south to (1,1).
    const walls = plan(['0/0/e', '1/0/s']);
    const seen = names(sighted(walls, eye(0n, 0n, EAST), NARROW, null));
    assert.deepEqual(seen.rooms, ['0/0', '1/0']);
    assert.deepEqual(seen.sides, ['0/0/e', '1/0/e']);
    assert.deepEqual(seen.crossed, [], 'no door was gone through');
  });

  it('sees the wall it faces, and nothing of the room behind its back', () => {
    const walls = plan(['0/0/e']);
    const seen = names(sighted(walls, eye(0n, 0n, WEST), NARROW, null));
    assert.deepEqual(seen.rooms, ['0/0']);
    assert.deepEqual(seen.sides, ['-1/0/e']);
  });

  it('only marks players in the current field of view, including in the same room', () => {
    const pose = eye(1n, 0n, 2 * Math.PI);
    const { sees } = sighted(
      plan(['1/0/e']),
      pose,
      { across: 1, reach: 1 },
      null,
    );
    assert.ok(sees(pose));
    assert.ok(sees({ ...pose, u: 0.75 }));
    assert.ok(!sees({ ...pose, u: 0.25 }));
    assert.ok(!sees({ ...pose, u: 0.6, v: 0.9 }));
    assert.ok(!sees({ ...pose, n: 4 }));
    assert.ok(!sees({ ...pose, x: 2n, u: 0.8 }));
    // During interpolation, u can be negative relative to the next room.
    assert.ok(sees({ ...pose, x: 2n, u: -0.1 }));
  });

  it('checks the player’s line through a doorway even in a visible room', () => {
    const walls = plan([], ['0/0/e']);
    const pose = eye(0n, 0n, EAST, DOORWAY_CUT.middle);
    const player = { ...pose, x: 1n };
    const wide = { across: 2, reach: 3 };
    const open = sighted(walls, pose, wide, OPEN);
    assert.ok(open.sees(player));
    assert.ok(!open.sees({ ...player, v: 0.02 }));
    assert.ok(!sighted(walls, pose, wide, null).sees(player));
    assert.ok(!sighted(walls, pose, wide, { ...OPEN, angle: 0 }).sees(player));
  });

  it('hides a player behind the open leaf even on the same side of the wall', () => {
    const { hinge, edge } = leafLine(OPEN);
    const pose = { ...eye(1n, 0n, Math.PI / 2, hinge - 0.04), u: 0.07 };
    const walls = plan([], ['0/0/e']);
    const { sees } = sighted(walls, pose, NARROW, OPEN);
    assert.ok(!sees({ ...pose, v: hinge + 0.04 }));
    assert.ok(sees({ ...pose, v: hinge - 0.02 }));
    const clear = { ...pose, u: edge[1] + 0.05 };
    assert.ok(
      sighted(walls, clear, NARROW, OPEN).sees({ ...clear, v: hinge + 0.04 }),
    );
  });

  it('stops at a door, which it sees', () => {
    const walls = plan(['0/0/e'], ['0/0/e']);
    const seen = names(sighted(walls, eye(0n, 0n, EAST), NARROW, null));
    assert.deepEqual(seen.rooms, ['0/0']);
    assert.deepEqual(seen.sides, ['0/0/e']);
    assert.deepEqual(seen.crossed, []);
  });

  it('looks at the open sides of a hall that lie along its rays, and not at a wall they pass by', () => {
    const rows = [0, 1, 2, 3].map(String);
    const along = ['0', '1'].flatMap((x) => rows.map((y) => `${x}/${y}/s`));
    const between = rows.map((y) => `0/${y}/e`);
    const down = { ...eye(0n, 0n, Math.PI / 2), u: 0.98 };
    const betweenSeen = (open: readonly string[]) =>
      names(
        sighted(plan([...along, ...open]), down, NARROW, null),
      ).sides.filter((side) => between.includes(side));
    assert.deepEqual(betweenSeen(between), between);
    const nearer = between.slice(0, 2);
    assert.deepEqual(betweenSeen(nearer), nearer);
  });

  it('reaches no further than its reach', () => {
    const walls = plan(['0/0/e', '1/0/e', '2/0/e']);
    const seen = names(
      sighted(walls, eye(0n, 0n, EAST), { across: 0.2, reach: 1.4 }, null),
    );
    assert.deepEqual(seen.rooms, ['0/0', '1/0']);
    assert.deepEqual(seen.sides, ['0/0/e']);
  });

  it('takes in a wide view’s walls on either hand', () => {
    const seen = names(
      sighted(plan([]), eye(1n, 1n, EAST), { across: 2, reach: 24 }, null),
    );
    assert.deepEqual(seen.rooms, ['1/1']);
    assert.deepEqual(seen.sides, ['1/0/s', '1/1/e', '1/1/s']);
  });

  it('stops at a slanted wall, and so looks at both the sides it joins', () => {
    const slants: Slants = {
      ...STRAIGHT,
      cutsOf: ({ x, y }) =>
        x === 0n && y === 0n ? [{ corner: 0, beyond: null }] : [],
    };
    const walls = { ...plan([]), slants };
    const pose = eye(0n, 0n, Math.PI / 4);
    const { sees, ...seen } = sighted(walls, pose, RAY, null);
    assert.deepEqual(names({ sees, ...seen }), {
      rooms: ['0/0'],
      sides: ['0/0/e', '0/0/s'],
      crossed: [],
    });
    const wide = sighted(walls, pose, { across: 1, reach: 24 }, null);
    assert.ok(wide.sees({ ...pose, u: 0.7, v: 0.7 }));
    assert.ok(!wide.sees({ ...pose, u: 0.8, v: 0.8 }));
  });

  describe('where a slanted wall opened the corner behind it', () => {
    // (0,0) opens south to (0,1), and that east to (1,1). The corner of (1,0)
    // in the crook of them is (1,1)'s, and the walls that met there are gone.
    const gone = new Set(['0/0/e/1', '1/0/s/0']);
    const slants: Slants = {
      cutsOf: ({ n, x, y }) =>
        x === 1n && y === 0n
          ? [{ corner: 1, beyond: { n, x: 1n, y: 1n } }]
          : [],
      stands: (wall, half) =>
        !gone.has(`${wallNames([wall]).join('/')}/${String(half)}`),
      isBare: () => false,
    };
    const walls = { ...plan(['0/0/s', '0/1/e']), slants };
    const look = (pose: Pose) => names(sighted(walls, pose, RAY, null));

    it('sees through where the walls are gone, into the rooms round it', () => {
      const seen = look(eye(0n, 0n, Math.atan(0.6)));
      assert.deepEqual(seen, {
        rooms: ['0/0', '1/1'],
        sides: ['0/0/e', '1/0/s', '1/1/e'],
        crossed: [],
      });
    });

    it('sees the slanted wall there, and nothing of its room', () => {
      const seen = look(eye(0n, 0n, -Math.atan(0.2), 0.9));
      assert.deepEqual(seen.rooms, ['0/0', '1/1']);
      assert.deepEqual(seen.sides, ['0/0/e', '1/0/s']);
    });

    it('stops at the half of a wall still there', () => {
      assert.deepEqual(look(eye(0n, 0n, EAST, 0.3)).rooms, ['0/0']);
    });

    it('is in the room that has the corner, standing there', () => {
      const pose = { ...eye(1n, 0n, EAST, 0.9), u: 0.1 };
      assert.deepEqual(look(pose).rooms, ['1/1']);
    });
  });

  it('sees through a door held open, inside its doorway alone', () => {
    const walls = plan([], ['0/0/e']);
    const middle = eye(0n, 0n, EAST, DOORWAY_CUT.middle);
    const through = names(sighted(walls, middle, RAY, OPEN));
    assert.deepEqual(through.rooms, ['0/0', '1/0']);
    assert.deepEqual(through.sides, ['0/0/e', '1/0/e']);
    assert.deepEqual(through.crossed, ['0/0/e']);
    const beside = names(sighted(walls, eye(0n, 0n, EAST, 0.02), RAY, OPEN));
    assert.deepEqual(beside.rooms, ['0/0']);
    assert.deepEqual(beside.sides, ['0/0/e']);
  });
});
