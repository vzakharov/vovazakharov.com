import { SLAB_THICK } from '@/cube/shared/lib/room-shape';

<<<<<<< HEAD
import type { RolledMaze } from '../../maze';
import type { DoorWall, InRoomOf, Pose, Quad, Room } from '../../room';
import { footprint, slabHeight } from '../../setting';
import type { HoleOf, Slants, View } from '../../wall';
import { pillars, walls } from '../../walling';
import { shelfSeen } from './shelf';
import { level, slab } from './slab';

=======
import {
  CEILING_HEIGHT,
  roomsAcross,
  SLAB_THICK,
  WALL_HALF,
} from '@/cube/shared/lib/room-shape';

import { isPassable, type RolledMaze } from '../../maze';
import {
  type DoorWall,
  face,
  type InRoomOf,
  isRoom,
  isSameWall,
  type Pose,
  type Quad,
  type Room,
  roomKey,
} from '../../room';
import {
  doorLeaf,
  doorwayWall,
  eastKind,
  EXIT,
  type HoleOf,
  isPortal,
  QUARTERS,
  type Sides,
  southKind,
  type View,
} from '../../wall';
import { footprint, placed, slabHeight } from './frame';
import { inPlace } from './setting';
import { shelfSeen } from './shelf';
import { level, slab } from './slab';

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
 * `doorway` as the eye at `eye` sees it: the cut, and the leaf shut in it unless
 * `opened` is this wall, whose leaf is the opener's to draw.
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
    ...(shut ? doorLeaf(doorway, SHUT) : []),
  ].flatMap((quad) => inPlace([quad], placed(eye, quad.room)));
}

/**
 * The walls of a set of rooms on one floor: each room's east and south walls,
 * and its west and north ones where no room of the set stands beyond them.
 * The cube's outer walls are always closed; an open wall is drawn as nothing,
 * a door as its doorway, its leaf shut unless it is `opened`.
 */
function walls(
  rolled: RolledMaze,
  eye: Room,
  rooms: readonly Room[],
  opened: DoorWall | null,
): Quad[] {
  const keys = new Set(rooms.map((room) => roomKey(room)));
  const absent = (room: Room) => !keys.has(roomKey(room));
  return rooms.flatMap((room) => roomWalls(rolled, eye, room, absent, opened));
}

/** One room's share of `walls`, `absent` naming the rooms outside the set. */
function roomWalls(
  rolled: RolledMaze,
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
  /** `door`'s wall as its kind draws it, `whole` where it is a plain wall. */
  const drawn = (door: DoorWall, whole: () => Quad[]): Quad[] => {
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
    return isPassable(kind) ? [] : whole();
  };
  const westWall = { n, x: x - 1n, y, isEast: true };
  const northWall = { n, x, y: y - 1n, isEast: false };
  const sides = [
    drawn({ n, x, y, isEast: true }, () =>
      wall(
        [east + side, floorY, south],
        runSouth,
        height,
        half,
        room,
        beside(1n, 0n),
      ),
    ),
    drawn({ n, x, y, isEast: false }, () =>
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
      ? drawn(westWall, () =>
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
      ? drawn(northWall, () =>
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
 * quarters make one pillar on their shared corner, each lit by its own room.
 */
function pillars(eye: Room, room: Room, half: number): Quad[] {
  if (half <= 0) return [];
  const { east, south, roomSide: side } = footprint(eye, room);
  const floorY = slabHeight(eye.n, room.n);
  const up: Vec3 = [0, side * CEILING_HEIGHT, 0];
  const thick = half * side;
  return QUARTERS.flatMap(({ qx, qy }) => {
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
}

>>>>>>> origin/main
/** The lid's footprint: floor 1's one room, which is the whole cube. */
const CUBE: Room = { n: 1, x: 0n, y: 0n };

/** The rooms of `view` whose walls the eye sees: near, below and overhead. */
export const walledRooms = (view: View): Room[] => [
  ...view.near,
  ...view.below,
  ...(view.overhead === null ? [] : [view.overhead]),
];

/**
 * Every face the eye at `pose` sees of `view`: the walls of its floor's rooms,
 * of the rooms below them and of the room overhead, and those rooms' pillars,
 * `pillarOf` their floor's half-thickness in room sides; the slabs of all of
 * them, holes cut; the shelves of the holed rooms among those; and the ceiling
 * over the topmost room it sees, which on floors 1 and 2 is the lid. Every
 * shelf holds its pill but the one `taken`. Slabs come first, so a depth
 * test that keeps the first of two equal depths draws a slab, not the wall
 * tops meeting it from below. A room that `isBought` has its floor drawn `owned`.
 * All of it is as the `slants` of each floor have it.
 * The door `opened` is drawn with no leaf, which its opener draws.
 */
export function faces(
  rolled: RolledMaze,
  slants: Slants,
  pose: Pose,
  view: View,
  holeOf: HoleOf,
  taken: InRoomOf | null,
  isBought: (room: Room) => boolean,
  pillarOf: (n: number) => number,
  opened: DoorWall | null,
): Quad[] {
  const slabOf = (room: Room) =>
    slab(pose, room, footprint(pose, room), holeOf(room), isBought, slants);
  const cube = footprint(pose, CUBE);
  const lid =
    view.topmost === null
      ? level(
          cube,
          slabHeight(pose.n, 0) - SLAB_THICK * cube.roomSide,
          null,
          CUBE,
          'ceiling',
        )
      : slabOf(view.topmost);
  const walled = walledRooms(view);
  return [
    ...[...view.near, ...view.below, ...view.above].flatMap((room) =>
      slabOf(room),
    ),
    ...lid,
    ...walls(rolled, slants, pose, view.near, opened),
    ...walls(rolled, slants, pose, view.below, opened),
    ...(view.overhead === null
      ? []
      : walls(rolled, slants, pose, [view.overhead], opened)),
    ...walled.flatMap((room) => pillars(slants, pose, room, pillarOf(room.n))),
    ...walled.flatMap((room) =>
      shelfSeen(rolled, slants, pose, room, holeOf(room), taken),
    ),
  ];
}
