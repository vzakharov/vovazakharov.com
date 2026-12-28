import type { Vec3 } from '@/gpu/shared/view';

import {
  CEILING_HEIGHT,
  roomsAcross,
  WALL_HALF,
} from '@/cube/shared/lib/room-shape';

import { isPassable, type RolledMaze } from '../../maze';
import {
  type DoorWall,
  face,
  isRoom,
  isSameWall,
  type Quad,
  type Room,
  roomKey,
} from '../../room';
import {
  type Corner,
  doorLeaf,
  doorwayWall,
  eastKind,
  EXIT,
  isPortal,
  quarterAt,
  restroomPlate,
  type Sides,
  type Slants,
  southKind,
} from '../../wall';
import { footprint, placed, slabHeight } from './frame';
import { halvesOn, pillaredCorners, postsIn, slantsIn } from './partition';
import { inPlace } from './setting';

/**
 * A wall along `run` from `corner`, `half` thick either side of that line,
 * as its two faces: one into `front`, the room `run × up` points into, and
 * one into `back`. A side outside the floor is null, and has no face; the
 * wall's ends are left to the pillars on its corners.
 */
function wall(
  corner: Vec3,
  run: Vec3,
  height: number,
  half: number,
  front: Room | null,
  back: Room | null,
): Quad[] {
  const up: Vec3 = [0, height, 0];
  const length = Math.hypot(run[0], run[2]);
  const shift = (by: number): Vec3 => [
    corner[0] - (run[2] / length) * by,
    corner[1],
    corner[2] + (run[0] / length) * by,
  ];
  return [
    ...(front === null ? [] : [face(shift(half), run, up, front, 'wall')]),
    ...(back === null ? [] : [face(shift(-half), up, run, back, 'wall')]),
  ];
}

const BOTH: Sides = { near: true, far: true };
const SHUT = { angle: 0, toward: 1 } as const;

/**
 * `doorway` as the eye at `eye` sees it: the cut, the plate beside it where it
 * is a restroom's, and the leaf shut in it unless `opened` is this wall, whose
 * leaf is the opener's to draw.
 */
function doorSeen(
  eye: Room,
  doorway: DoorWall,
  sides: Sides,
  opened: DoorWall | null,
): Quad[] {
  const shut =
    sides === BOTH && (opened === null || !isSameWall(opened, doorway));
  return [
    ...doorwayWall(doorway, sides),
    ...restroomPlate(doorway),
    ...(shut ? doorLeaf(doorway, SHUT) : []),
  ].flatMap((quad) => inPlace([quad], placed(eye, quad.room)));
}

/**
 * The walls of a set of rooms on one floor: each room's east and south walls,
 * and its west and north ones where no room of the set stands beyond them.
 * The cube's outer walls are always closed; an open wall is drawn as nothing,
 * a door as its doorway, its leaf shut unless it is `opened`, and of a wall that
 * gave way to a slanted one what of it stands, beside the slanted one itself.
 */
export function walls(
  rolled: RolledMaze,
  slants: Slants,
  eye: Room,
  rooms: readonly Room[],
  opened: DoorWall | null,
): Quad[] {
  const keys = new Set(rooms.map((room) => roomKey(room)));
  const absent = (room: Room) => !keys.has(roomKey(room));
  return rooms.flatMap((room) => [
    ...roomWalls(rolled, slants, eye, room, absent, opened),
    ...slantsIn({ room, placed: placed(eye, room), slants }),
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
  const square = { room, placed: placed(eye, room), slants };
  /** `door`'s wall, the one on `on`, as its kind draws it, `whole` where it is a plain wall. */
  const drawn = (on: Corner, door: DoorWall, whole: () => Quad[]): Quad[] => {
    if (isSameWall(door, EXIT.wall)) {
      return doorSeen(eye, door, EXIT.sides, null);
    }
    const along = door.isEast ? door.x : door.y;
    const kind =
      along < 0n || along >= last
        ? 'wall'
        : (door.isEast ? eastKind : southKind)(rolled, n, door.x, door.y);
    if (kind === 'door' || (kind === 'wall' && isPortal(door, rolled))) {
      return doorSeen(eye, door, BOTH, opened);
    }
    return isPassable(kind) ? [] : (halvesOn(square, on) ?? whole());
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
          ),
        )
      : [],
  ];
  return sides.flat();
}

/**
 * The quarter of a pillar standing in each corner of `room`, `half` room
 * sides thick: the two faces of each that look into the room. Four rooms'
 * quarters make one pillar on their shared corner, each lit by its own room. A
 * corner left with no wall has none, and the middle of a wall where a slanted
 * one ends on nothing has its room's half of one.
 */
export function pillars(
  slants: Slants,
  eye: Room,
  room: Room,
  half: number,
): Quad[] {
  if (half <= 0) return [];
  const { east, south, roomSide: side } = footprint(eye, room);
  const floorY = slabHeight(eye.n, room.n);
  const up: Vec3 = [0, side * CEILING_HEIGHT, 0];
  const thick = half * side;
  const square = { room, placed: placed(eye, room), slants };
  const quarters = pillaredCorners(square).flatMap((corner) => {
    const { qx, qy } = quarterAt(corner);
    const inX = 1 - 2 * qx;
    const inZ = 1 - 2 * qy;
    const x = east + qx * side;
    const z = south + qy * side;
    const alongZ: Vec3 = [0, 0, inZ * thick];
    const alongX: Vec3 = [inX * thick, 0, 0];
    const facingX: Vec3 = [x + inX * thick, floorY, z];
    const facingZ: Vec3 = [x, floorY, z + inZ * thick];
    // `up × alongZ` points along x with `inZ`'s sign, `alongX × up` along z
    // with `inX`'s, so each pair is ordered to face into the room.
    return inX === inZ
      ? [
          face(facingX, up, alongZ, room, 'trim'),
          face(facingZ, alongX, up, room, 'trim'),
        ]
      : [
          face(facingX, alongZ, up, room, 'trim'),
          face(facingZ, up, alongX, room, 'trim'),
        ];
  });
  return [...quarters, ...postsIn(square, half)];
}
