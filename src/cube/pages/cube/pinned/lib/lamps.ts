import { pick } from '@/kernel/shared/lib/collections';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { type AtEpoch, clockAt } from '@/cube/shared/lib/clock';
import { flashAt } from '@/cube/shared/lib/flashes';
import type { RestroomPace } from '@/cube/entities/world';

import { strainingAt } from './cry';

/** The share of their light a restroom's lamps lose to a cry that strains the most. */
const SAGS = 0.4;
/** The light left while they are out. */
const LEFT = 0.03;

const Lamps = roll.struct({
  out: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      comes: roll.uniform(0, 1),
      goes: roll.uniform(0.55, 1),
    }),
  ),
});

const word = pathHash('0');

/**
 * The share of the light left to the lamps of the restroom the drawing of id
 * `sheet` hangs in, its clock running at `pace`: they sag as the voice strains
 * and at the clock's flashes go out, the oftener the harder it does. All of it
 * while there is no cry.
 */
export function lampsLeft(
  sheet: string,
  pace: RestroomPace,
  at: AtEpoch,
): number {
  const straining = strainingAt(sheet, pace, at);
  if (straining === null) return 1;
  const { cry, strained, fierce } = straining;
  const hard = strained * fierce;
  const sagging = 1 - SAGS * hard;
  const flash = flashAt(clockAt(at.epochMs));
  if (flash === null) return sagging;
  const { comes, goes } = rollWith(Lamps, (path) =>
    word(`cube/lamps/${sheet}/${String(cry.sinceEpoch)}/${path}`),
  ).out.at(pick(flash, 'nth'));
  return comes < hard ? lerp(sagging, LEFT, goes) : sagging;
}
