import { roomKey } from '@/cube/entities/world';

import { eachNight } from '../../../scene';
import { type Round, roundIn } from './rounds';

/** A night of hers, found once: how she goes about each room of it. */
export const jarrensNight = eachNight<object, Round>(
  ({ climbTakes }, night, stays) => {
    const nightLasts = stays.at(-1)?.to ?? 0;
    return [
      {},
      (setting, stay, nth) => {
        const here = roomKey(stay.room);
        const been = stays
          .slice(0, nth)
          .filter(({ room }) => roomKey(room) === here).length;
        return roundIn(
          setting,
          stay,
          { night, visit: nth, been },
          { climbTakes, nightLasts },
        );
      },
    ];
  },
);
