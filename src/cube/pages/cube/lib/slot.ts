import { clamp01 } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Slot } from '@/arcade/entities/game';

import { themeOf } from '@/cube/entities/theme';
import { DEEPEST_FLOOR, type Room, type Setting } from '@/cube/entities/world';

const Rolls = roll.struct({
  machine: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      number: roll.word(),
      strange: roll.uniform(0, 1),
      other: roll.uniform(0, 1),
    }),
  ),
});

/** How much of a machine's strangeness is its own luck; the rest is how deep it stands. */
const LUCK = 0.35;

/** How many rooms on from where bodies arrive an arcade's machines are as strange as they are thrown. */
const NEAR_ARRIVAL = 12;

/** What is left of a machine's strangeness right where bodies arrive. */
const AT_ARRIVAL = 0.35;

/** Whether floor `n` is an arcade, whose machines run from the known to the new. */
const isArcade = (n: number): boolean =>
  themeOf(n).decor.some(({ thing }) => thing === 'arcade-cabinet');

/** The share of its strangeness a machine in `room` of an arcade keeps: less by the floor's first room, where bodies arrive. */
function keptIn({ x, y }: Room): number {
  const far = Math.max(Number(x), Number(y));
  return AT_ARRIVAL + (1 - AT_ARRIVAL) * clamp01(far / NEAR_ARRIVAL);
}

/**
 * Which game the cabinet numbered `nth` of `setting`'s room holds: anything
 * from near the known ones to like none ever seen on an arcade's floor, and on
 * any other the stranger the deeper it is.
 */
export function slotOf({ room, grain }: Setting, nth: number): Slot {
  const { machine } = rollWith(Rolls, pathHash(String(grain)));
  const { number, strange, other } = machine.at({ nth });
  const depth = (room.n - 1) / (DEEPEST_FLOOR - 1);
  // Two throws together keep to the middle, and still reach both ends.
  const strangeness = isArcade(room.n)
    ? ((strange + other) / 2) * keptIn(room)
    : LUCK * strange + (1 - LUCK) * depth;
  return { number: String(number), strangeness: clamp01(strangeness) };
}
