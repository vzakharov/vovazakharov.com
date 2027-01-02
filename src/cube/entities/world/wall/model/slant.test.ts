import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import { pick } from '@/kernel/shared/lib/collections';

import { maze } from '../../maze';
import {
  cellsFrom,
  type Room,
  roomKey,
  stepped,
  STEPS,
  wallAcross,
} from '../../room';
import {
  cornerPoint,
  CORNERS,
  halfAt,
  HALVES,
  roomAcross,
  type Slants,
  turnedCorner,
} from './corner';
import { mazeDoored, wallsAround } from './doorway';
import { holeQuarter, quarterAt, under } from './hole';
import { planted } from './planted';
import { seals } from './seals';
import { SLANTS_TOLD_BY, slantsOf } from './slant';
import { opens } from './walls';
import { pathWalls } from './walls.test-kit';

/** A room `east` and `south` of one far from the edges of its floor. */
const at = (east: number, south: number): Room => ({
  n: 30,
  x: 1000n + BigInt(east),
  y: 1000n + BigInt(south),
});

/** A staircase down and to the east: four bends between its two ends. */
const STAIRS = [at(0, 0), at(0, 1), at(1, 1), at(1, 2), at(2, 2), at(2, 3)];

const none = {
  hasDoor: () => false,
  isSquare: () => false,
  tunnelCornerOf: () => null,
};

const slanted = (
  paths: Room[][],
  kept: Partial<Parameters<typeof slantsOf>[1]> = {},
): Slants => slantsOf(pathWalls(...paths), { ...none, ...kept });

const isOne = (room: Room) => (other: Room) => roomKey(other) === roomKey(room);

/** The staircase, `rooms` of it a tunnel's that are cut across their corner 3. */
const tunnelled = (rooms: Room[]): Slants =>
  slanted([STAIRS], {
    tunnelCornerOf: (room) => (rooms.some(isOne(room)) ? 3 : null),
  });

