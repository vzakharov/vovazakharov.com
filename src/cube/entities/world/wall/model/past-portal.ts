import { type Quad, roomKey } from '../../room';
import { DOORWAY_DEEP, type Facing } from './door';
import { isBeyond, pastDoorway } from './portal';
import { parent, type Sight } from './rooms';

/** How far past a wall's face a quad still counts as the wall's own, in room sides. */
const WALL_SLACK = 1e-4;

/** `seen` as an eye looking through `far` sees it: the rooms past its wall alone. */
export function sightBeyond(
  far: Facing,
  { near, above, ...rest }: Sight,
): Sight {
  const kept = near.filter((room) => isBeyond(far, room));
  const over = new Set(kept.map((room) => roomKey(parent(room))));
  return {
    ...rest,
    near: kept,
    above: above.filter((room) => over.has(roomKey(room))),
  };
}

/** `quads` of `far`'s frame without its own wall and door, which the eye looks through. */
export const pastWall = (far: Facing, quads: readonly Quad[]): Quad[] =>
  quads.filter(({ corners }) =>
    corners.some(
      ([east, , south]) =>
        pastDoorway(far, east, south) > DOORWAY_DEEP + WALL_SLACK,
    ),
  );
