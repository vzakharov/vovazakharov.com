import { type Sides, sidesBy } from '@/cube/shared/lib/sides';

import { type Room, roomKey, stepped, STEPS } from '../../room';
import {
  type Corner,
  type Half,
  halfAt,
  roomAcross,
  type Slants,
  turnedCorner,
} from './corner';

/**
 * What of the floor around a room is its suite's. A suite ends where none is,
 * and turns in at a corner with both its sides joined and none across it.
 */
export type Joined = {
  /**
   * Through each side, whatever stands there: through its half at the north or
   * west end, then through the other.
   */
  beside: readonly [Sides, Sides];
  /**
   * Across each corner, corner `c` being between side `c` and the one after it.
   * Where a slanted wall runs across it, of the room or of the one it meets
   * there, that is what lies on the wall's other side.
   */
  across: Sides;
};

/** What of the suite of `room` is around it, of the rooms whose keys `has`. */
export function joinedTo(
  room: Room,
  { cutsOf }: Slants,
  has: (key: string) => boolean,
): Joined {
  /** Whose floor the square of `at` is by its `corner`: null for one walled in. */
  const ownerOf = (at: Room, corner: Corner): Room | null => {
    const cut = cutsOf(at).find((one) => one.corner === corner);
    return cut === undefined ? at : cut.beyond;
  };
  const isIn = (owner: Room | null): boolean =>
    owner !== null && has(roomKey(owner));
  const through = (half: Half): Sides =>
    sidesBy((side) => {
      const beside = stepped(room, STEPS[side]);
      const isNext = halfAt(side, side) === half;
      return isIn(ownerOf(beside, turnedCorner(side, isNext ? 1 : 2)));
    });
  return {
    beside: [through(0), through(1)],
    across: sidesBy((corner) => {
      const owner = ownerOf(room, corner);
      if (owner !== room) return isIn(owner);
      const across = roomAcross(room, corner);
      const isWalledIn = ownerOf(across, turnedCorner(corner, 2)) === null;
      return !isWalledIn && isIn(across);
    }),
  };
}
