import { encode } from 'dahnencode';

import { memo } from '@/dice/shared/lib/memo';

import { MOST_STRETCH } from './maze-lens';
import {
  cellBy,
  cornerOf,
  isOnFloor,
  type Owners,
  type Plot,
  plotCellOf,
  STEPS_ROUND,
} from './maze-owners';
import { isOneRegion, spotIn, spotsApart } from './maze-regions';
import { type Room, roomKey } from './room';
import { roomNumber } from './room-number';

/**
 * No place in a room lands this many rooms from where its middle does, along
 * either axis: it is half a room from it, and the lens stretches no more.
 */
const ROOM_REACH = Math.ceil(MOST_STRETCH / 2);

/** How many rooms come before `room` by `roomNumber`, in letters to say aloud: `B` for the first, `DEX` for the 238th. */
const inLetters = (room: Room): string =>
  encode(roomNumber(room) - 1n).toUpperCase();

export type Names = {
  /**
   * What `room` is called on its floor, where no two are called alike: the
   * letters of the place it would have, were the maze not bent, so that those of
   * a region are close and mostly far from the next one's. Rooms the bends
   * squeeze into one place are told apart by a number, from 2, that all but the
   * first of them carry: `DEX`, `DEX 2`, `DEX 3`.
   */
  calledAs: (room: Room) => string;
};

export function names({ plotAt, homeBy }: Owners): Names {
  const kept = memo<string>();

  /**
   * The rooms the lens puts in the place it puts `spot` in, row by row. They
   * need not touch, but what the lens puts there is one piece, so the rooms it
   * takes parts of do, and each of those has its middle within `ROOM_REACH`.
   */
  function placedAlike(plot: Plot, spot: number): number[] {
    const home = homeBy(plot, spot);
    const homes = new Map([[spot, home]]);
    for (const [at, there] of homes) {
      if (spotsApart(there, home) > ROOM_REACH) continue;
      for (const step of STEPS_ROUND) {
        const to = at + step;
        if (homes.has(to) || !isOnFloor(plot, to)) continue;
        homes.set(to, homeBy(plot, to));
      }
    }
    return [...homes.keys()]
      .filter((at) => homes.get(at) === home)
      .toSorted((a, b) => a - b);
  }

  const calledAs = (room: Room): string =>
    kept(roomKey(room), () => {
      const { n } = room;
      if (isOneRegion(n)) return inLetters(room);
      const plot = plotAt(n, plotCellOf(room));
      const spot = spotIn({ plot }, room);
      const home = cellBy(cornerOf(plot.at), homeBy(plot, spot));
      const before = placedAlike(plot, spot).indexOf(spot);
      const letters = inLetters({ n, ...home });
      return before === 0 ? letters : `${letters} ${before + 1}`;
    });

  return { calledAs };
}