describe('slantsOf', () => {
  it('cuts each bend of a staircase across its closed corner', () => {
    const { cutsOf } = slanted([STAIRS]);
    assert.deepEqual(cutsOf(at(0, 1)), [{ corner: 1, beyond: null }]);
    assert.deepEqual(cutsOf(at(1, 1)), [{ corner: 3, beyond: null }]);
    assert.deepEqual(cutsOf(at(1, 2)), [{ corner: 1, beyond: null }]);
    assert.deepEqual(cutsOf(at(2, 2)), [{ corner: 3, beyond: null }]);
    assert.deepEqual(cutsOf(at(0, 0)), []);
  });

  it('runs the line on across the corner of the room between two bends', () => {
    const { cutsOf, stands, isBare } = slanted([STAIRS]);
    assert.deepEqual(cutsOf(at(2, 1)), [{ corner: 1, beyond: at(2, 2) }]);
    assert.deepEqual(cutsOf(at(0, 2)), [{ corner: 3, beyond: at(0, 1) }]);
    const west = wallAcross(at(2, 1), STEPS[2]);
    assert.equal(stands(west, 0), true);
    assert.equal(stands(west, 1), false);
    const south = wallAcross(at(2, 1), STEPS[1]);
    assert.equal(stands(south, 0), false);
    assert.equal(stands(south, 1), true);
    assert.equal(isBare(cornerPoint(at(2, 1), 1)), true);
    assert.equal(isBare(cornerPoint(at(2, 1), 2)), false);
  });

  it('leaves one bend, and two that turn different ways, as they are', () => {
    const { cutsOf } = slanted([[at(0, 0), at(0, 1), at(1, 1), at(1, 2)]]);
    assert.deepEqual(cutsOf(at(0, 1)), []);
    assert.deepEqual(cutsOf(at(1, 1)), []);
  });

  it('cuts the middle one of three bends in a row', () => {
    const { cutsOf } = slanted([STAIRS.slice(0, 5)]);
    assert.equal(cutsOf(at(1, 1)).length, 1);
    assert.equal(cutsOf(at(1, 2)).length, 1);
  });

  it('cuts no room with a door, which breaks the run', () => {
    const { cutsOf } = slanted([STAIRS], { hasDoor: isOne(at(1, 1)) });
    for (const room of STAIRS)
      assert.equal(
        cutsOf(room).length,
        [at(0, 1), at(1, 2)].some(isOne(room)) ? 1 : 0,
        roomKey(room),
      );
  });

  it('takes no corner off a restroom', () => {
    const { cutsOf, stands } = slanted([STAIRS], {
      isSquare: isOne(at(2, 1)),
    });
    assert.deepEqual(cutsOf(at(2, 1)), []);
    assert.equal(stands(wallAcross(at(2, 1), STEPS[1]), 0), true);
    assert.equal(cutsOf(at(1, 1)).length, 1);
  });

  it('gives a closed corner that no other wall reaches to a room beside it', () => {
    const behind = [at(1, 0), at(2, 0), at(2, 1)];
    const { cutsOf, stands, isBare } = slanted([STAIRS, behind]);
    assert.deepEqual(cutsOf(at(1, 1)), [{ corner: 3, beyond: at(1, 0) }]);
    assert.equal(stands(wallAcross(at(1, 1), STEPS[3]), 1), false);
    assert.equal(stands(wallAcross(at(1, 1), STEPS[0]), 0), false);
    assert.equal(isBare(cornerPoint(at(1, 1), 3)), true);
  });

  it('gives it to the dead end of the two', () => {
    const behind = [at(1, -1), at(1, 0), at(2, 0), at(2, 1)];
    const { cutsOf } = slanted([STAIRS, behind]);
    assert.deepEqual(cutsOf(at(1, 1)), [{ corner: 3, beyond: at(2, 1) }]);
  });

  it('walls in the corner it takes off a tunnel, in line with another or not', () => {
    const { cutsOf, stands } = slanted([[at(0, 0), at(0, 1), at(1, 1)]], {
      tunnelCornerOf: (room) => (isOne(at(0, 1))(room) ? 1 : null),
    });
    assert.deepEqual(cutsOf(at(0, 1)), [{ corner: 1, beyond: null }]);
    for (const half of HALVES)
      assert.equal(stands(wallAcross(at(0, 1), STEPS[2]), half), true);
  });

  it('gives a tunnel the corner between two cuts of its own, and none between one and the maze’s', () => {
    const upper = [at(1, 1), at(2, 2)];
    const between = at(2, 1);
    assert.deepEqual(tunnelled(upper).cutsOf(between), [
      { corner: 1, beyond: at(2, 2) },
    ]);
    const mixed = tunnelled(upper.slice(1));
    assert.equal(mixed.cutsOf(at(1, 1)).length, 1);
    assert.equal(mixed.cutsOf(at(2, 2)).length, 1);
    assert.deepEqual(mixed.cutsOf(between), []);
    for (const side of [1, 2] as const)
      for (const half of HALVES)
        assert.equal(
          mixed.stands(wallAcross(between, STEPS[side]), half),
          true,
        );
  });

  it('leaves no half wall with a free end', () => {
    const beside = [at(0, 0), at(-1, 0), at(-1, 1)];
    const { stands, isBare } = slanted([STAIRS, beside]);
    const west = wallAcross(at(0, 1), STEPS[2]);
    assert.equal(stands(west, 0), false);
    assert.equal(stands(west, 1), true);
    assert.equal(isBare(cornerPoint(at(0, 1), 2)), true);
  });

  it('leaves a free end that no slanted wall made', () => {
    const round = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
    const { stands } = slanted([round]);
    assert.equal(stands(wallAcross(at(0, 0), STEPS[1]), 1), true);
  });
});

/** A square of rooms of each of a few floors of the planted world. */
const PATCHES = [
  { n: 9, x: 0n, y: 0n },
  { n: 25, x: 70_000n, y: 9000n },
  { n: 46, x: 1n << 40n, y: 1n << 39n },
].map(({ n, ...cell }) =>
  cellsFrom(cell, 48).map((room): Room => ({ n, ...room })),
);

