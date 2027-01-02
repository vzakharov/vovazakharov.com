import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { wallsFrom } from '../../floor';
import { maze, type RolledMaze } from '../../maze';
import { mazeAfresh } from '../../maze/index.test-only';
import { METRO_FLOOR } from '../../metro';
import { cellsFrom, type DoorWall, stepped, STEPS } from '../../room';
import { type Laid, mazeDoored } from './doorway';
import { planted } from './planted';
import { kindIn } from './wall-kinds';

/** A corner of a stretch of the floor with two stations, and how far it goes. */
const CORNER = { x: 127_816n, y: 192_200n };
const ACROSS = 136;

const rolled = maze(planted);
const walls = mazeDoored(rolled);

/** What `ask` finds on floor 20 in a build with no arches, laid out anew. */
function withoutArches<T>(ask: (rolled: RolledMaze, walls: Laid) => T): T {
  process.env.NEXT_PUBLIC_CUBE_STATION_ARCHES = 'off';
  try {
    const plain = mazeAfresh(planted);
    return ask(plain, mazeDoored(plain));
  } finally {
    delete process.env.NEXT_PUBLIC_CUBE_STATION_ARCHES;
  }
}

/** The walls about a town's stations and the tunnels between them. */
const around = wallsFrom(CORNER, ACROSS).map(
  ({ x, y, across }): DoorWall => ({
    n: METRO_FLOOR,
    x,
    y,
    isEast: across === 'east',
  }),
);

/** The rooms either side of `wall`. */
const sidesOf = ({ n, x, y, isEast }: DoorWall) => {
  const near = { n, x, y };
  return [near, stepped(near, STEPS[isEast ? 0 : 1])] as const;
};

const arches = around.filter((wall) => walls.isArch(wall));

const rooms = cellsFrom(CORNER, ACROSS).map((cell) => ({
  n: METRO_FLOOR,
  ...cell,
}));
const plain = withoutArches((laid, { isArch, slants }) => ({
  walls: around.map((wall) => ({
    kind: kindIn(laid, wall),
    isOne: isArch(wall),
  })),
  cuts: rooms.map((room) => slants.cutsOf(room)),
}));

describe('the arches of the stations', () => {
  it('are the ways between the stations and the maze, all but those into a backroom', () => {
    assert.ok(arches.length > 2, `${arches.length} arches`);
    for (const wall of around) {
      const sides = sidesOf(wall);
      const grounds = new Set(sides.map((room) => rolled.groundOf(room)));
      const isEntrance = grounds.has('station') && grounds.has('maze');
      if (!isEntrance) assert.ok(!walls.isArch(wall));
      else if (kindIn(rolled, wall) === 'door')
        assert.ok(sides.some((room) => rolled.isBackroom(room)));
      else assert.equal(walls.isArch(wall), kindIn(rolled, wall) !== 'wall');
    }
  });

  it('stand where a build without them has doors, every other wall as it was', () => {
    for (const [nth, wall] of around.entries())
      assert.deepEqual(plain.walls[nth], {
        kind: walls.isArch(wall) ? 'door' : kindIn(rolled, wall),
        isOne: false,
      });
  });

  it('have no wall slant by them, as none does by a door', () => {
    assert.deepEqual(
      rooms.map((room) => walls.slants.cutsOf(room)),
      plain.cuts,
    );
  });
});
