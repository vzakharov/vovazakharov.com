import { DOORWAY_CUT, ROOM_DOORWAY } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT, WALL_HALF } from '@/cube/shared/lib/room-shape';
import type { Sides } from '@/cube/shared/lib/sides';

import type { RolledMaze } from '../../maze';
import { dressOf, type WithDresses, type WithStations } from '../../metro';
import {
  type DoorWall,
  isInnerWall,
  isSameWall,
  leaning,
  type Quad,
  type Room,
  stepped,
  STEPS,
  wallAcross,
  wallFrame,
} from '../../room';
import { isArch, type WithArches } from './arch';
import { type Slanted, STRAIGHT } from './corner';
import { doorFrame, type Facing } from './door';
import { isPortal } from './portal';
import { restroomIn } from './restroom';
import { slantsOf, tunnelCorners, type WithRestrooms } from './slant';
import { kindIn } from './wall-kinds';
import { mazeWalls, type Walls, type WithMetro } from './walls';

export type Doors = { isDoor: (wall: DoorWall) => boolean };

export type Doored = Walls & Doors;

/** A floor's walls, doors and arches, which of its rooms are restrooms or the metro's and of what station, what each is dressed as, and where its walls slant. */
export type Laid = Doored &
  WithArches &
  WithRestrooms &
  WithMetro &
  WithStations &
  WithDresses &
  Slanted;

/** `room`'s four walls in the order of `STEPS` — east, south, west, north. */
export function wallsAround(
  room: Room,
): readonly [Facing, Facing, Facing, Facing] {
  const [east, south, west, north] = STEPS;
  return [
    { ...wallAcross(room, east), toward: 1 },
    { ...wallAcross(room, south), toward: 1 },
    { ...wallAcross(room, west), toward: -1 },
    { ...wallAcross(room, north), toward: -1 },
  ];
}

export function doorSides({ isDoor }: Doors, room: Room): Sides {
  const [east, south, west, north] = wallsAround(room);
  return [isDoor(east), isDoor(south), isDoor(west), isDoor(north)];
}

/**
 * `rolled`'s walls and doors, a portal's among them: a wall touching a room
 * outside its floor is no door.
 */
export function mazeDoored(rolled: RolledMaze): Laid {
  const walls = mazeWalls(rolled);
  const isDoor: Doors['isDoor'] = (wall) =>
    isInnerWall(wall) &&
    (kindIn(rolled, wall) === 'door' || isPortal(wall, rolled));
  const isRestroom: Laid['isRestroom'] = (room) =>
    restroomIn(rolled, room) !== null;
  const isMetro: Laid['isMetro'] = (room) => rolled.groundOf(room) !== 'maze';
  const isSquare = (room: Room): boolean => isMetro(room) || isRestroom(room);
  // An arch stands in its wall as a door does in its own: no wall by either slants.
  const isCut = (wall: DoorWall): boolean =>
    isDoor(wall) || isArch(rolled, wall);
  const hasDoor = (room: Room): boolean =>
    doorSides({ isDoor: isCut }, room).includes(true);
  const standing: Walls = {
    isOpenEast: (n, x, y) =>
      walls.isOpenEast(n, x, y) && !isArch(rolled, { n, x, y, isEast: true }),
    isOpenSouth: (n, x, y) =>
      walls.isOpenSouth(n, x, y) && !isArch(rolled, { n, x, y, isEast: false }),
  };
  return {
    ...walls,
    isDoor,
    isArch: (wall) => isArch(rolled, wall),
    isRestroom,
    isMetro,
    stationOf: (room) => rolled.stationOf(room),
    dressOf: (room) => dressOf(rolled, room),
    isBackroom: (room) => rolled.isBackroom(room),
    slants:
      process.env.NEXT_PUBLIC_CUBE_SLANTS === 'off'
        ? STRAIGHT
        : slantsOf(standing, {
            hasDoor,
            isSquare,
            tunnelCornerOf:
              process.env.NEXT_PUBLIC_CUBE_TUNNEL_SLANTS === 'off'
                ? () => null
                : tunnelCorners(rolled, standing, hasDoor),
          }),
  };
}

/** The faces of a doorway's wall drawn: `near` into its west or north room, `far` into the other. */
export type DoorFaces = { near: boolean; far: boolean };

/**
 * Floor 1's way out of the cube, as the doorway in its one room's wall: the
 * wall, and the one face of it the room has, the other being the cube's.
 */
export const EXIT: { wall: DoorWall; sides: DoorFaces } = (() => {
  const { wall } = ROOM_DOORWAY;
  const inward = wall === 'east' || wall === 'south';
  return {
    wall: {
      n: 1,
      x: wall === 'west' ? -1n : 0n,
      y: wall === 'north' ? -1n : 0n,
      isEast: wall === 'east' || wall === 'west',
    },
    sides: { near: inward, far: !inward },
  };
})();

/**
 * `walls` with `door`'s wall open, for the eye of the one who opened it: a
 * door that shows the room behind it, which a portal leading elsewhere does
 * not.
 */
export function withOpen(walls: Walls, door: DoorWall | null): Walls {
  if (door === null) return walls;
  const is = (n: number, x: bigint, y: bigint, isEast: boolean) =>
    isSameWall(door, { n, x, y, isEast });
  return {
    ...walls,
    isOpenEast: (n, x, y) => is(n, x, y, true) || walls.isOpenEast(n, x, y),
    isOpenSouth: (n, x, y) => is(n, x, y, false) || walls.isOpenSouth(n, x, y),
  };
}

/**
 * `wall` with the doorway cut in it, each quad in the frame of the room it
 * faces into: the faces `sides` asks for, each down to its room's `footOf`, and,
 * where both are drawn, the door's frame lining the cut.
 */
export function doorwayWall(
  wall: DoorWall,
  sides: DoorFaces,
  footOf: (room: Room) => number,
): Quad[] {
  const { run, at, own } = wallFrame(wall);
  const { from, to, height: head } = DOORWAY_CUT;
  const { n, x, y, isEast } = wall;
  const near: Room = { n, x, y };
  const far = stepped(near, isEast ? STEPS[0] : STEPS[1]);
  const panes = (foot: number) => [
    [0, from, foot, CEILING_HEIGHT] as const,
    [to, 1, foot, CEILING_HEIGHT] as const,
    [from, to, head, CEILING_HEIGHT] as const,
    ...(foot < 0 ? [[from, to, foot, 0] as const] : []),
  ];
  const side = (sign: -1 | 1): Quad[] =>
    panes(footOf(sign < 0 ? near : far)).map(([a0, a1, h0, h1]) =>
      leaning(
        at(a0, sign * WALL_HALF, h0),
        [run(a1 - a0, 0, 0), run(0, 0, h1 - h0)],
        run(0, sign, 0),
        'wall',
      ),
    );
  return [
    ...own([...(sides.near ? side(-1) : []), ...(sides.far ? side(1) : [])]),
    ...(sides.near && sides.far ? doorFrame(wall) : []),
  ];
}
