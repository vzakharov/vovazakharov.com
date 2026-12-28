import type { Told } from '@/cube/features/link';

import { backWhere } from '../lib/rising';
import type { Start } from '../lib/start';

type OutOfPlaceParams = { ashore: Start['ashore']; isUntold: boolean };

/**
 * Whether a body out on the island is where its player would go on from, in a
 * walk that began as `ashore` and `isUntold` say. Till they have woken there
 * the first time, it is not. Where the walk began before the world had `told`
 * that they left somewhere in the cube, `goOn` takes them there once it has,
 * unless they have climbed in by then.
 */
export function outOfPlace(
  { ashore, isUntold }: OutOfPlaceParams,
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
