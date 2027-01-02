import type { Vec3 } from '@/gpu/shared/view';

import { type Sides, sidesBy } from '@/cube/shared/lib/sides';

import { type Built, isLevel } from '../../footing';
import {
  type Dressed,
  type Facet,
  type InRoomOf,
  type Room,
  STEPS,
  wallAcross,
} from '../../room';
import {
  cornerPoint,
  cutOn,
  doorSides,
  halfAt,
  opens,
  type Quarter,
  STRAIGHT,
  turnedCorner,
  type Walls,
} from '../../wall';
import type { Placed } from './frame';
import type { RolledTraits } from './traits';

/** A room's walls as they are to whoever stands in it, side by side in the world's step order. */
export type WallsIn = {
  /** Which of its sides are closed walls. */
  closed: Sides;
  /**
   * Which halves of those are there to stand against, the left one of each
   * side as one facing it sees it, then the right: not one that is gone, which
   * is open to walk through, nor one behind a slanted wall.
   */
  halves: readonly [left: Sides, right: Sides];
  /**
   * Which of its corners a slanted wall runs across, corner `c` being between
   * side `c` and the one after it. Past the wall the floor is not the room's.
   */
  cuts: Sides;
  /** Which of its corners are bare: the walls that met there gone, and the pillar with them. */
  bare: Sides;
};

const NONE: Sides = [false, false, false, false];

/** Those of a room closed on the sides `closed` that no slanted wall touches. */
export const squareWalls = (closed: Sides): WallsIn => ({
  closed,
  halves: [closed, closed],
  cuts: NONE,
  bare: NONE,
});

/** A room, and whether it is a restroom, fitted, tiled and lit as one whatever its floor is. */
export type AnyRoom = InRoomOf & { isRestroom: boolean };

/**
 * What a room offers whatever is set in it: its walls, which a thing may stand
 * against, and its open sides, which stay clear to walk through; the hole in
 * its floor, which stays clear too; and its own word.
 *
 * Things are set in the room's own frame — its side 1, x east, y up, z south
 * from the north-west corner of its floor, the ceiling at `CEILING_HEIGHT` — and
 * `inPlace` stands them in the eye's.
 */
export type Setting = AnyRoom &
  Dressed &
  WallsIn & {
    /**
     * Which of its closed sides hold a door, whose doorway and the swing of
     * whose leaf stay clear.
     */
    doors: Sides;
    /** Whether the bed of a track is in it, over which nothing stands, hangs or lies. */
    isByTrack: boolean;
    /** The quarter of the floor the room's hole is in, null where it has none. */
    hole: Quarter | null;
    /** The word to roll what stands in the room from. */
    grain: number;
    /** How many times likelier anything lies in it for the taking than in most rooms. */
    plenty: number;
  };

/** The `plenty` of a backroom: nobody but staff has been by to take anything. */
const BACKROOM_PLENTY = 2;

/** The setting of each room there is to be drawn, null for one too far off, or not resolved yet. */
export type Settings = { settingOf: (room: Room) => Setting | null };

/** A thing of one room, with all the room offers it. */
export type InSetting = { setting: Setting };

/** Which of `room`'s sides are closed walls. */
export function closedSides(walls: Walls, room: Room): Sides {
  const [east, south, west, north] = STEPS;
  return [
    !opens(walls, room, east),
    !opens(walls, room, south),
    !opens(walls, room, west),
    !opens(walls, room, north),
  ];
}

/** `room`'s walls to whoever stands in it. */
export function wallsIn(walls: Walls, room: Room): WallsIn {
  const { slants = STRAIGHT } = walls;
  const closed = closedSides(walls, room);
  const across = slants.cutsOf(room);
  const cuts = sidesBy((corner) => cutOn(across, corner) !== undefined);
  /** The halves that end `quarters` of a turn on from their side's own corner. */
  const ending = (quarters: 0 | 3): Sides =>
    sidesBy((side) => {
      const corner = turnedCorner(side, quarters);
      const wall = wallAcross(room, STEPS[side]);
      return (
        closed[side] &&
        !cuts[corner] &&
        slants.stands(wall, halfAt(side, corner))
      );
    });
  const bare = sidesBy((corner) => slants.isBare(cornerPoint(room, corner)));
  return { closed, halves: [ending(3), ending(0)], cuts, bare };
}

/**
 * Which halves of a room's closed sides are gone, each a gap to walk through,
 * in the order of `halves`: one behind a slanted wall is none.
 */
export function goneHalves({
  closed,
  halves: [lefts, rights],
  cuts,
}: WallsIn): WallsIn['halves'] {
  const gone = (halves: Sides, quarters: 0 | 3): Sides =>
    sidesBy(
      (side) =>
        closed[side] && !halves[side] && !cuts[turnedCorner(side, quarters)],
    );
  return [gone(lefts, 3), gone(rights, 0)];
}

export const settingOf = (
  walls: Built,
  rolled: RolledTraits,
  room: Room,
  hole: Quarter | null,
): Setting => {
  const { grain } = rolled.room.at(room);
  return {
    room,
    dress: walls.dressOf(room),
    ...wallsIn(walls, room),
    doors: doorSides(walls, room),
    isByTrack: !isLevel(walls.footingOf(room)),
    hole,
    grain,
    plenty: walls.isBackroom(room) ? BACKROOM_PLENTY : 1,
    isRestroom: walls.isRestroom(room),
  };
};

/** `quads`, set in a room's own frame, standing where the eye's frame has it. */
export function inPlace<Shape extends Facet>(
  quads: readonly Shape[],
  { origin: [east, floor, south], roomSide }: Placed,
): Shape[] {
  const stood = ([x, y, z]: Vec3): Vec3 => [
    east + x * roomSide,
    floor + y * roomSide,
    south + z * roomSide,
  ];
  return quads.map((quad) => {
    const [a, b, c, d] = quad.corners;
    return { ...quad, corners: [stood(a), stood(b), stood(c), stood(d)] };
  });
}
