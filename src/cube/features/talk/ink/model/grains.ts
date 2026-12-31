import type { Turned } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

const Grains = roll.over(
  roll.key({ grain: roll.int }),
  roll.struct({
    turn: roll.uniform(0, 2 * Math.PI),
    lingers: roll.uniform(0, 1),
    roams: roll.uniform(0, 1),
  }),
);

/** How a dot let go of drifts: which way, how late and how far. */
export type Grain = Turned & { lingers: number; roams: number };

/** A prime, so that no two signs near each other come apart alike. */
const COUNT = 499;

let grains: Grain[] | null = null;

function rolled(): Grain[] {
  const at = rollWith(Grains, (path) =>
    pathHash('0')(`cube/talk/grains/${path}`),
  );
  return Array.from({ length: COUNT }, (_, grain) => at.at({ grain }));
}

/** The grain of the `nth` dot. */
export function grainOf(nth: number): Grain {
  grains ??= rolled();
  const grain = grains[nth % COUNT];
  if (grain === undefined) throw new RangeError(`No grain ${String(nth)}`);
  return grain;
}
