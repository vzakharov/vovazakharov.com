import type { Floor } from '../../floor';
import { settledBy } from '../../taxes';
import { pushedBy } from '../../waking';

/** Does what has fallen due on `floor` by `now`, which nobody orders; answers with when there is next something to, null for never. */
export function fallsDue(floor: Floor, now: number): number | null {
  const next = Math.min(
    settledBy(floor, now) ?? Infinity,
    pushedBy(floor, now) ?? Infinity,
  );
  return next === Infinity ? null : next;
}
