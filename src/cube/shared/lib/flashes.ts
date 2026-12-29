import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Clock } from '@/nature/shared/lib/seen';

/**
 * How often light that fails may flash, in seconds: once in each half of one,
 * so that no second has more than three flashes in it, as many as are safe for
 * whoever flashing light gives fits. Whatever fails does so at that one moment,
 * so that several lights in view flash no oftener than one.
 */
const FLASH_EVERY = 0.5;

/** A moment failing light may fail at: which of them it is, and the number in `(0, 1]` a shader rolls from what fails at it. */
export type Flash = { nth: number; rolled: number };

const Flashes = roll.struct({
  flash: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      from: roll.uniform(0, 1),
      lasts: roll.uniform(0.08, 0.3),
      rolled: roll.uniform(0, 1),
    }),
  ),
});

const word = pathHash('0');

/** The flash the shared clock is at, null between two. */
export function flashAt({ hour, seconds }: Clock): Flash | null {
  const inHour = Math.floor(seconds / FLASH_EVERY);
  const nth = hour * (3600 / FLASH_EVERY) + inHour;
  const { from, lasts, rolled } = rollWith(Flashes, (path) =>
    word(`cube/flashes/${path}`),
  ).flash.at({ nth });
  const since = seconds - inHour * FLASH_EVERY - from * (FLASH_EVERY - lasts);
  return since >= 0 && since < lasts ? { nth, rolled: 1 - rolled } : null;
}
