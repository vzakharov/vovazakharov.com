import type { Vec3 } from '@/gpu/shared/view';

import type { Arch } from '@/cube/shared/lib/arch';
import {
  CEILING_HEIGHT,
  roomsAcross,
  WALL_HALF,
} from '@/cube/shared/lib/room-shape';

import type { Stop } from '../../chart';
import { isPassable } from '../../floor';
import type { RolledMaze } from '../../maze';
import {
  type DoorWall,
  face,
  isRoom,
  isSameWall,
  type Quad,
  type Room,
  roomKey,
} from '../../room';
import { footprint, inPlace, placed, slabHeight } from '../../setting';
import {
  type Corner,
  type DoorFaces,
  doorLeaf,
  doorwayWall,
  EXIT,
  isArch,
  isPortal,
  kindIn,
  roomBeyond,
  type Slants,
} from '../../wall';
import { archedWall } from './arch';
import { halvesOn, slantsIn } from './partition';

/**
 * A wall along `run` from `corner`, `half` thick either side of that line,
 * as its two faces: one into `front`, the room `run × up` points into, and
 * one into `back`, each from its room's `footOf` up. A side outside the floor
 * is null, and has no face; the wall's ends are left to the pillars on its
 * corners.
 */
function wall(
  corner: Vec3,
  run: Vec3,
  height: number,
  half: number,
  front: Room | null,
  back: Room | null,
  footOf: (room: Room) => number,
): Quad[] {
  const length = Math.hypot(run[0], run[2]);
  const shift = (by: number, foot: number): Vec3 => [
    corner[0] - (run[2] / length) * by,
    corner[1] + foot,
    corner[2] + (run[0] / length) * by,
  ];
  const into = (room: Room, by: number): Quad => {
    const foot = footOf(room) * length;
    const up: Vec3 = [0, height - foot, 0];
    const from = shift(by, foot);
    return by > 0
      ? face(from, run, up, room, 'wall')
      : face(from, up, run, room, 'wall');
  };
  return [
    ...(front === null ? [] : [into(front, half)]),
    ...(back === null ? [] : [into(back, -half)]),
  ];
}

const BOTH: DoorFaces = { near: true, far: true };
const SHUT = { angle: 0, toward: 1 } as const;

/**
 * `doorway` as the eye at `eye` sees it: the cut, and the leaf shut in it unless
 * `opened` is this wall, whose leaf is the opener's to draw.
 */
function doorSeen(
  eye: Room,
  doorway: DoorWall,
  sides: DoorFaces,
  opened: DoorWall | null,
  footOf: (room: Room) => number,
): Quad[] {
  const shut =
    sides === BOTH && (opened === null || !isSameWall(opened, doorway));
  return [
    ...doorwayWall(doorway, sides, footOf),
    ...(shut ? doorLeaf(doorway, SHUT) : []),
  ].flatMap((quad) => inPlace([quad], placed(eye, quad.room)));
}

/** The arch in `opening` as the eye at `eye` sees it, as the station it leads into has them. */
function archSeen(
  rolled: RolledMaze,
  eye: Room,
  opening: DoorWall,
  archOf: (station: Stop) => Arch,
  footOf: (room: Room) => number,
): Quad[] {
  return ([-1, 1] as const)
    .flatMap(
      (toward) => rolled.stationOf(roomBeyond({ ...opening, toward })) ?? [],
    )
    .flatMap((station) => archedWall(opening, archOf(station), footOf))
    .flatMap((quad) => inPlace([quad], placed(eye, quad.room)));
}

/**
 * The walls of a set of rooms on one floor: each room's east and south walls,
 * and its west and north ones where no room of the set stands beyond them.
 * The cube's outer walls are always closed; an open wall is drawn as nothing but
 * the arch it may be, one of its station's by `archOf`, a door as its doorway,
 * its leaf shut unless it is `opened`, and of a wall that gave way to a slanted
 * one what of it stands, beside the slanted one itself. `footOf` is how high the lowest of a room's floor is, from 0 down.
 */
export function walls(
  rolled: RolledMaze,
  slants: Slants,
  eye: Room,
  rooms: readonly Room[],
  opened: DoorWall | null,
  archOf: (station: Stop) => Arch,
  footOf: (room: Room) => number,
): Quad[] {
  const keys = new Set(rooms.map((room) => roomKey(room)));
  const absent = (room: Room) => !keys.has(roomKey(room));
  return rooms.flatMap((room) => [
    ...roomWalls(rolled, slants, eye, room, absent, opened, archOf, footOf),
    ...slantsIn({ room, placed: placed(eye, room), slants, footOf }),
  ]);
}

/** One room's share of `walls`, `absent` naming the rooms outside the set. */
function roomWalls(
  rolled: RolledMaze,
  slants: Slants,
  eye: Room,
  room: Room,
  absent: (room: Room) => boolean,
  opened: DoorWall | null,
  archOf: (station: Stop) => Arch,
  footOf: (room: Room) => number,
): Quad[] {
  const { n, x, y } = room;
  const last = roomsAcross(n) - 1n;
  const { east, south, roomSide: side } = footprint(eye, room);
  const floorY = slabHeight(eye.n, n);
  const height = side * CEILING_HEIGHT;
  const half = side * WALL_HALF;
  const runSouth: Vec3 = [0, 0, side];
  const runEast: Vec3 = [side, 0, 0];
  const beside = (dx: bigint, dy: bigint): Room | null =>
    isRoom(n, x + dx, y + dy) ? { n, x: x + dx, y: y + dy } : null;
  const square = { room, placed: placed(eye, room), slants, footOf };
  /** `door`'s wall, the one on `on`, as its kind draws it, `whole` where it is a plain wall. */
  const drawn = (on: Corner, door: DoorWall, whole: () => Quad[]): Quad[] => {
    if (isSameWall(door, EXIT.wall)) {
      return doorSeen(eye, door, EXIT.sides, null, footOf);
    }
    const along = door.isEast ? door.x : door.y;
    const kind = along < 0n || along >= last ? 'wall' : kindIn(rolled, door);
    if (kind === 'door' || (kind === 'wall' && isPortal(door, rolled))) {
      return doorSeen(eye, door, BOTH, opened, footOf);
    }
    if (!isPassable(kind)) return halvesOn(square, on) ?? whole();
    return isArch(rolled, door)
      ? archSeen(rolled, eye, door, archOf, footOf)
      : [];
  };
  const westWall = { n, x: x - 1n, y, isEast: true };
  const northWall = { n, x, y: y - 1n, isEast: false };
  const sides = [
    drawn(0, { n, x, y, isEast: true }, () =>
      wall(
        [east + side, floorY, south],
        runSouth,
        height,
        half,
        room,
        beside(1n, 0n),
        footOf,
      ),
    ),
    drawn(1, { n, x, y, isEast: false }, () =>
      wall(
        [east, floorY, south + side],
        runEast,
        height,
        half,
        beside(0n, 1n),
        room,
        footOf,
      ),
    ),
    x === 0n || absent({ n, x: x - 1n, y })
      ? drawn(2, westWall, () =>
          wall(
            [east, floorY, south],
            runSouth,
            height,
            half,
            beside(-1n, 0n),
            room,
            footOf,
          ),
        )
      : [],
    y === 0n || absent({ n, x, y: y - 1n })
      ? drawn(3, northWall, () =>
          wall(
            [east, floorY, south],
            runEast,
            height,
            half,
            room,
            beside(0n, -1n),
            footOf,
          ),
        )
      : [],
  ];
  return sides.flat();
}
