import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE } from '@/cube/shared/lib/room-shape';

/** What steps are made by, in room sides. */
export const STEPS_DOWN = {
  /** How many treads there are between the top and the bed. */
  treads: 4,
  tread: 0.26 * METRE,
  wide: 0.815 * METRE,
  /** How deep the landing behind a door is. */
  landing: 0.6 * METRE,
  /** How far from a corner of the room steps up to a platform keep. */
  clear: 0.21 * METRE,
} as const;

/** How far along its wall steps behind a door start, their middle being the doorway's. */
export const STAIRS_AT = DOORWAY_CUT.middle - STEPS_DOWN.wide / 2;

/** How far steps go out into a room, from their landing on. */
export const STEPS_RUN = STEPS_DOWN.treads * STEPS_DOWN.tread;

if (STEPS_DOWN.wide > DOORWAY_CUT.to - DOORWAY_CUT.from) {
  throw new RangeError('A landing wider than its door');
}
