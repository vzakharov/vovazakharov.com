import { clamp01 } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Slot } from '@/arcade/widgets/machine';

import { DEEPEST_FLOOR, type Setting } from '@/cube/entities/world';

const Rolls = roll.struct({
  machine: roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({ number: roll.word(), strange: roll.uniform(0, 1) }),
  ),
});

/** How much of a machine's strangeness is its own luck; the rest is how deep it stands. */
const LUCK = 0.35;

/**
 * Which game the cabinet numbered `nth` of `setting`'s room holds: near the
 * known ones on the upper floors, and like none ever seen on the deepest.
 */
export function slotOf({ room, grain }: Setting, nth: number): Slot {
  const { machine } = rollWith(Rolls, pathHash(String(grain)));
  const { number, strange } = machine.at({ nth });
  const depth = (room.n - 1) / (DEEPEST_FLOOR - 1);
  return {
    number: String(number),
    strangeness: clamp01(LUCK * strange + (1 - LUCK) * depth),
  };
}
