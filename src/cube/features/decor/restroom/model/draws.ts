import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import type { Vary } from '../../tools';

const unitRoll = roll.uniform(0, 1);
const looks = roll.over(roll.key({ k: roll.int }), unitRoll);

/** What may hang on a restroom's walls besides its sinks and urinals. */
export const HUNG_THINGS = ['dryer', 'towels', 'changing-table'] as const;
export type HungThing = (typeof HUNG_THINGS)[number];

const Rolls = roll.struct({
  restroom: roll.struct({
    bank: roll.struct({
      place: unitRoll,
      count: unitRoll,
      corner: unitRoll,
      deep: unitRoll,
      roomy: unitRoll,
      hinge: unitRoll,
      wide: unitRoll,
      look: looks,
    }),
    stall: roll.over(
      roll.key({ i: roll.int }),
      roll.struct({ shut: unitRoll, angle: unitRoll, look: looks }),
    ),
    sinks: roll.struct({
      place: unitRoll,
      count: unitRoll,
      along: unitRoll,
      look: looks,
    }),
    urinals: roll.struct({ here: unitRoll, count: unitRoll, look: looks }),
    hung: roll.over(
      roll.key(HUNG_THINGS),
      roll.struct({ here: unitRoll, look: looks }),
    ),
    loose: roll.over(
      roll.key(['wet-floor-sign', 'mop', 'pipes']),
      roll.struct({
        here: unitRoll,
        look: looks,
        spot: roll.over(
          roll.key({ t: roll.int }),
          roll.struct({ u: unitRoll, v: unitRoll }),
        ),
      }),
    ),
  }),
});

export type Draws = Rolled<typeof Rolls>['restroom'];

/** A restroom's draws, under its room's `grain`. */
export const drawsOf = (grain: number): Draws =>
  rollWith(Rolls, pathHash(String(grain))).restroom;

/** Something with looks of its own. */
export type Varied = { vary: Vary };

type Look = ReturnType<Draws['hung']['at']>['look'];

export const varying =
  (look: Look): Vary =>
  (k) =>
    look.at({ k });

/** One of `options` by a draw `at` on [0, 1); undefined of none. */
export const chosen = <T>(options: readonly T[], at: number): T | undefined =>
  options[Math.floor(at * options.length)];
