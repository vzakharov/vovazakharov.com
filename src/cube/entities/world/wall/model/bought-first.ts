import type { WithSold } from '@/cube/shared/backend-protocol';

import { type Room, roomKey, stepped, STEPS } from '../../room';
import { type Slants, turnedCorner } from './corner';

/** A room's turn among those bought, by its `roomKey`: later than any for one that is not. */
export type TurnOf = (key: string) => number;

export const turnsIn =
  ({ sold }: WithSold): TurnOf =>
  (key) =>
    sold.get(key)?.seq ?? Infinity;

/**
 * `slants` as the rooms bought have them: a corner open to both the rooms beside
 * it is the floor of the one bought first, so that a buyer has all of what they
 * see before them. Where neither is bought it is whose it was. The walls stand
 * as they did.
 */
export function boughtFirst(slants: Slants, turnOf: TurnOf): Slants {
  const turn = (room: Room): number => turnOf(roomKey(room));
  return {
    ...slants,
    cutsOf: (square) =>
      slants.cutsOf(square).map((cut) => {
        const { corner, beyond } = cut;
        if (beyond === null) return cut;
        const [one, other] = [
          stepped(square, STEPS[corner]),
          stepped(square, STEPS[turnedCorner(corner, 1)]),
        ];
        if (turn(one) === turn(other)) return cut;
        return { ...cut, beyond: turn(one) < turn(other) ? one : other };
      }),
  };
}
