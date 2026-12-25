import type { WithId } from '@/kernel/shared/typings';

import type { Loud } from '@/cube/shared/lib/acoustics';
import { LAWS, levelAt, type Reach } from '@/cube/features/sound';

/** A machine's glass, as an ear has it. */
export type Within = WithId & { reach: Reach };

/** One that calls out, and how loud it is for the ear. */
type Calling = Within & Loud;

/** How many machines call out at once. */
export const MOST_CALLING = 4;

/** How much louder one already calling counts, so that two as loud do not take turns. */
const KEPT = 1.25;

/** What is left of the others for whoever plays one. */
const HUSHED = 0.3;

/** The loudest of `machines`, `calling` those that do already; `played`, somebody's own, is not among them. */
export function callingOf(
  machines: readonly Within[],
  calling: ReadonlySet<string>,
  played: string | null,
): Calling[] {
  const share = played === null ? 1 : HUSHED;
  const counts = ({ id, loudness }: Calling): number =>
    loudness * (calling.has(id) ? KEPT : 1);
  return machines
    .filter(({ id }) => id !== played)
    .map(({ id, reach }) => ({
      id,
      reach,
      loudness: share * levelAt(LAWS.machine, reach),
    }))
    .filter(({ loudness }) => loudness > 0)
    .toSorted((a, b) => counts(b) - counts(a))
    .slice(0, MOST_CALLING);
}
