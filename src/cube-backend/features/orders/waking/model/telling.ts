import { HOUR_MS } from '@/cube/shared/lib/clock';
import { restroomWhere } from '@/cube/entities/ledger';

import type { Floor, Somebody } from '../../floor';

/** For how long after a creature comes alive its player is told by a push alone, where they have a browser for it, in milliseconds. */
export const PUSHED_FOR = 14 * 24 * HOUR_MS;

/**
 * The names of the creatures a player's pages are to tell them of at `epochMs`,
 * but for those a browser has shown them, or may yet be pushed to show.
 */
export function untold(
  { ledger, altered }: Floor,
  { account, epochMs }: Somebody,
): string[] {
  const isPushed = ledger.browsersOf(account).length > 0;
  return ledger
    .wokenOf(account)
    .filter(
      ({ creature, aliveAt, isShown }) =>
        !isShown &&
        !(isPushed && aliveAt > epochMs - PUSHED_FOR) &&
        restroomWhere(altered(), creature) !== null,
    )
    .map(({ creature }) => creature);
}

/** Does `change`, and has every page of a player's know what they are `untold` from then on, where that is not what it was. */
export function retold(
  floor: Floor,
  somebody: Somebody,
  change: () => void,
): void {
  const before = untold(floor, somebody);
  change();
  const woken = untold(floor, somebody);
  if (woken.join(',') !== before.join(','))
    floor.tell(somebody.account, { news: 'woken', woken });
}
