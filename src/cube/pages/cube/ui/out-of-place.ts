import type { Told } from '@/cube/features/link';

import { backWhere } from '../lib/rising';
import type { Ashore, Start } from '../lib/start';

/**
 * Whether the island is where the player of a body out there would go on from:
 * it is not till they have woken there the first time. Where the walk began
 * before the world had `told` of a place they left in the cube, `goOn` takes
 * them there once it has, unless they have climbed in by then.
 */
export function outOfPlace(
  { ashore, isUntold = false }: Ashore,
  told: () => Told,
  goOn: (start: Start) => void,
) {
  let isAsleep = isUntold && ashore === 'asleep';
  let isSought = isUntold;
  let isGone = false;
  return {
    awoke: (): void => {
      isAsleep = false;
    },
    /** One frame out there, `hasBeenIn` once the walk has been inside the cube: whether the island is their place. */
    frame: (hasBeenIn: boolean): boolean => {
      const { left } = told();
      if (hasBeenIn || left === 'ashore') isSought = false;
      if (isSought && left !== null && left !== 'ashore') {
        isSought = false;
        isGone = true;
        goOn(backWhere(left));
      }
      return !isAsleep && !isGone;
    },
  };
}
