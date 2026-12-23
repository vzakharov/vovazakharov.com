import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';

import type { Doored } from './doorway';
import type { Placed } from './frame';
import { walledRooms } from './geometry';
import type { HoleOf } from './hole';
import { isLanding } from './landing';
import { boardFacets, type BoardShape, type Hung, wallMount } from './mount';
import type { Facet } from './quad';
import { type Room, roomKey } from './room';
import type { View } from './rooms';

/** A room's number plate: 20 cm wide and 6 cm tall on floor 1. */
export type NumberPlate = Hung & { shape: BoardShape };

const PLATE: BoardShape = { width: 0.04, height: 0.012, hungAt: 0.3 };

/** A landing room's, whose poster takes the wall's middle: right above it. */
const OVER_POSTER: BoardShape = { ...PLATE, hungAt: 0.435 };

/** A room's with no wall: hung from the ceiling, for a body to walk under. */
const OVERHEAD: BoardShape = {
  ...PLATE,
  hungAt: CEILING_HEIGHT - PLATE.height / 2,
};

/** The plate of `room`, whose sign, where it has one, says the number instead. */
export function plateOf(
  walls: Doored,
  room: Room,
  holeOf: HoleOf,
): NumberPlate {
  const mount = wallMount(walls, room);
  if (mount.onPost) return { room, mount, shape: OVERHEAD };
  return { room, mount, shape: isLanding(room, holeOf) ? OVER_POSTER : PLATE };
}

/** The plates among the rooms whose walls `view` draws, but those `signed`. */
export function platesSeen(
  walls: Doored,
  view: View,
  holeOf: HoleOf,
  signed: ReadonlySet<string>,
): NumberPlate[] {
  return walledRooms(view)
    .filter((room) => !signed.has(roomKey(room)))
    .map((room) => plateOf(walls, room, holeOf));
}

/** The board of a plate, at `place` in the eye's frame. */
export const plateFacets = (
  { mount, shape, room }: NumberPlate,
  place: Placed,
): Facet[] => boardFacets(mount, shape, room, place);
