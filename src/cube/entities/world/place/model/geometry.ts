import { SLAB_THICK } from '@/cube/shared/lib/room-shape';

import type { RolledMaze } from '../../maze';
import type { DoorWall, InRoomOf, Pose, Quad, Room } from '../../room';
import { footprint, slabHeight } from '../../setting';
import type { View } from '../../sight';
import type { HoleOf, Slants } from '../../wall';
import { pillars, walls } from '../../walling';
import { shelfSeen } from './shelf';
import { level, slab } from './slab';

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