describe('the planted maze’s slants', () => {
  const walls = mazeDoored(maze(planted));
  const { cutsOf, stands, isBare } = walls.slants;
  const rooms = PATCHES.flat();
  const cut = rooms.filter((room) => cutsOf(room).length > 0);
  const isDeadEnd = (room: Room): boolean =>
    STEPS.filter((step) => opens(walls, room, step)).length === 1;

  it('are on every floor with room for them', () => {
    for (const patch of PATCHES)
      assert.ok(patch.some((room) => cutsOf(room).length > 0));
  });

  it('are none in a build that has them off', () => {
    process.env.NEXT_PUBLIC_CUBE_SLANTS = 'off';
    const { slants } = mazeDoored(maze(planted));
    delete process.env.NEXT_PUBLIC_CUBE_SLANTS;
    assert.ok(rooms.every((room) => slants.cutsOf(room).length === 0));
  });

  it('keep the walls of a door and of a restroom whole', () => {
    for (const room of rooms)
      for (const wall of wallsAround(room))
        if (walls.isDoor(wall) || walls.isRestroom(room))
          for (const half of HALVES) assert.ok(stands(wall, half));
  });

  it('are one to a room at the most', () => {
    for (const room of cut) assert.equal(cutsOf(room).length, 1);
  });

  it('are told by the rooms a few round a room and no more', () => {
    /** How far from `room` the rooms are that its slants are told by, worked out afresh. */
    const reachOf = (room: Room): number => {
      const by: Room[] = [];
      const told = (one: Room): Room => {
        by.push(one);
        return one;
      };
      const slants = slantsOf(
        {
          isOpenEast: (n, x, y) => {
            told({ n, x, y });
            return walls.isOpenEast(n, x, y);
          },
          isOpenSouth: (n, x, y) => {
            told({ n, x, y });
            return walls.isOpenSouth(n, x, y);
          },
        },
        {
          hasDoor: (one) =>
            wallsAround(told(one)).some((wall) => walls.isDoor(wall)),
          isSquare: (one) =>
            walls.groundOf(told(one)) !== 'maze' || walls.isRestroom(one),
          ...pick(none, 'tunnelCornerOf'),
        },
      );
      for (const of of [room, ...CORNERS.map((one) => roomAcross(room, one))])
        slants.cutsOf(of);
      for (const wall of wallsAround(room))
        for (const half of HALVES) slants.stands(wall, half);
      return Math.max(
        ...by.flatMap(({ x, y }) =>
          [x - room.x, y - room.y].map((off) => Math.abs(Number(off))),
        ),
      );
    };
    const reached = rooms.slice(0, 1000).map((room) => reachOf(room));
    assert.equal(Math.max(...reached), SLANTS_TOLD_BY);
  });

  it('give a corner to a room open to it along a side, a dead end before any other', () => {
    for (const room of cut)
      for (const { corner, beyond } of cutsOf(room)) {
        if (beyond === null) continue;
        assert.equal(isBare(cornerPoint(room, corner)), true);
        const sides = [corner, turnedCorner(corner, 1)];
        const beside = sides.map((side) => stepped(room, STEPS[side]));
        assert.ok(beside.some(isOne(beyond)));
        assert.equal(
          isDeadEnd(beyond),
          beside.some((one) => isDeadEnd(one)),
        );
        for (const side of sides)
          assert.equal(
            stands(wallAcross(room, STEPS[side]), halfAt(side, corner)),
            false,
          );
      }
  });

  it('never run over a hole', async () => {
    const [room] = cut;
    assert.ok(room);
    const { n, x, y } = room;
    const { hole } = seals(planted.seed);
    const crossed = new Set(cutsOf(room).map(({ corner }) => corner));
    const holed = await Promise.all(
      CORNERS.map(async (corner) => {
        const landing = under(room, quarterAt(corner));
        const committed = await hole.at({ ...landing, n });
        const holes = planted.holes.with(n - 1, committed);
        return holeQuarter({ ...planted, holes }, n, x, y);
      }),
    );
    for (const corner of CORNERS) {
      const quarter = holed[corner];
      const isWhole = CORNERS.some(
        (one) =>
          !crossed.has(one) && isDeepStrictEqual(quarter, quarterAt(one)),
      );
      assert.ok(isWhole);
      if (!crossed.has(corner)) assert.deepEqual(quarter, quarterAt(corner));
    }
  });
});
