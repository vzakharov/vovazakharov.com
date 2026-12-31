import type { Location } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  outOfWalls,
  roomKey,
  type Slants,
  standsOn,
} from '@/cube/entities/world';

import { visitorAt } from '../../../../others';

/** How far off somebody stands to be talked to, in room sides of a whole body's, the best first. */
const AWAY = [0.3, 0.24, 0.18];

/** How far to either side of the way a body looks that may be, in radians, the best first. */
const ASIDE = Array.from({ length: 25 }, (_, i) => {
  const turn = (Math.ceil(i / 2) * Math.PI) / 12;
  return i % 2 === 0 ? turn : -turn;
});

/** How far a body keeps from a wall it is put beside, in room sides. */
const CLEAR = 1.5 * BODY_RADIUS;

const isWithin = (along: number): boolean =>
  along >= CLEAR && along <= 1 - CLEAR;

/**
 * Where a body as large as the one `at` stands face to face with it: as nearly
 * straight before it as its room has a place clear of the walls, null where
 * there is none. What stands about the room is not looked at.
 */
export function before(at: Location, slants: Slants): Location | null {
  const { u, v, yaw, scale } = at;
  const floor = roomKey(standsOn(slants, visitorAt(at)));
  const isClear = (spot: Location): boolean => {
    const there = visitorAt(spot);
    return (
      isWithin(spot.u) &&
      isWithin(spot.v) &&
      outOfWalls(slants, there, CLEAR) === there &&
      roomKey(standsOn(slants, there)) === floor
    );
  };
  for (const aside of ASIDE) {
    for (const away of AWAY) {
      const spot = {
        ...at,
        u: u + away * scale * Math.cos(yaw + aside),
        v: v + away * scale * Math.sin(yaw + aside),
        yaw: yaw + aside + Math.PI,
        eyeAbove: EYE_HEIGHT * scale,
      };
      if (isClear(spot)) return spot;
    }
  }
  return null;
}
