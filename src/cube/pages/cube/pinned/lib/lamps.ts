import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { RestroomPace } from '@/cube/entities/world';

import { strainingAt } from './cry';

/** The share of their light a restroom's lamps lose to a cry that strains the most. */
const SAGS = 0.4;
/**
 * How often they may go out besides, in seconds: once in each half of one, so
 * that no second has more than three flashes in it, as many as are safe for
 * whoever flashing light gives fits. It holds since nothing else puts them
 * out: a restroom's own stutter stops while a drawing hangs there.
 */
const OUT_EVERY = 0.5;
/** The light left while they are out. */
const LEFT = 0.03;

const Lamps = roll.struct({
  out: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      comes: roll.uniform(0, 1),
      from: roll.uniform(0, 1),
      lasts: roll.uniform(0.05, 0.2),
      goes: roll.uniform(0.55, 1),
    }),
  ),
});

const word = pathHash('0');

/**
 * The share of the light left to the lamps of the restroom the drawing of id
 * `sheet` hangs in, its clock running at `pace`: they sag as the voice strains
 * and stutter the oftener the harder it does. All of it while there is no cry.
 */
export function lampsLeft(
  sheet: string,
  pace: RestroomPace,
  at: AtEpoch,
): number {
  const straining = strainingAt(sheet, pace, at);
  if (straining === null) return 1;
  const { cry, intoCry, strained, fierce } = straining;
  const hard = strained * fierce;
  const sagging = 1 - SAGS * hard;
  const nth = Math.floor(intoCry / OUT_EVERY);
  const { comes, from, lasts, goes } = rollWith(Lamps, (path) =>
    word(`cube/lamps/${sheet}/${String(cry.sinceEpoch)}/${path}`),
  ).out.at({ nth });
  const since = intoCry - nth * OUT_EVERY - from * (OUT_EVERY - lasts);
  const isOut = comes < hard && since >= 0 && since < lasts;
  return isOut ? lerp(sagging, LEFT, goes) : sagging;
}
