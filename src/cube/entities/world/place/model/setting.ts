import type { Vec3 } from '@/gpu/shared/view';

import type { RoomBuild, Sides } from '@/cube/shared/lib/sides';

import { type Facet, type InRoomOf, type Room, STEPS } from '../../room';
import {
  doorSides,
  type Laid,
  opens,
  type Quarter,
  type Walls,
} from '../../wall';
import type { Placed } from './frame';
import type { RolledTraits } from './traits';

/**
 * What a room offers whatever is set in it: its closed sides, which a thing
 * may stand against, and its open ones, which stay clear to walk through;
 * the hole in its floor, which stays clear too; and its own word.
 *
 * Things are set in the room's own frame — its side 1, x east, y up, z south
 * from the north-west corner of its floor, the ceiling at `CEILING_HEIGHT` — and
 * `inPlace` stands them in the eye's.
 */
export type Setting = InRoomOf &
  RoomBuild & {
    /**
     * Which of its closed sides hold a door, whose doorway and the swing of
     * whose leaf stay clear.
     */
    doors: Sides;
    /** The quarter of the floor the room's hole is in, null where it has none. */
    hole: Quarter | null;
    /** The word to roll what stands in the room from. */
    grain: number;
  };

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

export const settingOf = (
  walls: Laid,
  rolled: RolledTraits,
  room: Room,
  hole: Quarter | null,
): Setting => {
  const { grain } = rolled.room.at(room);
  return {
    room,
    closed: closedSides(walls, room),
    doors: doorSides(walls, room),
    hole,
    grain,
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
