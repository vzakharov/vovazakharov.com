import type { Arch } from '@/cube/shared/lib/arch';
import type { Column } from '@/cube/shared/lib/column';
import { SLAB_THICK } from '@/cube/shared/lib/room-shape';

import type { Stop } from '../../chart';
import { BED, type Footing, isLevel, LEVEL_FLOOR } from '../../footing';
import type { RolledMaze } from '../../maze';
import type { DoorWall, InRoomOf, Pose, Quad, Room } from '../../room';
import { footprint, inPlace, placed, slabHeight } from '../../setting';
import type { View } from '../../sight';
import { tracks } from '../../trackside';
import type { HoleOf, Slants } from '../../wall';
import { pillars, walls } from '../../walling';
import { shelfSeen } from './shelf';
import { level, slab } from './slab';

/** The lid's footprint: floor 1's one room, which is the whole cube. */
const CUBE: Room = { n: 1, x: 0n, y: 0n };

/** How many rooms off a sleeper's sides can still be told. */
const TOLD_WITHIN = 4;

const isBy = (eye: Room, room: Room): boolean => {
  const { east, south } = footprint(eye, room);
  return Math.abs(east) <= TOLD_WITHIN && Math.abs(south) <= TOLD_WITHIN;
};

/** The shapes a room is built in: its pillars', and, in a station, its arches'. */
export type Order = {
  pillarOf: (room: Room) => Column;
  archOf: (station: Stop) => Arch;
};

/** The rooms of `view` whose walls the eye sees: near, below and overhead. */
export const walledRooms = (view: View): Room[] => [
  ...view.near,
  ...view.below,
  ...(view.overhead === null ? [] : [view.overhead]),
];

/**
 * Every face the eye at `pose` sees of `view`: the walls of its floor's rooms,
 * of the rooms below them and of the room overhead, and those rooms' pillars,
 * in the shapes their `order` has; the slabs of all of them, holes cut; the shelves of
 * the holed rooms among those; and the ceiling over the topmost room it sees,
 * which on floors 1 and 2 is the lid. Every shelf holds its pill but the one
 * `taken`. Slabs come first, so a depth test that keeps the first of two equal
 * depths draws a slab, not the wall tops meeting it from below. A room that
 * `isBought` has its floor drawn `owned`. All of it is as the `slants` of each
 * floor have it. The door `opened` is drawn with no leaf, which its opener
 * draws. What of a room is under its floor's own level, as its `footingOf` has
 * it, is drawn to an eye on that floor or over it: to one under it the slab is
 * level.
 */
export function faces(
  rolled: RolledMaze,
  slants: Slants,
  pose: Pose,
  view: View,
  holeOf: HoleOf,
  taken: InRoomOf | null,
  isBought: (room: Room) => boolean,
  { pillarOf, archOf }: Order,
  opened: DoorWall | null,
  footingOf: (room: Room) => Footing,
): Quad[] {
  const stood = (room: Room): Footing =>
    room.n < pose.n ? LEVEL_FLOOR : footingOf(room);
  const footOf = (room: Room): number => (isLevel(stood(room)) ? 0 : BED);
  const slabOf = (room: Room) =>
    slab(
      pose,
      room,
      footprint(pose, room),
      holeOf(room),
      isBought,
      slants,
      stood(room),
    );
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
    ...walls(rolled, slants, pose, view.near, opened, archOf, footOf),
    ...walls(rolled, slants, pose, view.below, opened, archOf, footOf),
    ...(view.overhead === null
      ? []
      : walls(rolled, slants, pose, [view.overhead], opened, archOf, footOf)),
    ...walled.flatMap((room) =>
      pillars(
        slants,
        pose,
        room,
        pillarOf(room),
        footOf(room),
        footingOf(room).clear,
      ),
    ),
    ...[...view.near, ...view.below].flatMap((room) => {
      const { laid } = stood(room);
      if (laid.length === 0) return [];
      const place = placed(pose, room);
      const isNear = isBy(pose, room);
      return inPlace(
        laid.flatMap((span) => tracks(span, room, isNear)),
        place,
      );
    }),
    ...walled.flatMap((room) =>
      shelfSeen(rolled, slants, pose, room, holeOf(room), taken),
    ),
  ];
}
